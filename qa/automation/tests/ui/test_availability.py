"""NFR6 availability: each v1 page shows the page or a clear error, never a silent hang.
The 30-second hang cases are TC-008, TC-025, TC-032 and TC-063 (also tagged NFR6)."""
from __future__ import annotations

import pytest

from tests.helpers import open_analysis


@pytest.mark.req("NFR6")
@pytest.mark.parametrize("page_name", ["sign-in", "leads", "lead-details", "lead-analysis"])
def test_nfr6_page_or_clear_error(app, backend, page_name, settings):
    """Each v1 page loads within the 30 s timeout (NFR6)"""
    if page_name == "sign-in":
        app.sign_in.open()
        app.sign_in.wait_ready()
        return
    app.login()
    app.leads.wait_loaded(timeout=settings.timeout_wait_s * 1000)
    if page_name == "leads":
        assert app.leads.row_count() > 0 or app.leads.error_text()
    elif page_name == "lead-details":
        app.details.open_lead(backend.lead_id("complete")).wait_loaded(timeout=settings.timeout_wait_s * 1000)
        assert app.details.has_lead() or app.details.page_error()
    else:
        open_analysis(app, backend, "complete")
        assert app.analysis.section_names() or app.analysis.page_error()


@pytest.mark.req("NFR6", "R7.AC2")
def test_nfr6_backend_down_shows_clear_error(app, backend):
    """When the Leads service is down the page shows an error instead of hanging (NFR6)"""
    backend.fault("leads", "down")
    app.login()
    app.leads.wait_loaded()
    assert app.leads.error_text(), "A clear error is shown"
