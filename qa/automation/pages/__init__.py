"""Page Object Model. Tests use `App` and never raw locators."""
from __future__ import annotations

from playwright.sync_api import Page

from config.settings import Settings

from .analysis_page import AnalysisPage
from .base_page import BasePage
from .lead_details_page import LeadDetailsPage
from .leads_page import LeadsPage
from .sign_in_page import SignInPage


class App:
    def __init__(self, page: Page, settings: Settings):
        self.page = page
        self.settings = settings
        self.sign_in = SignInPage(page, settings)
        self.leads = LeadsPage(page, settings)
        self.details = LeadDetailsPage(page, settings)
        self.analysis = AnalysisPage(page, settings)
        self.base = BasePage(page, settings)

    def login(self) -> None:
        user, password = self.settings.credentials()
        self.sign_in.open()
        self.sign_in.sign_in(user, password)
        self.base.wait_for_route(r"leads", timeout=20_000)

    def bff_get(self, path: str) -> dict:
        """GET a BFF route from inside the page (same cookies and routes as the SPA)."""
        url = self.settings.bff_url + path
        return self.page.evaluate(
            """async (u) => { const r = await fetch(u, {credentials: 'include'});
                              let body = null; try { body = await r.json(); } catch (e) {}
                              return {status: r.status, body}; }""", url)

    def storage(self) -> dict:
        """localStorage, sessionStorage, readable cookies and IndexedDB names."""
        return self.page.evaluate(
            """async () => {
                const dump = (s) => Object.fromEntries(Object.keys(s).map(k => [k, s.getItem(k)]));
                let idb = [];
                try { idb = (await indexedDB.databases()).map(d => d.name); } catch (e) {}
                return {local: dump(localStorage), session: dump(sessionStorage),
                        cookie: document.cookie, indexedDB: idb};
            }""")


__all__ = ["App", "AnalysisPage", "BasePage", "LeadDetailsPage", "LeadsPage", "SignInPage"]
