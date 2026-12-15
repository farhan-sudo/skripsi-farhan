#!/usr/bin/env python3
"""Scan the Typst thesis for format, citation, table and consistency issues.

  python3 scripts/checks/thesis_check.py scan                       report new findings (changes nothing)
  python3 scripts/checks/thesis_check.py scan --group tables        one group: format, citations, tables, consistency
  python3 scripts/checks/thesis_check.py scan --json build/new.json also write the findings with ready-made issues
  python3 scripts/checks/thesis_check.py scan --create-marks        open a Review Desk mark per new finding (GITHUB_TOKEN)
  python3 scripts/checks/thesis_check.py sync [--issues dump.json]  copy mark status (accepted, dismissed, …) into the ledger
  python3 scripts/checks/thesis_check.py plan --issue issue.json    what /fix-accepted-marks should do with an accepted mark
  python3 scripts/checks/thesis_check.py propose --json found.json [--create-marks]
                                                                    marks from Claude's own cross-reading (K09), each with a ready fix
  python3 scripts/checks/thesis_check.py rewrite-notes [--apply]    rewrite the notes of open, not yet accepted check marks in the current wording (Indonesian)
  python3 scripts/checks/thesis_check.py rules                      list every rule and its basis

New = not in thesis/reports/checks/FINDINGS_LEDGER.json under the same fingerprint or a
near-identical quote. Accepted, resolved and dismissed findings are never reported again unless
their quoted text changed materially. See scripts/checks/README.md.
"""
import argparse
import json
import os
import re
import subprocess
import sys
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "integrations"))

import ledger as L  # noqa: E402
import marks as M  # noqa: E402
import rules as R  # noqa: E402
from typst_text import ROOT, parse, thesis_files  # noqa: E402

API = "https://api.github.com"


def github_token():
    try:
        from common import env, load_env
        load_env()
        token = env("GITHUB_TOKEN")
    except ImportError:
        token = os.environ.get("GITHUB_TOKEN", "")
    repo = os.environ.get("GITHUB_REPOSITORY") or "PhysicsEDU-Boris/elios-paper"
    return token, repo


def gh(method, path, token, body=None):
    req = urllib.request.Request(API + path, method=method, data=json.dumps(body).encode() if body else None, headers={
        "Authorization": f"Bearer {token}", "Accept": "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "elios-thesis-check",
        **({"Content-Type": "application/json"} if body else {}),
    })
    with urllib.request.urlopen(req, timeout=30) as resp:
        return json.loads(resp.read() or b"null")


def fetch_marks(token, repo):
    out = []
    for page in range(1, 20):
        batch = gh("GET", f"/repos/{repo}/issues?labels=review-mark&state=all&per_page=100&page={page}", token)
        out += [i for i in batch if "pull_request" not in i]
        if len(batch) < 100:
            return out
    return out


def head_commit():
    try:
        return subprocess.run(["git", "rev-parse", "HEAD"], cwd=ROOT, capture_output=True, text=True, check=True).stdout.strip()
    except (OSError, subprocess.CalledProcessError):
        return None


def collect(groups, files):
    lock = json.loads((ROOT / "thesis/typst/structure.lock.json").read_text(encoding="utf-8"))
    files = files or thesis_files(lock)
    parsed = {rel: parse(rel) for rel in files}
    found, seen = [], set()
    for f in R.run(parsed, groups):
        f["fingerprint"] = L.fingerprint(f["check"], f["chapter"], f["quote"])
        if f["fingerprint"] in seen:
            continue
        seen.add(f["fingerprint"])
        found.append(f)
    return found


def load_issues(args):
    if args.issues:
        data = json.loads(Path(args.issues).read_text(encoding="utf-8"))
        return data if isinstance(data, list) else data.get("issues", [])
    token, repo = github_token()
    if not token:
        return None
    return fetch_marks(token, repo)


def cmd_scan(args):
    groups = tuple(args.group.split(",")) if args.group else R.GROUPS
    ledger = L.load()
    issues = load_issues(args)
    if issues is not None and L.sync(ledger, issues):
        L.save(ledger)
    elif issues is None:
        print("[NOTE] no GITHUB_TOKEN and no --issues: using the ledger as committed, without fresh mark status")
    found = collect(groups, args.files)
    hand = L.hand_marks(issues or [])
    new, skipped = [], []
    for f in found:
        rec = None if args.all else (L.known(ledger, f["check"], f["chapter"], f["quote"]) or L.covered_by_hand_mark(hand, f))
        (skipped if rec else new).append((f, rec))
    by_status = {}
    for _, rec in skipped:
        by_status[rec.get("status", "open")] = by_status.get(rec.get("status", "open"), 0) + 1
    print(f"Checked {', '.join(groups)}: {len(found)} findings, {len(new)} new, {len(skipped)} already in the ledger or a hand-made mark "
          f"({', '.join(f'{n} {s}' for s, n in sorted(by_status.items())) or 'none'})")
    for f, _ in new:
        tag = "QUESTION" if f.get("question") else f["kind"].upper()
        print(f"  {f['check']} {f['chapter']}:{f['startLine']} [{tag}] {f['message']}")
        print(f"       \"{f['quote'][:110]}\"")
    priority = {"tables": 0, "citations": 1, "consistency": 2, "format": 3}  # what --max keeps first
    new = sorted((f for f, _ in new), key=lambda f: priority.get(f["group"], 9))[: args.max]
    commit = head_commit()
    if args.json:
        Path(args.json).parent.mkdir(parents=True, exist_ok=True)
        payload = [{**f, "issue": M.build_issue(f, commit=commit)} for f in new]
        Path(args.json).write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"Wrote {len(payload)} findings to {args.json}")
    if args.create_marks:
        token, repo = github_token()
        if not token:
            raise SystemExit("--create-marks needs GITHUB_TOKEN (in .env or the environment)")
        for f in new:
            issue = gh("POST", f"/repos/{repo}/issues", token, M.build_issue(f, commit=commit))
            L.record(ledger, f, issue=issue["number"])
            print(f"  opened #{issue['number']} for {f['check']} {f['fingerprint']}")
        L.save(ledger)
    return 0


def cmd_sync(args):
    ledger = L.load()
    issues = load_issues(args)
    if issues is None:
        raise SystemExit("sync needs GITHUB_TOKEN or --issues <file with the review-mark issues as JSON>")
    changed = L.sync(ledger, issues)
    L.save(ledger)
    counts = {}
    for rec in ledger["findings"].values():
        counts[rec["status"]] = counts.get(rec["status"], 0) + 1
    print(f"Ledger: {changed} updated; " + ", ".join(f"{n} {s}" for s, n in sorted(counts.items())))
    return 0


def cmd_plan(args):
    issue = json.loads(Path(args.issue).read_text(encoding="utf-8"))
    comments = json.loads(Path(args.comments).read_text(encoding="utf-8")) if args.comments else issue.get("comments_list", [])
    m = L.MARK_JSON.search(issue.get("body") or "")
    mark = json.loads(m.group(1)) if m else {}
    answer = args.answer if args.answer is not None else M.answer_from_comments(comments if isinstance(comments, list) else [])
    plan = M.plan_for_answer(mark, answer)
    plan.update({"issue": issue.get("number"), "answer": answer, "answer_kind": M.classify_answer(answer),
                 "fix": mark.get("fix")})
    print(json.dumps(plan, ensure_ascii=False, indent=2))
    return 0


def cmd_propose(args):
    """K09: findings that Claude wrote after reading the changed text against the rest of the thesis.

    Input is a JSON list of {file, quote, message, evidence: [exact quotes or "DECISIONS.md D07"], fix: {find, with}}.
    Everything is checked against the files, so nothing invented gets through: the quote and every
    evidence quote must exist in the thesis (or the evidence must name a decision), and fix.find must
    occur in the marked paragraph.
    """
    items = json.loads(Path(args.json).read_text(encoding="utf-8"))
    ledger = L.load()
    issues = load_issues(args)
    if issues is not None and L.sync(ledger, issues):
        L.save(ledger)
    lock = json.loads((ROOT / "thesis/typst/structure.lock.json").read_text(encoding="utf-8"))
    parsed = {rel: parse(rel) for rel in thesis_files(lock)}
    alltext = " ".join(b.text for blocks, _ in parsed.values() for b in blocks)
    squash = lambda t: " ".join(t.split())  # noqa: E731
    out, problems = [], []
    for it in items:
        blocks = parsed.get(it.get("file"), ([], []))[0]
        block = next((b for b in blocks if squash(it.get("quote", "")) and squash(it["quote"]) in squash(b.text)), None)
        if not block:
            problems.append(f"quote not found in {it.get('file')}: {it.get('quote', '')[:60]}")
            continue
        bad = [e for e in it.get("evidence", []) if not (re.match(r"^(DECISIONS\.md|D\d+|U\d+)", e) or squash(e) in squash(alltext))]
        if not it.get("evidence") or bad:
            problems.append(f"evidence missing or not found in the thesis: {bad or 'none given'}")
            continue
        fix = it.get("fix")
        if fix and fix["find"] not in block.source:
            problems.append(f"fix.find is not in the paragraph source: {fix['find'][:60]}")
            continue
        f = {"check": "K09", "group": "consistency", "kind": "question", "file": block.file, "chapter": block.chapter,
             "startLine": block.start, "endLine": block.end, "section": block.section, "quote": it["quote"].strip(),
             "message": it["message"], "rule": "Bagian yang diubah harus sejalan dengan bagian lain dan dengan keputusan Boris",
             "basis": "Dibaca silang oleh Claude; bukti: " + "; ".join(f"\"{e}\"" for e in it["evidence"]),
             "question": {"text": it.get("question") or "Apakah perbaikan yang diusulkan ini benar?", "yes_no": True,
                          "on_yes": {"action": "replace", **fix} if fix else {"action": "ask", "follow_up": "Bagian mana yang benar?"},
                          "on_no": {"action": "ask", "follow_up": "Bagian mana yang benar, yang ini atau yang di bagian lain?"}}}
        if fix:
            f["suggestion"] = f"Ganti \"{fix['find']}\" menjadi \"{fix['with']}\"."
        f["fingerprint"] = L.fingerprint(f["check"], f["chapter"], f["quote"])
        if L.known(ledger, f["check"], f["chapter"], f["quote"]):
            print(f"  skipped (already in the ledger): {f['quote'][:70]}")
            continue
        out.append(f)
    for pr in problems:
        print(f"[REJECTED] {pr}")
    print(f"{len(out)} proposed mark(s), {len(problems)} rejected")
    commit = head_commit()
    if args.create_marks and out:
        token, repo = github_token()
        if not token:
            raise SystemExit("--create-marks needs GITHUB_TOKEN (in .env or the environment)")
        for f in out:
            issue = gh("POST", f"/repos/{repo}/issues", token, M.build_issue(f, commit=commit))
            L.record(ledger, f, issue=issue["number"])
            print(f"  opened #{issue['number']}")
        L.save(ledger)
    elif out:
        print(json.dumps([{**f, "issue": M.build_issue(f, commit=commit)} for f in out], ensure_ascii=False, indent=2))
    return 0


def cmd_rewrite_notes(args):
    """Regenerate title and body of open check marks that nobody accepted yet, so old notes follow the current wording.

    Only marks whose finding still exists (same fingerprint) are touched; the hidden JSON keeps its commit.
    """
    token, repo = github_token()
    if not token:
        raise SystemExit("rewrite-notes needs GITHUB_TOKEN")
    fresh = {f["fingerprint"]: f for f in collect(R.GROUPS, None)}
    todo = skipped = 0
    for i in fetch_marks(token, repo):
        names = [l["name"] for l in i["labels"]]
        if i["state"] != "open" or "source:check" not in names or "agent-ready" in names:
            continue
        m = L.MARK_JSON.search(i.get("body") or "")
        data = json.loads(m.group(1)) if m else {}
        f = fresh.get(data.get("fingerprint"))
        if not f:
            skipped += 1
            print(f"  #{i['number']}: the text changed since, left as it is")
            continue
        new = M.build_issue(f, ref=data.get("ref") or "thesis/calibration", commit=data.get("commit"))
        if new["body"] == i["body"] and new["title"] == i["title"]:
            continue
        todo += 1
        print(f"  #{i['number']}: {new['title'][:90]}")
        if args.apply:
            gh("PATCH", f"/repos/{repo}/issues/{i['number']}", token, {"title": new["title"], "body": new["body"]})
    print(f"{todo} note(s) {'rewritten' if args.apply else 'would be rewritten (add --apply)'}, {skipped} left alone")
    return 0


def cmd_rules(_args):
    import inspect
    for check_id, (group, fn) in R.RULES.items():
        doc = (fn.__doc__ or "").strip().split("\n")[0]
        print(f"{check_id}  {group:<12} {fn.__name__}{('  ' + doc) if doc else ''}")
    return 0


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("scan")
    s.add_argument("--group", help="comma-separated: " + ",".join(R.GROUPS))
    s.add_argument("--files", nargs="*", help="repo-relative .typ files (default: BAB I-IV from the lock)")
    s.add_argument("--issues", help="JSON list of review-mark issues, instead of fetching with GITHUB_TOKEN")
    s.add_argument("--all", action="store_true", help="also show findings already in the ledger")
    s.add_argument("--json", help="write new findings and their issue text to this file")
    s.add_argument("--create-marks", action="store_true", help="open an issue per new finding and record it")
    s.add_argument("--max", type=int, default=40, help="at most this many new marks per run (default 40)")
    s.set_defaults(fn=cmd_scan)
    y = sub.add_parser("sync")
    y.add_argument("--issues")
    y.set_defaults(fn=cmd_sync)
    pl = sub.add_parser("plan")
    pl.add_argument("--issue", required=True, help="the issue as JSON (number, body, labels)")
    pl.add_argument("--comments", help="its comments as a JSON list (user.login, body)")
    pl.add_argument("--answer", help="use this answer text instead of reading the comments")
    pl.set_defaults(fn=cmd_plan)
    pp = sub.add_parser("propose")
    pp.add_argument("--json", required=True, help="Claude's cross-reading findings (see cmd_propose)")
    pp.add_argument("--issues")
    pp.add_argument("--create-marks", action="store_true")
    pp.set_defaults(fn=cmd_propose)
    rn = sub.add_parser("rewrite-notes")
    rn.add_argument("--apply", action="store_true")
    rn.set_defaults(fn=cmd_rewrite_notes)
    r = sub.add_parser("rules")
    r.set_defaults(fn=cmd_rules)
    args = p.parse_args(argv)
    return args.fn(args)


if __name__ == "__main__":
    sys.exit(main())
