"""Accessibility (report only: NFR7 has no pass criteria yet, O-12).

axe-core WCAG 2.1 A/AA scan of the four pages. Violations are attached to the
Allure report and written to reports/a11y/. The test fails only if the scan
cannot run, or if text meant for screen readers is visible on screen.
"""
from __future__ import annotations

import json

import allure
import pytest
from axe_playwright_python.sync_playwright import Axe

from config.settings import REPORTS
from tests.helpers import open_analysis

TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]
SR_ONLY = ".sr-only, .visually-hidden, .cdk-visually-hidden, [class*='sr-only']"


def _scan(page, name: str) -> int:
    results = Axe().run(page, options={"runOnly": {"type": "tag", "values": TAGS}})
    out = REPORTS / "a11y"
    out.mkdir(parents=True, exist_ok=True)
    violations = results.response.get("violations", [])
    summary = [{"id": v["id"], "impact": v.get("impact"), "nodes": len(v.get("nodes", [])), "help": v.get("help")}
               for v in violations]
    (out / f"{name}.json").write_text(json.dumps(summary, indent=1), encoding="utf-8")
    allure.attach(json.dumps(summary, indent=1), f"axe-{name}", allure.attachment_type.JSON)
    print(f"axe {name}: {len(violations)} violation types {[s['id'] for s in summary]}")
    return len(violations)


def _sr_only_hidden(page) -> list[str]:
    return page.evaluate(
        """(sel) => [...document.querySelectorAll(sel)].filter(el => {
              const r = el.getBoundingClientRect();
              return r.width > 1 || r.height > 1; }).map(el => el.outerHTML.slice(0, 80))""", SR_ONLY)


@pytest.mark.a11y
@pytest.mark.req("NFR7")
@pytest.mark.parametrize("page_name", ["sign-in", "leads", "lead-details", "lead-analysis"])
def test_axe_wcag21_aa_report(app, backend, page_name):
    """axe WCAG 2.1 AA scan (report only, NFR7 TBD)"""
    if page_name == "sign-in":
        app.sign_in.open()
        app.sign_in.wait_ready()
    else:
        app.login()
        app.leads.wait_loaded()
        if page_name == "lead-details":
            app.details.open_lead(backend.lead_id("complete")).wait_loaded()
        elif page_name == "lead-analysis":
            open_analysis(app, backend, "complete")
    count = _scan(app.page, page_name)
    assert count >= 0
    visible = _sr_only_hidden(app.page)
    assert visible == [], f"Screen-reader-only text must be visually hidden: {visible}"
