"""Verify the Typst thesis: bibliography build, chapter lock, citation keys, clean compile, structure.

Usage:
  python thesis/typst/verify.py            full verification (writes build/thesis.pdf)
  python thesis/typst/verify.py bib        regenerate build/references.bib only
  python thesis/typst/verify.py pdf        regenerate the bibliography and compile only
  python thesis/typst/verify.py selftest   prove the citation check catches a bad key
  python thesis/typst/verify.py sample     compile the DUMMY one-page sample with one verified citation
"""
import hashlib
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

import typst

TYPST_DIR = Path(__file__).resolve().parent
ROOT = TYPST_DIR.parents[1]
MAIN = TYPST_DIR / "main.typ"
LOCK = TYPST_DIR / "structure.lock.json"
BUILD = ROOT / "build"
PDF = BUILD / "thesis.pdf"

FONT_FAMILIES = {"times new roman", "liberation serif", "tex gyre termes"}

COMMENT_BLOCK = re.compile(r"/\*.*?\*/", re.DOTALL)
COMMENT_LINE = re.compile(r"(?<!:)//.*$", re.MULTILINE)
RAW = re.compile(r"```.*?```|`[^`\n]*`", re.DOTALL)
CITE_CALL = re.compile(r"cite\(\s*<([^>\s]+)>")
LABEL = re.compile(r"<([\w\-:.]+)>")
REF = re.compile(r"(?<![\w@])@([\w\-:.]*[\w\-])")
NAME_FIELD = re.compile(r"^(  (?:author|editor) = \{)(.*?)\},$", re.MULTILINE | re.DOTALL)
BIB_KEY = re.compile(r"^@\w+\{([^,\s]+),", re.MULTILINE)


class Report:
    def __init__(self):
        self.failed = False

    def ok(self, name, detail):
        print(f"[PASS] {name}: {detail}")

    def fail(self, name, detail):
        self.failed = True
        print(f"[FAIL] {name}: {detail}")

    def note(self, name, detail):
        print(f"[NOTE] {name}: {detail}")


def load_lock():
    return json.loads(LOCK.read_text(encoding="utf-8"))


def bib_path(lock):
    return (TYPST_DIR / lock["bibliography"]).resolve()


def literal_names(record):
    """Mendeley stores organisations and unsplit names as a family name with no given name and
    parse-names false; mark them literal so they are printed whole ("Electro-Craft Corporation")."""
    record = dict(record)
    for role in ("author", "editor"):
        if role in record:
            record[role] = [{"literal": n["family"]} if not n.get("given") and "family" in n
                            and n.get("parse-names") is False and " " in n["family"] else n
                            for n in record[role]]
    return record


def build_bib(lock, report):
    source = ROOT / lock["bibliography_source"]
    records = json.loads(source.read_text(encoding="utf-8"))
    ids = [r["id"] for r in records]
    duplicates = sorted({i for i in ids if ids.count(i) > 1})
    if duplicates:
        report.fail("bibliography", f"duplicate CSL ids in {source.name}: {duplicates}")
        return set()
    if not shutil.which("pandoc"):
        report.fail("bibliography", "pandoc not found on PATH (macOS: brew install pandoc)")
        return set()
    target = bib_path(lock)
    target.parent.mkdir(parents=True, exist_ok=True)
    staged = target.with_suffix(".csl.json")
    staged.write_text(json.dumps([literal_names(r) for r in records], ensure_ascii=False), encoding="utf-8")
    subprocess.run(["pandoc", "-f", "csljson", "-t", "biblatex", str(staged), "-o", str(target)], check=True)
    literals = {n["literal"] for r in json.loads(staged.read_text(encoding="utf-8"))
                for role in ("author", "editor") for n in r.get(role, []) if "literal" in n}
    bib = target.read_text(encoding="utf-8")

    def protect(match):
        names = [" ".join(n.split()) for n in re.split(r"\s+and\s+", match.group(2))]
        return match.group(1) + " and ".join("{" + n + "}" if n in literals else n for n in names) + "},"

    bib = NAME_FIELD.sub(protect, bib)
    target.write_text(bib, encoding="utf-8")
    keys = set(BIB_KEY.findall(target.read_text(encoding="utf-8")))
    if keys != set(ids):
        report.fail("bibliography", f"{len(set(ids) ^ keys)} ids differ between {source.name} and generated .bib")
    else:
        report.ok("bibliography", f"{len(keys)} records from {source.relative_to(ROOT)} -> {target.relative_to(ROOT)}")
    return keys


def check_lock_files(lock, report):
    entries = lock["unnumbered"] + lock["front_matter"] + lock["chapters"] + lock["back_matter"]
    missing = [e["file"] for e in entries if "file" in e and not (TYPST_DIR / e["file"]).is_file()]
    if missing:
        report.fail("lock files", f"missing: {missing}")
    else:
        report.ok("lock files", f"{sum('file' in e for e in entries)} section files present")
    drifted = []
    for chapter in lock["chapters"]:
        frozen = chapter.get("frozen_sha256")
        path = TYPST_DIR / chapter["file"]
        if frozen and path.is_file() and hashlib.sha256(path.read_bytes()).hexdigest() != frozen:
            drifted.append(chapter["file"])
    frozen_count = sum(bool(c.get("frozen_sha256")) for c in lock["chapters"])
    if drifted:
        report.fail("frozen chapters", f"content changed without unfreezing: {drifted}")
    else:
        report.ok("frozen chapters", f"{frozen_count} frozen, none modified")


def strip_code(text):
    return RAW.sub("", COMMENT_LINE.sub("", COMMENT_BLOCK.sub("", text)))


def citation_keys(files):
    labels, refs, cites = set(), set(), set()
    for path in files:
        text = strip_code(path.read_text(encoding="utf-8"))
        cites.update(CITE_CALL.findall(text))
        labels.update(LABEL.findall(CITE_CALL.sub("", text)))
        refs.update(k.rstrip(".:") for k in REF.findall(text))
    return cites | (refs - labels)


def check_citations(files, bib_keys, report, extra=()):
    used = citation_keys(files) | set(extra)
    missing = sorted(used - bib_keys)
    if missing:
        report.fail("citation keys", f"{len(missing)} not in bibliography: {missing}")
    else:
        report.ok("citation keys", f"{len(used)} cited, all present in bibliography ({len(bib_keys)} keys)")


def compile_pdf(source, output, report):
    try:
        _, warnings = typst.compile_with_warnings(str(source), root=str(ROOT), output=str(output), pretty=True)
    except typst.TypstError as error:
        report.fail("compile", (error.diagnostic or str(error)).strip())
        return False
    font_misses = set()
    other = []
    for warning in warnings:
        text = str(warning)
        match = re.search(r"unknown font family: (.+?)'?\)?$", text)
        if match and match.group(1).strip("'\" ") in FONT_FAMILIES:
            font_misses.add(match.group(1).strip("'\" "))
        else:
            other.append(text)
    if font_misses == FONT_FAMILIES:
        other.append("none of Times New Roman / Liberation Serif / TeX Gyre Termes is installed")
    if other:
        report.fail("compile", f"{len(other)} warning(s): {other}")
        return False
    report.ok("compile", f"{output.relative_to(ROOT)} ({output.stat().st_size} bytes), 0 errors, 0 warnings")
    if font_misses:
        used = sorted(FONT_FAMILIES - font_misses)
        report.note("font", f"Times New Roman not installed here; rendered with metric-compatible {used}")
    return True


def plain(content):
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        return "".join(plain(c) for c in content)
    if content.get("func") == "space":
        return " "
    if "text" in content:
        return content["text"]
    return plain(content.get("children", content.get("body", "")))


def check_structure(lock, report):
    expected = [e["heading"] for e in lock["unnumbered"] + lock["front_matter"] if e["heading"]]
    expected += [f"BAB {c['number']} {c['heading']}" for c in lock["chapters"]]
    expected += [e["heading"] for e in lock["back_matter"]]
    headings = json.loads(typst.query(str(MAIN), "heading.where(level: 1)", root=str(ROOT)))
    numerals = iter(c["number"] for c in lock["chapters"])
    actual = []
    for h in headings:
        title = plain(h["body"]).strip()
        actual.append(f"BAB {next(numerals, '?')} {title}" if h["numbering"] is not None else title)
    if actual == expected:
        report.ok("structure", f"{len(actual)} top-level sections match structure.lock.json "
                  f"({len(lock['chapters'])} chapters)")
        return
    for i, (want, got) in enumerate(zip(expected, actual)):
        if want != got:
            report.fail("structure", f"section {i + 1}: expected '{want}', found '{got}'")
            return
    report.fail("structure", f"expected {len(expected)} top-level sections, found {len(actual)}")


def typ_sources(directory):
    return sorted(p for p in directory.rglob("*.typ") if "tests" not in p.relative_to(directory).parts)


def verify():
    report = Report()
    lock = load_lock()
    print(f"Typst {json.loads(typst.query(str(TYPST_DIR / 'tests' / 'version.typ'), '<version>', field='value', root=str(ROOT)))[0]}")
    bib_keys = build_bib(lock, report)
    check_lock_files(lock, report)
    check_citations(typ_sources(TYPST_DIR), bib_keys, report, lock["uncited_bibliography"]["ids"])
    if not report.failed and compile_pdf(MAIN, PDF, report):
        check_structure(lock, report)
    print("RESULT:", "FAILED" if report.failed else "PASSED")
    return 1 if report.failed else 0


def selftest():
    lock = load_lock()
    report = Report()
    bib_keys = build_bib(lock, report)
    tests = TYPST_DIR / "tests"
    good, bad = Report(), Report()
    print("-- fixture with one real citation and one cross-reference label (expect PASS)")
    check_citations([tests / "cite-ok.typ"], bib_keys, good)
    compile_pdf(tests / "cite-ok.typ", BUILD / "selftest-ok.pdf", good)
    print("-- fixture citing a key absent from the bibliography (expect FAIL)")
    check_citations([tests / "cite-missing.typ"], bib_keys, bad)
    passed = not report.failed and not good.failed and bad.failed
    print("SELFTEST:", "PASSED" if passed else "FAILED")
    return 0 if passed else 1


def sample():
    report = Report()
    bib_keys = build_bib(load_lock(), report)
    source = TYPST_DIR / "tests" / "sample-page.typ"
    output = BUILD / "sample-page.pdf"
    keys = citation_keys([source])
    cites = keys & bib_keys
    if len(cites) == 1 and keys <= bib_keys:
        report.ok("sample citation", f"{next(iter(cites))} present in bibliography")
    else:
        report.fail("sample citation", f"expected exactly 1 bibliography key, found {sorted(keys)}")
    if compile_pdf(source, output, report):
        pages = len(re.findall(rb"/Type\s*/Page(?![s\w])", output.read_bytes()))
        if pages == 1:
            report.ok("sample pages", "1 page")
        else:
            report.fail("sample pages", f"{pages} pages, expected 1")
    print("SAMPLE:", "FAILED" if report.failed else "PASSED")
    return 1 if report.failed else 0


def main(argv):
    command = argv[1] if len(argv) > 1 else "verify"
    if command == "bib":
        report = Report()
        build_bib(load_lock(), report)
        return 1 if report.failed else 0
    if command == "pdf":
        report = Report()
        lock = load_lock()
        build_bib(lock, report)
        return 0 if not report.failed and compile_pdf(MAIN, PDF, report) else 1
    if command == "selftest":
        return selftest()
    if command == "sample":
        return sample()
    return verify()


if __name__ == "__main__":
    sys.exit(main(sys.argv))
