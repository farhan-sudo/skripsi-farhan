#!/usr/bin/env python3
"""Local server for the Review Desk (`make review`).

Serves apps/review-desk/ as before, plus the reference PDFs under /refs/<root>/<path>, so the
Citations view can open a source at the page of a stored quotation. The PDFs are read from the
researcher's own folders and are never copied into the repository:

  referensi  $REVIEW_DESK_REFERENSI (or $ELIOS_REFERENSI), default ~/SKRIPSI/REFERENSI SKRIPSI
  books      $REVIEW_DESK_BOOKS (or $ELIOS_BOOKS), default <repo>/books (already git-ignored)

It binds to 127.0.0.1 only, serves only .pdf files under those two roots, and refuses any path
that leaves its root. A static host (for example GitHub Pages) has no /refs/; there the PDF button
uses the private Supabase bucket instead (U44, scripts/refs_to_supabase.py), once signed in.
Every response is sent with Cache-Control: no-store, so a reload after `git pull` gets the new app.
"""
import argparse
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

REPO = Path(__file__).resolve().parents[1]
APP = REPO / "apps" / "review-desk"


def roots():
    return {
        "referensi": Path(os.environ.get("REVIEW_DESK_REFERENSI") or os.environ.get("ELIOS_REFERENSI") or Path.home() / "SKRIPSI" / "REFERENSI SKRIPSI").expanduser(),
        "books": Path(os.environ.get("REVIEW_DESK_BOOKS") or os.environ.get("ELIOS_BOOKS") or REPO / "books").expanduser(),
    }


def resolve_ref(url_path, root_map):
    """Map /refs/<root>/<path> to a PDF inside that root, or None."""
    parts = unquote(urlsplit(url_path).path).split("/", 3)  # ['', 'refs', root, rest]
    if len(parts) < 4 or parts[1] != "refs" or parts[2] not in root_map or not parts[3]:
        return None
    base = root_map[parts[2]].resolve()
    target = (base / parts[3]).resolve()
    if base not in target.parents or target.suffix.lower() != ".pdf" or not target.is_file():
        return None
    return target


class Handler(SimpleHTTPRequestHandler):
    root_map = {}

    def end_headers(self):
        # No browser cache: after `git pull` a reload always gets the new app.js, never an old copy.
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def do_GET(self):
        if not self.path.startswith("/refs/"):
            return super().do_GET()
        target = resolve_ref(self.path, self.root_map)
        if target is None:
            return self.send_error(404, "Reference PDF not found in the local folders")
        data = target.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", "application/pdf")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_HEAD(self):
        if self.path.startswith("/refs/"):
            ok = resolve_ref(self.path, self.root_map) is not None
            self.send_response(200 if ok else 404)
            self.end_headers()
            return None
        return super().do_HEAD()


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--port", type=int, default=8765)
    a = ap.parse_args()
    Handler.root_map = roots()
    for name, path in Handler.root_map.items():
        print(f"Reference PDFs ({name}): {path}{'' if path.is_dir() else '  [not found: PDF buttons for this folder will fail]'}")
    server = ThreadingHTTPServer(("127.0.0.1", a.port), partial(Handler, directory=str(APP)))
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
