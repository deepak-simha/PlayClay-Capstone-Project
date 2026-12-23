"""Backends behind the SPA, one per run mode.

intercept / staging : InterceptBackend. Playwright answers every BFF call
                      (`/v1/*`, `/health`) from the synthetic dataset, in the
                      BFF contract shape (design.md 6.2.3).
integration         : IntegrationBackend. The developers' real BFF runs
                      against qa/automation/fake_playclay. Faults are injected
                      in the fake PlayClay, so the real BFF code handles them.
dev                 : DevBackend. Real hosted app. Scenario ids come from
                      test-data/dev-lead-ids.json; faults are injected on the
                      browser side only.

All tests talk to `Backend`, never to a mode directly.
"""
from __future__ import annotations

import json
import secrets
import urllib.request
from typing import Any
from urllib.parse import parse_qs, urlparse

from config.settings import TEST_DATA, Settings
from utils.data_loader import Dataset, envelope, iso, utcnow

from . import fake_ai

AI_SECTIONS = ("summary", "risks", "next-action")


def _cors(request) -> dict:
    try:
        origin = request.header_value("origin") or "*"
    except Exception:  # noqa: BLE001
        origin = "*"
    return {"access-control-allow-origin": origin, "access-control-allow-credentials": "true",
            "access-control-allow-headers": "content-type", "access-control-allow-methods": "GET,POST,OPTIONS"}


class Backend:
    mode = "base"
    simulated = False
    ai_content = False  # can the AI sections return content in this mode?

    def __init__(self, context, settings: Settings, data: Dataset):
        self.context = context
        self.settings = settings
        self.data = data

    # --- scenario data -------------------------------------------------
    def lead_id(self, scenario: str) -> str:
        return self.data.scenario(scenario).lead_id

    def raw(self, scenario: str) -> tuple[dict, list[dict]]:
        sc = self.data.scenario(scenario)
        now = utcnow()
        return sc.lead(now), sc.activities(now)

    # --- data changes and faults (per mode) -----------------------------
    def fault(self, target: str, kind: str, **kw: Any) -> None:
        """target: login | leads | lead | activity. kind: business | http | down | hang | unauthorized."""
        raise NotImplementedError

    def empty_leads(self) -> None:
        raise NotImplementedError

    def delete_lead(self, lead_id: str) -> None:
        raise NotImplementedError

    def expire_session(self) -> None:
        raise NotImplementedError

    def update_lead(self, lead_id: str, **fields: Any) -> None:
        raise NotImplementedError

    def add_activity(self, lead_id: str, activity_type: str) -> None:
        raise NotImplementedError

    def close(self) -> None:
        pass


class InterceptBackend(Backend):
    """Simulated BFF answered by Playwright routes."""

    mode = "intercept"
    simulated = True
    ai_content = True

    def __init__(self, context, settings, data):
        super().__init__(context, settings, data)
        self.sessions: set[str] = set()
        self.faults: dict[str, dict] = {}
        self.deleted: set[str] = set()
        self.empty = False
        self.ai_requests: list[dict] = []
        self.patches: dict[str, dict] = {}
        self.extra: dict[str, list[dict]] = {}
        self.bugs: set[str] = set()
        context.route(self._is_bff, self._handle)

    @staticmethod
    def _is_bff(url: str) -> bool:
        path = urlparse(url).path
        return path.startswith("/v1/") or path == "/health"

    # --- data changes and faults
    def fault(self, target, kind, **kw):
        self.faults[target] = {"kind": kind, **kw}

    def empty_leads(self):
        self.empty = True

    def delete_lead(self, lead_id):
        self.deleted.add(lead_id)

    def expire_session(self):
        self.sessions.clear()

    def update_lead(self, lead_id, **fields):
        self.patches.setdefault(lead_id, {}).update(fields)

    def add_activity(self, lead_id, activity_type):
        self.extra.setdefault(lead_id, []).append({"activity_type": activity_type, "at": iso(utcnow())})

    # --- routing
    def _session(self, request) -> str | None:
        cookie = request.all_headers().get("cookie", "")
        for part in cookie.split(";"):
            k, _, v = part.strip().partition("=")
            if k == "playclay.sid" and v in self.sessions:
                return v
        return None

    def _reply(self, route, request, status: int, body: Any, extra: dict | None = None):
        headers = _cors(request)
        if extra:
            headers.update(extra)
        route.fulfill(status=status, body=json.dumps(body), content_type="application/json", headers=headers)

    def _apply_fault(self, route, request, target: str, unreachable: str) -> bool:
        f = self.faults.get(target)
        if not f:
            return False
        kind = f["kind"]
        if kind == "hang":
            return True  # never answered: the BFF has no upstream timeout (O-11)
        if kind == "down":
            self._reply(route, request, 503, {"status": "error", "message": unreachable,
                                              "statusDescription": unreachable})
        elif kind == "business":
            desc = f.get("statusDescription", "Internal server error")
            status = 401 if target == "login" else 502
            self._reply(route, request, status, {"status": "error", "message": desc,
                                                 "statusCode": f.get("statusCode", 1500), "statusDescription": desc})
        elif kind == "http":
            desc = f.get("statusDescription") or f"PlayClay request failed (HTTP {f.get('status', 500)})"
            self._reply(route, request, 502, {"status": "error", "message": desc, "statusDescription": desc})
        elif kind == "unauthorized":
            self._reply(route, request, 401, {"status": "error", "message": "Token expired"})
        return True

    def _handle(self, route, request):
        url = urlparse(request.url)
        path, q = url.path, {k: v[0] for k, v in parse_qs(url.query).items()}
        method = request.method
        if method == "OPTIONS":
            return route.fulfill(status=204, headers=_cors(request))
        if path == "/health":
            return self._reply(route, request, 200, {"status": "ok"})
        if path == "/v1/auth/login" and method == "POST":
            return self._login(route, request)
        if path == "/v1/auth/logout":
            self.sessions.discard(self._session(request) or "")
            return self._reply(route, request, 200, {"status": "ok"},
                               {"set-cookie": "playclay.sid=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly"})
        if path == "/v1/auth/session":
            ok = self._session(request) is not None
            body: dict[str, Any] = {"authenticated": ok}
            if ok:
                body.update(userName=self.settings.credentials()[0], organizationId=self.data.org_id)
            return self._reply(route, request, 200, body)
        if self._session(request) is None:
            return self._reply(route, request, 401, {"status": "error", "message": "Not signed in",
                                                     "authenticated": False})
        now = utcnow()
        if path == "/v1/leads":
            if self._apply_fault(route, request, "leads", "PlayClay API is unreachable"):
                return None
            scen = [] if self.empty else [s for s in self.data.org_scenarios() if s.lead_id not in self.deleted]
            off, lim = int(q.get("offset", 0)), int(q.get("limit", 30))
            page = [s.lead(now, self.patches.get(s.lead_id)) for s in scen[off:off + lim]]
            return self._reply(route, request, 200, envelope(page, total=len(scen)))
        if path.startswith("/v1/leads/"):
            if self._apply_fault(route, request, "lead", "PlayClay API is unreachable"):
                return None
            lid = path.rsplit("/", 1)[-1]
            sc = self.data.by_id(lid)
            if not sc or lid in self.deleted or sc.raw["record"].get("org_id") != self.data.org_id:
                return self._reply(route, request, 404, {"status": "error", "message": "Lead not found",
                                                         "statusCode": 1000, "statusDescription": "Lead not found"})
            return self._reply(route, request, 200, envelope([sc.lead(now, self.patches.get(lid))]))
        if path == "/v1/activity":
            if self._apply_fault(route, request, "activity", "PlayClay API is unreachable"):
                return None
            sc = self.data.by_id(q.get("leadId", ""))
            acts = sc.activities(now, self.extra.get(sc.lead_id)) if sc else []
            off, lim = int(q.get("offset", 0)), int(q.get("limit", 100))
            return self._reply(route, request, 200, envelope(acts[off:off + lim], total=len(acts)))
        if path.startswith("/v1/analysis/"):
            section = path.rsplit("/", 1)[-1]
            body = request.post_data_json or {}
            self.ai_requests.append({"section": section, "body": body})
            if section not in fake_ai.HANDLERS:
                return self._reply(route, request, 404, {"status": "error", "message": "Unknown section"})
            return self._reply(route, request, 200,
                               {"status": "ok", "section": section, "data": fake_ai.HANDLERS[section](body, now)})
        return self._reply(route, request, 404, {"status": "error", "message": "Not found"})

    def _login(self, route, request):
        body = request.post_data_json or {}
        user, password = str(body.get("userName", "")).strip(), str(body.get("password", ""))
        if not user or not password:
            msg = "User name is required" if not user else "Password is required"
            return self._reply(route, request, 400, {"status": "error", "message": msg})
        if self._apply_fault(route, request, "login", "Authentication Service is unreachable"):
            return None
        exp_user, exp_pw = self.settings.credentials()
        if user != exp_user or password != exp_pw:
            return self._reply(route, request, 401, {"status": "error", "message": "Invalid credentials",
                                                     "statusCode": 1001})
        sid = secrets.token_urlsafe(18)
        self.sessions.add(sid)
        resp = {"status": "ok", "userName": user, "organizationId": self.data.org_id}
        if "token_in_login" in self.bugs:  # planted backend bug (MOCK_BUGS)
            resp["cognitoToken"] = "planted-" + sid
        return self._reply(route, request, 200, resp,
                           {"set-cookie": f"playclay.sid={sid}; Path=/; HttpOnly; SameSite=Lax"})


class StagingBackend(InterceptBackend):
    mode = "staging"


class IntegrationBackend(Backend):
    """Real BFF + fake PlayClay. Faults go to the fake PlayClay admin API."""

    mode = "integration"
    simulated = False
    ai_content = False

    def __init__(self, context, settings, data):
        super().__init__(context, settings, data)
        self._admin("/__qa/reset", {})

    def _admin(self, path: str, body: dict) -> None:
        req = urllib.request.Request(self.settings.fake_playclay_url + path, data=json.dumps(body).encode(),
                                     headers={"content-type": "application/json"}, method="POST")
        with urllib.request.urlopen(req, timeout=10) as resp:  # noqa: S310 - local fake server
            resp.read()

    def upstream_requests(self) -> list[dict]:
        with urllib.request.urlopen(self.settings.fake_playclay_url + "/__qa/requests", timeout=10) as resp:  # noqa: S310
            return json.loads(resp.read())["requests"]

    def fault(self, target, kind, **kw):
        if kind == "hang":
            kw.setdefault("seconds", self.settings.timeout_wait_s + 30)
        self._admin("/__qa/fault", {"target": target, "kind": kind, **kw})

    def empty_leads(self):
        self._admin("/__qa/empty", {"on": True})

    def delete_lead(self, lead_id):
        self._admin("/__qa/delete", {"leadId": lead_id})

    def expire_session(self):
        self._admin("/__qa/expire", {})

    def update_lead(self, lead_id, **fields):
        self._admin("/__qa/patch", {"leadId": lead_id, "fields": fields})

    def add_activity(self, lead_id, activity_type):
        self._admin("/__qa/add_activity", {"leadId": lead_id, "activity_type": activity_type})

    def close(self):
        try:
            self._admin("/__qa/reset", {})
        except OSError:
            pass


class DevBackend(Backend):
    """Real hosted app. Only browser-side faults are possible."""

    mode = "dev"
    simulated = False
    ai_content = True

    def __init__(self, context, settings, data):
        super().__init__(context, settings, data)
        path = TEST_DATA / "dev-lead-ids.json"
        self.ids: dict[str, str] = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}

    def _skip(self, why: str):
        import pytest
        pytest.skip(f"BLOCKED: {why}")

    def lead_id(self, scenario):
        lid = self.ids.get(scenario)
        if not lid or str(lid).startswith("<"):
            self._skip(f"no dev record mapped for scenario '{scenario}' in dev-lead-ids.json (owner: QA/BA)")
        return lid

    def raw(self, scenario):
        self._skip(f"expected values for '{scenario}' come from the rules-oracle test on dev records (owner: QA)")

    def fault(self, target, kind, **kw):
        paths = {"leads": "/v1/leads", "lead": "/v1/leads/", "activity": "/v1/activity", "login": "/v1/auth/login"}
        prefix = paths[target]

        def handler(route, request):
            p = urlparse(request.url).path
            if (target == "leads" and p != prefix) or (target != "leads" and not p.startswith(prefix)):
                return route.fallback()
            if kind == "hang":
                return None
            desc = kw.get("statusDescription", "Internal server error")
            return route.fulfill(status=502 if target != "login" else 401, headers=_cors(request),
                                 json={"status": "error", "message": desc, "statusDescription": desc,
                                       "statusCode": kw.get("statusCode", 1500)})
        self.context.route(lambda url: "/v1/" in url, handler)

    def empty_leads(self):
        self.context.route(lambda url: urlparse(url).path == "/v1/leads",
                           lambda route, request: route.fulfill(json=envelope([], total=0), headers=_cors(request)))

    def delete_lead(self, lead_id):
        self.context.route(lambda url: urlparse(url).path == f"/v1/leads/{lead_id}",
                           lambda route, request: route.fulfill(status=404, headers=_cors(request),
                                                                json={"status": "error", "message": "Lead not found",
                                                                      "statusDescription": "Lead not found"}))

    def expire_session(self):
        self.context.clear_cookies()

    def update_lead(self, lead_id, **fields):
        self._skip("dev data is never modified by QA (owner: QA)")

    def add_activity(self, lead_id, activity_type):
        self._skip("dev data is never modified by QA (owner: QA)")


def make_backend(context, settings: Settings, data: Dataset, bugs: set[str] | None = None) -> Backend:
    cls = {"intercept": InterceptBackend, "staging": StagingBackend,
           "integration": IntegrationBackend, "dev": DevBackend}[settings.mode]
    backend = cls(context, settings, data)
    if bugs and isinstance(backend, InterceptBackend):
        backend.bugs = set(bugs)
    return backend
