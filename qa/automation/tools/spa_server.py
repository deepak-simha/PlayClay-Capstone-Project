"""Serve a built SPA folder with index.html fallback for client routes.

    python tools/spa_server.py --dir ../.work/spa/dist/playclay-lead-screens/browser --port 4200
"""
from __future__ import annotations

import argparse
import functools
import os
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


class SpaHandler(SimpleHTTPRequestHandler):
    def log_message(self, fmt: str, *args) -> None:
        if os.environ.get("QA_FAKE_VERBOSE"):
            super().log_message(fmt, *args)

    def send_head(self):  # noqa: D401
        path = Path(self.translate_path(self.path))
        if not path.exists() or (path.is_dir() and not (path / "index.html").exists()):
            self.path = "/index.html"
        return super().send_head()

    def end_headers(self) -> None:
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("--dir", required=True)
    p.add_argument("--port", type=int, default=4200)
    p.add_argument("--host", default="localhost")
    a = p.parse_args()
    root = Path(a.dir).resolve()
    if not (root / "index.html").exists():
        raise SystemExit(f"No index.html in {root}; run tools/prepare_app.py spa first")
    handler = functools.partial(SpaHandler, directory=str(root))
    srv = ThreadingHTTPServer((a.host, a.port), handler)
    srv.daemon_threads = True
    print(f"SPA {root.name} on http://{a.host}:{a.port}/", flush=True)
    srv.serve_forever()


if __name__ == "__main__":
    main()
