"""The thesis checks. Each rule reads the parsed Typst sources and yields findings.

Every rule names its basis: a verified UNJ rule (G01/G02 with page), EYD V, a working policy
from thesis/guidelines/FORMAT_RESOLUTION_POLICY.md, or a project rule from CLAUDE.md. Where no
written rule exists the finding is a question for Boris, never a silent decision.

A finding is a dict: check, group, kind, file, chapter, startLine, endLine, section, quote,
message, rule, basis, and optionally suggestion, fix {find, with}, question {text, yes_no,
on_yes, on_no}.
"""
import json
import re
from collections import Counter, defaultdict

from typst_text import CITE_MARK_RE, ROOT, match_close, strip_cites

GROUPS = ("format", "citations", "tables", "consistency")
RULES = {}  # check id -> (group, function)


def rule(check_id, group):
    def wrap(fn):
        RULES[check_id] = (group, fn)
        return fn
    return wrap


def finding(check, kind, where, quote, message, rule_text, basis, **extra):
    f = {
        "check": check, "group": RULES[check][0], "kind": kind,
        "file": where.file, "chapter": where.chapter, "startLine": where.start, "endLine": where.end,
        "section": where.section, "quote": quote.strip(), "message": message, "rule": rule_text, "basis": basis,
    }
    f.update({k: v for k, v in extra.items() if v is not None})
    return f


def quote_around(text, start, end, limit=200):
    """The sentence containing text[start:end], cut at citation markers so the Review Desk can find it."""
    left = max(text.rfind(". ", 0, start) + 2 if text.rfind(". ", 0, start) >= 0 else 0,
               max((m.end() for m in CITE_MARK_RE.finditer(text, 0, start)), default=0))
    stops = [p for p in (text.find(". ", end), ) if p >= 0]
    nxt = CITE_MARK_RE.search(text, end)
    if nxt:
        stops.append(nxt.start())
    right = min(stops) + 1 if stops else len(text)
    raw = text[left:right]
    if len(raw) > limit:  # keep a window that always contains the whole match, cut at word ends
        lo, hi = start - left, end - left
        a = max(0, min(lo - limit // 3, len(raw) - limit))
        b = max(a + limit, hi)
        if a:
            sp = raw.find(" ", a, lo)
            a = sp + 1 if sp >= 0 else a
        if b < len(raw):
            sp = raw.rfind(" ", hi, b)
            b = sp if sp >= 0 else b
        raw = raw[a:b]
    return strip_cites(raw.strip())


# ---------------------------------------------------------------------------
# Format (EYD V and UNJ)

FOREIGN_TERMS = [
    "machine learning", "deep learning", "computer vision", "artificial intelligence", "internet of things",
    "e-learning", "smartphone", "real-time", "real time", "user experience", "user interface", "interface",
    "hands-on", "pop-up", "deployment", "dataset", "software", "hardware", "online", "feedback", "framework",
    "website", "educational robotics", "object detection", "bounding box", "firmware", "learning outcomes",
    "sustainable development", "mobile learning", "prototype",
]
EYD_ITALIC = "EYD V: kata dan frasa bahasa asing ditulis dengan huruf miring"


@rule("F01", "format")
def foreign_italic(ctx):
    """Foreign terms in italics (EYD V)."""
    for b in ctx.blocks:
        if b.source.lstrip().startswith(("#sumber", "Sumber:")):
            continue  # a figure's source line: URLs and titles, not running text
        masked = b.source
        for span in re.findall(r"#emph\[[^\]]*\]", masked):
            masked = masked.replace(span, "⟦e⟧")
        text = re.sub(r"\\(.)", r"\1", masked)
        for term in FOREIGN_TERMS:
            for m in re.finditer(r"(?<![\w-])" + re.escape(term) + r"(?![\w-])", text, re.I):
                plain_text = b.text
                pos = plain_text.lower().find(m.group(0).lower())
                if pos < 0:
                    continue
                yield finding("F01", "guideline", b, quote_around(plain_text, pos, pos + len(m.group(0))),
                              f"Istilah asing \"{m.group(0)}\" belum ditulis miring.", EYD_ITALIC, "EYD V",
                              suggestion=f"Tulis sebagai #emph[{m.group(0)}].",
                              fix={"find": m.group(0), "with": f"#emph[{m.group(0)}]"})
                break  # one finding per term per paragraph


SPACING = [
    (re.compile(r"\w (?=[,.;:](?:\s|$))"), "spasi sebelum tanda baca"),
    (re.compile(r"[a-z]{2,}[,;](?=[A-Za-z])"), "spasi setelah koma atau titik koma hilang"),
    (re.compile(r"[a-z]{3,}\.(?=[A-Z][a-z])"), "spasi setelah titik hilang"),
    (re.compile(r"[a-z]{2,}\((?=[A-Z])|\)\("), "spasi sebelum tanda kurung hilang"),
]


@rule("F02", "format")
def spacing(ctx):
    """No space before , . ; : and one space after; space before brackets (EYD V)."""
    for b in ctx.blocks:
        t = strip_cites(b.text)
        for rx, what in SPACING:
            m = rx.search(t)
            if m and not re.search(r"https?://|www\.|et al\.,", t[max(0, m.start() - 20):m.end() + 5]):
                yield finding("F02", "punctuation", b, quote_around(t, m.start(), m.end()),
                              f"Tanda baca tidak rapi ({what}).",
                              "Tanda baca EYD V: tanpa spasi sebelum , . ; : dan satu spasi sesudahnya", "EYD V")


@rule("F03", "format")
def repeated_word(ctx):
    """Accidentally repeated words."""
    for b in ctx.blocks:
        t = strip_cites(b.text)
        for m in re.finditer(r"\b([A-Za-z]{2,})\s+\1\b", t, re.I):
            yield finding("F03", "typo", b, quote_around(t, m.start(), m.end()),
                          f"Kata \"{m.group(1)}\" terulang.", "Kata tidak boleh terulang tanpa sengaja", "Penyuntingan",
                          fix={"find": m.group(0), "with": m.group(1)})


@rule("F04", "format")
def percent_space(ctx):
    """82%, not 82 % (EYD V)."""
    for b in ctx.blocks:
        t = strip_cites(b.text)
        for m in re.finditer(r"\d \%", t):
            yield finding("F04", "punctuation", b, quote_around(t, m.start(), m.end()),
                          "Ada spasi antara angka dan tanda persen.", "EYD V: tulis 82%, bukan 82 %", "EYD V",
                          fix={"find": m.group(0), "with": m.group(0).replace(" ", "")})


@rule("F05", "format")
def decimal_point(ctx):
    """Decimals use a comma (EYD V); asked as a question because 1.2 may be a version."""
    for b in ctx.blocks:
        t = strip_cites(b.text)
        for m in re.finditer(r"(?<![\w.,])(\d+)\.(\d+)(?![.\d])", t):
            before = t[max(0, m.start() - 12):m.start()].lower()
            if re.search(r"(tabel|gambar|bab|versi|v|rumus|persamaan|lampiran|nomor|no\.|pasal|ayat)\s*$", before):
                continue
            yield finding("F05", "punctuation", b, quote_around(t, m.start(), m.end()),
                          f"\"{m.group(0)}\" memakai titik desimal.", "EYD V: desimal dalam bahasa Indonesia memakai koma (3,5)", "EYD V",
                          question={"text": f"Apakah \"{m.group(0)}\" bilangan desimal (sehingga menjadi {m.group(1)},{m.group(2)})?",
                                    "yes_no": True,
                                    "on_yes": {"action": "replace", "find": m.group(0), "with": f"{m.group(1)},{m.group(2)}"},
                                    "on_no": {"action": "dismiss"}})


@rule("F06", "format")
def manual_reference(ctx):
    """Gambar/Tabel numbers come from labels, not typed by hand (FC06)."""
    for b in ctx.blocks:
        t = strip_cites(b.text)
        for m in re.finditer(r"\b(Gambar|Tabel)\s+(\d+\.\d+)", t):
            yield finding("F06", "guideline", b, quote_around(t, m.start(), m.end()),
                          f"\"{m.group(0)}\" diketik manual, sehingga akan salah saat penomoran berubah.",
                          "Kebijakan kerja FC06: keterangan dan rujukan silang asli, penomoran bab.urutan",
                          "FORMAT_RESOLUTION_POLICY.md FC06",
                          suggestion="Beri gambar atau tabel label seperti <gbr-…> dan tulis @gbr-… di sini.")


# ---------------------------------------------------------------------------
# Citations

def _library():
    path = ROOT / "thesis" / "references" / "REFERENCES_REVIEWED.csl.json"
    out = []
    for r in json.loads(path.read_text(encoding="utf-8")):
        fams = [a.get("family") or a.get("literal") or "" for a in r.get("author", [])]
        year = str(((r.get("issued") or {}).get("date-parts") or [[None]])[0][0] or "")
        out.append({"id": r["id"], "families": fams, "year": year, "doi": (r.get("DOI") or "").lower(),
                    "title": r.get("title") or ""})
    return out


NONE_IN_LIBRARY = {"action": "write", "instruction": "Replace the plain-text citation with [CITATION NEEDED: <the claim>] and log it in references/CLAIM_SUPPORT_AUDIT.md."}
PLAIN_CITE = re.compile(
    r"\((?P<a>[A-Z][\w'\-]+)(?P<etal> et al\.| dkk\.?| (?:&|dan) [A-Z][\w'\-]+)?,? (?P<y>(?:19|20)\d{2})[a-z]?\)"
    r"|(?P<na>[A-Z][\w'\-]+)(?P<netal> et al\.| dkk\.?| (?:&|dan) [A-Z][\w'\-]+)? \((?P<ny>(?:19|20)\d{2})[a-z]?\)")


def match_library(lib, author, year, etal):
    hits = [r for r in lib if r["year"] == year and r["families"] and r["families"][0].lower() == author.lower()]
    if etal and etal.strip() not in ("et al.", "dkk", "dkk."):
        second = etal.split()[-1].lower()
        hits = [r for r in hits if len(r["families"]) > 1 and r["families"][1].lower() == second]
    return hits


@rule("C01", "citations")
def plain_text_citation(ctx):
    """Citations are #cite() calls that resolve in the reviewed library."""
    lib = ctx.library
    for b in ctx.blocks:
        t = strip_cites(b.text)
        for m in PLAIN_CITE.finditer(t):
            author, year, etal = (m.group("a"), m.group("y"), m.group("etal")) if m.group("a") else \
                (m.group("na"), m.group("ny"), m.group("netal"))
            hits = match_library(lib, author, year, etal)
            q = quote_around(t, m.start(), m.end())
            base = dict(rule_text="Sitasi berupa #cite(<id>) yang terhubung ke 71 rujukan yang sudah ditinjau",
                        basis="Aturan sitasi CLAUDE.md 1-2")
            narrative = bool(m.group("na"))
            cite = lambda i: f"#cite(<{i}>, form: \"prose\")" if narrative else f"#cite(<{i}>)"  # noqa: E731
            dois = {h["doi"] for h in hits}
            used = [h for h in hits if h["id"] in ctx.cited]
            if len(hits) == 1:
                yield finding("C01", "citation", b, q, f"\"{m.group(0)}\" diketik sebagai teks biasa, sehingga tidak terhubung ke DAFTAR PUSTAKA.",
                              base["rule_text"], base["basis"], suggestion=f"Ganti dengan {cite(hits[0]['id'])}.",
                              fix={"find": m.group(0), "with": cite(hits[0]["id"])})
            elif hits and len(dois) == 1 and "" not in dois:
                # one work recorded twice (a known duplicate DOI group, left unmerged per CLAUDE.md): any record is
                # that work; use the one the thesis already cites, else the first
                pick = (used or hits)[0]
                yield finding("C01", "question", b, q,
                              f"\"{m.group(0)}\" diketik sebagai teks biasa. Cocok dengan satu karya, \"{hits[0]['title'][:90]}\" (DOI {hits[0]['doi']}), "
                              f"yang tercatat dua kali di pustaka; duplikat tidak digabung sampai Anda memutuskan.",
                              base["rule_text"], base["basis"],
                              question={"text": f"Apakah kalimat ini mengutip \"{hits[0]['title'][:90]}\"? Jika ya, Claude menautkannya dengan #cite().", "yes_no": True,
                                        "on_yes": {"action": "replace", "find": m.group(0), "with": cite(pick["id"])},
                                        "on_no": {"action": "ask", "follow_up": "Sumber mana yang seharusnya dikutip kalimat ini?"}})
            elif hits:
                options = "; ".join(f"({k + 1}) {h['title'][:90]}" for k, h in enumerate(hits))
                yield finding("C01", "question", b, q,
                              f"\"{m.group(0)}\" diketik sebagai teks biasa dan cocok dengan {len(hits)} rujukan di pustaka: {options}.",
                              base["rule_text"], base["basis"],
                              question={"text": f"Mana yang dikutip kalimat ini? {options}. Jawab dengan nomornya (1, 2, …), atau 'tidak ada' jika tidak satu pun.",
                                        "yes_no": False, "options": [h["id"] for h in hits], "on_none": NONE_IN_LIBRARY})
            else:
                yield finding("C01", "citation", b, q, f"\"{m.group(0)}\" diketik sebagai teks biasa dan tidak ada di pustaka yang sudah ditinjau.",
                              base["rule_text"], base["basis"],
                              question={"text": f"Sumber mana yang dimaksud \"{m.group(0)}\"? Tulis judul atau DOI-nya. Jika tidak ada di pustaka Anda, jawab 'tidak ada' dan kalimat ini diberi [CITATION NEEDED].",
                                        "yes_no": False, "on_none": NONE_IN_LIBRARY})


@rule("C02", "citations")
def citation_needed(ctx):
    """Open [CITATION NEEDED] placeholders."""
    for b in ctx.blocks:
        t = strip_cites(b.text)
        for m in re.finditer(r"\[CITATION NEEDED[^\]]*\]", t):
            yield finding("C02", "citation", b, quote_around(t, m.start(), m.end()),
                          "Pernyataan ini masih menunggu sumber yang terverifikasi.",
                          "Jangan mengarang rujukan; selesaikan dengan sumber terverifikasi atau tulis ulang pernyataannya",
                          "Aturan sitasi 1 di CLAUDE.md")


PAGE_IN_CITE = re.compile(r"#cite\(<[^>]+>[^)]*supplement:\s*\[(?:hlm|hal|p)\.?[^\]]*\]\)|\b\d{4}[a-z]?,\s*(?:hlm|hal)\.\s*[\d\w–-]+")


@rule("C03", "citations")
def page_in_citation(ctx):
    """In-text citations are surname and year only, without a page (G01 p. 60, U46)."""
    for b in ctx.blocks:
        for m in PAGE_IN_CITE.finditer(b.source):
            t = b.text
            hit = re.search(r"(?:hlm|hal|p)\.\s*[^\])]*", m.group(0))
            needle = hit.group(0).strip() if hit else m.group(0)
            pos = max(t.find(needle), 0)
            yield finding("C03", "citation", b, quote_around(t, pos, pos + len(needle)),
                          "Sitasi dalam teks mencantumkan nomor halaman.",
                          "Sitasi dalam teks hanya nama akhir pengarang dan tahun, tanpa halaman (misalnya: Gravemeijer, 2004)",
                          "G01 hlm. 60 / PDF68, Bab V (sistem Nama-Tahun); U46")


# ---------------------------------------------------------------------------
# Tables

TEXT_WIDTH_CM = 21 - 4 - 3  # A4 minus G01 left and right margins
SMALL_WORDS = {"dan", "di", "ke", "dari", "yang", "untuk", "pada", "dengan", "atau", "dalam", "terhadap",
               "oleh", "sebagai", "serta", "bagi", "antara", "per", "the", "of", "and", "in", "on", "for", "a", "an"}


def table_call(src):
    i = re.search(r"(^|[^\w.])table\(", src)
    if not i:
        return ""
    start = i.end() - 1
    return src[start: match_close(src, start, "(", ")")]


def title_case_problems(caption):
    words = re.findall(r"[A-Za-z][\w\-]*", caption)
    bad = [w for k, w in enumerate(words) if w[0].islower() and (k == 0 or w.lower() not in SMALL_WORDS)]
    return bad


@rule("T01", "tables")
def table_label(ctx):
    """Every table has a label."""
    for f in ctx.tables:
        if not f.label:
            yield finding("T01", "guideline", f, f.caption, f"Tabel \"{f.caption}\" belum punya label, sehingga teks tidak bisa merujuknya dengan nomor.",
                          "Setiap tabel diperkenalkan dalam teks dengan nomornya (kebijakan kerja FC06)",
                          "FORMAT_RESOLUTION_POLICY.md FC06", suggestion="Tambahkan label seperti <tbl-…> setelah tabel dan rujuk dengan @tbl-… pada paragraf sebelum tabel.")


@rule("T02", "tables")
def table_referenced(ctx):
    """Every table is referred to in the text before it appears."""
    for f in ctx.tables:
        if not f.label:
            continue
        text = ctx.source[f.file]
        before = "\n".join(text.split("\n")[: f.start - 1])
        if "@" + f.label not in before:
            anywhere = "@" + f.label in text
            yield finding("T02", "guideline", f, f.caption,
                          f"Tabel \"{f.caption}\" {'baru dirujuk setelah tabel muncul' if anywhere else 'tidak pernah dirujuk dalam teks'}.",
                          "Tabel diperkenalkan dalam teks sebelum muncul", "FORMAT_RESOLUTION_POLICY.md FC06")


@rule("T03", "tables")
def table_header(ctx):
    """Header rows are marked so they repeat on a new page."""
    for f in ctx.tables:
        if "table.header(" not in f.source:
            yield finding("T03", "guideline", f, f.caption,
                          f"Tabel \"{f.caption}\" belum menandai baris judul kolom, sehingga judul tidak diulang saat tabel pindah halaman.",
                          "Baris judul kolom ditandai dengan table.header agar diulang di tiap halaman (templat: tabel yang dapat terpotong)",
                          "thesis/typst/template.typ", suggestion="Bungkus baris pertama dengan table.header(...).")


@rule("T04", "tables")
def table_source_line(ctx):
    """A table's source sits directly under it as one 'Sumber:' line (asked, no UNJ rule located)."""
    for f in ctx.tables:
        nb = f.next_block
        if not nb or nb.start > f.end + 2:
            continue
        t = strip_cites(nb.text).strip()
        loose_cite = PLAIN_CITE.fullmatch(t) or (CITE_MARK_RE.fullmatch(nb.text.strip()) is not None)
        if loose_cite:
            yield finding("T04", "question", nb, t or nb.text,
                          f"Sumber Tabel \"{f.caption}\" berupa paragraf lepas di bawah tabel.",
                          "Baris sumber tabel tepat di bawah tabel, spasi tunggal, dalam satu bentuk yang konsisten",
                          "Konvensi kerja; belum ditemukan aturan eksplisit G01/G02, lihat UNRESOLVED_FORMAT_CONFLICTS.md",
                          question={"text": "Apakah tabel ini diambil atau diadaptasi dari sumber tersebut? Jika ya, Claude mengubah baris itu menjadi 'Sumber: …' tepat di bawah tabel, dengan gaya yang sama untuk semua tabel.",
                                    "yes_no": True,
                                    "on_yes": {"action": "write", "instruction": "Move the citation into a 'Sumber:' line directly under the table, as a real #cite() from the reviewed library. If the source is not in the library, write [CITATION NEEDED] instead."},
                                    "on_no": {"action": "ask", "follow_up": "Kalau begitu, pernyataan mana yang didukung sitasi ini?"}})


@rule("T05", "tables")
def table_columns(ctx):
    """No near-zero columns; the table fits the 14 cm text width (G01 margins)."""
    for f in ctx.tables:
        call = table_call(f.source)
        m = re.search(r"columns:\s*\(([^)]*)\)", call)
        if not m:
            continue
        cols = [c.strip() for c in m.group(1).split(",") if c.strip()]
        tiny = [c for c in cols if c.endswith("fr") and float(c[:-2] or 1) < 0.02]
        fixed = sum(float(c[:-2]) for c in cols if c.endswith("cm"))
        if tiny:
            yield finding("T05", "guideline", f, f.caption,
                          f"Tabel \"{f.caption}\" punya {len(tiny)} kolom hampir nol lebarnya ({', '.join(tiny)}), sisa sel gabungan dari Word.",
                          "Kolom punya lebar yang layak dan tabel muat dalam lebar teks 14 cm", "Margin G01 hlm. 58",
                          suggestion="Hapus kolom kosong dan sel colspan-nya.")
        if fixed > TEXT_WIDTH_CM:
            yield finding("T05", "guideline", f, f.caption,
                          f"Tabel \"{f.caption}\" selebar {fixed:.1f} cm, lebih lebar daripada area teks {TEXT_WIDTH_CM} cm.",
                          "Tabel muat di dalam margin", "Margin G01 hlm. 58 (4 cm kiri, 3 cm kanan)")


@rule("T06", "tables")
def table_caption_style(ctx):
    """Captions use one style: Title Case, no full stop."""
    for f in ctx.tables:
        bad = title_case_problems(f.caption)
        if bad or f.caption.rstrip().endswith("."):
            what = f"kata berhuruf kecil {', '.join(bad)}" if bad else "titik di akhir"
            yield finding("T06", "punctuation", f, f.caption, f"Keterangan \"{f.caption}\" memiliki {what}; keterangan tabel lain memakai Title Case tanpa titik.",
                          "Keterangan memakai satu gaya yang konsisten", "Konsisten dengan keterangan yang sudah ada")


@rule("T07", "tables")
def table_vertical_rules(ctx):
    """No vertical lines in tables (G01 p.59 IV.F)."""
    for f in ctx.tables:
        call = table_call(f.source)
        if re.search(r"stroke\s*:", call) or re.search(r"table\.vline\(", call):
            yield finding("T07", "guideline", f, f.caption, f"Tabel \"{f.caption}\" menimpa garis tabel bawaan templat.",
                          "Tabel tanpa garis vertikal", "G01 hlm. 59 / PDF67, IV.F",
                          suggestion="Hapus stroke atau vline agar garis horizontal bawaan templat berlaku.")


# ---------------------------------------------------------------------------
# Consistency

def _occurrences(ctx):
    """Surface forms of italic terms across the thesis: key -> Counter(form) and first block per form."""
    forms, where = defaultdict(Counter), {}
    for b in ctx.blocks:
        for span in b.emph_spans:
            s = span.strip()
            if not s or len(s) > 40:
                continue
            key = re.sub(r"[\s\-]+", "", s.lower())
            forms[key][s] += 1
            where.setdefault((key, s), b)
    return forms, where


@rule("K01", "consistency")
def term_variants(ctx):
    """One spelling per term across the thesis."""
    forms, where = _occurrences(ctx)
    for key, counter in forms.items():
        if len(counter) < 2:
            continue
        main, _ = counter.most_common(1)[0]
        for form, n in counter.items():
            if form == main or form.lower() == main.lower() and form[0].isupper() and form[1:] == main[1:]:
                continue
            b = where[(key, form)]
            pos = b.text.find(form)
            yield finding("K01", "typo", b, quote_around(b.text, max(pos, 0), max(pos, 0) + len(form)),
                          f"\"{form}\" ({n}×) ditulis berbeda dari \"{main}\" ({counter[main]}×) di bagian lain.",
                          "Satu ejaan untuk satu istilah di seluruh skripsi", "Konsistensi",
                          question={"text": f"Pakai \"{main}\" di semua tempat?", "yes_no": True,
                                    "on_yes": {"action": "replace", "find": form, "with": main},
                                    "on_no": {"action": "dismiss"}})


ACRONYM = re.compile(r"(?<![\w\-])([A-Z][A-Z0-9]{1,6})(s?)(?![\w\-])")
ROMAN = re.compile(r"^(I{1,3}|IV|V|VI{0,3}|IX|X)$")
ACRONYM_OK = {"UNJ", "FMIPA"}  # written out on the title page


def _defined_here(t, m):
    """True if this occurrence is a definition: '(ABBR)', '/ABBR)' or 'ABBR (full form)'."""
    before, after = t[max(0, m.start() - 1):m.start()], t[m.end():m.end() + 2]
    return (before in ("(", "/") and after[:1] == ")") or after == " ("


@rule("K02", "consistency")
def acronym_defined(ctx):
    """Abbreviations are written out in full at first use (EYD V)."""
    seen = set(ACRONYM_OK)
    for b in ctx.blocks:
        t = strip_cites(b.text)
        quoted = [(q.start(), q.end()) for q in re.finditer(r"[“\"][^”\"]*[”\"]", t)]
        for m in ACRONYM.finditer(t):
            a = m.group(1)
            if a in seen or ROMAN.match(a) or re.search(r"\d", a) or any(s <= m.start() < e for s, e in quoted):
                continue
            seen.add(a)
            if _defined_here(t, m):
                continue
            where = ("baru dijelaskan di akhir paragraf yang sama" if re.search(r"[(/]" + re.escape(a) + r"s?\)", t[m.end():])
                     else "dipakai sebelum ditulis lengkap")
            yield finding("K02", "unclear", b, quote_around(t, m.start(), m.end()), f"Singkatan \"{a}\" {where}.",
                          "Tulis singkatan secara lengkap pada pemakaian pertama, dengan bentuk singkat dalam tanda kurung",
                          "EYD V (singkatan dan akronim)",
                          suggestion=f"Tulis istilah lengkapnya diikuti ({a}) pada pemakaian pertama ini.")


@rule("K03", "consistency")
def simulated_values(ctx):
    """89%/88% are simulated ML/Robot examples and must say so (CLAUDE.md)."""
    for b in ctx.blocks:
        t = strip_cites(b.text)
        for m in re.finditer(r"\b(89|88)\s?%", t):
            if re.search(r"simulasi|simulated|contoh perhitungan|dummy", t, re.I):
                continue
            yield finding("K03", "rewrite", b, quote_around(t, m.start(), m.end()),
                          f"{m.group(0)} sama dengan contoh simulasi ML/Robot, tetapi paragraf ini tidak menyebutnya simulasi.",
                          "ML 89% dan Robot 88% adalah contoh simulasi, bukan hasil ahli", "Aturan data 3 di CLAUDE.md")


OUT_OF_SCOPE = re.compile(r"\b(Aiken|CVI|N-?gain|Cronbach|reliabilitas|uji[ -]t|efektivitas|kepraktisan)\b", re.I)


@rule("K04", "consistency")
def out_of_scope(ctx):
    """No reliability, Aiken V/CVI, N-gain, practicality or effectiveness (scope decision)."""
    for b in ctx.blocks:
        t = strip_cites(b.text)
        m = OUT_OF_SCOPE.search(t)
        if m and not re.search(r"\b(tidak|bukan|tanpa)\b(\W+\w+){0,5}\W*$", t[:m.start()], re.I):
            yield finding("K04", "question", b, quote_around(t, m.start(), m.end()),
                          f"\"{m.group(0)}\" berada di luar lingkup yang sudah dipastikan (validitas ahli dengan metode persentase, ditambah uji coba mahasiswa terbatas).",
                          "Tanpa analisis reliabilitas, Aiken V/CVI, N-gain, kepraktisan atau efektivitas",
                          "SCOPE_DECISION_2026-11-10.md; instruksi proyek",
                          question={"text": "Apakah kalimat ini dibiarkan apa adanya (misalnya karena hanya menjelaskan penelitian lain)?", "yes_no": True,
                                    "on_yes": {"action": "dismiss"},
                                    "on_no": {"action": "write", "instruction": "Remove or rewrite the out-of-scope part using only the text already there."}})


ARCH = re.compile(r"\b(MQTT|ESP32[- ]?CAM)\b", re.I)


@rule("K05", "consistency")
def architecture(ctx):
    """ELIOS is MaixCAM2 with a WebSocket server, not MQTT or ESP32-CAM."""
    for b in ctx.blocks:
        t = strip_cites(b.text)
        m = ARCH.search(t)
        if m:
            yield finding("K05", "question", b, quote_around(t, m.start(), m.end()),
                          f"\"{m.group(0)}\" tidak sesuai dengan arsitektur ELIOS (MaixCAM2 dengan server WebSocket).",
                          "Arsitektur: MaixCAM2 dengan server WebSocket, bukan MQTT atau ESP32-CAM", "Instruksi proyek",
                          question={"text": "Apakah kalimat ini menjelaskan ELIOS sendiri (bukan sistem lain)?", "yes_no": True,
                                    "on_yes": {"action": "write", "instruction": "Correct it to MaixCAM2 / WebSocket using only facts already stated in the thesis."},
                                    "on_no": {"action": "dismiss"}})


# Cross-chapter consistency: an edit in one place that no longer agrees with another place.
# Every proposed fix reuses words already in the thesis or arithmetic on its own numbers.

NUMBER_WORDS = {"satu": 1, "dua": 2, "tiga": 3, "empat": 4, "lima": 5, "enam": 6, "tujuh": 7, "delapan": 8,
                "sembilan": 9, "sepuluh": 10, "sebelas": 11, "dua belas": 12}
NUMBER_RX = r"(?:\d{1,3}|dua belas|" + "|".join(w for w in NUMBER_WORDS if " " not in w) + ")"
COUNTED = ("ahli", "validator", "pakar", "butir", "indikator", "kriteria", "responden", "komponen",
           "rumusan masalah", "tujuan khusus", "kategori", "dimensi")  # tahap/langkah/fase are model-specific (ADDIE, Kolb), left out


def _as_int(w):
    return int(w) if w.isdigit() else NUMBER_WORDS[w.lower()]


@rule("K06", "consistency")
def score_percent(ctx):
    """A score and its percentage agree: a/b is c% (arithmetic on the thesis's own numbers)."""
    for b in ctx.blocks:
        t = strip_cites(b.text)
        for m in re.finditer(r"(\d+(?:[.,]\d+)?)\s*(?:/|dari)\s*(\d+(?:[.,]\d+)?)(?P<mid>[^%\n]{0,40}?)(?P<p>\d+(?:[.,]\d+)?)\s?%", t):
            a, mx, pct = (float(m.group(i).replace(",", ".")) for i in (1, 2, "p"))
            if not mx or mx < a or re.search(r"[.!?]\s", m.group("mid")):
                continue
            calc = a / mx * 100
            if abs(calc - pct) < 0.5:
                continue
            good = f"{round(calc):d}" if abs(calc - round(calc)) < 0.05 else f"{calc:.1f}".replace(".", ",")
            yield finding("K06", "question", b, quote_around(t, m.start(), m.end()),
                          f"Skor {m.group(1)}/{m.group(2)} sama dengan {good}%, tetapi teks menulis {m.group('p')}%.",
                          "Skor dan persentasenya harus cocok (perhitungan dari angka skripsi sendiri)", "Aturan data 7 di CLAUDE.md",
                          question={"text": f"Apakah skor {m.group(1)}/{m.group(2)} benar, sehingga persentasenya diganti menjadi {good}%?",
                                    "yes_no": True,
                                    "on_yes": {"action": "replace", "find": m.group(0), "with": m.group(0)[:m.start("p") - m.start()] + good + m.group(0)[m.end("p") - m.start():]},
                                    "on_no": {"action": "ask", "follow_up": "Skor atau persentase mana yang benar? Tulis angka yang benar."}})


@rule("K07", "consistency")
def count_mismatch(ctx):
    """The same counted thing is given different numbers in different places."""
    found = defaultdict(lambda: defaultdict(list))  # noun -> number -> [(block, match)]
    for b in ctx.blocks:
        t = strip_cites(b.text)
        for m in re.finditer(r"\b(" + NUMBER_RX + r")\s+(?:orang\s+|buah\s+)?(" + "|".join(COUNTED) + r")\b", t, re.I):
            found[m.group(2).lower()][_as_int(m.group(1))].append((b, t, m))
    for noun, by_number in found.items():
        if len(by_number) < 2:
            continue
        main = max(by_number, key=lambda n: (len(by_number[n]), -n))
        main_text = by_number[main][0][2].group(1)
        for number, hits in by_number.items():
            if number == main:
                continue
            b, t, m = hits[0]
            yield finding("K07", "question", b, quote_around(t, m.start(), m.end()),
                          f"\"{m.group(0)}\" berbeda dari \"{main_text} {noun}\" yang dipakai {len(by_number[main])}× di bagian lain.",
                          "Jumlah yang sama harus ditulis sama di seluruh skripsi", "Konsistensi; aturan data 7 di CLAUDE.md",
                          question={"text": f"Apakah jumlah yang benar adalah {main_text} {noun} (bukan {m.group(1)})?", "yes_no": True,
                                    "on_yes": {"action": "replace", "find": m.group(0), "with": m.group(0).replace(m.group(1), main_text, 1)},
                                    "on_no": {"action": "dismiss"}})


STOP_INITIALS = {"dan", "of", "and", "for", "the", "untuk", "yang", "di", "pada", "with", "in"}


def _expansion(words, abbr):
    """The shortest run of words before '(ABBR)' whose initials spell ABBR; None if there is none."""
    for n in range(len(abbr), len(abbr) + 4):
        run = words[-n:]
        if len(run) < n:
            break
        initials = "".join(w[0].upper() for w in run if w.lower() not in STOP_INITIALS)
        if initials == abbr and run[0].lower() not in STOP_INITIALS:
            return " ".join(run)
    return None


@rule("K08", "consistency")
def abbreviation_expansions(ctx):
    """One abbreviation always stands for the same full term."""
    seen = defaultdict(lambda: defaultdict(list))  # abbr -> expansion(lower) -> [(block, text, match, expansion)]
    for b in ctx.blocks:
        t = strip_cites(b.text)
        for m in re.finditer(r"\((?:[a-z\s]*)?([A-Z][A-Za-z0-9]{1,6})\)", t):
            words = re.findall(r"[\w\-]+", t[:m.start()])
            exp = _expansion(words, m.group(1))
            if exp:
                key = re.sub(r"s\b", "", re.sub(r"[\s\-]+", " ", exp.lower()))  # plural and hyphen variants are one term
                seen[m.group(1)][key].append((b, t, m, exp))
    for abbr, forms in seen.items():
        if len(forms) < 2:
            continue
        main = max(forms, key=lambda k: (len(forms[k]), k))
        for key, hits in forms.items():
            if key == main:
                continue
            b, t, m, exp = hits[0]
            good = forms[main][0][3]
            yield finding("K08", "question", b, quote_around(t, m.start(), m.end()),
                          f"Singkatan {abbr} di sini berarti \"{exp}\", tetapi di bagian lain berarti \"{good}\".",
                          "Satu singkatan hanya mewakili satu istilah lengkap", "EYD V (singkatan dan akronim); konsistensi",
                          question={"text": f"Apakah {abbr} seharusnya ditulis \"{good}\" di sini?", "yes_no": True,
                                    "on_yes": {"action": "replace", "find": exp, "with": good},
                                    "on_no": {"action": "dismiss"}})


# ---------------------------------------------------------------------------

class Context:
    def __init__(self, parsed, library):
        self.blocks = [b for blocks, _ in parsed.values() for b in blocks]
        self.figures = [f for _, figs in parsed.values() for f in figs]
        self.tables = [f for f in self.figures if f.kind == "table"]
        self.source = {rel: (ROOT / rel).read_text(encoding="utf-8") for rel in parsed}
        self.library = library
        self.cited = {k for src in self.source.values() for k in re.findall(r"cite\(\s*<([^>\s]+)>", src)}


def run(parsed, groups=GROUPS, library=None):
    ctx = Context(parsed, library if library is not None else _library())
    out = []
    for check_id, (group, fn) in RULES.items():
        if group in groups:
            out.extend(fn(ctx))
    return out

