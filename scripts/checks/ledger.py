"""The findings ledger: one record per finding the checks ever reported, keyed by fingerprint.

A fingerprint is check id + chapter + normalized quoted text. A later scan skips any finding
whose fingerprint (or a near-identical quote under the same check and chapter) is already in
the ledger, whatever its status. A finding comes back only when its quoted text changed
materially, which yields a new fingerprint.

GitHub issues stay the source of truth for status. `sync` copies their state into the ledger:
  open issue                                    -> open
  open issue labelled agent-ready               -> accepted
  labelled wont-fix, or closed as not_planned   -> dismissed
  closed otherwise                              -> resolved
"""
import difflib
import hashlib
import json
import re
from datetime import datetime, timezone, timedelta
from pathlib import Path

from typst_text import ROOT, CITE_MARK_RE

LEDGER = ROOT / "thesis" / "reports" / "checks" / "FINDINGS_LEDGER.json"
STATUSES = ("open", "accepted", "dismissed", "resolved")
SIMILAR = 0.9  # quotes at least this similar under the same check and chapter count as the same finding
JAKARTA = timezone(timedelta(hours=7))
MARK_JSON = re.compile(r"<!-- review-mark (\{[\s\S]*?\}) -->")


def normalize(quote):
    """Case, whitespace, Typst escapes, citation markers and punctuation do not make a new finding."""
    s = CITE_MARK_RE.sub(" ", quote or "")
    s = re.sub(r"\\(.)", r"\1", s).lower()
    s = re.sub(r"[^\w%]+", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def fingerprint(check_id, chapter, quote):
    raw = f"{check_id}|{chapter}|{normalize(quote)}"
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()[:16]


def today():
    return datetime.now(JAKARTA).date().isoformat()


def load(path=LEDGER):
    if not path.exists():
        return {"version": 1, "findings": {}}
    return json.loads(path.read_text(encoding="utf-8"))


def save(ledger, path=LEDGER):
    path.parent.mkdir(parents=True, exist_ok=True)
    ledger["findings"] = dict(sorted(ledger["findings"].items(), key=lambda kv: (kv[1]["chapter"], kv[1]["check"], kv[0])))
    path.write_text(json.dumps(ledger, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def known(ledger, check_id, chapter, quote):
    """The ledger record this finding repeats, or None if it is new."""
    fp = fingerprint(check_id, chapter, quote)
    if fp in ledger["findings"]:
        return ledger["findings"][fp]
    norm = normalize(quote)
    for rec in ledger["findings"].values():
        if rec["check"] == check_id and rec["chapter"] == chapter and \
                difflib.SequenceMatcher(None, rec["quote_norm"], norm).ratio() >= SIMILAR:
            return rec
    return None


def record(ledger, finding, issue=None, status="open"):
    fp = finding["fingerprint"]
    rec = ledger["findings"].setdefault(fp, {
        "check": finding["check"],
        "chapter": finding["chapter"],
        "file": finding["file"],
        "quote_norm": normalize(finding["quote"]),
        "first_seen": today(),
    })
    rec["status"] = status
    rec["issue"] = issue if issue is not None else rec.get("issue")
    rec["updated"] = today()
    return rec


def status_from_issue(issue):
    labels = {(l["name"] if isinstance(l, dict) else l) for l in issue.get("labels", [])}
    state = str(issue.get("state", "")).lower()
    reason = str(issue.get("state_reason") or issue.get("stateReason") or "").lower()
    if "wont-fix" in labels or (state == "closed" and reason == "not_planned"):
        return "dismissed"
    if state == "closed":
        return "resolved"
    return "accepted" if "agent-ready" in labels else "open"


def sync(ledger, issues):
    """Copy issue state into the ledger. Issues without a check fingerprint are Boris's own marks: ignored."""
    changed = 0
    for issue in issues:
        m = MARK_JSON.search(issue.get("body") or "")
        if not m:
            continue
        try:
            data = json.loads(m.group(1))
        except ValueError:
            continue
        fp = data.get("fingerprint")
        if not fp or not data.get("check"):
            continue
        status = status_from_issue(issue)
        rec = ledger["findings"].get(fp)
        if rec is None:
            rec = ledger["findings"][fp] = {
                "check": data["check"], "chapter": data.get("chapter") or "other", "file": data.get("file"),
                "quote_norm": normalize(data.get("quote", "")), "first_seen": today(),
            }
        if rec.get("status") != status or rec.get("issue") != issue.get("number"):
            rec["status"], rec["issue"], rec["updated"] = status, issue.get("number"), today()
            changed += 1
    return changed


def hand_marks(issues):
    """Boris's own marks (no check fingerprint), as (file, normalised quote, status, number)."""
    out = []
    for issue in issues:
        m = MARK_JSON.search(issue.get("body") or "")
        if not m:
            continue
        try:
            data = json.loads(m.group(1))
        except ValueError:
            continue
        if data.get("fingerprint") or not data.get("quote"):
            continue
        out.append((data.get("file"), normalize(data["quote"]), status_from_issue(issue), issue.get("number")))
    return out


def covered_by_hand_mark(marks, finding):
    """A hand-made mark on the same file whose quote overlaps this finding's quote already covers it."""
    q = normalize(finding["quote"])
    for file, mq, status, number in marks:
        if file == finding["file"] and mq and q and (mq in q or q in mq):
            return {"status": status, "issue": number}
    return None
