# Test ids: requests to developers

The SPA (`playclay-app/src`) has no `data-testid` attributes. QA locators use
labels, roles, `aria-label`, CSS classes and the few `data-*` attributes the app
renders (`data-section`, `data-status`, `data-result`). Classes and text change
with styling and copy, so these tests break more easily than they should.

QA has not changed any app file. When an id below is added, only the matching
file in `qa/automation/locators/` changes.

| Req | Page | Element | Wanted id | Used today | QA locator file |
|---|---|---|---|---|---|
| DR-01 | Sign-in | user name / password inputs, submit | `signin-username`, `signin-password`, `signin-submit` | label "User name", label "Password", button "Sign in" | `locators/sign_in.py` |
| DR-01 | Sign-in | field errors, form error | `signin-username-error`, `signin-password-error`, `signin-error` | `p.field-error[role=alert]`, `p.pc-error[role=alert]` | `locators/sign_in.py` |
| DR-02 | Shell | sign out, greeting, title, total | `shell-signout`, `shell-greeting`, `page-title`, `page-total` | button "Sign out", `.hello`, `h1.page-title`, `.total-pill` | `locators/shell.py` |
| DR-03 | Leads | table, row per lead, each cell | `leads-table`, `lead-row-{id}`, `lead-name`, `lead-company`, `lead-email`, `lead-phone`, `lead-source`, `lead-status`, `lead-owner`, `lead-created` | `div.table-wrap table`, `tbody tr`, cell position | `locators/leads.py` |
| DR-03 | Leads | filters, search, pager, empty, error | `leads-filter-name`, `leads-filter-company`, `leads-search`, `leads-pager`, `leads-empty`, `leads-error` | aria-labels, `nav[aria-label=Pagination]`, `p.pc-status`, `p.pc-error` | `locators/leads.py` |
| DR-04 | Lead Details | header, analyse button | `detail-name`, `detail-status`, `detail-company`, `detail-owner`, `detail-analyse` | `div.header-card h1`, `.pc-badge`, `.company`, `.owner-label`, link "Analyse lead" | `locators/lead_details.py` |
| DR-04 | Lead Details | status path with current stage | `status-path`, each stage `status-stage-{name}` with `aria-current="step"` | `ol[aria-label="Lead status path"] li`, current = `li.current` | `locators/lead_details.py` |
| DR-04 | Lead Details | tiles, About rows, timeline, Next up | `tile-status`, `tile-days`, `tile-revenue`, `tile-open`, `tile-last`, `about-row-{key}`, `timeline-entry`, `timeline-empty`, `timeline-error`, `next-up` | `div.tiles article h2`, `aside.about dl > div`, `section.timeline ...`, `aside.next-up` | `locators/lead_details.py` |
| DR-05 | Analysis | snapshot values | `snapshot-status`, `snapshot-source`, `snapshot-owner`, `snapshot-age`, `snapshot-completeness`, `snapshot-missing` | `dl.facts dt/dd` (labels are CSS upper-case), badge, `p.gap` | `locators/analysis.py` |
| DR-05 | Analysis | fit score, band, criteria | `fit-score`, `fit-band`, `fit-criterion-{id}` with `data-result` | `p.score`, `ul.criteria li em[data-result]` | `locators/analysis.py` |
| DR-05 | Analysis | activity trend cells | `activity-trend-{channel}-{30\|60\|90}` | `table.trends tbody tr td` by position | `locators/analysis.py` |
| DR-05 | Analysis | AI statements, sources, risks | `ai-statement`, `source-chip` with `data-source-ref="<field>"`, `risk-item` | `ul.grounded li`, `.chip`, `li.risk-row` | `locators/analysis.py` |
| DR-05 | Analysis | next action, decision | `nba-action` with `data-action-id`, `nba-reason`, `nba-accept`, `nba-dismiss`, `nba-recorded`, `nba-error` | `.nba-action`, `.nba-reason`, buttons, `p.ok`, `p.pc-error.strip` | `locators/analysis.py` |
| DR-06 | Analysis | analysis time and ICP version as separate elements | `analysis-generated-at` (ISO in `datetime`), `analysis-icp-version` | one text line `p.meta-line` | `locators/analysis.py` |
| DR-07 | Analysis | real source links (not only "Lead field") | `source-chip` with `data-source-ref` | chips now show the field name (DEF-006 fixed); a test id is still useful | `locators/analysis.py` |

Other testability requests (no app change made by QA):

- DR-08: expose the session lifetime and an upstream request timeout as config (DEF-004, O-11).
- DR-09: a staged/mock AI response switch on the BFF (`design.md` 13 mentions an optional flag) so AI rendering can be tested on staging without Bedrock.
- DR-10: a second ICP rules version for R20.AC2.
- DR-11: done in 79910fe (`computedHints`).

Developer reply (2026-12-22): DR-01..07, DR-09 and DR-10 were not added in this batch; DR-08 and DR-11 are done.
