"""Performance and freshness: automation CSV rows TC-101, TC-102 and the NFR1 target.

NFR2 tests change the lead's data in the backend and move the browser clock
(Playwright clock) instead of waiting 10 or 20 real minutes (O-10 agreed).
"""
from __future__ import annotations

import statistics
import time

import pytest

from tests.helpers import open_analysis
from utils import csv_cases
from utils import rules_oracle as oracle


def _advance(app, minutes: int) -> None:
    app.page.clock.install()
    app.page.clock.fast_forward(minutes * 60 * 1000)
    app.base.reload()
    app.analysis.wait_loaded()


@pytest.mark.perf
@pytest.mark.tc("TC-101")
@pytest.mark.req("NFR2")
def test_tc_101_analysis_freshness_10_min(signed_in, backend):
    """Analysis freshness - 10 min"""
    exp = csv_cases.expected("TC-101")
    lead, _ = open_analysis(signed_in, backend, "complete")
    before = signed_in.analysis.trends()["Emails"].d30
    backend.add_activity(lead["_id"], "email")
    _advance(signed_in, 10)
    after = signed_in.analysis.trends()["Emails"].d30
    assert after == before + 1, f"Analysis reflects the new activity. {exp} | emails 30d {before} -> {after}"


@pytest.mark.perf
@pytest.mark.tc("TC-102")
@pytest.mark.req("NFR2")
def test_tc_102_stale_cache_20_min(signed_in, backend):
    """Stale cache - 20 min"""
    exp = csv_cases.expected("TC-102")
    lead, _ = open_analysis(signed_in, backend, "complete")
    assert signed_in.analysis.snapshot()["Status"] == "Working"
    backend.update_lead(lead["_id"], lead_status="Contacted")
    _advance(signed_in, 20)
    assert signed_in.analysis.snapshot()["Status"] == "Contacted", \
        f"Analysis updated, not stale cached data. {exp}"


@pytest.mark.perf
@pytest.mark.req("NFR1")
def test_nfr1_cached_analysis_load_p95(signed_in, backend, settings):
    """Cached Lead Analysis page loads within 3 s at p95 (NFR1)"""
    open_analysis(signed_in, backend, "complete")  # warm the cache
    times = []
    for _ in range(settings.perf_runs):
        start = time.perf_counter()
        signed_in.base.reload()
        signed_in.analysis.wait_loaded()
        times.append(time.perf_counter() - start)
    times.sort()
    p95 = times[max(0, int(round(0.95 * len(times))) - 1)]
    limit = oracle.CONFIG["nfr1_p95_seconds"]["value"]
    print(f"NFR1 warm-cache loads (s): {[round(t, 2) for t in times]} p95={p95:.2f} "
          f"median={statistics.median(times):.2f}")
    assert p95 <= limit, f"p95 {p95:.2f}s > {limit}s"
