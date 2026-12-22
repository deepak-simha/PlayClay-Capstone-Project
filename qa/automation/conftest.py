"""Shared fixtures, markers and Allure labels.

Markers
  tc("TC-001")            CSV Test Case ID (traceability)
  req("R1.AC1", ...)      requirement / AC ids (traceability)
  smoke, security, a11y, perf
  modes("intercept", ...) run only in these modes (others: skip as not applicable)
  defect("DEF-001", modes=(...))  known open defect in qa/test-cases/defect-log.csv.
                          While the defect is Open the test is xfail(strict=True):
                          the assertion still runs and an unexpected pass fails the run.
"""
from __future__ import annotations

import csv
import os
import sys
from pathlib import Path

import allure
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent))

from backends import make_backend  # noqa: E402
from config.settings import TEST_CASES, get_settings  # noqa: E402
from pages import App  # noqa: E402
from utils.data_loader import load_dataset  # noqa: E402

SETTINGS = get_settings()


def _defects() -> dict[str, dict]:
    path = TEST_CASES / "defect-log.csv"
    if not path.exists():
        return {}
    with open(path, encoding="utf-8", newline="") as fh:
        return {r["ID"]: r for r in csv.DictReader(fh)}


def pytest_configure(config):
    for m in ("tc(id): CSV test case id", "req(*ids): requirement/AC ids", "smoke: smoke path",
              "security: security check", "a11y: accessibility check", "perf: performance check",
              "modes(*names): run only in these modes", "defect(id, modes=None): known open defect"):
        config.addinivalue_line("markers", m)


def pytest_collection_modifyitems(config, items):
    defects = _defects()
    for item in items:
        m = item.get_closest_marker("modes")
        if m and SETTINGS.mode not in m.args:
            item.add_marker(pytest.mark.skip(reason=f"N/A in {SETTINGS.mode} mode (runs in: {', '.join(m.args)})"))
        for d in item.iter_markers("defect"):
            did = d.args[0]
            only = d.kwargs.get("modes")
            if only and SETTINGS.mode not in only:
                continue
            row = defects.get(did)
            if row is None:
                raise pytest.UsageError(f"{item.nodeid}: defect {did} is not in defect-log.csv")
            if row.get("Status", "").strip().lower() == "open":
                item.add_marker(pytest.mark.xfail(strict=True, reason=f"{did} (Open): {row['Title']}"))


# --------------------------------------------------------------------------- fixtures
@pytest.fixture(scope="session")
def settings():
    return SETTINGS


@pytest.fixture(scope="session")
def dataset():
    return load_dataset()


@pytest.fixture(scope="session")
def browser_context_args(browser_context_args):
    return {**browser_context_args, "timezone_id": "UTC", "locale": "en-US",
            "viewport": {"width": 1440, "height": 900}}


@pytest.fixture(scope="session")
def browser_type_launch_args(browser_type_launch_args):
    return {**browser_type_launch_args,
            "args": ["--disable-features=LocalNetworkAccessChecks,PrivateNetworkAccessSendPreflights"]}


@pytest.fixture
def backend(context, settings, dataset):
    bugs = {b for b in os.environ.get("QA_BACKEND_BUGS", "").split(",") if b}
    b = make_backend(context, settings, dataset, bugs)
    yield b
    b.close()


class Network:
    """Every browser request in the test (method, url, post body)."""

    def __init__(self, context):
        self.requests: list[dict] = []
        context.on("request", self._on)

    def _on(self, req):
        try:
            body = req.post_data
        except Exception:  # noqa: BLE001
            body = None
        self.requests.append({"method": req.method, "url": req.url, "body": body,
                              "type": req.resource_type})

    def api(self) -> list[dict]:
        return [r for r in self.requests if r["type"] in ("xhr", "fetch")]

    def to(self, path_part: str, method: str | None = None) -> list[dict]:
        return [r for r in self.api() if path_part in r["url"] and (method is None or r["method"] == method)]

    def clear(self):
        self.requests.clear()


@pytest.fixture
def network(context):
    return Network(context)


@pytest.fixture
def dialogs(page):
    seen: list[str] = []

    def on_dialog(d):
        seen.append(d.message)
        d.dismiss()
    page.on("dialog", on_dialog)
    return seen


@pytest.fixture
def app(page, backend, network, settings):
    page.set_default_timeout(15_000)
    throttle = float(os.environ.get("QA_CPU_THROTTLE", "0") or 0)
    if throttle > 1:  # simulate a slow CI runner locally (Chromium DevTools)
        cdp = page.context.new_cdp_session(page)
        cdp.send("Emulation.setCPUThrottlingRate", {"rate": throttle})
    if settings.real_bff and not settings.credentials()[0]:
        pytest.skip("BLOCKED: QA_USER / QA_PASSWORD not set for this mode (owner: QA lead)")
    return App(page, settings)


@pytest.fixture
def signed_in(app):
    app.login()
    return app


@pytest.fixture(autouse=True)
def _allure_labels(request, settings):
    node = request.node
    for m in node.iter_markers("tc"):
        allure.dynamic.label("tc", m.args[0])
        allure.dynamic.tag(m.args[0])
    for m in node.iter_markers("req"):
        for r in m.args:
            allure.dynamic.label("requirement", r)
            allure.dynamic.tag(r)
    for name in ("smoke", "security", "a11y", "perf"):
        if node.get_closest_marker(name):
            allure.dynamic.tag(name)
    allure.dynamic.label("mode", settings.mode)
    allure.dynamic.parameter("mode", settings.mode)
    if node.function.__doc__:
        allure.dynamic.title(node.function.__doc__.strip().splitlines()[0])
    yield


@pytest.hookimpl(hookwrapper=True)
def pytest_runtest_makereport(item, call):
    outcome = yield
    rep = outcome.get_result()
    if rep.when == "call" and rep.failed and "page" in item.funcargs:
        try:
            page = item.funcargs["page"]
            allure.attach(page.screenshot(full_page=True), "screenshot", allure.attachment_type.PNG)
            allure.attach(page.url, "url", allure.attachment_type.TEXT)
        except Exception:  # noqa: BLE001
            pass
