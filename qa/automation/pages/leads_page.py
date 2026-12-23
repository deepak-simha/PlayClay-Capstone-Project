from __future__ import annotations

import re
from dataclasses import dataclass

from playwright.sync_api import Locator

from locators import leads as L
from locators import shell as S

from .base_page import BasePage


@dataclass
class LeadRow:
    name: str
    company: str
    email: str
    phone: str
    source: str
    status: str
    owner: str
    created: str
    href: str


class LeadsPage(BasePage):
    path = "leads"

    def wait_loaded(self, timeout: float = 15_000) -> "LeadsPage":
        """Wait until the list, the empty state or an error is shown."""
        self.page.wait_for_function(
            """() => !document.querySelector("p.pc-status[role=status]") &&
                     (document.querySelector("div.table-wrap tbody tr") ||
                      document.querySelector("p.pc-error") || document.querySelector("p.pc-status"))""",
            timeout=timeout)
        return self

    def title(self) -> str:
        loc = self.page.locator(S.PAGE_TITLE)
        return loc.inner_text().strip() if loc.count() else ""

    def total_text(self) -> str:
        loc = self.page.locator(S.TOTAL)
        return loc.inner_text().strip() if loc.count() else ""

    def headers(self) -> list[str]:
        return [(h or "").strip() for h in self.page.locator(L.HEADER_CELLS).all_text_contents()]

    def rows(self) -> list[LeadRow]:
        out = []
        for tr in self.page.locator(L.ROWS).all():
            cells = [c.strip() for c in tr.locator("td").all_inner_texts()]
            cells += [""] * (8 - len(cells))
            link = tr.locator(L.NAME_LINK)
            out.append(LeadRow(*cells[:8], href=link.get_attribute("href") or "" if link.count() else ""))
        return out

    def row_count(self) -> int:
        return self.page.locator(L.ROWS).count()

    def row_for_href(self, lead_id: str) -> Locator:
        return self.page.locator(L.ROWS).filter(has=self.page.locator(f"a[href$='/leads/{lead_id}']"))

    def row_data(self, lead_id: str) -> LeadRow | None:
        for r in self.rows():
            if r.href.endswith(f"/leads/{lead_id}"):
                return r
        return None

    def open_lead(self, lead_id: str) -> None:
        self.page.locator(f"a.name-link[href$='/leads/{lead_id}']").click()

    def open_lead_by_name(self, name: str) -> None:
        self.page.locator(L.NAME_LINK, has_text=name).first.click()

    def filter(self, name: str = "", company: str = "") -> None:
        self.page.locator(L.FILTER_NAME).fill(name)
        self.page.locator(L.FILTER_COMPANY).fill(company)
        self.page.locator(L.SEARCH).click()
        self._wait_stable()

    def _wait_stable(self, checks: int = 3) -> None:
        """Wait until the row count stops changing after a re-render."""
        last, same = -1, 0
        for _ in range(40):
            n = self.row_count()
            same = same + 1 if n == last else 0
            if same >= checks:
                return
            last = n
            self.page.wait_for_timeout(100)

    def filter_controls_present(self) -> bool:
        return self.page.locator(L.FILTER_NAME).count() == 1 and self.page.locator(L.FILTER_COMPANY).count() == 1

    def error_text(self) -> str:
        loc = self.page.locator(L.ERROR)
        return loc.first.inner_text().strip() if loc.count() else ""

    def status_text(self) -> str:
        loc = self.page.locator(L.STATUS_TEXT)
        return " ".join(t.strip() for t in loc.all_inner_texts())

    def pager_present(self) -> bool:
        return self.page.locator(L.PAGER).count() == 1

    def page_label(self) -> str:
        loc = self.page.locator(L.PAGE_LABEL)
        return loc.inner_text().strip() if loc.count() else ""

    def next_page(self) -> None:
        self.by_role(L.NEXT).click()

    def previous_page(self) -> None:
        self.by_role(L.PREVIOUS).click()

    def write_controls(self) -> list[str]:
        rx = re.compile(L.WRITE_CONTROLS, re.I)
        found = [n for n in self.buttons_and_links() if rx.fullmatch(n)]
        if self.page.locator("tbody input[type=checkbox], thead input[type=checkbox]").count():
            found.append("row checkbox")
        return found
