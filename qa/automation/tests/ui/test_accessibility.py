"""Accessibility: NFR7 (WCAG 2.2 AA on the four v1 pages; Q-B8).

axe-core scan with the WCAG 2.0/2.1/2.2 A and AA rules. Any violation fails the
test. Results are attached to Allure and written to reports/a11y/. Text meant
for screen readers must be visually hidden.
"""
from __future__ import annotations

import json

import allure
import pytest
from axe_playwright_python.sync_playwright import Axe

from config.settings import REPORTS
from tests.helpers import open_analysis

from utils import rules_oracle as oracle

TAGS = oracle.CONFIG["accessibility"]["axe_tags"]
SR_ONLY = ".sr-only, .visually-hidden, .cdk-visually-hidden, [class*='sr-only']"


def _scan(page, name: str) -> list[dict]:
    results = Axe().run(page, options={"runOnly": {"type": "tag", "values": TAGS}})
    out = REPORTS / "a11y"
    out.mkdir(parents=True, exist_ok=True)
    violations = results.response.get("violations", [])
    summary = [{"id": v["id"], "impact": v.get("impact"), "nodes": len(v.get("nodes", [])), "help": v.get("help")}
               for v in violations]
    (out / f"{name}.json").write_text(json.dumps(summary, indent=1), encoding="utf-8")
    allure.attach(json.dumps(summary, indent=1), f"axe-{name}", allure.attachment_type.JSON)
    print(f"axe {name}: {len(violations)} violation types {[s['id'] for s in summary]}")
    return summary


def _sr_only_hidden(page) -> list[str]:
    return page.evaluate(
        """(sel) => [...document.querySelectorAll(sel)].filter(el => {
              const r = el.getBoundingClientRect();
              return r.width > 1 || r.height > 1; }).map(el => el.outerHTML.slice(0, 80))""", SR_ONLY)


@pytest.mark.a11y
@pytest.mark.req("NFR7")
@pytest.mark.parametrize("page_name", ["sign-in", pytest.param("leads", marks=pytest.mark.defect("DEF-016")), "lead-details", "lead-analysis"])
def test_axe_wcag22_aa(app, backend, page_name):
    """axe WCAG 2.2 AA scan, 0 violations (NFR7)"""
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
    violations = _scan(app.page, page_name)
    assert violations == [], f"WCAG 2.2 AA violations on {page_name} (NFR7): {violations}"
    visible = _sr_only_hidden(app.page)
    assert visible == [], f"Screen-reader-only text must be visually hidden: {visible}"
