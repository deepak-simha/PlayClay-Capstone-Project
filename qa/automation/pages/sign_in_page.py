from __future__ import annotations

from playwright.sync_api import Locator

from locators import sign_in as L

from .base_page import BasePage


class SignInPage(BasePage):
    path = "sign-in"

    @property
    def username(self) -> Locator:
        return self.page.get_by_label(L.USERNAME_LABEL, exact=True)

    @property
    def password(self) -> Locator:
        return self.page.get_by_label(L.PASSWORD_LABEL, exact=True)

    @property
    def submit_button(self) -> Locator:
        return self.by_role(L.SUBMIT_ROLE)

    def wait_ready(self) -> "SignInPage":
        self.username.wait_for(state="visible", timeout=15_000)
        return self

    def fill(self, user: str | None, password: str | None) -> None:
        if user is not None:
            self.username.fill(user)
        if password is not None:
            self.password.fill(password)

    def click_submit(self) -> None:
        """Click Sign in the way a user does, even if the button is disabled."""
        btn = self.submit_button
        if btn.is_enabled():
            btn.click()
        else:
            btn.click(force=True, timeout=3_000)

    def sign_in(self, user: str, password: str) -> None:
        self.wait_ready()
        self.fill(user, password)
        self.click_submit()

    def wait_for_field_errors(self, count: int = 1, timeout: float = 5_000) -> None:
        """Wait until at least `count` field messages are shown; returns quietly on timeout
        so the test assertion reports what was (not) shown."""
        try:
            self.page.wait_for_function(
                "([sel, n]) => document.querySelectorAll(sel).length >= n", arg=[L.FIELD_ERROR, count],
                timeout=timeout)
        except Exception:  # noqa: BLE001 - the assertion after this call reports the result
            pass

    def field_errors(self) -> list[str]:
        return [t.strip() for t in self.page.locator(L.FIELD_ERROR).all_inner_texts()]

    def form_error(self, timeout: float = 10_000) -> str:
        loc = self.page.locator(L.FORM_ERROR)
        loc.first.wait_for(state="visible", timeout=timeout)
        return loc.first.inner_text().strip()

    def form_error_now(self) -> str:
        loc = self.page.locator(L.FORM_ERROR)
        return loc.first.inner_text().strip() if loc.count() else ""
