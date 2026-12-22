from __future__ import annotations

import re
from dataclasses import dataclass

from playwright.sync_api import Locator

from locators import analysis as L

from .base_page import BasePage


@dataclass
class FitRow:
    label: str
    value: str
    result: str


@dataclass
class Trend:
    channel: str
    d30: int
    d60: int
    d90: int


def _t(s: str) -> str:
    return re.sub(r"\s+", " ", s or "").strip()


class AnalysisPage(BasePage):
    def open_lead(self, lead_id: str) -> "AnalysisPage":
        self.open(f"leads/{lead_id}/analysis")
        return self

    def wait_loaded(self, timeout: float = 20_000) -> "AnalysisPage":
        self.page.wait_for_function(
            """() => document.querySelectorAll("section[data-section]").length >= 6 ||
                     document.querySelector("p.pc-error[role=alert]:not(section *)") ||
                     (document.querySelector("p.pc-error") && !document.querySelector("section[data-section]"))""",
            timeout=timeout)
        return self

    # --- page level
    def page_error(self) -> str:
        for loc in self.page.locator(L.PAGE_ERROR).all():
            if loc.locator("xpath=ancestor::section[@data-section]").count() == 0:
                return loc.inner_text().strip()
        return ""

    def meta(self) -> str:
        loc = self.page.locator(L.META)
        return _t(loc.inner_text()) if loc.count() else ""

    def section_names(self) -> list[str]:
        return [_t(t) for t in self.page.locator(f"{L.ALL_SECTIONS} > header h2").all_inner_texts()]

    def section(self, name: str) -> Locator:
        return self.page.locator(L.SECTION.format(name=name))

    def section_text(self, name: str) -> str:
        sec = self.section(name)
        return _t(sec.inner_text()) if sec.count() else ""

    def section_error(self, name: str) -> str:
        loc = self.section(name).locator(L.SECTION_ERROR)
        return _t(loc.first.inner_text()) if loc.count() else ""

    def section_empty(self, name: str) -> str:
        loc = self.section(name).locator(L.SECTION_EMPTY)
        return _t(loc.first.inner_text()) if loc.count() else ""

    def section_badge(self, name: str) -> str:
        loc = self.section(name).locator(L.BADGE)
        return _t(loc.inner_text()) if loc.count() else ""

    # --- Snapshot
    def snapshot(self) -> dict[str, str]:
        out = {}
        sec = self.section("Snapshot")
        for row in sec.locator(L.FACTS).all():
            out[_t(row.locator("dt").text_content())] = _t(row.locator("dd").inner_text())
        out["_badge"] = self.section_badge("Snapshot")
        gap = sec.locator(L.GAP)
        out["_missing"] = _t(gap.first.inner_text()) if gap.count() else ""
        ok = sec.locator(L.OK)
        out["_ok"] = _t(ok.first.inner_text()) if ok.count() else ""
        return out

    # --- Fit
    def fit_score_text(self) -> str:
        loc = self.section("Fit").locator(L.FIT_SCORE)
        return _t(loc.inner_text()) if loc.count() else ""

    def fit_rows(self) -> list[FitRow]:
        rows = []
        for li in self.section("Fit").locator(L.FIT_ROWS).all():
            rows.append(FitRow(_t(li.locator("strong").inner_text()), _t(li.locator("span").inner_text()),
                               _t(li.locator(L.FIT_RESULT).inner_text())))
        return rows

    def fit_result(self, label: str) -> str:
        for r in self.fit_rows():
            if r.label.lower() == label.lower():
                return r.result
        return ""

    # --- Activity
    def trends(self) -> dict[str, Trend]:
        out = {}
        for tr in self.section("Activity").locator(L.TREND_ROWS).all():
            c = [_t(x) for x in tr.locator("td").all_inner_texts()]
            if len(c) >= 4:
                out[c[0]] = Trend(c[0], int(c[1]), int(c[2]), int(c[3]))
        return out

    def activity_timeline(self) -> list[str]:
        return [_t(t) for t in self.section("Activity").locator(L.TIMELINE).all_inner_texts()]

    # --- AI sections
    def statements(self, section: str = "AI summary") -> list[tuple[str, int]]:
        out = []
        for li in self.section(section).locator(L.GROUNDED).all():
            out.append((_t(li.locator("p").first.inner_text()), li.locator(L.CHIP).count()))
        return out

    def chips(self, section: str) -> list[str]:
        return [_t(c) for c in self.section(section).locator(L.CHIP).all_text_contents()]

    def risks(self) -> list[str]:
        return [_t(t) for t in self.section("Risks and gaps").locator(L.RISK_ROWS).all_inner_texts()]

    def next_action_label(self) -> str:
        loc = self.section("Next best action").locator(L.NBA_ACTION)
        return _t(loc.inner_text()) if loc.count() else ""

    def next_action_reason(self) -> str:
        loc = self.section("Next best action").locator(L.NBA_REASON)
        return _t(loc.inner_text()) if loc.count() else ""

    def accept_button(self) -> Locator:
        return self.by_role(L.ACCEPT, self.section("Next best action"))

    def dismiss_button(self) -> Locator:
        return self.by_role(L.DISMISS, self.section("Next best action"))

    def decide(self, decision: str, timeout: float = 10_000) -> str:
        """Click Accept or Dismiss and wait until the page confirms or reports an error.
        Returns the Next best action section text."""
        btn = self.accept_button() if decision == "accept" else self.dismiss_button()
        btn.wait_for(state="visible", timeout=timeout)
        self.page.wait_for_load_state("networkidle", timeout=timeout)
        btn.click()
        sec = self.section("Next best action")
        try:
            sec.locator(f"{L.OK}, {L.DECISION_ERROR}").first.wait_for(state="visible", timeout=timeout)
        except Exception:  # noqa: BLE001 - caller asserts on the returned text
            pass
        return self.section_text("Next best action")

    def decision_error(self) -> str:
        loc = self.section("Next best action").locator(L.DECISION_ERROR)
        return _t(loc.first.inner_text()) if loc.count() else ""
