from __future__ import annotations

import re

from locators import lead_details as L

from .base_page import BasePage


class LeadDetailsPage(BasePage):
    def open_lead(self, lead_id: str) -> "LeadDetailsPage":
        self.open(f"leads/{lead_id}")
        return self

    def wait_loaded(self, timeout: float = 15_000) -> "LeadDetailsPage":
        self.page.wait_for_function(
            """() => document.querySelector("div.header-card h1") || document.querySelector("p.pc-error")""",
            timeout=timeout)
        return self

    def has_lead(self) -> bool:
        return self.page.locator(L.NAME).count() == 1

    def name(self) -> str:
        return self.page.locator(L.NAME).inner_text().strip()

    def status(self) -> str:
        loc = self.page.locator(L.STATUS_BADGE)
        return loc.first.inner_text().strip() if loc.count() else ""

    def company(self) -> str:
        loc = self.page.locator(L.COMPANY)
        return loc.inner_text().strip() if loc.count() else ""

    def owner(self) -> str:
        loc = self.page.locator(L.OWNER)
        return loc.inner_text().strip() if loc.count() else ""

    def breadcrumb(self) -> str:
        loc = self.page.locator(L.BREADCRUMB)
        return re.sub(r"\s+", " ", loc.inner_text()).strip() if loc.count() else ""

    def page_error(self) -> str:
        for t in self.page.locator(L.PAGE_ERROR).all():
            if t.locator("xpath=ancestor::section[contains(@class,'timeline')]").count() == 0:
                return t.inner_text().strip()
        return ""

    def analyse_button(self):
        return self.by_role(L.ANALYSE_ROLE)

    def analyse(self) -> None:
        self.analyse_button().click()

    def tiles(self) -> dict[str, str]:
        out = {}
        for art in self.page.locator(L.TILES).all():
            key = (art.locator("h2").text_content() or "").strip()
            out[key] = art.locator(L.TILE_VALUE).inner_text().strip()
        return out

    def about(self) -> dict[str, str]:
        out = {}
        for row in self.page.locator(L.ABOUT_ROWS).all():
            out[(row.locator("dt").text_content() or "").strip()] = row.locator("dd").inner_text().strip()
        return out

    def show_empty_fields(self) -> None:
        btn = self.page.locator(L.SHOW_EMPTY)
        if btn.count() and "Show" in btn.inner_text():
            btn.click()

    def timeline_entries(self) -> list[str]:
        return [re.sub(r"\s+", " ", t).strip() for t in self.page.locator(L.TIMELINE_ENTRIES).all_inner_texts()]

    def timeline_message(self) -> str:
        texts = self.page.locator(f"{L.TIMELINE_STATUS}, {L.TIMELINE_ERROR}").all_inner_texts()
        return " ".join(t.strip() for t in texts)

    def timeline_error(self) -> str:
        loc = self.page.locator(L.TIMELINE_ERROR)
        return loc.first.inner_text().strip() if loc.count() else ""

    def next_up_text(self) -> str:
        loc = self.page.locator(L.NEXT_UP)
        return re.sub(r"\s+", " ", loc.inner_text()).strip() if loc.count() else ""

    def status_path_stages(self) -> list[str]:
        """Stages of the status path, if the page renders one."""
        loc = self.page.locator(L.STATUS_PATH)
        if not loc.count():
            return []
        return [(s or "").strip() for s in loc.first.locator("li").all_text_contents() if (s or "").strip()]

    def current_stage(self) -> str:
        loc = self.page.locator(L.STATUS_PATH).first.locator(L.STATUS_CURRENT)
        return (loc.first.text_content() or "").strip() if loc.count() else ""

    def write_controls(self) -> list[str]:
        rx = re.compile(L.WRITE_CONTROLS, re.I)
        return [n for n in self.buttons_and_links() if rx.fullmatch(n)]
