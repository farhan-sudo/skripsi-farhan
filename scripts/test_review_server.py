#!/usr/bin/env python3
"""Unit tests for the local Review Desk server API (scripts/review_server.py)."""
import base64
import json
import sys
import tempfile
import threading
import unittest
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, urlopen

SCRIPTS = Path(__file__).resolve().parent
sys.path.insert(0, str(SCRIPTS))
import review_server as rs  # noqa: E402


class ReviewServerApiTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)
        (self.root / "apps" / "review-desk").mkdir(parents=True)
        (self.root / "apps" / "review-desk" / "index.html").write_text("<h1>Review Desk</h1>", encoding="utf-8")
        (self.root / "thesis" / "typst" / "chapters").mkdir(parents=True)
        (self.root / "thesis" / "references" / "citation_bank").mkdir(parents=True)
        (self.root / "thesis" / "typst" / "structure.lock.json").write_text(
            json.dumps({"chapters": [{"file": "chapters/bab-1.typ"}]}), encoding="utf-8"
        )
        (self.root / "thesis" / "typst" / "chapters" / "bab-1.typ").write_text("= PENDAHULUAN\n\nHalo dunia.\n", encoding="utf-8")
        (self.root / "thesis" / "references" / "REFERENCES_REVIEWED.csl.json").write_text(
            json.dumps([
                {
                    "id": "pratama-2025",
                    "type": "article-journal",
                    "title": "Contoh Artikel",
                    "author": [{"family": "Pratama", "given": "Adi"}],
                    "issued": {"date-parts": [[2025]]},
                    "container-title": "Jurnal Contoh",
                    "DOI": "10.0000/contoh.1",
                }
            ]),
            encoding="utf-8",
        )
        (self.root / "thesis" / "references" / "citation_bank" / "bank.json").write_text(
            json.dumps({"version": 1, "sources": {}}), encoding="utf-8"
        )
        self.handler_cls = rs.make_handler(self.root, {})
        self.server = ThreadingHTTPServer(("127.0.0.1", 0), partial(self.handler_cls, directory=str(self.root / "apps" / "review-desk")))
        self.port = self.server.server_address[1]
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()

    def tearDown(self):
        self.server.shutdown()
        self.server.server_close()
        self.tmp.cleanup()

    def req(self, method, path, body=None, headers=None):
        data = json.dumps(body).encode("utf-8") if body is not None else None
        hdrs = dict(headers or {})
        if data is not None:
            hdrs.setdefault("Content-Type", "application/json")
        r = Request(f"http://127.0.0.1:{self.port}{path}", data=data, method=method, headers=hdrs)
        try:
            with urlopen(r) as resp:
                return resp.status, dict(resp.headers), resp.read()
        except HTTPError as e:
            return e.code, dict(e.headers), e.read()

    def test_info_and_state_etag(self):
        st, _, raw = self.req("GET", "/api/info")
        self.assertEqual(st, 200)
        info = json.loads(raw)
        self.assertEqual(info["mode"], "local")
        self.assertEqual(info["default_branch"], "local")

        st1, hdr1, raw1 = self.req("GET", "/api/state")
        self.assertEqual(st1, 200)
        etag = hdr1.get("ETag")
        self.assertTrue(etag)
        state1 = json.loads(raw1)
        self.assertTrue(state1["sha"])

        st2, _, _ = self.req("GET", "/api/state", headers={"If-None-Match": etag})
        self.assertEqual(st2, 304)

    def test_file_read_write_conflict_and_path_guard(self):
        st, _, raw = self.req("GET", "/api/file?path=thesis/typst/chapters/bab-1.typ")
        self.assertEqual(st, 200)
        self.assertIn("Halo dunia.", raw.decode("utf-8"))

        # Block reading outside thesis/ and build/
        st, _, _ = self.req("GET", "/api/file?path=apps/review-desk/index.html")
        self.assertEqual(st, 403)
        st, _, _ = self.req("GET", "/api/file?path=../secret.txt")
        self.assertEqual(st, 403)

        # Read meta + update with matching sha
        st, _, raw = self.req("GET", "/api/file-meta?path=thesis/typst/chapters/bab-1.typ")
        self.assertEqual(st, 200)
        meta = json.loads(raw)
        self.assertEqual(base64.b64decode(meta["content"]).decode("utf-8"), "= PENDAHULUAN\n\nHalo dunia.\n")

        st, _, raw = self.req("PUT", "/api/file", body={
            "path": "thesis/typst/chapters/bab-1.typ",
            "text": "= PENDAHULUAN\n\nDiubah lokal.\n",
            "sha": meta["sha"],
        })
        self.assertEqual(st, 200)
        self.assertEqual(
            (self.root / "thesis" / "typst" / "chapters" / "bab-1.typ").read_text(encoding="utf-8"),
            "= PENDAHULUAN\n\nDiubah lokal.\n",
        )

        # Stale sha returns 409 Conflict
        st, _, _ = self.req("PUT", "/api/file", body={
            "path": "thesis/typst/chapters/bab-1.typ",
            "text": "konflik",
            "sha": meta["sha"],
        })
        self.assertEqual(st, 409)

        # Cannot write outside thesis/
        st, _, _ = self.req("PUT", "/api/file", body={
            "path": "build/hack.txt",
            "text": "nope",
        })
        self.assertEqual(st, 403)

    def test_marks_crud_flow(self):
        st, _, raw = self.req("GET", "/api/marks?state=open")
        self.assertEqual(st, 200)
        self.assertEqual(json.loads(raw), [])

        st, _, raw = self.req("POST", "/api/marks", body={
            "title": "[typo] BAB I",
            "body": "**Comment**\n\nPerbaiki ejaan\n\n_Note_\n\n<!-- review-mark {\"v\":1,\"file\":\"thesis/typst/chapters/bab-1.typ\",\"startLine\":3,\"endLine\":3,\"kind\":\"typo\",\"quote\":\"Halo\"} -->",
            "labels": ["review-mark", "mark:typo", "bab-1"],
        })
        self.assertEqual(st, 201)
        created = json.loads(raw)
        self.assertEqual(created["number"], 1)
        self.assertEqual(created["state"], "open")

        st, _, raw = self.req("POST", "/api/marks/1/labels", body={"labels": ["agent-ready"]})
        self.assertEqual(st, 200)
        self.assertIn("agent-ready", [l["name"] for l in json.loads(raw)["labels"]])

        st, _, raw = self.req("POST", "/api/marks/1/comments", body={"body": "Tolong rapikan"})
        self.assertEqual(st, 201)

        st, _, raw = self.req("PATCH", "/api/marks/1", body={"state": "closed", "state_reason": "completed"})
        self.assertEqual(st, 200)
        self.assertEqual(json.loads(raw)["state"], "closed")

        st, _, raw = self.req("GET", "/api/marks?state=open")
        self.assertEqual(json.loads(raw), [])
        st, _, raw = self.req("GET", "/api/marks?state=closed")
        self.assertEqual(len(json.loads(raw)), 1)
        self.assertEqual(len(json.loads(raw)[0]["comments"]), 1)

    def test_csl_to_bibtex(self):
        records = [
            {
                "id": "pratama-2025",
                "type": "article-journal",
                "title": "Contoh Artikel",
                "author": [{"family": "Pratama", "given": "Adi"}, {"literal": "Badan Riset"}],
                "issued": {"date-parts": [[2025]]},
                "container-title": "Jurnal Contoh",
                "volume": "2",
                "issue": "1",
                "page": "10-20",
                "DOI": "10.0000/contoh.1",
            }
        ]
        bib = rs.csl_to_bibtex(records)
        self.assertIn("@article{pratama-2025,", bib)
        self.assertIn("author = {Pratama, Adi and {Badan Riset}}", bib)
        self.assertIn("year = {2025}", bib)
        self.assertIn("journal = {Jurnal Contoh}", bib)

    def test_upload_image_and_pdf_download_header(self):
        tiny_png = base64.b64encode(b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR").decode("ascii")
        st, _, raw = self.req("POST", "/api/upload-image", body={"filename": "diagram saya.png", "data": tiny_png})
        self.assertEqual(st, 201)
        res = json.loads(raw)
        self.assertEqual(res["path"], "thesis/typst/figures/uploads/diagram_saya.png")
        self.assertEqual(res["rel_from_chapter"], "../figures/uploads/diagram_saya.png")
        self.assertTrue((self.root / res["path"]).is_file())

        # Reject non-image extension
        st_bad, _, _ = self.req("POST", "/api/upload-image", body={"filename": "hack.exe", "data": tiny_png})
        self.assertEqual(st_bad, 400)

        # Download attachment header on build/thesis.pdf
        (self.root / "build").mkdir(exist_ok=True)
        (self.root / "build" / "thesis.pdf").write_bytes(b"%PDF-1.4\n")
        st_dl, hdr_dl, _ = self.req("GET", "/api/file?path=local/thesis.pdf&download=1&filename=skripsi.pdf")
        self.assertEqual(st_dl, 200)
        self.assertIn("attachment", hdr_dl.get("Content-Disposition", ""))
        self.assertIn("skripsi.pdf", hdr_dl.get("Content-Disposition", ""))

    def test_format_typst_error(self):
        msg = rs.format_typst_error("error: unclosed delimiter\n  ┌─ thesis/typst/chapters/bab-2.typ:42:5")
        self.assertIn("bab-2.typ", msg)
        self.assertIn("42", msg)
        self.assertIn("unclosed delimiter", msg)


if __name__ == "__main__":
    unittest.main()
