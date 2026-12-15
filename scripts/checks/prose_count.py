"""Prose-only word, sentence and paragraph counts for BAB I-V (supervisor revision, 2026-12-13).

Counts only the visible body prose of each chapter, the way an online word counter would see
it after the non-prose is removed: headings, figures and tables with their captions, "Sumber:"
lines, math, comments, Typst markup and parenthetical citation keys are stripped. A narrative
citation ("Branch (2009)") is visible in a sentence, so it is replaced by its rendered
author-year text. Cross-references such as @tbl-4-1 count as the two words "Tabel X".

It also checks every body paragraph against the supervisor's rule: 3-8 sentences and about
100-150 words. Paragraphs of 1-2 sentences are allowed only as a lead-in to a list, table or
figure, or as a bridge right after a heading; the script labels those so they can be reviewed.

Usage:
    python3 scripts/checks/prose_count.py            # per-chapter totals
    python3 scripts/checks/prose_count.py --paras    # every paragraph that breaks the rule
    python3 scripts/checks/prose_count.py --json     # machine-readable totals
"""
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from typst_text import ROOT, CITE_MARK_RE, parse  # noqa: E402

CHAPTERS = [f"thesis/typst/chapters/bab-{n}.typ" for n in range(1, 6)]
ROMAN = ["I", "II", "III", "IV", "V"]
# G02 (Pedoman Tugas Akhir UNJ 2026) word ranges, as recorded in decisions/DECISIONS.md U58.
G02_RANGE = {"I": (1500, 2000), "II": (4000, 5000), "III": (1000, 1500), "IV": (10000, 15000), "V": (500, 750)}

PROSE_CITE = re.compile(r"#cite\(\s*<([^>\s]+)>\s*,\s*form:\s*\"prose\"\s*\)")
NONE_CITE = re.compile(r"#cite\(\s*<[^>\s]+>\s*,\s*form:\s*none\s*\)")
REF = re.compile(r"@(tbl|gbr|fig|eq)-[\w\-:.]*[\w]")
# Abbreviations whose full stop does not end a sentence.
ABBR = ["et al.", "dkk.", "Dr.", "S.Pd.", "M.Pd.", "M.Si.", "M.T.", "Prof.", "No.", "hlm.", "dll.", "dsb.",
        "yth.", "Yth.", "St.", "vs.", "Jl.", "e.g.", "i.e.", "a.n.", "s.d."]


def load_authors():
    """Citation key -> rendered narrative text, e.g. 'Branch (2009)'."""
    path = ROOT / "thesis" / "references" / "REFERENCES_REVIEWED.csl.json"
    out = {}
    for r in json.loads(path.read_text(encoding="utf-8")):
        names = [a.get("family") or a.get("literal") or "" for a in r.get("author", [])] or ["Anonim"]
        year = ""
        parts = (r.get("issued") or {}).get("date-parts") or [[""]]
        if parts and parts[0]:
            year = str(parts[0][0])
        if len(names) == 1:
            who = names[0]
        elif len(names) == 2:
            who = f"{names[0]} dan {names[1]}"
        else:
            who = f"{names[0]} et al."
        out[r["id"]] = f"{who} ({year})"
    return out


AUTHORS = load_authors()


def prose_text(src):
    """Visible prose of one block, with parenthetical citations removed."""
    s = PROSE_CITE.sub(lambda m: AUTHORS.get(m.group(1), "Penulis (Tahun)"), src)
    s = NONE_CITE.sub("", s)
    s = REF.sub(lambda m: "Tabel X" if m.group(1) == "tbl" else ("Persamaan X" if m.group(1) == "eq" else "Gambar X"), s)
    from typst_text import plain
    t = plain(s)
    t = CITE_MARK_RE.sub("", t)
    # Hand-typed author-year groups left after form: none, e.g. "(Ariska et al., 2024; Wati et al., 2024)".
    t = re.sub(r"\((?:[^()]*?\b(?:19|20)\d\d[a-z]?\s*;?\s*)+\)", "", t)
    t = re.sub(r"\(\s*[;,]?\s*\)", "", t)
    t = re.sub(r"https?://\S+", "", t)
    t = re.sub(r"\s+([.,;:])", r"\1", t)
    return re.sub(r"\s+", " ", t).strip()


def words(t):
    return [w for w in re.split(r"\s+", t) if re.search(r"[0-9A-Za-zÀ-ÿ]", w)]


def sentences(t):
    s = t
    for a in ABBR:
        s = s.replace(a, a.replace(".", "∯"))
    s = re.sub(r"\b([A-Z])\.(?=\s?[A-Z]\.)", r"\1∯", s)  # initials
    parts = re.split(r"(?<=[.!?])[”\"’)]?\s+(?=[“\"(]?[A-Z0-9À-Ý])", s)
    return [p.replace("∯", ".") for p in parts if words(p)]


def classify(src, prev_kind, next_kind):
    """'list', 'source', 'body' or 'other' for one parsed block."""
    first = src.lstrip()
    if re.match(r"^(\+|-|\d+\.)\s", first) or first.startswith("#numbered") or first.startswith("#enum") \
            or first.startswith("#list"):
        return "list"
    if first.startswith("Sumber:") or first.startswith("#sumber"):
        return "source"
    if first.startswith("#") and not re.match(r"^#(emph|strong|cite|text)\b", first):
        return "other"
    return "body"


def blocks_of(rel):
    """Each block with its kind and what comes after it."""
    blocks, figures = parse(rel)
    lines = (ROOT / rel).read_text(encoding="utf-8").split("\n")
    out = []
    for b in blocks:
        kind = classify(b.source, None, None)
        # What follows: the next non-empty line after the block.
        j = b.end
        while j < len(lines) and not lines[j].strip():
            j += 1
        nxt = lines[j].strip() if j < len(lines) else ""
        k = b.start - 2
        while k >= 0 and not lines[k].strip():
            k -= 1
        prv = lines[k].strip() if k >= 0 else ""
        out.append((b, kind, prv, nxt))
    return out


def heading_levels(rel):
    """Line number -> level of the last heading above that line."""
    level, out = 0, {}
    for i, ln in enumerate((ROOT / rel).read_text(encoding="utf-8").split("\n"), start=1):
        m = re.match(r"^(=+)\s", ln)
        if m:
            level = len(m.group(1))
        out[i] = level
    return out


def chapter_stats(rel):
    paras, total_w, total_s = [], 0, 0
    b_level = heading_levels(rel)
    for b, kind, prv, nxt in blocks_of(rel):
        if kind in ("source", "other"):
            continue
        t = prose_text(b.source)
        w, s = len(words(t)), len(sentences(t))
        total_w += w
        total_s += s
        if kind != "body":
            continue
        to_list = bool(re.match(r"^(\+|-|\d+\.)\s|^#(numbered|enum|list)|^\$", nxt))
        to_float = bool(re.match(r"^#(figure|align|grid|image)", nxt))
        intro = t.rstrip().endswith(":") or re.search(r"(berikut|Tabel X|Gambar X)[^.]*\.?$", t.rstrip()) is not None
        lead_in = to_list or (to_float and intro)
        # A bridge leads from a heading into its own subsections: the next heading is one level deeper.
        nxt_h = re.match(r"^(=+)\s", nxt)
        bridge = bool(nxt_h) and len(nxt_h.group(1)) > b_level.get(b.start, 0)
        status = "ok"
        if s > 8 or w > 160:
            status = "too long"
        elif s < 3:
            status = "lead-in" if lead_in else ("bridge" if bridge else "too short")
        paras.append({"line": b.start, "words": w, "sentences": s, "status": status, "text": t})
    return {"words": total_w, "sentences": total_s, "paragraphs": paras}


def main():
    args = sys.argv[1:]
    report = {}
    for n, rel in zip(ROMAN, CHAPTERS):
        st = chapter_stats(rel)
        lo, hi = G02_RANGE[n]
        body = [p for p in st["paragraphs"]]
        report[n] = {
            "file": rel, "prose_words": st["words"], "sentences": st["sentences"],
            "body_paragraphs": len(body),
            "too_long": sum(p["status"] == "too long" for p in body),
            "too_short": sum(p["status"] == "too short" for p in body),
            "short_allowed": sum(p["status"] in ("lead-in", "bridge") for p in body),
            "g02_range": [lo, hi], "meets_g02": lo <= st["words"] <= hi,
        }
        if "--paras" in args:
            for p in body:
                if p["status"] != "ok":
                    print(f"BAB {n} {rel}:{p['line']} [{p['status']}] {p['sentences']} kalimat, {p['words']} kata: {p['text'][:110]}")
    if "--json" in args:
        print(json.dumps(report, indent=1))
        return
    print(f"{'BAB':<4} {'kata':>6} {'kalimat':>8} {'paragraf':>9} {'panjang':>8} {'pendek':>7} {'pengantar':>10}  G02")
    for n, r in report.items():
        lo, hi = r["g02_range"]
        ok = "memenuhi" if r["meets_g02"] else ("kurang" if r["prose_words"] < lo else "lebih")
        print(f"{n:<4} {r['prose_words']:>6} {r['sentences']:>8} {r['body_paragraphs']:>9} {r['too_long']:>8} "
              f"{r['too_short']:>7} {r['short_allowed']:>10}  {lo}-{hi}: {ok}")


if __name__ == "__main__":
    main()
