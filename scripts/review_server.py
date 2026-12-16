#!/usr/bin/env python3
"""Local server for Review Desk (static app + local-first API + local PDF viewer).

Serves apps/review-desk/ on 127.0.0.1 plus:
  /api/info             local server metadata and Typst availability
  /api/state            fingerprint of local thesis, marks and build (supports ETag/304)
  /api/file?path=...    read/write files inside thesis/ (read-only for build/)
  /api/file-meta?path=  sha256 + base64 content for optimistic-concurrency editing
  /api/marks            GitHub-issue-compatible local marks stored in thesis/marks.json
  /api/build-pdf        compile thesis/typst/main.typ -> build/thesis.pdf locally
  /refs/<root>/<path>   local reference PDFs from REVIEW_DESK_REFERENSI / REVIEW_DESK_BOOKS
"""
import argparse
import base64
import datetime
import hashlib
import importlib.util
import json
import mimetypes
import os
import re
import shutil
import subprocess
import sys
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlsplit

if str(Path(__file__).resolve().parent) not in sys.path:
    sys.path.insert(0, str(Path(__file__).resolve().parent))
import local_tools as lt

REPO = Path(__file__).resolve().parents[1]
APP = REPO / "apps" / "review-desk"
MARKS_LOCK = threading.Lock()


def roots(repo=REPO):
    default_ref = Path.home() / "Projects" / "Skripsi" / "jurnal"
    if not default_ref.is_dir():
        default_ref = Path.home() / "SKRIPSI" / "REFERENSI SKRIPSI"
    return {
        "referensi": Path(os.environ.get("REVIEW_DESK_REFERENSI") or os.environ.get("ELIOS_REFERENSI") or default_ref).expanduser(),
        "books": Path(os.environ.get("REVIEW_DESK_BOOKS") or os.environ.get("ELIOS_BOOKS") or repo / "books").expanduser(),
    }


def resolve_ref(url_path, root_map):
    """Map /refs/<root>/<path> to a PDF inside that root, or None."""
    parts = unquote(urlsplit(url_path).path).split("/", 3)  # ['', 'refs', root, rest]
    if len(parts) < 4 or parts[1] != "refs" or parts[2] not in root_map or not parts[3]:
        return None
    base = root_map[parts[2]].resolve()
    target = (base / parts[3]).resolve()
    if base not in target.parents or target.suffix.lower() != ".pdf" or not target.is_file():
        return None
    return target


def normalize_rel_path(rel_path):
    """Normalize a client path and map local build paths to build/."""
    clean = (rel_path or "").strip().lstrip("/").replace("\\", "/")
    if clean in ("local/build.json", "local/thesis.pdf"):
        return "build/" + clean.split("/", 1)[1]
    return clean


def resolve_repo_file(repo, rel_path, *, write=False):
    """Confine reads to thesis/ and build/, and writes strictly to thesis/."""
    clean = normalize_rel_path(rel_path)
    if not clean or clean.startswith("/") or ".." in Path(clean).parts:
        return None
    allowed = ("thesis",) if write else ("thesis", "build")
    first = Path(clean).parts[0]
    if first not in allowed:
        return None
    base = (repo / first).resolve()
    target = (repo / clean).resolve()
    if target != base and base not in target.parents:
        return None
    return target


def file_sha256(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def now_iso():
    return datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")


def marks_path(repo):
    return repo / "thesis" / "marks.json"


def load_marks(repo):
    p = marks_path(repo)
    if not p.is_file():
        return []
    try:
        data = json.loads(p.read_text(encoding="utf-8"))
        return data if isinstance(data, list) else []
    except json.JSONDecodeError:
        return []


def save_marks(repo, marks):
    p = marks_path(repo)
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(marks, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")


def compute_state(repo):
    """Fast fingerprint of thesis files, marks.json, and build.json for live polling."""
    def digest_paths(paths):
        h = hashlib.sha256()
        for p in sorted(paths):
            if p.is_file():
                st = p.stat()
                h.update(f"{p.relative_to(repo).as_posix()}:{st.st_mtime_ns}:{st.st_size}\n".encode("utf-8"))
        return h.hexdigest()[:16]

    thesis_files = []
    typst_dir = repo / "thesis" / "typst"
    if typst_dir.is_dir():
        thesis_files.extend(p for p in typst_dir.rglob("*") if p.is_file())
    for extra in (
        repo / "thesis" / "references" / "REFERENCES_REVIEWED.csl.json",
        repo / "thesis" / "references" / "citation_bank" / "bank.json",
        repo / "thesis" / "references" / "MENDELEY_LIBRARY.bib",
    ):
        if extra.is_file():
            thesis_files.append(extra)

    sha = digest_paths(thesis_files)
    m_sha = digest_paths([marks_path(repo)])
    b_sha = digest_paths([repo / "build" / "build.json", repo / "build" / "thesis.pdf"])
    return {"sha": sha, "marks_sha": m_sha, "build_sha": b_sha}


def typst_available():
    return bool(importlib.util.find_spec("typst") or shutil.which("typst"))


def _bib_escape(val):
    return str(val or "").replace("\n", " ").strip()


def _bib_names(people):
    out = []
    for p in people or []:
        if p.get("literal"):
            out.append("{" + _bib_escape(p["literal"]) + "}")
        elif p.get("family") and p.get("given"):
            out.append(f"{_bib_escape(p['family'])}, {_bib_escape(p['given'])}")
        elif p.get("family"):
            fam = _bib_escape(p["family"])
            out.append("{" + fam + "}" if p.get("parse-names") is False and " " in fam else fam)
    return " and ".join(out)


def csl_to_bibtex(records):
    """Pure-Python CSL-JSON -> BibTeX converter so local builds work without pandoc."""
    kind_map = {
        "article-journal": "article",
        "book": "book",
        "chapter": "incollection",
        "paper-conference": "inproceedings",
        "thesis": "phdthesis",
        "report": "techreport",
    }
    entries = []
    for rec in records or []:
        rec_id = rec.get("id")
        if not rec_id:
            continue
        btype = kind_map.get(rec.get("type"), "misc")
        fields = []
        if rec.get("author"):
            fields.append(("author", _bib_names(rec["author"])))
        if rec.get("editor"):
            fields.append(("editor", _bib_names(rec["editor"])))
        if rec.get("title"):
            fields.append(("title", "{" + _bib_escape(rec["title"]) + "}"))
        year = ((rec.get("issued") or {}).get("date-parts") or [[""]])[0][0]
        if year:
            fields.append(("year", str(year)))
        container = rec.get("container-title")
        if container:
            key = "journal" if btype == "article" else "booktitle"
            fields.append((key, _bib_escape(container)))
        for csl_key, bib_key in (
            ("volume", "volume"),
            ("issue", "number"),
            ("page", "pages"),
            ("publisher", "publisher"),
            ("DOI", "doi"),
            ("URL", "url"),
        ):
            if rec.get(csl_key):
                fields.append((bib_key, _bib_escape(rec[csl_key])))
        body = ",\n".join(f"  {k} = {{{v}}}" for k, v in fields if v)
        entries.append(f"@{btype}{{{rec_id},\n{body}\n}}")
    return "\n\n".join(entries) + ("\n" if entries else "")


def format_typst_error(raw_msg):
    """Turn raw Typst compiler diagnostics into a concise, human-friendly message."""
    msg = str(raw_msg or "").strip()
    m_loc = re.search(r"([\w./\\-]+\.typ):(\d+):(\d+)", msg)
    m_err = re.search(r"error:\s*(.+)", msg)
    reason = m_err.group(1).strip() if m_err else msg.splitlines()[0] if msg else "Gagal meng-compile dokumen."
    if m_loc:
        fname = Path(m_loc.group(1)).name
        line = m_loc.group(2)
        return f"Kesalahan di {fname} baris {line}: {reason}"
    return f"Gagal compile PDF: {reason}"


ALLOWED_IMAGE_EXTS = {".png", ".jpg", ".jpeg", ".webp", ".svg"}
MAX_IMAGE_BYTES = 10 * 1024 * 1024


def save_uploaded_image(repo, filename, b64_data):
    """Save an uploaded image safely into thesis/typst/figures/uploads/."""
    ext = Path(filename or "").suffix.lower()
    if ext not in ALLOWED_IMAGE_EXTS:
        return 400, {"message": f"Format gambar tidak didukung ({ext or 'kosong'}). Gunakan PNG, JPG, WEBP, atau SVG."}
    try:
        raw = base64.b64decode(b64_data, validate=True)
    except Exception:
        return 400, {"message": "Data gambar base64 tidak valid."}
    if not raw or len(raw) > MAX_IMAGE_BYTES:
        return 400, {"message": "Ukuran gambar kosong atau melebihi batas 10 MB."}
    stem = re.sub(r"[^a-zA-Z0-9_-]+", "_", Path(filename).stem).strip("_")[:50] or "gambar"
    up_dir = repo / "thesis" / "typst" / "figures" / "uploads"
    up_dir.mkdir(parents=True, exist_ok=True)
    target = up_dir / f"{stem}{ext}"
    if target.exists():
        stamp = datetime.datetime.now().strftime("%Y%m%d_%H%M%S")
        target = up_dir / f"{stem}_{stamp}{ext}"
    target.write_bytes(raw)
    rel = target.relative_to(repo).as_posix()
    return 201, {"path": rel, "rel_from_chapter": f"../figures/uploads/{target.name}", "filename": target.name}


def build_local_pdf(repo):
    """Compile thesis/typst/main.typ into build/thesis.pdf and write build/build.json."""
    lock_file = repo / "thesis" / "typst" / "structure.lock.json"
    main_file = repo / "thesis" / "typst" / "main.typ"
    build_dir = repo / "build"
    build_dir.mkdir(parents=True, exist_ok=True)

    lock = json.loads(lock_file.read_text(encoding="utf-8"))
    csl_path = repo / lock["bibliography_source"]
    bib_target = (lock_file.parent / lock["bibliography"]).resolve()
    bib_target.parent.mkdir(parents=True, exist_ok=True)
    records = json.loads(csl_path.read_text(encoding="utf-8"))
    bib_target.write_text(csl_to_bibtex(records), encoding="utf-8", newline="\n")

    pdf_out = build_dir / "thesis.pdf"
    typst_ver = ""
    warnings_text = ""

    if importlib.util.find_spec("typst"):
        import typst  # type: ignore

        typst_ver = getattr(typst, "__version__", "python-typst")
        try:
            _, warnings = typst.compile_with_warnings(str(main_file), root=str(repo), output=str(pdf_out), pretty=True)
            ignored = ("liberation serif", "tex gyre termes", "times new roman")
            warnings_text = "\n".join(str(w) for w in warnings if not any(f in str(w).lower() for f in ignored))
        except Exception as exc:
            return 422, {"error": format_typst_error(exc), "detail": str(exc).strip()}
    elif shutil.which("typst"):
        proc = subprocess.run(
            ["typst", "compile", "--root", str(repo), str(main_file), str(pdf_out)],
            capture_output=True,
            text=True,
        )
        ver_proc = subprocess.run(["typst", "--version"], capture_output=True, text=True)
        typst_ver = ver_proc.stdout.strip().replace("typst ", "")
        if proc.returncode != 0:
            raw_err = (proc.stderr or proc.stdout or "Typst compile failed").strip()
            return 422, {"error": format_typst_error(raw_err), "detail": raw_err}
        warnings_text = proc.stderr.strip()
    else:
        return 501, {
            "error": "Typst belum terpasang di komputer ini. Jalankan `pip install typst` di terminal lalu klik Compile PDF lagi."
        }

    state = compute_state(repo)
    meta = {
        "branch": "local",
        "sha": state["sha"],
        "verify": "PASSED",
        "typst": typst_ver,
        "built_at": now_iso(),
        "verify_tail": warnings_text,
    }
    (build_dir / "build.json").write_text(json.dumps(meta, indent=2) + "\n", encoding="utf-8", newline="\n")
    return 200, meta


def make_handler(repo, root_map):
    class Handler(SimpleHTTPRequestHandler):
        def end_headers(self):
            self.send_header("Cache-Control", "no-store")
            super().end_headers()

        def send_json(self, code, payload, extra_headers=None):
            data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
            self.send_response(code)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(data)))
            for k, v in (extra_headers or {}).items():
                self.send_header(k, v)
            self.end_headers()
            self.wfile.write(data)

        def read_json_body(self):
            length = int(self.headers.get("Content-Length", "0") or "0")
            raw = self.rfile.read(length) if length > 0 else b"{}"
            return json.loads(raw.decode("utf-8") or "{}")

        def do_GET(self):
            parsed = urlsplit(self.path)
            path = parsed.path
            query = parse_qs(parsed.query)

            if path == "/api/info":
                return self.send_json(200, {
                    "mode": "local",
                    "full_name": f"local ({repo.name})",
                    "default_branch": "local",
                    "typst_available": typst_available(),
                    "ref_dir": str(root_map.get("referensi", "")),
                })

            if path == "/api/journals":
                csl_f = lt.csl_path(repo)
                csl = json.loads(csl_f.read_text(encoding="utf-8")) if csl_f.is_file() else []
                pdf_map = lt.map_csl_to_pdfs(csl, root_map.get("referensi"))
                return self.send_json(200, {
                    "ref_dir": str(root_map.get("referensi", "")),
                    "pdfs": {k: {"root": "referensi", "path": rel} for k, rel in pdf_map.items()},
                })

            if path == "/api/identity":
                return self.send_json(200, lt.read_identity(repo))

            if path == "/api/state":
                state = compute_state(repo)
                etag = f'W/"{state["sha"]}:{state["marks_sha"]}:{state["build_sha"]}"'
                if self.headers.get("If-None-Match") == etag:
                    self.send_response(304)
                    self.send_header("ETag", etag)
                    self.end_headers()
                    return
                return self.send_json(200, state, extra_headers={"ETag": etag})

            if path == "/api/file":
                rel = (query.get("path") or [""])[0]
                target = resolve_repo_file(repo, rel, write=False)
                if target is None:
                    return self.send_json(403, {"message": f"Access denied: {rel}"})
                if not target.is_file():
                    return self.send_json(404, {"message": f"Not found: {rel}"})
                data = target.read_bytes()
                ctype = mimetypes.guess_type(target.name)[0] or "application/octet-stream"
                if target.suffix.lower() in (".typ", ".json", ".bib", ".md", ".txt"):
                    ctype = "text/plain; charset=utf-8"
                    data = data.replace(b"\r\n", b"\n")
                self.send_response(200)
                self.send_header("Content-Type", ctype)
                self.send_header("Content-Length", str(len(data)))
                if (query.get("download") or [""])[0] in ("1", "true"):
                    dl_name = re.sub(r"[^a-zA-Z0-9._-]+", "_", (query.get("filename") or [target.name])[0]) or target.name
                    self.send_header("Content-Disposition", f'attachment; filename="{dl_name}"')
                self.end_headers()
                self.wfile.write(data)
                return

            if path == "/api/file-meta":
                rel = (query.get("path") or [""])[0]
                target = resolve_repo_file(repo, rel, write=False)
                if target is None:
                    return self.send_json(403, {"message": f"Access denied: {rel}"})
                if not target.is_file():
                    return self.send_json(404, {"message": f"Not found: {rel}"})
                raw = target.read_bytes()
                content_bytes = raw.replace(b"\r\n", b"\n") if target.suffix.lower() in (".typ", ".json", ".bib", ".md", ".txt") else raw
                return self.send_json(200, {
                    "path": normalize_rel_path(rel),
                    "sha": hashlib.sha256(raw).hexdigest(),
                    "content": base64.b64encode(content_bytes).decode("ascii"),
                })

            if path == "/api/marks":
                state_filter = (query.get("state") or ["open"])[0]
                label_filter = (query.get("label") or [""])[0]
                with MARKS_LOCK:
                    items = load_marks(repo)
                if state_filter in ("open", "closed"):
                    items = [m for m in items if m.get("state") == state_filter]
                if label_filter:
                    items = [m for m in items if any((l.get("name") if isinstance(l, dict) else l) == label_filter for l in m.get("labels", []))]
                return self.send_json(200, items)

            if path.startswith("/refs/"):
                target = resolve_ref(self.path, root_map)
                if target is None:
                    return self.send_error(404, "Reference PDF not found in the local folders")
                data = target.read_bytes()
                self.send_response(200)
                self.send_header("Content-Type", "application/pdf")
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)
                return

            return super().do_GET()

        def do_HEAD(self):
            if self.path.startswith("/refs/"):
                ok = resolve_ref(self.path, root_map) is not None
                self.send_response(200 if ok else 404)
                self.end_headers()
                return
            return super().do_HEAD()

        def do_PUT(self):
            parsed = urlsplit(self.path)
            if parsed.path == "/api/identity":
                try:
                    body = self.read_json_body()
                except Exception as exc:
                    return self.send_json(400, {"message": f"Invalid JSON: {exc}"})
                code, payload = lt.write_identity(repo, body)
                return self.send_json(code, payload)
            if parsed.path != "/api/file":
                return self.send_json(404, {"message": "Unknown endpoint"})
            try:
                body = self.read_json_body()
            except Exception as exc:
                return self.send_json(400, {"message": f"Invalid JSON: {exc}"})
            rel = body.get("path") or ""
            target = resolve_repo_file(repo, rel, write=True)
            if target is None:
                return self.send_json(403, {"message": f"Write access denied: {rel}"})
            expected_sha = body.get("sha")
            if expected_sha and target.is_file() and file_sha256(target) != expected_sha:
                return self.send_json(409, {"message": "File changed on disk since you opened it."})
            if "text" in body and body["text"] is not None:
                raw = body["text"].replace("\r\n", "\n").encode("utf-8")
            elif "content" in body and body["content"] is not None:
                raw = base64.b64decode(body["content"])
            else:
                return self.send_json(400, {"message": "Missing text or content"})
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(raw)
            return self.send_json(200, {"content": {"path": normalize_rel_path(rel), "sha": hashlib.sha256(raw).hexdigest()}})

        def do_POST(self):
            parsed = urlsplit(self.path)
            path = parsed.path

            if path == "/api/build-pdf":
                code, payload = build_local_pdf(repo)
                return self.send_json(code, payload)

            if path == "/api/upload-image":
                try:
                    body = self.read_json_body()
                except Exception as exc:
                    return self.send_json(400, {"message": f"Invalid JSON: {exc}"})
                code, payload = save_uploaded_image(repo, body.get("filename", ""), body.get("data", ""))
                return self.send_json(code, payload)

            if path == "/api/pdf-inspect":
                try:
                    body = self.read_json_body()
                    raw = base64.b64decode(body.get("data", ""), validate=True)
                except Exception as exc:
                    return self.send_json(400, {"message": f"PDF tidak valid: {exc}"})
                csl_f = lt.csl_path(repo)
                existing = [r["id"] for r in json.loads(csl_f.read_text(encoding="utf-8"))] if csl_f.is_file() else []
                return self.send_json(200, lt.inspect_pdf_metadata(raw, body.get("filename", ""), existing))

            if path == "/api/journals":
                try:
                    body = self.read_json_body()
                except Exception as exc:
                    return self.send_json(400, {"message": f"Invalid JSON: {exc}"})
                code, payload = lt.add_journal_pdf(repo, root_map.get("referensi"), body)
                return self.send_json(code, payload)

            if path == "/api/auto-match-citations":
                code, payload = lt.auto_match_citations(repo, root_map.get("referensi"))
                return self.send_json(code, payload)

            if path == "/api/import-docx":
                try:
                    body = self.read_json_body()
                except Exception as exc:
                    return self.send_json(400, {"message": f"Invalid JSON: {exc}"})
                code, payload = lt.import_docx_to_chapter(repo, body)
                return self.send_json(code, payload)

            if path == "/api/marks":
                body = self.read_json_body()
                with MARKS_LOCK:
                    items = load_marks(repo)
                    next_num = max((int(m.get("number", 0)) for m in items), default=0) + 1
                    labels = [{"name": l if isinstance(l, str) else l["name"]} for l in body.get("labels", [])]
                    item = {
                        "number": next_num,
                        "html_url": "",
                        "title": body.get("title", ""),
                        "body": body.get("body", ""),
                        "state": "open",
                        "state_reason": None,
                        "labels": labels,
                        "comments": [],
                        "updated_at": now_iso(),
                    }
                    items.append(item)
                    save_marks(repo, items)
                return self.send_json(201, item)

            m_labels = re.fullmatch(r"/api/marks/(\d+)/labels", path)
            if m_labels:
                num = int(m_labels.group(1))
                body = self.read_json_body()
                with MARKS_LOCK:
                    items = load_marks(repo)
                    found = next((i for i in items if int(i.get("number", 0)) == num), None)
                    if not found:
                        return self.send_json(404, {"message": f"Mark #{num} not found"})
                    existing = {l["name"] for l in found.get("labels", [])}
                    for lbl in body.get("labels", []):
                        name = lbl if isinstance(lbl, str) else lbl["name"]
                        if name not in existing:
                            found.setdefault("labels", []).append({"name": name})
                            existing.add(name)
                    found["updated_at"] = now_iso()
                    save_marks(repo, items)
                return self.send_json(200, found)

            m_comments = re.fullmatch(r"/api/marks/(\d+)/comments", path)
            if m_comments:
                num = int(m_comments.group(1))
                body = self.read_json_body()
                with MARKS_LOCK:
                    items = load_marks(repo)
                    found = next((i for i in items if int(i.get("number", 0)) == num), None)
                    if not found:
                        return self.send_json(404, {"message": f"Mark #{num} not found"})
                    comment = {"body": body.get("body", ""), "created_at": now_iso()}
                    found.setdefault("comments", []).append(comment)
                    found["updated_at"] = now_iso()
                    save_marks(repo, items)
                return self.send_json(201, comment)

            return self.send_json(404, {"message": "Unknown endpoint"})

        def do_PATCH(self):
            parsed = urlsplit(self.path)
            m_mark = re.fullmatch(r"/api/marks/(\d+)", parsed.path)
            if not m_mark:
                return self.send_json(404, {"message": "Unknown endpoint"})
            num = int(m_mark.group(1))
            body = self.read_json_body()
            with MARKS_LOCK:
                items = load_marks(repo)
                found = next((i for i in items if int(i.get("number", 0)) == num), None)
                if not found:
                    return self.send_json(404, {"message": f"Mark #{num} not found"})
                if "state" in body:
                    found["state"] = body["state"]
                if "state_reason" in body:
                    found["state_reason"] = body["state_reason"]
                found["updated_at"] = now_iso()
                save_marks(repo, items)
            return self.send_json(200, found)

    return Handler


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--port", type=int, default=8765)
    a = ap.parse_args()
    root_map = roots(REPO)
    for name, path in root_map.items():
        print(f"Reference PDFs ({name}): {path}{'' if path.is_dir() else '  [not found: PDF buttons for this folder will fail]'}")
    print(f"Review Desk (Local-First): http://127.0.0.1:{a.port}  [typst: {'ready' if typst_available() else 'not installed'}]")
    handler_cls = make_handler(REPO, root_map)
    server = ThreadingHTTPServer(("127.0.0.1", a.port), partial(handler_cls, directory=str(APP)))
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
