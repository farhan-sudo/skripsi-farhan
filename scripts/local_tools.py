#!/usr/bin/env python3
"""Local-first authoring tools for Review Desk:
- PDF metadata inspection & journal registration into REFERENCES_REVIEWED.csl.json
- Automatic citation <-> PDF quote/page matching into citation_bank/bank.json
- Thesis identity (cover page / sampul.typ) management
- Word (.docx) chapter import with image extraction & automatic citation linking
"""
import base64
import datetime
import io
import json
import re
import unicodedata
from pathlib import Path

try:
    from pypdf import PdfReader
except ImportError:
    PdfReader = None

try:
    import docx as py_docx
    from docx.oxml.ns import qn as docx_qn
except ImportError:
    py_docx = None
    docx_qn = None

ID_EN_HINTS = {
    "fotovoltaik": ["photovoltaic", "pv"],
    "surya": ["solar", "pv", "photovoltaic"],
    "sambungan": ["junction", "p-n"],
    "semikonduktor": ["semiconductor"],
    "cahaya": ["light", "sunlight", "solar"],
    "tegangan": ["voltage", "voc", "open-circuit"],
    "arus": ["current", "isc", "short-circuit"],
    "daya": ["power", "output"],
    "efisiensi": ["efficiency"],
    "suhu": ["temperature", "thermal"],
    "panas": ["heat", "thermal"],
    "iradiasi": ["irradiance", "irradiation", "radiation"],
    "bayangan": ["shading", "shadow", "shaded"],
    "debu": ["dust", "soiling"],
    "pendingin": ["cooling"],
    "pendinginan": ["cooling"],
    "pasif": ["passive"],
    "aktif": ["active"],
    "konveksi": ["convection", "convective"],
    "penguapan": ["evaporative", "evaporation"],
    "semprotan": ["spray"],
    "lapisan": ["film", "layer"],
    "jatuh": ["falling"],
    "aliran": ["flow"],
    "laminar": ["laminar"],
    "turbulen": ["turbulent", "turbulence"],
    "gelombang": ["wave", "waves", "wavy"],
    "ketebalan": ["thickness"],
    "viskositas": ["viscosity"],
    "pompa": ["pump", "pumping"],
    "debit": ["flow rate", "l/min"],
    "bersih": ["net"],
    "parasitik": ["parasitic", "auxiliary"],
    "kendali": ["control", "controller"],
    "terbuka": ["open-loop", "open loop"],
    "tertutup": ["closed-loop", "closed loop"],
    "umpan": ["feedback", "feedforward"],
    "cuaca": ["weather", "forecast"],
    "prakiraan": ["forecast", "forecasting"],
    "awan": ["cloud", "clouds"],
    "miring": ["tilted", "tilt", "poa", "gti"],
    "mikrokontroler": ["microcontroller", "esp32"],
    "sensor": ["sensor"],
    "dioda": ["diode", "schottky"],
    "saklar": ["switch", "switching"],
    "deret": ["time-series", "time series"],
    "grafik": ["dashboard", "visualization", "graph"],
    "pemantauan": ["monitoring"],
    "monokristalin": ["monocrystalline", "single-crystalline", "czochralski"],
    "polikristalin": ["polycrystalline", "multicrystalline"],
    "tipis": ["thin-film", "thin film", "amorphous"],
    "energi": ["energy"],
    "motor": ["motor"],
    "pulsa": ["pulse", "pwm", "duty cycle"],
    "akurasi": ["accuracy"],
    "komunikasi": ["communication", "i2c", "mqtt", "http"],
}

STOPWORDS = {
    "the", "and", "for", "that", "with", "this", "from", "are", "was", "were", "have", "has",
    "can", "also", "into", "their", "which", "more", "than", "such", "when", "used", "using",
    "dan", "yang", "pada", "untuk", "dengan", "dari", "dalam", "adalah", "atau", "sebagai",
    "oleh", "akan", "dapat", "juga", "lebih", "tidak", "saat", "karena", "sehingga", "antara",
    "secara", "hanya", "masih", "sangat", "telah", "yaitu", "serta", "melalui", "terhadap",
}


def norm(s):
    s = unicodedata.normalize("NFKD", s or "")
    s = "".join(c for c in s if not unicodedata.combining(c))
    return re.sub(r"[^a-z0-9]+", " ", s.lower()).strip()


def squash(s):
    return "".join(c for c in unicodedata.normalize("NFKC", s or "").lower() if c.isalnum())


def today_jakarta():
    tz = datetime.timezone(datetime.timedelta(hours=7))
    return datetime.datetime.now(tz).date().isoformat()


def csl_path(repo):
    return repo / "thesis" / "references" / "REFERENCES_REVIEWED.csl.json"


def bank_path(repo):
    return repo / "thesis" / "references" / "citation_bank" / "bank.json"


def format_csl_label(rec):
    fam = [a.get("family") or a.get("literal") or "?" for a in rec.get("author", [])]
    year = ((rec.get("issued") or {}).get("date-parts") or [[""]])[0][0]
    who = fam[0] if len(fam) == 1 else f"{fam[0]} & {fam[1]}" if len(fam) == 2 else f"{fam[0]} et al." if fam else "?"
    return f"{who} ({year})"


# ---------- 1. PDF metadata inspection & journal registration ----------

def parse_author_input(raw):
    """Parse user-entered author string like 'Al-Ezzi, Athil; Ansari, M.' or 'Pratama, Adi'."""
    raw = (raw or "").strip()
    if not raw:
        return [{"family": "Unknown", "given": ""}]
    parts = [p.strip() for p in re.split(r"[;\n]+|\s+and\s+|\s*&\s*", raw) if p.strip()]
    authors = []
    for p in parts:
        if "," in p:
            fam, giv = [x.strip() for x in p.split(",", 1)]
            authors.append({"family": fam, "given": giv})
        else:
            toks = p.split()
            if len(toks) > 1:
                authors.append({"family": toks[-1], "given": " ".join(toks[:-1])})
            else:
                authors.append({"family": toks[0], "given": ""})
    return authors


def make_cite_key(authors, year, title, existing_ids=()):
    first = ""
    if authors:
        first = norm(authors[0].get("family") or authors[0].get("literal") or "ref").replace(" ", "")
    first = first[:14] or "ref"
    yr = re.search(r"\d{4}", str(year or ""))
    yr_s = yr.group(0) if yr else str(datetime.date.today().year)
    words = [w for w in norm(title).split() if len(w) > 3 and w not in STOPWORDS]
    slug = words[0][:12] if words else "paper"
    base = f"{first}{yr_s}{slug}"
    key = base
    n = 2
    existing = set(existing_ids)
    while key in existing:
        key = f"{base}{n}"
        n += 1
    return key


def inspect_pdf_metadata(pdf_bytes, filename="", existing_ids=()):
    """Extract initial Title, Authors, Year, DOI, and suggested key from a PDF file."""
    stem = Path(filename or "jurnal.pdf").stem
    title = ""
    authors_str = ""
    year = ""
    doi = ""
    page_count = 0

    # Heuristic from filename like "Author dkk. (2024) - Title"
    m_fn = re.match(r"^(.+?)\s*\((\d{4})\)\s*[-–]\s*(.+)$", stem)
    if m_fn:
        authors_str = m_fn.group(1).replace("dkk.", "").replace("et al.", "").strip(" ,")
        year = m_fn.group(2)
        title = m_fn.group(3).strip()

    first_text = ""
    if PdfReader is not None and pdf_bytes:
        try:
            reader = PdfReader(io.BytesIO(pdf_bytes))
            page_count = len(reader.pages)
            meta = reader.metadata or {}
            meta_title = str(meta.get("/Title") or "").strip()
            meta_author = str(meta.get("/Author") or "").strip()
            if not title and meta_title and len(meta_title) > 5 and not meta_title.lower().startswith("microsoft word"):
                title = meta_title
            if not authors_str and meta_author:
                authors_str = meta_author
            if page_count > 0:
                first_text = reader.pages[0].extract_text() or ""
        except Exception:
            pass

    if first_text:
        m_doi = re.search(r"\b(10\.\d{4,9}/[-._;()/:A-Za-z0-9]+)", first_text)
        if m_doi:
            doi = m_doi.group(1).rstrip(".,;)")
        if not year:
            years = re.findall(r"\b(19\d{2}|20[0-3]\d)\b", first_text[:1500])
            if years:
                year = years[0]
        if not title:
            lines = [ln.strip() for ln in first_text.splitlines() if len(ln.strip()) > 15]
            if lines:
                title = lines[0][:160]

    if not title:
        title = stem
    if not year:
        year = str(datetime.date.today().year)

    authors = parse_author_input(authors_str or "Penulis")
    key = make_cite_key(authors, year, title, existing_ids)
    return {
        "key": key,
        "title": title,
        "authors": authors_str or "Penulis",
        "year": year,
        "doi": doi,
        "container": "",
        "pages": page_count,
    }


def map_csl_to_pdfs(csl, ref_dir):
    """Map every CSL record id -> relative posix PDF path inside ref_dir."""
    if not ref_dir or not Path(ref_dir).is_dir():
        return {}
    ref_dir = Path(ref_dir)
    pdfs = [p for p in ref_dir.rglob("*.pdf") if "_duplikat" not in p.parts and "_tidak_relevan" not in p.parts]
    pdf_info = [(p, norm(p.stem), p.relative_to(ref_dir).as_posix()) for p in pdfs]

    mapping = {}
    for rec in csl:
        key = rec["id"]
        # Direct stored pdf_path takes highest priority
        stored = rec.get("pdf_path")
        if stored and (ref_dir / stored).is_file():
            mapping[key] = stored
            continue
        title_words = [w for w in norm(rec.get("title", "")).split() if len(w) > 3 and w not in STOPWORDS]
        author_fam = norm((rec.get("author") or [{}])[0].get("family") or (rec.get("author") or [{}])[0].get("literal") or "")
        year = str(((rec.get("issued") or {}).get("date-parts") or [[""]])[0][0])
        best = None
        best_score = 0
        for _, pnorm, rel in pdf_info:
            if year and year not in pnorm:
                continue
            score = 0
            if author_fam and author_fam.split()[0] in pnorm:
                score += 4
            for w in title_words[:10]:
                if w in pnorm:
                    score += 2
            if score > best_score:
                best_score = score
                best = rel
        if best and best_score >= 6:
            mapping[key] = best
    return mapping


def add_journal_pdf(repo, ref_dir, payload):
    """Save uploaded PDF into ref_dir and register a CSL record in REFERENCES_REVIEWED.csl.json."""
    filename = payload.get("filename") or "jurnal.pdf"
    if not filename.lower().endswith(".pdf"):
        return 400, {"message": "File harus berformat .pdf"}
    b64 = payload.get("data") or ""
    try:
        raw = base64.b64decode(b64, validate=True)
    except Exception:
        return 400, {"message": "Data PDF base64 tidak valid."}
    if not raw or not raw.startswith(b"%PDF"):
        return 400, {"message": "Isi file bukan PDF yang valid."}

    target_dir = Path(ref_dir) if ref_dir else (repo / "referensi")
    target_dir.mkdir(parents=True, exist_ok=True)
    safe_stem = re.sub(r'[<>:"/\\|?*]+', "_", Path(filename).stem).strip() or "jurnal"
    target = target_dir / f"{safe_stem}.pdf"
    if target.exists():
        stamp = datetime.datetime.now().strftime("%Y%m%d_%H%M%S")
        target = target_dir / f"{safe_stem}_{stamp}.pdf"
    target.write_bytes(raw)
    rel_pdf = target.relative_to(target_dir).as_posix()

    csl_file = csl_path(repo)
    records = json.loads(csl_file.read_text(encoding="utf-8")) if csl_file.is_file() else []
    existing_ids = {r["id"] for r in records}

    authors = parse_author_input(payload.get("authors") or "Penulis")
    title = (payload.get("title") or safe_stem).strip()
    year_m = re.search(r"\d{4}", str(payload.get("year") or ""))
    year_int = int(year_m.group(0)) if year_m else datetime.date.today().year
    key = re.sub(r"[^a-zA-Z0-9_-]+", "", str(payload.get("key") or "")).strip() or make_cite_key(authors, year_int, title, existing_ids)
    if key in existing_ids:
        key = make_cite_key(authors, year_int, title, existing_ids)

    rec = {
        "id": key,
        "type": "article-journal",
        "title": title,
        "author": authors,
        "issued": {"date-parts": [[year_int]]},
        "pdf_path": rel_pdf,
    }
    if (payload.get("container") or "").strip():
        rec["container-title"] = payload["container"].strip()
    if (payload.get("doi") or "").strip():
        rec["DOI"] = payload["doi"].strip()

    records.append(rec)
    records.sort(key=lambda r: r["id"])
    csl_file.write_text(json.dumps(records, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
    return 201, {
        "key": key,
        "label": format_csl_label(rec),
        "record": rec,
        "pdf": {"root": "referensi", "path": rel_pdf, "page": 1},
    }


# ---------- 2. Automatic citation <-> PDF quote/page matcher ----------

def _strip_typst(s):
    s = re.sub(r"#emph\[([^\]]*)\]", r"\1", s)
    s = re.sub(r"#cite\(<[^>]+>\)", "", s)
    s = re.sub(r"\\([\\#$@<>*_])", r"\1", s)
    return re.sub(r"\s+", " ", s).strip()


def _extract_pdf_sentences(pdf_path):
    if PdfReader is None:
        return []
    reader = PdfReader(str(pdf_path))
    pages = []
    for pno in range(min(len(reader.pages), 30)):
        try:
            raw = reader.pages[pno].extract_text() or ""
        except Exception:
            continue
        raw_sq = squash(raw)
        if len(raw_sq) < 50:
            continue
        cleaned = re.sub(r"\s+", " ", re.sub(r"-\s*\n\s*", "", raw)).strip()
        sents = []
        for s in re.split(r"(?<=[.!?])\s+", cleaned):
            s = s.strip()
            if len(s) < 45 or len(s) > 420:
                continue
            if re.match(r"^\[\d+\]|^\d+\.\s+[A-Z][a-z]+,\s+[A-Z]\.", s):
                continue
            sq = squash(s)
            if len(sq) < 30 or sq[:40] not in raw_sq:
                continue
            toks = {w for w in norm(s).split() if len(w) > 2 and w not in STOPWORDS}
            sents.append((s, toks))
        if sents:
            pages.append((pno + 1, sents))
    return pages


def auto_match_citations(repo, ref_dir):
    """Match cited thesis sentences against journal PDFs and add missing passages to bank.json."""
    if PdfReader is None:
        return 501, {"message": "pypdf belum terpasang. Jalankan `pip install pypdf`."}

    csl = json.loads(csl_path(repo).read_text(encoding="utf-8"))
    csl_by_id = {r["id"]: r for r in csl}
    pdf_map = map_csl_to_pdfs(csl, ref_dir)

    bpath = bank_path(repo)
    bank = json.loads(bpath.read_text(encoding="utf-8")) if bpath.is_file() else {"version": 1, "page_prefix": "hlm.", "sources": {}}
    sources = bank.setdefault("sources", {})

    # Collect cited sentences across all chapters
    by_key = {}
    chapters_dir = repo / "thesis" / "typst" / "chapters"
    for chap in sorted(chapters_dir.glob("bab-*.typ")):
        for lineno, line in enumerate(chap.read_text(encoding="utf-8").splitlines(), 1):
            if "#cite(<" not in line or line.lstrip().startswith("#sumber"):
                continue
            for part in re.split(r"(?<=[.!?])\s+(?=[A-Z0-9#])", line):
                keys = re.findall(r"#cite\(<([^>]+)>\)", part)
                plain = _strip_typst(part)
                if not keys or len(plain) < 25:
                    continue
                for k in dict.fromkeys(keys):
                    by_key.setdefault(k, []).append((chap.name, lineno, plain))

    added = 0
    matched_sources = 0
    unmatched = []
    ref_dir = Path(ref_dir)

    for key, uses in sorted(by_key.items()):
        rec = csl_by_id.get(key)
        if not rec:
            continue
        rel_pdf = pdf_map.get(key)
        if not rel_pdf or not (ref_dir / rel_pdf).is_file():
            unmatched.append(key)
            continue

        existing_src = sources.get(key)
        existing_sentences = {squash(p.get("thesis_sentence", "")) for p in (existing_src or {}).get("passages", []) if p.get("thesis_sentence")}
        existing_quotes = {p.get("quote", "") for p in (existing_src or {}).get("passages", [])}

        # Filter to sentences not yet represented in bank.json
        todo = [u for u in uses[:6] if squash(u[2]) not in existing_sentences]
        if not todo:
            continue

        pages = _extract_pdf_sentences(ref_dir / rel_pdf)
        if not pages:
            unmatched.append(key)
            continue

        label = format_csl_label(rec)
        src_entry = sources.setdefault(key, {"label": label, "library": "IN_REVIEWED_LIBRARY", "passages": []})
        pid_base = re.sub(r"[^a-z0-9]+", "", label.lower())[:16]
        src_added = 0

        for chap_name, lineno, t_sent in todo:
            q_toks = set()
            for w in norm(t_sent).split():
                if len(w) > 2 and w not in STOPWORDS:
                    q_toks.add(w)
                    for en in ID_EN_HINTS.get(w, []):
                        q_toks.update(ew for ew in norm(en).split() if len(ew) > 2)
            q_nums = set(re.findall(r"\b\d+(?:[.,]\d+)?\b", t_sent))

            best = None
            best_score = -1.0
            for pno, sents in pages:
                bias = 0.85 if pno > max(4, int(len(pages) * 0.85)) else 1.0
                for s, s_toks in sents:
                    if s in existing_quotes:
                        continue
                    ov = len(q_toks & s_toks)
                    nh = sum(1 for n in q_nums if n.replace(",", ".") in s.replace(",", ".") and len(n) >= 2)
                    sc = (ov + 2.5 * nh) * bias
                    if sc > best_score:
                        best_score = sc
                        best = (pno, s)
            if not best:
                continue
            pno, quote = best
            existing_quotes.add(quote)
            pid = f"{pid_base}-p{pno}-{len(src_entry['passages']) + 1}"
            src_entry["passages"].append({
                "id": pid,
                "page": str(pno),
                "quote": quote,
                "origin": "read-from-pdf",
                "quote_checked": True,
                "support": "ya",
                "thesis_sentence": t_sent,
                "thesis_location": f"{chap_name} baris {lineno}",
                "added": today_jakarta(),
                "pdf": {"root": "referensi", "path": rel_pdf, "page": pno},
                "paraphrase": None,
            })
            added += 1
            src_added += 1
        if src_added:
            matched_sources += 1

    bank["sources"] = dict(sorted(sources.items()))
    bpath.write_text(json.dumps(bank, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
    return 200, {
        "added_passages": added,
        "matched_sources": matched_sources,
        "total_sources": len(sources),
        "unmatched": unmatched,
    }


# ---------- 3. Thesis Identity (Sampul / Cover Page) ----------

DEFAULT_IDENTITY = {
    "title": "JUDUL SKRIPSI ANDA DI SINI",
    "author": "Farhan",
    "nim": "XXXXXXXXXX",
    "degree": "Gelar Sarjana",
    "program": "PROGRAM STUDI",
    "faculty": "FAKULTAS",
    "university": "NAMA UNIVERSITAS",
    "year": "2026",
    "logo": "",
}


def identity_path(repo):
    return repo / "thesis" / "identity.json"


def read_identity(repo):
    p = identity_path(repo)
    data = dict(DEFAULT_IDENTITY)
    if p.is_file():
        try:
            data.update(json.loads(p.read_text(encoding="utf-8")))
        except json.JSONDecodeError:
            pass
    return data


def _esc_typ(s):
    return str(s or "").replace("\\", "\\\\").replace("#", "\\#").replace("$", "\\$").replace("[", "\\[").replace("]", "\\]").strip()


def write_identity(repo, payload):
    data = read_identity(repo)
    for k in DEFAULT_IDENTITY:
        if k in payload and payload[k] is not None:
            data[k] = str(payload[k]).strip()

    p = identity_path(repo)
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")

    logo_line = f'#image("{data["logo"]}", width: 3cm)\n#v(1fr)\n' if data.get("logo") else ""
    sampul = (
        "#set par(justify: false, first-line-indent: 0cm)\n"
        "#set align(center)\n"
        f'#text(size: 14pt, weight: "bold")[{_esc_typ(data["title"]).upper()}]\n'
        "#v(1fr)\n"
        "Disusun sebagai salah satu syarat untuk memperoleh \\\n"
        f'{_esc_typ(data["degree"])}\n'
        "#v(1fr)\n"
        f"{logo_line}"
        "Oleh: \\\n"
        f'#text(weight: "bold")[{_esc_typ(data["author"])}] \\\n'
        f'NIM: {_esc_typ(data["nim"])}\n'
        "#v(1fr)\n"
        '#text(weight: "bold")[\n'
        f'  {_esc_typ(data["university"]).upper()} \\\n'
        f'  {_esc_typ(data["faculty"]).upper()} \\\n'
        f'  {_esc_typ(data["program"]).upper()} \\\n'
        f'  TAHUN {_esc_typ(data["year"])}\n'
        "]\n"
    )
    sampul_file = repo / "thesis" / "typst" / "front" / "sampul.typ"
    sampul_file.write_text(sampul, encoding="utf-8", newline="\n")

    tpl_file = repo / "thesis" / "typst" / "template.typ"
    if tpl_file.is_file():
        tpl = tpl_file.read_text(encoding="utf-8")
        safe_title = data["title"].replace('"', "'")
        tpl_next = re.sub(r'set document\(title:\s*"[^"]*"\)', f'set document(title: "{safe_title}")', tpl, count=1)
        if tpl_next != tpl:
            tpl_file.write_text(tpl_next, encoding="utf-8", newline="\n")
    return 200, data


# ---------- 4. Word (.docx) Chapter Importer ----------

def _build_cite_lookup(csl):
    lookup = {}
    for rec in csl:
        fam = [a.get("family") or a.get("literal") or "" for a in rec.get("author", [])]
        year = str(((rec.get("issued") or {}).get("date-parts") or [[""]])[0][0])
        if not fam or not year:
            continue
        f0 = norm(fam[0])
        if len(fam) == 1:
            lookup[(f0, year)] = rec["id"]
        elif len(fam) == 2:
            lookup[(f"{f0} {norm(fam[1])}", year)] = rec["id"]
            lookup[(f0, year)] = rec["id"]
        else:
            lookup[(f"{f0} et al", year)] = rec["id"]
            lookup[(f0, year)] = rec["id"]
    return lookup


def _link_docx_citations(text, lookup):
    def repl(m):
        parts = [p.strip() for p in m.group(1).split(";")]
        keys = []
        for p in parts:
            ym = re.search(r"\b((?:19|20)\d{2})\b", p)
            if not ym:
                return m.group(0)
            yr = ym.group(1)
            head = norm(p[:ym.start()].replace("dkk", "et al").replace("&", " "))
            k = lookup.get((head, yr)) or lookup.get((head.split()[0] if head else "", yr))
            if not k:
                return m.group(0)
            keys.append(k)
        return " ".join(f"#cite(<{k}>)" for k in keys)

    return re.sub(r"\(([^()]+?\b(?:19|20)\d{2}[a-z]?)\)", repl, text)


def import_docx_to_chapter(repo, payload):
    """Convert an uploaded .docx file into clean Typst for a target chapter."""
    if py_docx is None:
        return 501, {"message": "python-docx belum terpasang. Jalankan `pip install python-docx`."}
    chapter_rel = (payload.get("chapter") or "").strip().lstrip("/")
    if not re.fullmatch(r"thesis/typst/(chapters/bab-\d+|front/[a-z-]+|back/[a-z-]+)\.typ", chapter_rel):
        return 400, {"message": f"Target bab tidak valid: {chapter_rel}"}
    b64 = payload.get("data") or ""
    try:
        raw = base64.b64decode(b64, validate=True)
        doc = py_docx.Document(io.BytesIO(raw))
    except Exception as exc:
        return 400, {"message": f"File Word (.docx) tidak dapat dibaca: {exc}"}

    csl = json.loads(csl_path(repo).read_text(encoding="utf-8")) if csl_path(repo).is_file() else []
    cite_lookup = _build_cite_lookup(csl)

    # Preserve existing chapter level-1 heading if present
    target_file = repo / chapter_rel
    chapter_heading = "= JUDUL BAB"
    if target_file.is_file():
        m_h1 = re.search(r"^=\s+.+$", target_file.read_text(encoding="utf-8"), re.M)
        if m_h1:
            chapter_heading = m_h1.group(0).strip()

    stem = Path(chapter_rel).stem
    img_dir = repo / "thesis" / "typst" / "figures" / "uploads"
    img_dir.mkdir(parents=True, exist_ok=True)
    stamp = datetime.datetime.now().strftime("%Y%m%d_%H%M%S")
    img_count = 0

    lines = [
        '#import "../template.typ": placeholder, sumber, sumber-perlu',
        "",
        chapter_heading,
        "",
    ]

    for p in doc.paragraphs:
        blips = p._element.xpath(".//*[local-name()='blip']")
        if blips:
            for b in blips:
                rid = b.get(docx_qn("r:embed"))
                rel = doc.part.rels.get(rid)
                if not rel:
                    continue
                ext = Path(rel.target_part.partname).suffix or ".png"
                img_count += 1
                fname = f"{stem}_{stamp}_{img_count:02d}{ext}"
                (img_dir / fname).write_bytes(rel.target_part.blob)
                cap = _esc_typ(p.text.strip()) or f"Gambar impor {img_count}"
                lines.append(f'#figure(image("../figures/uploads/{fname}", width: 78%), caption: [{cap}])')
                lines.append("")
            continue

        txt = p.text.strip()
        if not txt:
            continue
        sname = (p.style.name if p.style else "").lower()
        if "heading 1" in sname:
            lines.append(f"== {_esc_typ(txt)}")
            lines.append("")
            continue
        if "heading 2" in sname:
            lines.append(f"=== {_esc_typ(txt)}")
            lines.append("")
            continue
        if "heading 3" in sname:
            lines.append(f"==== {_esc_typ(txt)}")
            lines.append("")
            continue

        chunks = []
        for r in p.runs:
            rt = r.text
            if not rt:
                continue
            esc = rt.replace("\\", "\\\\")
            for ch in ("#", "$", "@", "<", ">", "*", "_"):
                esc = esc.replace(ch, "\\" + ch)
            if r.italic and rt.strip():
                m = re.match(r"^(\s*)(.*?)(\s*)$", esc, re.S)
                chunks.append(f"{m.group(1)}#emph[{m.group(2)}]{m.group(3)}")
            elif r.bold and rt.strip() and len(txt) >= 75:
                m = re.match(r"^(\s*)(.*?)(\s*)$", esc, re.S)
                chunks.append(f"{m.group(1)}*{m.group(2)}*{m.group(3)}")
            else:
                chunks.append(esc)
        body = "".join(chunks).strip()
        # Short fully-bold paragraph treated as subheading
        is_short_bold = len(txt) < 75 and not txt.endswith(".") and all(r.bold for r in p.runs if r.text.strip()) and any(r.text.strip() for r in p.runs)
        if is_short_bold:
            lines.append(f"== {_esc_typ(txt)}")
        else:
            lines.append(_link_docx_citations(body, cite_lookup))
        lines.append("")

    # Append any Word tables cleanly at the end of the chapter
    for idx, tbl in enumerate(doc.tables, 1):
        rows = [[cell.text.strip().replace("\n", " ") for cell in row.cells] for row in tbl.rows]
        if not rows or not rows[0]:
            continue
        cols = len(rows[0])
        fmt_row = lambda r: ", ".join(f"[{_esc_typ(c)}]" for c in r[:cols])
        lines.append("#figure(")
        lines.append("  table(")
        lines.append(f"    columns: {cols},")
        lines.append(f"    table.header({fmt_row(rows[0])}),")
        for r in rows[1:]:
            lines.append(f"    {fmt_row(r)},")
        lines.append("  ),")
        lines.append(f"  caption: [Tabel Impor {idx}],")
        lines.append(")")
        lines.append("")

    out_text = "\n".join(lines).rstrip() + "\n"
    target_file.write_text(out_text, encoding="utf-8", newline="\n")
    return 200, {
        "chapter": chapter_rel,
        "paragraphs": sum(1 for p in doc.paragraphs if p.text.strip()),
        "images": img_count,
        "tables": len(doc.tables),
    }
