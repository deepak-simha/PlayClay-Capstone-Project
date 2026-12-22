"""Page Object base class."""
from __future__ import annotations

import re
from urllib.parse import urlparse

from playwright.sync_api import Locator, Page, expect

from config.settings import Settings
from locators import shell as L


class BasePage:
    path = ""

    def __init__(self, page: Page, settings: Settings):
        self.page = page
        self.settings = settings

    # --- navigation
    def url_for(self, path: str) -> str:
        return self.settings.app_url + path.lstrip("/")

    def open(self, path: str | None = None) -> "BasePage":
        self.page.goto(self.url_for(self.path if path is None else path), wait_until="domcontentloaded")
        return self

    def reload(self) -> None:
        self.page.reload(wait_until="domcontentloaded")

    def route(self) -> str:
        """Current SPA route, relative to the app base URL (no leading slash)."""
        base = urlparse(self.settings.app_url).path
        path = urlparse(self.page.url).path
        return path[len(base):] if path.startswith(base) else path.lstrip("/")

    def wait_for_route(self, pattern: str, timeout: float = 10_000) -> None:
        regex = re.compile(re.escape(self.settings.app_url) + pattern + r"(\?.*)?$")
        self.page.wait_for_url(regex, timeout=timeout)

    def is_on(self, pattern: str) -> bool:
        return re.fullmatch(pattern, self.route()) is not None

    def by_role(self, spec: tuple[str, str], scope: Locator | None = None) -> Locator:
        role, kwargs = _role(spec)
        return (scope or self.page).get_by_role(role, **kwargs)

    # --- shell
    def sign_out(self) -> None:
        self.by_role(L.SIGN_OUT_ROLE).click()

    def sign_out_button(self) -> Locator:
        return self.by_role(L.SIGN_OUT_ROLE)

    def greeting(self) -> str:
        loc = self.page.locator(L.GREETING)
        return loc.inner_text() if loc.count() else ""

    def body_text(self) -> str:
        return self.page.locator("body").inner_text()

    def buttons_and_links(self) -> list[str]:
        names = self.page.locator("button, a, [role=button], [role=menuitem]").all_inner_texts()
        return [re.sub(r"\s+", " ", n).strip() for n in names if n.strip()]

    def expect_visible(self, loc: Locator, timeout: float = 10_000) -> None:
        expect(loc).to_be_visible(timeout=timeout)


def _role(spec: tuple[str, str]) -> tuple[str, dict]:
    role, name = spec
    if name.startswith("^"):
        return role, {"name": re.compile(name)}
    return role, {"name": name, "exact": True}


def role_args(spec: tuple[str, str]):
    role, kwargs = _role(spec)
    return role, kwargs
