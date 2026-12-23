"""Fake PlayClay server for integration mode (real BFF, fake upstream).

Serves the synthetic dataset in the PlayClay API shape (API_docs):
  POST /dev/baton/auth/playclay/login/v1   Login
  GET  /dev/playclay/leads                 Leads list and lead details (leadId + limit=1)
  GET  /dev/playclay/activity              Activities of one lead
Admin routes (QA only, used by tests to inject faults):
  GET  /__qa/health   POST /__qa/reset   POST /__qa/fault   POST /__qa/delete
  POST /__qa/empty    POST /__qa/expire  GET  /__qa/requests

Accepted sign-in comes from QA_USER / QA_PASSWORD at start-up. Nothing is
written to disk and no password is logged.

    python fake_playclay/server.py --port 4010
"""
from __future__ import annotations

import argparse
import base64
import json
import os
import secrets
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from utils.data_loader import envelope, iso, load_dataset, utcnow  # noqa: E402

LOGIN_PATH = "/dev/baton/auth/playclay/login/v1"
LEADS_PATH = "/dev/playclay/leads"
ACTIVITY_PATH = "/dev/playclay/activity"


class State:
    def __init__(self) -> None:
        self.lock = threading.Lock()
        self.user = os.environ.get("QA_USER", "")
        self.password = os.environ.get("QA_PASSWORD", "")
        self.reset()

    def reset(self) -> None:
        self.tokens: dict[str, str] = {}
        self.faults: dict[str, dict] = {}
        self.deleted: set[str] = set()
        self.empty = False
        self.log: list[dict] = []
        self.patches: dict[str, dict] = {}
        self.extra: dict[str, list[dict]] = {}


STATE = State()
DATA = load_dataset()


class Handler(BaseHTTPRequestHandler):
    server_version = "FakePlayClay/1.0"

    def log_message(self, fmt: str, *args) -> None:  # keep CI logs quiet
        if os.environ.get("QA_FAKE_VERBOSE"):
            super().log_message(fmt, *args)

    # ---------------------------------------------------------------- helpers
    def _json(self, status: int, body: object) -> None:
        raw = json.dumps(body).encode()
        self.send_response(status)
        self.send_header("content-type", "application/json")
        self.send_header("content-length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def _body(self) -> dict:
        n = int(self.headers.get("content-length") or 0)
        if not n:
            return {}
        try:
            return json.loads(self.rfile.read(n))
        except json.JSONDecodeError:
            return {}

    def _fault(self, target: str) -> bool:
        """Apply an injected fault. Returns True when the response was handled."""
        f = STATE.faults.get(target)
        if not f:
            return False
        kind = f.get("kind")
        if kind == "hang":
            time.sleep(float(f.get("seconds", 120)))
            return True
        if kind == "down":
            self.close_connection = True
            try:
                self.connection.shutdown(2)
            except OSError:
                pass
            return True
        if kind == "http":
            body = {k: f[k] for k in ("statusCode", "statusDescription") if k in f}
            self._json(int(f.get("status", 500)), body or {"message": "Internal error"})
            return True
        if kind == "business":
            self._json(200, envelope([], code=int(f.get("statusCode", 1500)),
                                     desc=f.get("statusDescription", "Internal server error")))
            return True
        if kind == "unauthorized":
            self._json(401, {"statusCode": 401, "statusDescription": "Token expired"})
            return True
        return False

    def _authorised(self) -> str | None:
        token = self.headers.get("authorization", "")
        return STATE.tokens.get(token)

    # ---------------------------------------------------------------- routes
    def do_GET(self) -> None:  # noqa: N802
        url = urlparse(self.path)
        q = {k: v[0] for k, v in parse_qs(url.query).items()}
        if url.path == "/__qa/health":
            return self._json(200, {"status": "ok", "leads": len(DATA.org_scenarios())})
        if url.path == "/__qa/requests":
            with STATE.lock:
                return self._json(200, {"requests": list(STATE.log)})
        if url.path not in (LEADS_PATH, ACTIVITY_PATH):
            return self._json(404, {"statusCode": 404, "statusDescription": "Not found"})
        target = "activity" if url.path == ACTIVITY_PATH else ("lead" if "leadId" in q else "leads")
        with STATE.lock:
            STATE.log.append({"method": "GET", "path": url.path, "query": q,
                              "authorization_present": bool(self.headers.get("authorization"))})
        if self._fault(target):
            return
        org = self._authorised()
        if org is None:
            return self._json(401, {"statusCode": 401, "statusDescription": "Unauthorized"})
        if q.get("orgId") != org:
            return self._json(200, envelope([], code=1003, desc="Organization has no access to leads"))
        now = utcnow()
        if target == "activity":
            sc = DATA.by_id(q.get("leadId", ""))
            acts = sc.activities(now, STATE.extra.get(sc.lead_id)) if sc and sc.raw["record"].get("org_id") == org else []
            off, lim = int(q.get("offset", 0)), int(q.get("limit", 100))
            return self._json(200, envelope(acts[off:off + lim], total=len(acts)))
        scen = [s for s in DATA.org_scenarios(org) if s.lead_id not in STATE.deleted]
        if STATE.empty:
            scen = []
        if target == "lead":
            hit = [s.lead(now, STATE.patches.get(s.lead_id)) for s in scen if s.lead_id == q["leadId"]]
            return self._json(200, envelope(hit[:1]))
        off, lim = int(q.get("offset", 0)), int(q.get("limit", 30))
        page = [s.lead(now, STATE.patches.get(s.lead_id)) for s in scen[off:off + lim]]
        total = len(scen) if q.get("includeTotal") == "true" else None
        return self._json(200, envelope(page, total=total))

    def do_POST(self) -> None:  # noqa: N802
        url = urlparse(self.path)
        body = self._body()
        if url.path.startswith("/__qa/"):
            return self._admin(url.path, body)
        if url.path != LOGIN_PATH:
            return self._json(404, {"statusCode": 404, "statusDescription": "Not found"})
        password = str(body.get("password", ""))
        if body.get("isEncrypted"):
            try:
                password = base64.b64decode(password).decode()
            except ValueError:
                password = ""
        with STATE.lock:
            STATE.log.append({"method": "POST", "path": url.path,
                              "body_keys": sorted(body.keys()), "appName": body.get("appName"),
                              "channel": body.get("channel"), "isEncrypted": body.get("isEncrypted"),
                              "userName_present": bool(body.get("userName")), "password_present": bool(password)})
        if self._fault("login"):
            return
        if not STATE.user or body.get("userName") != STATE.user or password != STATE.password:
            return self._json(200, {"statusCode": 1001, "statusDescription": "Invalid credentials"})
        token = "fake-cognito-" + secrets.token_urlsafe(24)
        STATE.tokens[token] = DATA.org_id
        return self._json(200, {
            "statusCode": 1000, "statusDescription": "Success", "cognitoToken": token,
            "externalId": "00000000-0000-4000-8000-000000000001", "userName": STATE.user,
            "firstName": "Rep", "lastName": "QA", "userId": 9001, "organizationId": DATA.org_id,
            "customerId": 77,
        })

    def _admin(self, path: str, body: dict) -> None:
        with STATE.lock:
            if path == "/__qa/reset":
                STATE.reset()
            elif path == "/__qa/fault":
                STATE.faults[body["target"]] = body
            elif path == "/__qa/delete":
                STATE.deleted.add(body["leadId"])
            elif path == "/__qa/empty":
                STATE.empty = bool(body.get("on", True))
            elif path == "/__qa/expire":
                STATE.tokens.clear()
            elif path == "/__qa/patch":
                STATE.patches.setdefault(body["leadId"], {}).update(body["fields"])
            elif path == "/__qa/add_activity":
                STATE.extra.setdefault(body["leadId"], []).append(
                    {"activity_type": body["activity_type"], "at": iso(utcnow())})
            else:
                return self._json(404, {"status": "unknown admin route"})
        self._json(200, {"status": "ok"})


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("--port", type=int, default=int(os.environ.get("FAKE_PLAYCLAY_PORT", 4010)))
    args = p.parse_args()
    if not STATE.user or not STATE.password:
        raise SystemExit("Set QA_USER and QA_PASSWORD for the fake PlayClay login")
    srv = ThreadingHTTPServer(("127.0.0.1", args.port), Handler)
    srv.daemon_threads = True
    print(f"fake PlayClay on http://127.0.0.1:{args.port} ({len(DATA.org_scenarios())} leads)", flush=True)
    srv.serve_forever()


if __name__ == "__main__":
    main()
