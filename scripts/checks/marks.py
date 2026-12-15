"""Findings → Review Desk marks (GitHub issues), and reading Boris's answers back.

The issue layout matches apps/review-desk/lib/marks.js buildIssue(), so the Review Desk shows
check findings exactly like hand-made marks. The hidden JSON adds:
  source: "check", check: rule id, fingerprint, chapter, rule, and for questions `question`.
"""
import json
import re

KIND_LABELS = {
    "typo": "Typo / spelling",
    "punctuation": "Punctuation / numbering",
    "guideline": "UNJ guideline format",
    "unclear": "Unclear / ambiguous",
    "rewrite": "Needs rewriting",
    "citation": "Citation / source",
    "question": "Question for Boris",
    "note": "Note / question",
}
CHECK_LABEL = "source:check"


def part_label(file):
    m = re.search(r"chapters/bab-(\d+)\.typ$", file or "")
    if m:
        return f"bab-{m.group(1)}"
    if "/front/" in (file or ""):
        return "front-matter"
    if "/back/" in (file or ""):
        return "back-matter"
    return None


def _truncate(s, n):
    return s if len(s) <= n else s[: n - 1].rstrip() + "…"


def build_issue(f, ref="thesis/calibration", commit=None):
    """Issue title, body and labels for one finding (a dict from rules.run)."""
    kind = f["kind"] if f["kind"] in KIND_LABELS else "note"
    lines = f"line {f['startLine']}" if f["startLine"] == f["endLine"] else f"lines {f['startLine']}–{f['endLine']}"
    where = f"{f['section']}: " if f.get("section") else ""
    q = f.get("question")
    comment = f["message"]
    if f.get("suggestion"):
        comment += f"\n\n**Usulan perbaikan:** {f['suggestion']}"
    if q:
        comment += f"\n\n**Pertanyaan:** {q['text']}\n\n" + (
            "Jawab **Ya** atau **Tidak** di kotak Accept. "
            if q.get("yes_no") else "Jawab dengan kata-kata Anda sendiri di kotak Accept. "
        ) + "Claude hanya memakai apa yang Anda tulis; tidak ada yang dikarang."
    comment += f"\n\nAturan `{f['check']}`: {f['rule']} ({f['basis']})"
    data = {
        "v": 1, "file": f["file"], "startLine": f["startLine"], "endLine": f["endLine"], "kind": kind,
        "quote": f["quote"], "section": f.get("section") or None, "ref": ref, "commit": commit,
        "source": "check", "check": f["check"], "fingerprint": f["fingerprint"], "chapter": f["chapter"],
    }
    if q:
        data["question"] = q
    if f.get("fix"):
        data["fix"] = f["fix"]
    payload = json.dumps(data, ensure_ascii=False).replace("-->", "--\\u003e")
    section = f" ({f['section']})" if f.get("section") else ""
    body = "\n".join([
        f"**Kind:** {KIND_LABELS[kind]}",
        f"**Where:** `{f['file']}` {lines}{section}" + (f" at {commit[:7]}" if commit else ""),
        "",
        "**Selected text**",
        "",
        "\n".join(f"> {l}" for l in f["quote"].split("\n")) if f["quote"] else "> (no text selected)",
        "",
        "**Comment**",
        "",
        comment,
        "",
        "_Ditemukan oleh pemeriksaan skripsi. **Accept** membuat Claude mengajukan perbaikan sebagai pull request; "
        "**Dismiss** mencatatnya sebagai won't fix sehingga pemindaian berikutnya melewatkannya._",
        "",
        f"<!-- review-mark {payload} -->",
    ])
    labels = ["review-mark", f"mark:{kind}", CHECK_LABEL]
    part = part_label(f["file"])
    if part:
        labels.append(part)
    title = f"[{kind}] " + _truncate(where + f["message"], 110)
    return {"title": title, "body": body, "labels": labels}


# ---------------------------------------------------------------------------
# Answers typed into the Review Desk's Accept box

YES = {"ya", "iya", "y", "yes", "benar", "betul", "setuju", "ok", "oke", "okay", "boleh", "sudah", "iya benar"}
NO = {"tidak", "tdk", "no", "n", "bukan", "salah", "jangan", "nggak", "gak", "enggak", "belum", "tidak setuju"}
ACCEPT_PREFIX = "**Accepted in the Review Desk.**"


def classify_answer(text):
    """'yes', 'no', 'explanation' or 'unclear'.

    yes/no: the whole answer is one of the words above (punctuation and 'saja'/'aja' ignored).
    explanation: four or more words. The fix is written from these words only.
    unclear: anything else (empty, '?', 'mungkin', two words that are not yes/no).
    """
    t = re.sub(r"[^\w\s]", " ", (text or "").lower())
    t = re.sub(r"\b(saja|aja|ya kak|kak|please|thanks|terima kasih)\b", " ", t)
    t = re.sub(r"\s+", " ", t).strip()
    if t in YES:
        return "yes"
    if t in NO:
        return "no"
    if len(t.split()) >= 4:
        return "explanation"
    return "unclear"


def answer_from_comments(comments, owner="PhysicsEDU-Boris"):
    """The latest Accept-box text Boris posted on a mark, or '' if he accepted without one."""
    for c in reversed(comments):
        login = (c.get("user") or {}).get("login") or c.get("author", {}).get("login", "")
        body = c.get("body") or ""
        if login.lower() == owner.lower() and body.startswith(ACCEPT_PREFIX):
            return body.split("\n\n", 1)[1].strip() if "\n\n" in body else ""
    return ""


def plan_for_answer(mark, answer):
    """What /fix-accepted-marks does with an accepted question mark. Pure: no I/O.

    Returns {"do": "apply"|"dismiss"|"write"|"ask", "why": str, ...}.
    """
    q = mark.get("question") or {}
    kind = classify_answer(answer)
    pick = re.fullmatch(r"\(?(\d)\)?\.?", (answer or "").strip())
    if q.get("options") and pick and 1 <= int(pick.group(1)) <= len(q["options"]):
        return {"do": "apply", "option": q["options"][int(pick.group(1)) - 1], "why": f"answer '{pick.group(1)}'",
                "note": "replace the plain-text citation with #cite() of this id (form: \"prose\" for a narrative citation)"}
    if q.get("on_none") and re.sub(r"[^\w ]", "", (answer or "").lower()).strip() in ("tidak ada", "tidak", "no", "none", "bukan keduanya"):
        return {"do": "write", "why": "Boris says the source is not in his library", "instruction": q["on_none"]["instruction"]}
    if not q:
        return {"do": "write", "why": "not a question mark: follow the mark's suggestion and Boris's note"}
    if kind in ("yes", "no") and q.get("yes_no"):
        action = q.get("on_yes" if kind == "yes" else "on_no") or {"action": "ask"}
        if action["action"] == "replace":
            return {"do": "apply", "find": action["find"], "with": action["with"], "why": f"answer '{kind}'"}
        if action["action"] == "dismiss":
            return {"do": "dismiss", "why": f"answer '{kind}': keep the text as it is"}
        if action["action"] == "write":
            return {"do": "write", "why": f"answer '{kind}'", "instruction": action.get("instruction", "")}
        return {"do": "ask", "why": f"answer '{kind}' needs a follow-up", "follow_up": action.get("follow_up", "")}
    if kind == "explanation":
        return {"do": "write", "why": "Boris explained; write the polished text from his words only"}
    if kind in ("yes", "no"):
        return {"do": "ask", "why": "this question needs an explanation, not a yes/no"}
    return {"do": "ask", "why": "answer is empty or unclear"}
