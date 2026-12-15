#!/usr/bin/env python3
"""Upload the reference PDFs behind the citation bank to a private Supabase Storage bucket (U44).

Run on the researcher's own computer, where the reference folders are (the same folders that
`make review` serves; see scripts/review_server.py). Nothing is written to the repository.

  1. Put the project's keys in <repo>/.env (git-ignored; never commit or paste them):
       SUPABASE_URL=https://xxxx.supabase.co
       SUPABASE_SERVICE_ROLE_KEY=...      (Project Settings -> API; secret, server side only)
  2. python3 scripts/refs_to_supabase.py --dry-run   lists what would be uploaded
     python3 scripts/refs_to_supabase.py             creates the private bucket and uploads

Only PDFs that a passage in thesis/references/citation_bank/bank.json points to are uploaded,
under the object name sha256("<root>/<path>") + ".pdf" (the same name the Review Desk asks for,
apps/review-desk/lib/supabase.js). Re-running overwrites (upsert), so it is safe to repeat after
adding sources. The bucket is created private; it is never made public by this script.
"""
import argparse
import hashlib
import json
import os
import sys
import urllib.error
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from review_server import REPO, roots  # noqa: E402

BANK = REPO / "thesis" / "references" / "citation_bank" / "bank.json"


def load_env(path):
    env = {}
    if path.is_file():
        for line in path.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                k, v = line.split("=", 1)
                env[k.strip()] = v.strip().strip('"').strip("'")
    return {**env, **{k: v for k, v in os.environ.items() if k.startswith("SUPABASE_")}}


def object_name(root, path):
    return hashlib.sha256(f"{root}/{path}".encode("utf-8")).hexdigest() + ".pdf"


def wanted_pdfs(bank):
    seen = {}
    for src in bank["sources"].values():
        for p in src.get("passages", []):
            pdf = p.get("pdf")
            if pdf and pdf.get("root") and pdf.get("path"):
                seen[(pdf["root"], pdf["path"])] = None
    return sorted(seen)


def request(method, url, key, data=None, headers=None):
    # A new-style secret key (sb_secret_...) is not a JWT and goes in `apikey` only; a legacy
    # service_role JWT also goes in Authorization.
    auth = {} if key.startswith("sb_") else {"Authorization": f"Bearer {key}"}
    req = urllib.request.Request(url, data=data, method=method, headers={"apikey": key, **auth, **(headers or {})})
    try:
        with urllib.request.urlopen(req, timeout=300) as r:
            return r.status, r.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode("utf-8", "replace")


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--bucket", default="thesis-references")
    ap.add_argument("--dry-run", action="store_true", help="list the PDFs and object names, upload nothing")
    a = ap.parse_args()

    root_map = roots()
    items = []
    for root, path in wanted_pdfs(json.loads(BANK.read_text(encoding="utf-8"))):
        base = root_map.get(root)
        file = (base / path) if base else None
        items.append((root, path, file if file and file.is_file() else None))
    missing = [f"{r}/{p}" for r, p, f in items if f is None]
    print(f"{len(items)} PDFs referenced by the citation bank; {len(items) - len(missing)} found locally.")
    for m in missing:
        print(f"  not found locally: {m}")
    if a.dry_run:
        for r, p, f in items:
            if f:
                print(f"  {object_name(r, p)}  {r}/{p}  ({f.stat().st_size // 1024} KB)")
        return 0

    env = load_env(REPO / ".env")
    url, key = env.get("SUPABASE_URL", "").rstrip("/"), env.get("SUPABASE_SERVICE_ROLE_KEY", "")
    if not url or not key:
        print("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env (git-ignored) first.", file=sys.stderr)
        return 2

    status, body = request("POST", f"{url}/storage/v1/bucket", key,
                           json.dumps({"id": a.bucket, "name": a.bucket, "public": False}).encode(),
                           {"Content-Type": "application/json"})
    if status in (200, 201):
        print(f"Created private bucket {a.bucket}.")
    elif "already exists" in body.lower() or status == 409:
        status, body = request("GET", f"{url}/storage/v1/bucket/{a.bucket}", key)
        if status == 200 and json.loads(body).get("public"):
            print(f"Bucket {a.bucket} is PUBLIC. Make it private in the dashboard first; nothing uploaded.", file=sys.stderr)
            return 3
        print(f"Bucket {a.bucket} exists and is private.")
    else:
        print(f"Could not create bucket {a.bucket}: HTTP {status} {body}", file=sys.stderr)
        return 1

    failed = 0
    for r, p, f in items:
        if not f:
            continue
        name = object_name(r, p)
        status, body = request("POST", f"{url}/storage/v1/object/{a.bucket}/{name}", key, f.read_bytes(),
                               {"Content-Type": "application/pdf", "x-upsert": "true"})
        ok = status in (200, 201)
        failed += not ok
        print(f"  {'ok  ' if ok else 'FAIL'} {r}/{p}" + ("" if ok else f"  HTTP {status} {body[:200]}"))
    print(f"Uploaded {len(items) - len(missing) - failed}, failed {failed}, not found locally {len(missing)}.")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
