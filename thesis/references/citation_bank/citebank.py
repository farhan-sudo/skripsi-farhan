#!/usr/bin/env python3
"""Citation bank: original passages with their page, and a labelled Claude paraphrase of each.

  python3 thesis/references/citation_bank/citebank.py status            sources cited in the thesis and what the bank holds
  python3 thesis/references/citation_bank/citebank.py add KEY --page 12 --quote "…"   (or --quote-file F, or stdin)
  python3 thesis/references/citation_bank/citebank.py todo              passages that need a paraphrase (for Claude)
  python3 thesis/references/citation_bank/citebank.py paraphrase ID --text "…"         store Claude's paraphrase of ID
  python3 thesis/references/citation_bank/citebank.py approve ID        Boris has read the paraphrase and accepts it
                                                                       (--by-claude: Claude reviewed it because Boris asked)
  python3 thesis/references/citation_bank/citebank.py insert ID [--paraphrase]         Typst text to paste after a sentence
  python3 thesis/references/citation_bank/citebank.py import-mendeley build/mendeley_annotations.json
  python3 thesis/references/citation_bank/citebank.py check             fail on unknown keys, missing pages, stale paraphrases

Rules (CLAUDE.md, anti-hallucination):
- A quote is only ever text Boris pasted from the source, or a Mendeley note he wrote. Nothing is
  typed from memory. A source without stored text is reported as TEXT_UNAVAILABLE.
- A paraphrase is written only from the stored quote. It records the quote's SHA-256, so editing
  the quote makes the paraphrase STALE until it is rewritten.
- A paraphrase stays labelled "Parafrase Claude, belum ditinjau" until Boris approves it.
- Only keys in REFERENCES_REVIEWED.csl.json can be inserted into the thesis. Mendeley-only sources
  are stored but marked NOT_IN_REVIEWED_LIBRARY until Boris approves adding them.
"""
import argparse
import hashlib
import json
import re
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent
REFS = HERE.parent
ROOT = REFS.parents[1]
BANK = HERE / "bank.json"
REVIEWED = REFS / "REFERENCES_REVIEWED.csl.json"
MENDELEY_BIB = REFS / "MENDELEY_LIBRARY.bib"
CHAPTERS = ROOT / "thesis" / "typst" / "chapters"
LONG_QUOTE_WORDS = 40  # APA 7 fallback: 40 words or more is a block quotation
UNREVIEWED = "Parafrase Claude, belum ditinjau"
REVIEWED_LABEL = "Parafrase AI, ditinjau Farhan"
DELEGATED_LABEL = "Parafrase AI, ditinjau AI atas permintaan Farhan"
JAKARTA = timezone(timedelta(hours=7))


def sha(text):
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def today():
    return datetime.now(JAKARTA).date().isoformat()


def load_bank():
    return json.loads(BANK.read_text(encoding="utf-8"))


def save_bank(bank):
    bank["sources"] = dict(sorted(bank["sources"].items()))
    BANK.write_text(json.dumps(bank, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")


def reviewed_library():
    out = {}
    for r in json.loads(REVIEWED.read_text(encoding="utf-8")):
        fam = [a.get("family") or a.get("literal") or "?" for a in r.get("author", [])]
        year = ((r.get("issued") or {}).get("date-parts") or [[""]])[0][0]
        who = fam[0] if len(fam) == 1 else f"{fam[0]} & {fam[1]}" if len(fam) == 2 else f"{fam[0]} et al." if fam else "?"
        out[r["id"]] = {"label": f"{who} ({year})", "title": r.get("title", ""), "doi": (r.get("DOI") or "").lower()}
    return out


def mendeley_library():
    """Keys, titles and DOIs from MENDELEY_LIBRARY.bib (PR #8). Empty until that file is merged."""
    if not MENDELEY_BIB.exists():
        return {}
    out = {}
    for m in re.finditer(r"^@\w+\{([^,\s]+),(.*?)^\}", MENDELEY_BIB.read_text(encoding="utf-8"), re.M | re.S):
        body = m.group(2)
        field = lambda name: (re.search(name + r"\s*=\s*\{+(.*?)\}+,?\s*$", body, re.M | re.I) or [None, ""])[1]  # noqa: E731
        out[m.group(1)] = {"title": field("title"), "doi": field("doi").lower()}
    return out


def norm_title(t):
    return re.sub(r"[^a-z0-9]+", " ", (t or "").lower()).strip()


def cited_keys():
    keys = []
    for p in sorted(CHAPTERS.glob("bab-*.typ")):
        for k in re.findall(r"cite\(\s*<([^>\s]+)>", p.read_text(encoding="utf-8")):
            if k not in keys:
                keys.append(k)
    return keys


UNVERIFIED_STATUS = "belum_diverifikasi"


def passage_state(p):
    if p.get("status") == UNVERIFIED_STATUS:
        return "UNVERIFIED"  # no quote was read; Boris must check the source himself
    para = p.get("paraphrase")
    if not para:
        return "NO_PARAPHRASE"
    if para.get("quote_sha256") != sha(p["quote"]):
        return "STALE_PARAPHRASE"
    return "REVIEWED" if para.get("reviewed") else "UNREVIEWED"


def find_passage(bank, pid):
    for key, src in bank["sources"].items():
        for p in src["passages"]:
            if p["id"] == pid:
                return key, src, p
    raise SystemExit(f"No passage {pid}. See `citebank.py status`.")


# ---------------------------------------------------------------------------

def cmd_status(_a):
    bank, lib = load_bank(), reviewed_library()
    keys = cited_keys() + [k for k in bank["sources"] if k not in cited_keys()]
    print(f"{'source':<34} {'cited':<6} {'library':<9} {'passages':<9} state")
    unavailable = 0
    for k in keys:
        src = bank["sources"].get(k, {"passages": []})
        label = lib.get(k, {}).get("label") or src.get("label") or k
        states = [passage_state(p) for p in src["passages"]]
        if not states:
            unavailable += 1
        state = "TEXT_UNAVAILABLE" if not states else ", ".join(f"{states.count(s)} {s}" for s in sorted(set(states)))
        print(f"{label[:34]:<34} {'yes' if k in cited_keys() else 'no':<6} {'reviewed' if k in lib else 'MISSING':<9} {len(states):<9} {state}")
    print(f"\n{len(keys)} sources; {unavailable} with no stored original text (add a quote with its page from the PDF).")
    return 0


def cmd_add(a):
    bank, lib = load_bank(), reviewed_library()
    quote = a.quote or (Path(a.quote_file).read_text(encoding="utf-8") if a.quote_file else sys.stdin.read())
    quote = re.sub(r"\s+", " ", quote).strip()
    if not quote:
        raise SystemExit("Empty quote. Paste the exact words from the source.")
    if not str(a.page).strip():
        raise SystemExit("A passage needs its page (or 'n.p.' if the source has none).")
    mend = mendeley_library()
    if a.key in lib:
        status, label = "IN_REVIEWED_LIBRARY", lib[a.key]["label"]
    elif a.key in mend:
        status, label = "NOT_IN_REVIEWED_LIBRARY", mend[a.key]["title"][:60]
    else:
        raise SystemExit(f"{a.key} is in neither REFERENCES_REVIEWED.csl.json nor MENDELEY_LIBRARY.bib.")
    src = bank["sources"].setdefault(a.key, {"label": label, "library": status, "passages": []})
    for p in src["passages"]:
        if sha(p["quote"]) == sha(quote):
            print(f"Already stored as {p['id']}")
            return 0
    pid = f"{re.sub(r'[^a-z0-9]+', '', label.lower())[:16]}-p{re.sub(r'[^0-9a-z]+', '', str(a.page).lower())}-{len(src['passages']) + 1}"
    src["passages"].append({"id": pid, "page": str(a.page), "quote": quote, "origin": a.origin,
                            "quote_checked": a.origin == "pasted-from-source", "added": today(), "paraphrase": None})
    save_bank(bank)
    print(f"Added {pid} ({len(quote.split())} words) to {label}")
    return 0


def cmd_todo(_a):
    bank = load_bank()
    todo = [(k, p) for k, s in bank["sources"].items() for p in s["passages"]
            if passage_state(p) in ("NO_PARAPHRASE", "STALE_PARAPHRASE") and p.get("quote_checked")]
    for k, p in todo:
        print(json.dumps({"id": p["id"], "key": k, "page": p["page"], "state": passage_state(p), "quote": p["quote"]}, ensure_ascii=False))
    if not todo:
        print("Nothing to paraphrase.")
    return 0


def cmd_paraphrase(a):
    bank = load_bank()
    _, _, p = find_passage(bank, a.id)
    if p.get("status") == UNVERIFIED_STATUS:
        raise SystemExit(f"{a.id} has no quote (belum diverifikasi); add the source's own words with a page first.")
    if not p.get("quote_checked"):
        raise SystemExit(f"{a.id} came from a Mendeley note; Boris must confirm it is the source's own words first (`citebank.py confirm {a.id}`).")
    text = re.sub(r"\s+", " ", a.text).strip()
    if not text:
        raise SystemExit("Empty paraphrase.")
    p["paraphrase"] = {"text": text, "by": "claude", "label": UNREVIEWED, "quote_sha256": sha(p["quote"]),
                       "written": today(), "reviewed": False}
    save_bank(bank)
    print(f"Stored paraphrase for {a.id} ({UNREVIEWED})")
    return 0


def cmd_approve(a):
    bank = load_bank()
    _, _, p = find_passage(bank, a.id)
    if passage_state(p) not in ("UNREVIEWED", "REVIEWED"):
        raise SystemExit(f"{a.id} is {passage_state(p)}; nothing to approve.")
    delegated = getattr(a, "by_claude", False)
    p["paraphrase"].update({"reviewed": True, "label": DELEGATED_LABEL if delegated else REVIEWED_LABEL, "reviewed_on": today(),
                            "reviewed_by": "claude" if delegated else "farhan"})
    save_bank(bank)
    print(f"Approved paraphrase of {a.id}")
    return 0


def cmd_confirm(a):
    bank = load_bank()
    _, _, p = find_passage(bank, a.id)
    p["quote_checked"] = True
    save_bank(bank)
    print(f"{a.id}: Boris confirmed the quote is the source's own words on page {p['page']}")
    return 0


def snippet(key, p, use_paraphrase, prefix=None):
    # In-text citations are surname and year only, with no page (G01 p. 60, U46); the page stays in
    # the bank so the quote can be checked against the source. `prefix` is kept for old callers.
    cite = f"#cite(<{key}>)"
    if use_paraphrase:
        if passage_state(p) not in ("UNREVIEWED", "REVIEWED"):
            raise SystemExit(f"{p['id']} has no current paraphrase ({passage_state(p)}).")
        if not p["paraphrase"]["reviewed"]:
            print(f"[NOTE] {UNREVIEWED}: read it against page {p['page']} of the source before keeping it.", file=sys.stderr)
        return f"{p['paraphrase']['text'].rstrip('.')} {cite}."
    quote = p["quote"].replace("\\", "\\\\").replace("#", "\\#").replace("[", "\\[").replace("]", "\\]")
    if len(p["quote"].split()) >= LONG_QUOTE_WORDS:
        return f"#quote(block: true)[{quote} {cite}]"
    return f"“{quote}” {cite}"


def cmd_insert(a):
    bank = load_bank()
    key, src, p = find_passage(bank, a.id)
    if passage_state(p) == "UNVERIFIED":
        raise SystemExit(f"{a.id} is belum diverifikasi: there is no quote or page to insert.")
    if src.get("library") != "IN_REVIEWED_LIBRARY":
        raise SystemExit(f"{key} is not in the reviewed library, so the thesis cannot cite it yet (needs Boris's approval).")
    print(snippet(key, p, a.paraphrase, bank.get("page_prefix", "hlm.")))
    return 0


def cmd_import_mendeley(a):
    """Mendeley notes become passages Boris must confirm; highlights (no text from the API) are listed only."""
    bank, lib, mend = load_bank(), reviewed_library(), mendeley_library()
    by_doi = {v["doi"]: k for k, v in lib.items() if v["doi"]}
    by_title = {norm_title(v["title"]): k for k, v in lib.items()}
    m_doi = {v["doi"]: k for k, v in mend.items() if v["doi"]}
    m_title = {norm_title(v["title"]): k for k, v in mend.items()}
    added, unmatched, no_text = 0, [], []
    for ann in json.loads(Path(a.file).read_text(encoding="utf-8")):
        doi, title = (ann.get("doi") or "").lower(), norm_title(ann.get("title"))
        key = by_doi.get(doi) or by_title.get(title) or m_doi.get(doi) or m_title.get(title)
        if not key:
            unmatched.append(ann.get("title") or ann.get("document_id"))
            continue
        if not ann.get("text"):
            no_text.append(f"{ann.get('title', '')[:50]} p.{','.join(map(str, ann.get('pages') or [])) or '?'}")
            continue
        status = "IN_REVIEWED_LIBRARY" if key in lib else "NOT_IN_REVIEWED_LIBRARY"
        src = bank["sources"].setdefault(key, {"label": lib.get(key, {}).get("label") or (ann.get("title") or key)[:60],
                                              "library": status, "passages": []})
        text = re.sub(r"\s+", " ", ann["text"]).strip()
        if any(sha(p["quote"]) == sha(text) for p in src["passages"]):
            continue
        page = ",".join(map(str, ann.get("pages") or [])) or "?"
        src["passages"].append({"id": f"mendeley-{ann.get('document_id', 'x')[:8]}-{len(src['passages']) + 1}", "page": page,
                                "quote": text, "origin": "mendeley-note", "quote_checked": False, "added": today(),
                                "paraphrase": None})
        added += 1
    save_bank(bank)
    print(f"Imported {added} Mendeley notes (each needs `confirm` before use).")
    if no_text:
        print(f"{len(no_text)} highlights have no text in the Mendeley API (TEXT_UNAVAILABLE): paste their words with `add`.")
        for t in no_text[:20]:
            print("  ", t)
    if unmatched:
        print(f"{len(unmatched)} annotations belong to documents in neither library: {', '.join(map(str, unmatched[:5]))}")
    return 0


def cmd_check(_a):
    bank, lib, mend = load_bank(), reviewed_library(), mendeley_library()
    errors, notes = [], []
    for key, src in bank["sources"].items():
        if key not in lib and key not in mend:
            errors.append(f"{key}: in neither library")
        if key not in lib:
            notes.append(f"{key}: NOT_IN_REVIEWED_LIBRARY (cannot be cited until approved)")
        ids = set()
        for p in src["passages"]:
            if p["id"] in ids:
                errors.append(f"{p['id']}: duplicate id")
            ids.add(p["id"])
            state = passage_state(p)
            if state == "UNVERIFIED":
                if p.get("quote"):
                    errors.append(f"{p['id']}: an unverified entry must have an empty quote")
                notes.append(f"{p['id']}: belum diverifikasi (no quote read; check the source yourself)")
                continue
            if not p.get("quote", "").strip():
                errors.append(f"{p['id']}: empty quote")
            if not str(p.get("page", "")).strip() or p.get("page") == "?":
                errors.append(f"{p['id']}: no page")
            if state == "STALE_PARAPHRASE":
                errors.append(f"{p['id']}: the quote changed after the paraphrase was written")
            if state == "UNREVIEWED":
                notes.append(f"{p['id']}: {UNREVIEWED}")
            if not p.get("quote_checked"):
                notes.append(f"{p['id']}: Mendeley note not yet confirmed as the source's words")
    for n in notes:
        print("[NOTE]", n)
    for e in errors:
        print("[FAIL]", e)
    passages = sum(len(s["passages"]) for s in bank["sources"].values())
    print(f"{'RESULT: PASSED' if not errors else 'RESULT: FAILED'} ({len(bank['sources'])} sources, {passages} passages)")
    return 1 if errors else 0


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest="cmd", required=True)
    sub.add_parser("status").set_defaults(fn=cmd_status)
    s = sub.add_parser("add")
    s.add_argument("key", help="citation id from REFERENCES_REVIEWED.csl.json (or a MENDELEY_LIBRARY.bib key)")
    s.add_argument("--page", required=True)
    s.add_argument("--quote")
    s.add_argument("--quote-file")
    s.add_argument("--origin", default="pasted-from-source", choices=["pasted-from-source", "mendeley-note"])
    s.set_defaults(fn=cmd_add)
    sub.add_parser("todo").set_defaults(fn=cmd_todo)
    s = sub.add_parser("paraphrase")
    s.add_argument("id")
    s.add_argument("--text", required=True)
    s.set_defaults(fn=cmd_paraphrase)
    for name, fn in (("approve", cmd_approve), ("confirm", cmd_confirm)):
        s = sub.add_parser(name)
        s.add_argument("id")
        if name == "approve":
            s.add_argument("--by-claude", action="store_true")
        s.set_defaults(fn=fn)
    s = sub.add_parser("insert")
    s.add_argument("id")
    s.add_argument("--paraphrase", action="store_true")
    s.set_defaults(fn=cmd_insert)
    s = sub.add_parser("import-mendeley")
    s.add_argument("file")
    s.set_defaults(fn=cmd_import_mendeley)
    sub.add_parser("check").set_defaults(fn=cmd_check)
    a = p.parse_args(argv)
    return a.fn(a)


if __name__ == "__main__":
    sys.exit(main())
