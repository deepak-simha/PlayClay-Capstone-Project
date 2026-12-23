# QA Analysis (Step 0)

Status: **CONFIRMED.** Decisions D1-D8 and the O-item replies were received and are applied as described in section 0.1.
Product: PlayClay Lead screens (Sign-in, Leads, Lead Details, Lead Analysis). Spec ID `SPEC-playclay-lead-screens`.

## 0. Decisions I need from you before Step 1

| # | Question | My proposal |
|---|---|---|
| D1 | **Branch base.** You asked for `feature/qa-suite` from latest `main`. `main` is at `c5cd192` and holds `requirements.md` v2.5 and only the SPA. The BFF, the analysis page and requirements v2.11 exist only on `feature/capstone-complete-adr13-ui-ci`. | Create `feature/qa-suite` from the dev feature branch so the specs and the app under test match, and open the PR against that branch. If you want `main`, QA will test an older spec and the CSV will not match it. |
| D2 | **CSV column mapping** (section 7.1). Headers differ from the expected ones. | Accept the mapping in 7.1. |
| D3 | **Rows I propose to move from automation to manual** (section 7.4): TC-071, 073, 074, 076, 094, 096, 107, 108, 131, 157. They test the BFF internals (validator, Bedrock payload, server session) or semantic AI wording, which the browser cannot observe. | Move them. Each already has a manual twin or a BFF unit test owner. |
| D4 | **Test architecture.** The browser talks only to the BFF, so scenarios (missing owner, API failure, 500 activities) are created by intercepting the BFF JSON with Playwright on both mock and dev. Real dev records are used only for the smoke, rules-oracle and `dev-lead-ids.json` tests. | Approve. Dev data is never modified. |
| D5 | **CSV values are not used as test data.** The CSV contained a user name and password (now replaced by `<QA_USER>` / `<QA_PASSWORD>`). Under rules 2 and 3, tests use generated `*.example` users on the mock and `QA_USER`/`QA_PASSWORD` on dev. The CSV file itself is stored unchanged. If those are a real account, rotate the password. | Approve. |
| D6 | **Open items O-1 to O-11** (section 4). Items marked BLOCKED will skip with "BLOCKED: ...". | Give rulings, or accept BLOCKED for now. |
| D7 | **Deploy workflow name for `workflow_run`.** The only workflow is `CI/CD (staging)` (`ci-cd.yml`). It deploys the SPA to GitHub Pages only. The BFF has no staging host (Q18 open), so there is no dev URL a login can work against yet. | Use `CI/CD (staging)` as the trigger name, and keep `target=dev` skipping cleanly until `QA_APP_URL` exists. |
| D8 | **Python version.** This machine has Python 3.14.3, CI is pinned to 3.12 as you asked. | Pin versions that install on both. I will test on 3.14 here and 3.12 in CI. |

## 0.1 Decisions applied (confirmation received)

| # | Decision | How it is applied |
|---|---|---|
| D1 | Branch `feature/qa-suite` from `feature/capstone-complete-adr13-ui-ci`; PR base = that branch (main if it is merged first) | Done. Only `qa/` and `.github/workflows/qa.yml` change |
| D2 | Column mapping in 7.1 | `utils/csv_cases.py` |
| D3 | Rows TC-071, 073, 074, 076, 094, 096, 107, 108, 131, 157 moved to manual | `MOVED_TO_MANUAL` in `utils/csv_cases.py`, listed in `manual-test-cases.xlsx` with the reason. The parts of TC-094/096/107/108/131 that the real BFF exposes are also checked in `tests/api/test_bff_contract.py` (integration mode) |
| D4 | Scenarios by intercepting BFF JSON; separate run modes | intercept, integration (real BFF + `fake_playclay`), staging, dev (`automation/backends/`) |
| D5 | Credentials never committed | In the committed CSV copies the valid user name and password became `<QA_USER>` / `<QA_PASSWORD>`, and the wrong user name and wrong password became `<QA_WRONG_USER>` / `<QA_WRONG_PASSWORD>`. Nothing else in the CSVs was changed. Tests use throwaway values for the fake servers and env vars for dev |
| D6 | TBD values = BLOCKED | `pytest.skip("BLOCKED: <reason> (owner: ...)")` |
| D7 | Deploy workflow `CI/CD (staging)` | `workflow_run` trigger in `qa.yml` starts the staging job |
| D8 | Python 3.12 (CI) and 3.14 (local) | Pinned versions in `requirements.txt` resolve on both |

**How the O-item replies were used.** The replies describe what the code does. Rule 4 says expected results must not come from the app code, so a reply is used as a rule only when it agrees with `requirements.md` or the CSV.

| Item | Reply | QA rule used by the oracle |
|---|---|---|
| O-1 windows | Code: cumulative | 0-30 days is the same under every reading and is asserted. 60/90 stay TBD in `qa_config.json`. TC-066 asserts the CSV (separate bands) and fails: DEF-009 (spec question, BA) |
| O-2 userName | Real conflict | Both rules are tested separately: DEF-014 (BA) |
| O-3 fit | Code: 1 decimal; Strong/Moderate/Weak; partial-text match; unlisted = No match | Score to 1 decimal; worked example 73.5%. Only "Strong fit" (70% or more) is a requirement. Matching is whole-value and case-insensitive against the R13 lists. Unlisted values are TBD (BLOCKED test). TC-057 "Poor fit" fails: DEF-010. The "matching bug below" mentioned in the reply was not in the message; please send it |
| O-4 time | Whole 24-hour periods, rounded down | Dates are generated relative to the current time (offsets in minutes, turned into timestamps when a server answers), 5 minutes past a whole day |
| O-5 messages | Four texts differ | The CSV text is asserted. Mismatches are logged (DEF-002, DEF-011, DEF-013) for a BA decision; the CSV is not edited |
| O-6 Missing | Empty = Missing; size/country = Not available | Applied. TC-053 accepts "Missing" or "Not available" for the empty rating until the worked example is fixed |
| O-7 channels | email, call, meeting, note/notes/task | Used for generated data; marked "not confirmed by API owner" |
| O-8 sources | Weak | DEF-006 |
| O-9 security | Angular escapes; no length limit | XSS, injection, long-input and prompt-injection tests kept |
| O-10 cache | 15 min; change marker = created date + activity count + last activity | Playwright fake clock (TC-101, TC-102) |
| O-11 timeouts | None implemented; session 8 h | Timeout tests wait 35 s (CSV 30 s + 5) and fail: DEF-004 |
| O-12 a11y | Report only | axe results are attached; violations do not fail the test |
| O-13 / O-14 | Blocked / get sign-off | See Pending items P-1 and P-18 |

## 0.2 Pending items

Each item is something QA cannot finish alone. "Can QA test now?" says what still runs today.

| # | Item | What it is | Affects (tests / ACs) | Can QA test now? How | Owner |
|---|---|---|---|---|---|
| P-1 | Q18 BFF staging host | There is no hosted BFF, so the deployed SPA has nothing to sign in against | dev mode; sign-in on staging; MT-069, MT-070, MT-072, MT-079; rules-oracle run on real data | Partly. Integration mode runs the developers' BFF in CI against a fake PlayClay on every PR. The dev job skips with "BLOCKED: BFF staging host (Q18)" | Tech lead / developers (sponsor approves the hosting plan) |
| P-2 | Q19 cross-site cookie | The SameSite/Secure set-up for GitHub Pages to a hosted BFF is not decided | Sign-in on staging; cookie-flag test on HTTPS | Partly. HttpOnly and SameSite are checked against the real BFF in integration mode (HTTP, so Secure is not required there) | Developers |
| P-3 | Bedrock access | The BFF has no AWS credentials in QA runs, so the three AI sections return "unavailable" | TC-070..099 AI content, TC-119 step 6, TC-121, TC-122, prompt injection, MT-045..062, MT-074 | Partly. Intercept mode checks what the SPA sends and how it renders a BFF answer. Integration mode checks the error state and the deny-list on the real BFF model input (`/v1/analysis/preview-input`). Model behaviour is BLOCKED | Developers (credentials on the BFF); sponsor (approval) |
| P-4 | Staging test account | A PlayClay staging user for QA (`QA_USER` / `QA_PASSWORD`) | dev mode; manual MT-001..MT-006 | No. The fake servers accept throwaway values | Sponsor / PlayClay PO |
| P-5 | Real scenario records | Real lead ids that match each scenario (`dev-lead-ids.json`) | dev-mode scenario tests | No. Unmapped scenarios skip as BLOCKED | BA + QA |
| P-6 | Activity API sample (O-7) | The Activity doc has no response sample; `activity_type` values are not confirmed | R14/R15 tests on real data | Yes on synthetic data with the assumed values | Developers / API owner |
| P-7 | 30/60/90 rule (O-1) | Cumulative windows or separate bands | TC-061, TC-066, MT-041; 60/90 counts in the oracle | 0-30 day counts and TC-067 yes; 60/90 BLOCKED | BA |
| P-8 | NFR3 vs R19 (O-2) | The user name may not be stored, but the decision record stores it | TC-016, TC-089, TC-097, TC-099 (DEF-014) | Yes, each rule separately | BA / security reviewer |
| P-9 | Fit rules (O-3) | Band names below 70%; whole-value or partial match; unlisted values; details of the "matching bug" | TC-057 (DEF-010); `test_fit_value_outside_icp_lists` (BLOCKED) | Partly | BA (developers: send the matching-bug details) |
| P-10 | Time rules (O-4) | Time zone for lead age and the 7-day stall | TC-048..050, TC-081, TC-082 | Yes; the data avoids the edges | BA |
| P-11 | Message wording (O-5) | Five CSV texts are not fixed in the requirements | TC-002, TC-030, TC-072, TC-088 (DEF-002, DEF-011, DEF-013) | Yes; they fail as known spec questions | BA |
| P-12 | R13 worked example (O-6) | The example says "Not available" for an empty rating; R13.AC2 says missing | TC-053, MT-036 | Yes, both words accepted | BA |
| P-13 | Security NFR (O-9) | No requirement covers injection, XSS or long input | TC-027, TC-123, TC-124, TC-125 | Yes; tagged to the nearest AC | BA |
| P-14 | Timeouts and session lifetime (O-11) | No timeout value in the requirements; none implemented | TC-008, TC-025, TC-032, TC-063 (DEF-004); TC-009 | Yes; the tests wait 35 s | BA (value), developers (DEF-004) |
| P-15 | NFR6 / NFR7 (Q9) | Availability and accessibility have no criteria | `test_nfr6_availability` (BLOCKED); axe report only | Accessibility report yes; pass criteria no | PO / tech lead |
| P-16 | R20.AC2 | A second ICP rules version is needed to see the version change | `test_icp_version_change_shows_new_version` (BLOCKED); MT-031 | No | Developers |
| P-17 | Missing data-testid | The SPA has no test ids (list in `docs/testids.md`) | Locator stability in every page object | Yes, with labels, roles and classes, which break more easily | Developers |
| P-18 | G2/G3 sign-off (O-14) | Approval tables are blank | Sign-off report | n/a | Sponsor, BA, tech lead |
| P-19 | `workflow_run` and repo settings | GitHub runs `workflow_run` workflows only from the default branch; `QA_SPA_URL` and the `dev` environment are not set yet | QA staging and dev jobs | The jobs skip cleanly until merged and configured | Repo admin / QA lead |
| P-20 | Developers' branch merge | The QA PR targets `feature/capstone-complete-adr13-ui-ci`; it must move to `main` after their merge | PR base, push trigger | n/a | Developers + QA |
| P-21 | Duplicate and missing-field facts for the AI | The SPA sends no computed duplicate match or missing-field list to the risks route | TC-083, TC-084, TC-150 (DEF-007, DEF-012) | Yes; they fail as defects | Developers |

## 0.3 Round 2: developer fixes and BA rulings (2026-12-22)

Input: `docs/qa-reply-developer-issues.md` and commit `79910fe` on `feature/capstone-complete-adr13-ui-ci`
(`requirements.md` v2.17, `design.md` v3.10). The developers' branch was merged into `feature/qa-suite`
with no conflicts; no developer file was changed by QA.

| Ruling | QA change |
|---|---|
| Q-B1 cumulative windows | `qa_config.activity.windows_cumulative = true`; all three windows asserted. CSV TC-066 and MT-041 updated |
| Q-B2 no userName (NFR3) | Decision tests assert the four fields and that `userName` is absent. CSV TC-089/090/097/099, MT-059/060 updated |
| Q-B3 fit | Bands Strong / Moderate / Weak; whole-value matching; filled unknown value = No match. CSV TC-057, MT-035 updated. New tests: values outside the lists (`VP Sales`, `Executive Assistant to the CEO`), band check |
| Q-B4 UTC calendar days | Oracle uses UTC dates for lead age, stall and windows. Generated timestamps are early on the UTC date N days back. New test: activity exactly 30 days ago is inside the 30-day window |
| Q-B5 copy | CSV TC-002, 030, 072, 088 and MT-002, 022, 047, 058 use the official app text. "Unnamed lead" for empty names (TC-018, TC-020, MT-011) |
| Q-B6 Missing | TC-053 expects "Missing" only |
| Q-B7 NFR11 | TC-125 checks the 128-character limit; new BFF test for "User name is too long" / "Password is too long" |
| Q-B8 NFR6 / NFR7 | New NFR6 tests (each page loads or shows an error; backend down). axe is now pass/fail with WCAG 2.2 AA tags |
| Q-D1 timeout | Timeout tests expect "Unable to reach the service" within 35 s (30 s + 5). CSV TC-008, 025, 032, 063, MT-013 updated |

CSV edits are limited to the Expected Result text of the rows listed above (18 automation rows, 10 manual rows).
Results after the round: `qa-signoff-report.md`.

## 1. Specs and sources found

There is no `.kiro/` folder in this repo. Specs are at the repo root.

| Path | What it is | Notes |
|---|---|---|
| `intent.md` | Intent, baseline R1-R12 (intent numbering), scope, non-goals | Status Approved |
| `requirements.md` | v2.11, 2026-12-21. REQ/AC, NFR, AI rules | G2 approval table is empty |
| `design.md` | v3.5. Rules (5.1-5.5), BFF contract (6.2.3), UI (6.3) | G3 sign-off row empty |
| `tasks.md` | Dev task list T1-T31 | Read for scope only |
| `.cursor/rules/principles.mdc` | Dev principles v0.10 | Not a QA input |
| `API_docs/*.docx`, `API_docs/README.md` | PlayClay Login, Leads list, Lead details, Activity | Activity response is "to be confirmed" in the doc |
| `design/UI/LeadList (1).png`, `LeadDetails (1).png` | Mockups | Visual checks stay manual |
| `docs/perf/nfr1-baseline.md`, `docs/security/httponly-session.md`, `docs/staging-hosting.md` | Dev notes | Read for context |
| `playclay-app/src/assets/config/*.json`, `capstone-bff/config/*.json` | Rule config | Read-only. Not used as oracle |
| `testdata/` | Dev synthetic fixtures | Used only to learn the data shape |
| `.github/workflows/ci-cd.yml` | Dev CI/CD | Not touched |

### Scope

- **In scope:** sign-in, sign-out, session expiry; Leads list; Lead Details (read-only); Lead Analysis with six sections; BFF-only browser traffic; NFR1-NFR5, NFR8, NFR10; AI rules R-AI1-R-AI6 as far as the browser can observe them.
- **Out of scope (requirements section 8, intent section 5):** changes to PlayClay, contacts/opportunities/cases, editing leads, ranking, auto-assign, email drafting, outside data, production deployment, manager view, similar converted leads (Q11).
- **Removed or deferred:** ADR-10/11/12 and Q15/Q16/Q17 are superseded by ADR-13. Q18 (BFF staging host) and Q19 (cross-site cookie) are open. NFR6 (availability) and NFR7 (accessibility) are "to be defined" (Q9).
- **Not testable from the browser, kept for manual or developer tests:** BFF to PlayClay calls, BFF to Bedrock payload, server session, validator logic, logs, repo secret scans, CI/CD.

## 2. Requirement inventory

**Stories (E0-E4):** US-01, US-02, US-03, US-04, US-05, US-06, US-07, US-08, US-09, US-10, US-11, US-12, US-13, US-14

**Functional requirements:**

| REQ | Title | ACs |
|---|---|---|
| R1 | Sign in | AC1, AC2 |
| R2 | Failed sign-in | AC1, AC2 |
| R3 | Expired session | AC1, AC2 |
| R4 | Sign out | AC1, AC2 |
| R5 | List leads | AC1, AC2, AC3, AC4 |
| R6 | Open Lead Details from the list | AC1, AC2 |
| R7 | Leads list empty or unavailable | AC1, AC2 |
| R8 | Show the lead record | AC1, AC2, AC3, AC4 |
| R9 | Lead Details is read-only | AC1, AC2 |
| R10 | Open Lead Analysis | AC1, AC2, AC3 |
| R11 | Six analysis sections | AC1, AC2 |
| R12 | Snapshot section (computed in code) | AC1, AC2, AC3 |
| R13 | Fit section (computed in code, versioned rules) | AC1, AC2, AC3 |
| R14 | Activity section (computed in code) | AC1, AC2 |
| R15 | No activity yet | AC1, AC2 |
| R16 | AI summary | AC1, AC2, AC3 |
| R17 | Risks and gaps | AC1, AC2, AC3, AC4, AC5 |
| R18 | Next best action suggestion | AC1, AC2 |
| R19 | Accept or dismiss, and log the decision | AC1, AC2, AC3 |
| R20 | Analysis date and ICP rules version | AC1, AC2 |
| R21 | Sections load independently | AC1, AC2 |
| R22 | Data the AI uses for the Next best action | AC1, AC2, AC3, AC4 |
| R23 | Capstone BFF is the only browser API | AC1, AC2, AC3 |

**Enabler story ACs:** US-11.AC1, US-12.AC1, US-13.AC1, US-13.AC2, US-14.AC1, US-14.AC2, US-14.AC3

**Non-functional:**

| ID | Category |
|---|---|
| NFR1 | Performance |
| NFR2 | Freshness |
| NFR3 | Security |
| NFR4 | Privacy |
| NFR5 | Data access |
| NFR6 | Availability |
| NFR7 | Accessibility |
| NFR8 | Observability / audit |
| NFR9 | Delivery |
| NFR10 | Determinism |
| NFR1 | US-07 |
| NFR2 | US-07 |
| NFR3 | US-01, US-13, US-14 |
| NFR4 | US-08, US-13, US-14 |
| NFR5 | US-03, US-05, US-12, US-14 |
| NFR8 | US-09 |
| NFR9 | US-11 |
| NFR10 | US-07 |

**AI rules:** R-AI1, R-AI2, R-AI3, R-AI4, R-AI5, R-AI6, R-AI6

Total AC ids found by pattern: **68** (R-AI rows and NFRs have no AC ids; they are checked as whole requirements).

## 3. Business rules (QA oracle inputs)

Values come from `requirements.md` / `design.md` only. The application config files were not used.

| # | Rule | Value | Source AC | Status |
|---|---|---|---|---|
| B1 | Data completeness fields (5) | Email (`email`), Enquiry Source (`enquiry_source`, else `lead_source`), Rating (`rating`), Company Name (`company`), Status (`lead_status`). Filled = non-empty after trim | R12.AC1, R12.AC2 | Clear |
| B2 | Completeness percent | filled / 5 x 100. Example 3/5 = 60% | R12.AC2 | Rounding for 1/5, 2/5, 4/5 not stated (whole numbers, no fraction exist: 20/40/60/80/100) |
| B3 | Missing field label order | Email, Enquiry Source, Rating, Company Name, Status (list order in 5.1) | R12.AC2 | Order assumed from the list; CSV shows "Email Rating" |
| B4 | Lead age | whole days from `created_date` to now | R12 | **TBD**: floor vs calendar days, time zone (O-4) |
| B5 | ICP v1.0 weights | Industry 25, Buyer role 25, Lead source 20, Engagement status 15, Lead rating 15 | R13.AC1 | Clear |
| B6 | ICP value lists | Industry match: Wholesale/distribution, Manufacturing, Professional services, Financial services, Technology; partial: Retail, Healthcare, Education; no match: Government, Non-profit, Personal/individual. Buyer role match: Owner, CEO, Director, VP, Head of Sales, CIO/IT Head; partial: Sales Manager, IT Manager, Operations Manager; no match: Executive, Intern, Student, Consultant. Lead source match: Referral, Partner, Demo request; partial: Webinar, Trade show, Web form; no match: Purchased list, Cold call. Status match: Working, Contacted; partial: Open/New; no match: Unqualified, Not interested. Rating: Hot / Warm / Cold | R13.AC1 | Values not in any list (for example Industry "Mining") have no defined result (O-3) |
| B7 | ICP value matching | exact, case-insensitive after trim (assumed) | R13 | **TBD** O-3 (substring? "CIO/IT Head" is one entry or two?) |
| B8 | Result values | Match = 1, Partial = 0.5, No match = 0, Not available = left out | R13 | Clear |
| B9 | Fit score | sum(weight x value) / sum(weight of fields with data) x 100. Worked example = 62.5 / 85 = 73.5% | R13 | Rounding rule beyond the example is **TBD** (O-3). Oracle will compare with a tolerance of 0.05 until ruled |
| B10 | Fit band | "Strong fit" at 70% or more | R13 example | Other bands **TBD**. CSV says 0% = "Poor fit" (O-3) |
| B11 | Fit with no usable field | score N/A or 0% | CSV TC-060 | Spec silent |
| B12 | Not available criteria | Company size, Country | R13.AC3 | Clear |
| B13 | Activity channels | Emails, Calls, Meetings, Notes | R14.AC1 | Mapping from API `activity_type` to channel **TBD** (O-7) |
| B14 | Activity windows | 30, 60, 90 days | R14.AC1 | **TBD**: cumulative vs separate bands; day 30 inclusive or not (O-1) |
| B15 | Empty activity text | "No activity yet" (whole lead only) | R15.AC1, R15.AC2 | Clear |
| B16 | Stalled engagement | no activity for 7 days; CSV: exactly 7 days = stalled, 6 = not | R17.AC1 | Time-of-day and time zone **TBD** (O-4) |
| B17 | AI summary limit | 120 words or fewer (BFF hard-rejects above; no truncate) | R16.AC1 | Clear; not observable in browser (moved to manual) |
| B18 | Duplicate rule | `is_duplicate` if present; else both email and phone present and another org lead with same normalised email (trim, lowercase) and phone (digits only) | R17.AC4, R17.AC5 | Clear |
| B19 | Next action fixed list | schedule_first_call, send_follow_up_email, qualify_gather_fields, mark_low_priority_nurture (labels: Schedule first call, Send follow-up email, Qualify lead / gather missing fields, Mark as low priority / nurture) | R18.AC1 | Clear |
| B20 | Decision record | key `decision:{leadId}`; fields leadId, decision (accept/dismiss), suggestedActionId, decidedAt (ISO-8601 UTC), userName; latest overwrites | R19.AC1, AC2 | Conflicts with NFR3 on userName (O-2) |
| B21 | AI deny-list | gender, email, phone, any casing (design also names mobile) | R22.AC2, AC4 | Not observable in browser |
| B22 | Page size | 30 per page (API doc and R5 notes) | R5 | UI value is not stated in requirements text itself except via API doc |
| B23 | Analysis freshness | refresh within 15 minutes of a change | NFR2 | How a change is detected is **TBD** (O-10) |
| B24 | Page load | p95 <= 3 s, warm cache | NFR1 | Clear. Needs repeated runs; single run is indicative only |
| B25 | Error text source | PlayClay `statusDescription` when returned; local messages for empty fields, empty list, no response | R2, R7, R8, design 5.3 | Generic wording for "no response" is an example only |
| B26 | Session lifetime | not stated | R3 | **TBD** (O-11) |
| B27 | Cookie | HttpOnly always; Secure on HTTPS; SameSite set | NFR3, US-14.AC3 | Cookie name not in spec; found by flags, not by name |
| B28 | Session cookie in dev (HTTP) | Secure cannot be required on http://localhost | NFR3 | Security test checks Secure only when URL is https |

## 4. Open items, gaps and conflicts

| ID | Item | Blocks | Proposed handling until ruled |
|---|---|---|---|
| O-1 | **Activity windows.** Are 30/60/90 cumulative (0-30, 0-60, 0-90) or separate bands (0-30, 31-60, 61-90)? CSV TC-066 expects 60-day = 0 and 90-day = 0 with 5 emails in the last 30 days, which reads as bands. Is day 30 inside the 30-day window? | TC-061, 066, 067, MT-041, MT-043, R14.AC1 | Tests that need only day 29 vs day 31 and the TC-066 totals run. Cumulative-sensitive counts are BLOCKED |
| O-2 | **NFR3 vs R19/Q7.** NFR3 forbids a user name in browser storage. R19 and design 5.4 require `userName` in the decision stored in localStorage. TC-016/105/153 say "no username in any storage"; TC-089/090/097/099 say userName stored. | TC-016, 105, 153, 089, 090, 097, 099 | Security test checks storage after sign-in and before any decision. Decision tests assert the fields in design 5.4. Needs BA/security ruling |
| O-3 | **Fit rules gaps.** Rounding beyond the worked example, band names for scores under 70 ("Poor fit" appears only in the CSV), matching rule (exact vs contains), result for values not listed. | TC-053, 057, R13.AC1 | Scores compared with 0.05 tolerance; band label tested only for "Strong fit" (>=70) and for TC-057 as the CSV says. Unlisted values are not generated |
| O-4 | **Time rules.** Lead age rounding, time zone for "days", and whether "7 days" is measured to the minute. | TC-048-050, 078, 081, 082 | Generated dates are whole days before "now" at 12:00 UTC |
| O-5 | **Exact message text.** CSV gives exact texts that the requirements do not: "Username is required", "There is no activity", "Not enough data to summarize", "Not enough data to suggest a step", "Decision was not recorded". Requirements only say what the message must mean. | TC-002, 030, 072, 088, 091 | Assert CSV text, case-insensitive substring. If the app says something different, the test fails and I log a defect or a spec question |
| O-6 | **Missing vs Not available.** CSV uses "Missing" (TC-054, 060) and "Not available" (TC-053) for an empty ICP value; R13.AC2 says "flagged as missing"; the worked example says "Not available". | TC-053, 054, 060 | Accept either word, one per field |
| O-7 | **Activity channel mapping.** The Activity API doc has no response sample (fields "to be confirmed"). Which `activity_type` values mean email, call, meeting, note is not documented. | R14.AC1, TC-061..069 | Generated activities use the type names the SPA data model exposes (`activity_type`). Value names marked ASSUMED and listed in `qa_config.json` |
| O-8 | **Loose expected results.** TC-080 ("appropriate cautionary language"), TC-075/085/121 ("sources traceable" while the UI has no source links), TC-120 (unclear steps), TC-125 (no max length). | those rows | See section 7 notes |
| O-9 | **No requirement for injection, XSS, long input.** TC-027, 123, 124, 125 map to no AC. | those rows | Keep as security tests tagged `security`, flagged "no AC" in traceability. Ask BA to add an NFR |
| O-10 | **NFR2 test.** Needs a changed lead in PlayClay and waits. No rule on how the app detects "changed". | TC-101, 102 | Fake clock + stubbed data change; confirm this is acceptable |
| O-11 | **Session lifetime / expiry value** and BFF/API timeout (CSV says 30 s). Not in requirements. | TC-008, 009, 025, 032, 063 | Simulated. No duration asserted |
| O-12 | **NFR6/NFR7 (availability, accessibility) are "to be defined".** The accessibility axe test in the brief has no pass criteria in requirements. | a11y framework test | Run axe WCAG 2.1 AA, report violations, mark as "no requirement" in traceability |
| O-13 | **BFF staging host (Q18) and cross-site cookie (Q19) undecided.** No URL exists for `target=dev`. | CI dev target, MT-077..079 | CI dev job skips cleanly. MT-079 ("BFF deploys alongside the SPA") is blocked by Q18 |
| O-14 | **G2/G3 approvals are blank** in the spec tables although the status says Approved. | none | Note only |

### Differences seen while reading the UI code (not used as expected results)

I read the SPA only for routes, locators and visible text. These look different from the spec/CSV and should be confirmed by running the tests:

1. Leads page size is 20 in the UI code; the API doc, R5 and CSV say 30.
2. Sign In button is disabled while the form is invalid, so the empty-field "click" in TC-002..004 cannot send anything.
3. Sign-in label is "User name"; CSV says "Username".
4. Lead Details empty timeline says "No activity yet"; CSV TC-030 says "There is no activity".
5. Fit band labels in the app config are Strong / Moderate / Weak fit; CSV says "Poor fit".
6. AI "not enough data" texts differ from the CSV (O-5).
7. Source references on the analysis page are plain chips labelled "Lead field". There are no links.
8. Status path label "Not Converted" (spec) vs "Not-Converted" (MT-018).

## 5. Routes, pages and locators

There is **no `data-testid` anywhere** in `playclay-app/src`. Until developers add them, locators use roles, labels, placeholders, `aria-label` and the few `data-*` attributes that exist. Locator files will hold these in one place.

### Routes (design 6.1)

| Route | Guard | Page |
|---|---|---|
| `/` | none | redirects to `/sign-in` |
| `/sign-in` | none | Sign-in |
| `/leads` | authGuard | Leads list |
| `/leads/:id` | authGuard | Lead Details |
| `/leads/:id/analysis` | authGuard | Lead Analysis |
| `**` | none | redirects to `/sign-in` |

### BFF endpoints the browser calls (design 6.2.3)

`GET /health`, `POST /v1/auth/login`, `POST /v1/auth/logout`, `GET /v1/auth/session`, `GET /v1/leads`, `GET /v1/leads/:id`, `GET /v1/activity?leadId=`, `POST /v1/analysis/summary`, `POST /v1/analysis/risks`, `POST /v1/analysis/next-action`. Session cookie name in code: `playclay.sid` (not in spec; tests detect by HttpOnly flag).

### Locators found

| Page | Element | Locator I will use | Stable? |
|---|---|---|---|
| Sign-in | User name input | `get_by_label("User name")` / placeholder "Enter user name" | label text |
| Sign-in | Password input | `get_by_label("Password")` / placeholder "Enter password" | label text |
| Sign-in | Submit | `get_by_role("button", name="Sign in")` | text |
| Sign-in | Field error | `role=alert` with text "User name is required" / "Password is required" | text |
| Sign-in | Form error | `.pc-error[role=alert]` | CSS class |
| Shell | Sign out | `get_by_role("button", name="Sign out")` | text |
| Shell | Greeting | text "Hi {first name}" | text |
| Shell | Page title / count | `h1.page-title`, `.total-pill` ("(Total: N)") | CSS class |
| Leads | Name / company filter | `aria-label="Filter by name"`, `aria-label="Filter by company"` | aria-label |
| Leads | Search | `aria-label="Search"` | aria-label |
| Leads | Table, rows | `table tbody tr`, header cells by text | structure |
| Leads | Lead link | `a.name-link` | CSS class |
| Leads | Status badge | `.pc-badge[data-status]` | data attr |
| Leads | Pager | `nav[aria-label="Pagination"]`, buttons "Previous"/"Next", text "Page x of y" | aria-label |
| Leads | Empty / error / loading | text "There are no leads to show", `.pc-error[role=alert]`, `role=status` | text |
| Lead Details | Breadcrumb | `nav[aria-label="Breadcrumb"]` | aria-label |
| Lead Details | Name | `h1` | tag |
| Lead Details | Analyse lead | `get_by_role("link", name="Analyse lead")` | text |
| Lead Details | Tiles | `h2` text: Status, Days as Lead, Expected Revenue, Open Activities, Last Activity | text |
| Lead Details | About, Timeline, Next up | `h2` "About", "Next up"; tab text "Timeline" | text |
| Lead Details | Error | `.pc-error[role=alert]` | CSS class |
| Analysis | Back link | text "Back to Lead Details" | text |
| Analysis | Meta line | text "Analysed: ... ICP rules: ..." | text |
| Analysis | Six sections | `section[data-section="Snapshot"\|"Fit"\|"Activity"\|"AI summary"\|"Risks and gaps"\|"Next best action"]` | **data attr, good** |
| Analysis | Section error / empty | `[data-section] .pc-error`, `[data-section] .empty` | CSS class |
| Analysis | Fit rows | `ul.criteria li` with `em[data-result]` | data attr |
| Analysis | Activity trend table | `table.trends` rows: Channel / 30d / 60d / 90d | CSS class |
| Analysis | Risks | `li.risk-row` | CSS class |
| Analysis | Next action | `.nba-action`, `.nba-reason`, buttons "Accept"/"Dismiss", `.decision-row` | CSS class |

### Locators developers should add (testability requests, no change made by QA)

1. `data-testid` on sign-in inputs, submit, and both field errors; form error banner.
2. `data-testid` on leads table, each row (`lead-row-{id}`), each cell (`lead-name`, `lead-company`, ...), total count, pager, filters, empty-state and error banner.
3. `data-testid` on every Lead Details tile value, About rows, timeline entries, Next up panel, status-path stages (current stage flagged with `aria-current`).
4. `data-testid` on each analysis value: snapshot status/source/owner/age/completeness/missing, fit score, fit band, each fit criterion result, each activity trend cell, each source chip, each risk, next action id (`data-action-id`), decision confirmation.
5. Source references as real links or elements exposing the referenced field name (needed for TC-075, 085, 121).
6. A way to read the displayed analysis timestamp and ICP version as separate elements.
7. `lang` attribute check and form labels are present; keep them (needed for accessibility checks).

## 6. Proposed extra framework tests (not in either CSV)

All are tagged to an AC or marked "no requirement". Please confirm or drop.

| Extra | Tag | Reason |
|---|---|---|
| No user name, password or token in browser storage; session cookie is HttpOnly, Secure on https | NFR3, US-14.AC3, R23.AC2 | In your brief. Scope limited by O-2 |
| `window`/`document.cookie` do not expose the session id | NFR3 | In your brief |
| axe WCAG 2.1 AA on the four pages; screen-reader-only text visually hidden | no requirement (O-12) | In your brief |
| Analysis page warm-cache load time against 3 s (several runs, p95) | NFR1 | In your brief |
| Rules-oracle test: for the first N real records on any environment, compare Snapshot, Fit, Activity and risks on screen with the QA oracle | R12, R13, R14, R17 | In your brief |
| Write controls absent on Leads and Lead Details (Create Lead, Upload Leads, Edit, Convert, Log activity, New quote, row actions, checkboxes) | R9.AC1 | Only manual MT-014 covers it |
| Six sections present, in order, on the analysis page | R11.AC1 | Only manual MT-028 covers it |
| Status path shows the five stages with the current one marked | R8.AC4 | Only manual MT-018 covers it |
| No browser request to PlayClay or Bedrock hosts on any page | R23.AC1 | Partly in TC-028/109/110 |

## 7. CSV mapping

### 7.1 Column mapping (please confirm)

| Expected column | Automation CSV header | Manual CSV header |
|---|---|---|
| Test Case ID | Test Case ID | Manual TC ID (+ Master TC Ref = linked automation/master ID) |
| Module | Category | Module |
| Title | Test Scenario | Test Scenario |
| Requirement/AC | Requirement (+ User Story) | Requirement (+ User Story) |
| Priority | Priority | Priority |
| Preconditions | Preconditions | Preconditions |
| Steps | Test Steps | Test Steps |
| Expected Result | Expected Result | Expected Result |
| Test Data | Test Data | Test Data |
| Type | Type | Test Type |
| (extra, kept unchanged) | Actual Result, Status, Automation Status, Notes | Tools / Environment, Actual Result, Status, Executed By, Execution Date, Comments |

Automation CSV: **119 rows**, no duplicate IDs. Manual CSV: **79 rows**, no duplicate IDs. Both parse cleanly (UTF-8, quoted multi-line cells).

The xlsx columns will be: ID, Module, Title, Requirements, Priority, Preconditions, Steps, Expected, Test data, Blocked by. For manual rows the ID is `Manual TC ID`.

### 7.2 Summary of automation CSV

| Result | Rows |
|---|---|
| Automate fully | 83 |
| Automate the browser-visible part (rest stays manual / developer test) | 26 |
| Move to manual | 10 |
| Total | 119 |

Rows overlap with the manual CSV: many `Master TC Ref` values point to automation rows. Both lists are kept; manual rows are the dev/staging execution script.

### 7.3 Automation CSV rows

| Test Case ID | Requirement/AC (CSV -> normalised) | Page/module | Automated or manual | Notes / flags |
|---|---|---|---|---|
| TC-001 | R1.AC1 | /sign-in (then /leads) | Automate (browser-visible part) | Hand-off to Auth Service and server-side token are not visible from the browser. Assert redirect to /leads, HttpOnly cookie, no token in the login JSON. CSV credentials are not used (rule 2/3). |
| TC-002 | R1.AC2 | /sign-in (then /leads) | Automate | FLAG text: CSV 'Username is required' vs app label 'User name'. FLAG: Sign In button is disabled while the form is invalid, so 'click' cannot submit. Assert: message shown, no /v1/auth/login request, still on sign-in. |
| TC-003 | R1.AC2 | /sign-in (then /leads) | Automate | Same flags as TC-002 for 'Password is required'. |
| TC-004 | R1.AC2 | /sign-in (then /leads) | Automate | Validation messages show only after fields are touched. Test blurs both fields. Same disabled-button flag. |
| TC-005 | R2.AC1 | /sign-in (then /leads) | Automate (browser-visible part) | BFF->PlayClay call not visible. Mock: exact statusDescription from CSV scenario. Dev: error shown, still on sign-in, no navigation (real wording unknown). |
| TC-006 | R2.AC1 | /sign-in (then /leads) | Automate (browser-visible part) | BFF->PlayClay call not visible. Mock: exact statusDescription from CSV scenario. Dev: error shown, still on sign-in, no navigation (real wording unknown). |
| TC-007 | R2.AC2 | /sign-in (then /leads) | Automate | Fault injected by intercepting the BFF login call (HTTP 502). Generic message wording is not defined (design 5.3 gives an example only). |
| TC-008 | R2.AC2 | /sign-in (then /leads) | Automate | FLAG: the 30 s value is in the CSV only, not in requirements. Test simulates a gateway-timeout response; it does not wait 30 s. 'After 30 seconds' is unverifiable from the UI. |
| TC-009 | R3.AC1 | /sign-in (then /leads) | Automate | Expiry simulated (cookie cleared / BFF 401). Real session lifetime is not in requirements (open item). |
| TC-010 | R3.AC1 | /sign-in (then /leads) | Automate | Simulated by BFF 401 on the leads call. |
| TC-011 | R3.AC2 | /sign-in (then /leads) | Automate | Route guard. leadId 123 replaced by a generated id. |
| TC-012 | R3.AC2 | /sign-in (then /leads) | Automate | Route guard. leadId 123 replaced by a generated id. |
| TC-013 | R3.AC2 | /sign-in (then /leads) | Automate | Route guard. leadId 123 replaced by a generated id. |
| TC-014 | R4.AC1 | /sign-in (then /leads) | Automate (browser-visible part) | Server session clearing not visible. Assert POST /v1/auth/logout, cookie removed, sign-in shown. |
| TC-015 | R4.AC2 | /sign-in (then /leads) | Automate |  |
| TC-016 | NFR3 | cross-page (security) | Automate (browser-visible part) | JS heap cannot be inspected from Playwright; covered by manual MT-067. FLAG: NFR3 forbids user name in browser storage but R19/Q7 requires userName in the decision record (see open item O-2). |
| TC-017 | R5.AC1 | /leads | Automate | UI header says 'Source'; CSV says 'Source (Enquiry Source)'. Compared by value. |
| TC-018 | R5.AC2 | /leads | Automate | Accept blank or 'Not available'. 'No invented value' checked against a list of known placeholder strings only. TC-020 does not say which lead; uses the multi-missing scenario. |
| TC-019 | R5.AC2 | /leads | Automate | Accept blank or 'Not available'. 'No invented value' checked against a list of known placeholder strings only. TC-020 does not say which lead; uses the multi-missing scenario. |
| TC-020 | R5.AC2 | /leads | Automate | Accept blank or 'Not available'. 'No invented value' checked against a list of known placeholder strings only. TC-020 does not say which lead; uses the multi-missing scenario. |
| TC-021 | R6.AC1 | /leads | Automate | Data 'John Doe' / 'lead-001' replaced by synthetic names/ids. |
| TC-022 | R6.AC2 | /leads | Automate | Deletion simulated by BFF not-found response on GET /v1/leads/:id. |
| TC-023 | R7.AC1 | /leads | Automate |  |
| TC-024 | R7.AC2 | /leads | Automate | Fault injected on the BFF leads call with the CSV statusCode/statusDescription. |
| TC-025 | R7.AC2 | /leads | Automate | Timeout simulated (gateway timeout). FLAG: 30 s not in requirements. |
| TC-026 | R5 -> propose R5.AC3 (pagination) | /leads | Automate | FLAG conflicts: CSV and PlayClay Leads doc say page size 30; the UI code shows 20 per page (looks like a defect). CSV says badge '1000+'; spec says total count. 'Performance acceptable' has no number for this page, so it is not asserted. |
| TC-027 | R5 -> no AC (security, O-9) | /leads | Automate | No requirement/AC covers XSS (see open item O-9). Asserts text rendered, no script executed (dialog/window flag). TC-124 duplicates TC-027 and adds Details/Analysis pages. |
| TC-028 | NFR5 | /leads | Automate (browser-visible part) | Browser side only: every request goes to the BFF origin, none to PlayClay/Bedrock hosts. 'BFF calls PlayClay server-side' and 'no database access' are not visible (manual MT-073). TC-110 expects /v1/activity on Lead Details. |
| TC-030 | R8.AC2 | /leads/:id | Automate | FLAG wording: CSV 'There is no activity'; R8.AC2 only says the timeline states there is no activity; R15 uses 'No activity yet'. Needs BA ruling (O-5). 'Next up' empty text not defined. |
| TC-031 | R8.AC3 | /leads/:id | Automate | Fault injected on /v1/activity. statusDescription from CSV (1500). |
| TC-032 | R8.AC3 | /leads/:id | Automate | Timeout simulated. |
| TC-034 | R9.AC2 | /leads/:id | Automate (browser-visible part) | FLAG: CSV says 'only GET'. By design the browser also POSTs to the BFF for login, logout and AI. Test checks Leads and Lead Details navigation only; PlayClay-side calls not visible. |
| TC-037 | R10.AC1 | /leads/:id/analysis | Automate |  |
| TC-038 | R10.AC2 | /leads/:id/analysis | Automate |  |
| TC-042 | R21.AC2 | /leads/:id/analysis | Automate | Fault injected on /v1/activity; checks other sections still render. |
| TC-045 | R12.AC1 | /leads/:id/analysis (Snapshot) | Automate | Missing field list order follows the fixed list in design 5.1. TC-047 accepts 'Not available' or 'Missing'. |
| TC-046 | R12.AC2 | /leads/:id/analysis (Snapshot) | Automate | Missing field list order follows the fixed list in design 5.1. TC-047 accepts 'Not available' or 'Missing'. |
| TC-047 | R12.AC3 | /leads/:id/analysis (Snapshot) | Automate | Missing field list order follows the fixed list in design 5.1. TC-047 accepts 'Not available' or 'Missing'. |
| TC-048 | R12 -> propose R12.AC1 | /leads/:id/analysis (Snapshot) | Automate | FLAG: rounding / time zone of 'lead age' not specified (O-4). Test data uses whole days at midday UTC to avoid the ambiguity. |
| TC-049 | R12 -> propose R12.AC1 | /leads/:id/analysis (Snapshot) | Automate | FLAG: rounding / time zone of 'lead age' not specified (O-4). Test data uses whole days at midday UTC to avoid the ambiguity. |
| TC-050 | R12 -> propose R12.AC1 | /leads/:id/analysis (Snapshot) | Automate | FLAG: rounding / time zone of 'lead age' not specified (O-4). Test data uses whole days at midday UTC to avoid the ambiguity. |
| TC-051 | R12 + NFR10 | /leads/:id/analysis (Snapshot) | Automate (browser-visible part) | 'Computed in browser JavaScript' is not observable. Test blocks all /v1/analysis/* calls and checks Snapshot/Fit/Activity still render the same values, and that no Bedrock host is called. |
| TC-052 | R13.AC1 | /leads/:id/analysis (Fit) | Automate |  |
| TC-053 | R13 -> propose R13.AC1 | /leads/:id/analysis (Fit) | Automate | FLAG: rounding for scores other than the worked example is not specified (O-3). FLAG: CSV uses 'Not available' for an empty Rating here but 'Missing' in TC-054/060 (O-6). |
| TC-054 | R13.AC2 | /leads/:id/analysis (Fit) | Automate | Accepts 'Missing' or 'Not available' (O-6). TC-060 accepts 'N/A' or 0% as in the CSV. |
| TC-055 | R13.AC3 | /leads/:id/analysis (Fit) | Automate |  |
| TC-056 | R13.AC3 | /leads/:id/analysis (Fit) | Automate |  |
| TC-057 | R13 -> propose R13.AC1 | /leads/:id/analysis (Fit) | Automate | FLAG: only 'Strong fit (70% or more)' is defined in requirements. 'Poor fit' for 0% comes from the CSV only (O-3). |
| TC-058 | R13.AC1 | /leads/:id/analysis (Fit) | Automate | Repeated loads, same values. TC-115 duplicates TC-058. |
| TC-059 | R13 NFR10 | /leads/:id/analysis (Fit) | Automate (browser-visible part) | 'Computed in browser JavaScript' is not observable. Test blocks all /v1/analysis/* calls and checks Snapshot/Fit/Activity still render the same values, and that no Bedrock host is called. |
| TC-060 | R13 -> propose R13.AC2 | /leads/:id/analysis (Fit) | Automate | Accepts 'Missing' or 'Not available' (O-6). TC-060 accepts 'N/A' or 0% as in the CSV. |
| TC-061 | R14.AC1 | /leads/:id/analysis (Activity) | Automate | FLAG: 30/60/90 may be cumulative or separate bands (O-1). Mapping of Activities API activity_type values to Emails/Calls/Meetings/Notes is not in the API doc (O-7). Windows are BLOCKED until ruled. |
| TC-062 | R14.AC2 | /leads/:id/analysis (Activity) | Automate | Fault injected on /v1/activity; checks other sections still render. |
| TC-063 | R14.AC2 | /leads/:id/analysis (Activity) | Automate | Timeout simulated. |
| TC-064 | R15.AC1 | /leads/:id/analysis (Activity) | Automate |  |
| TC-065 | R15.AC2 | /leads/:id/analysis (Activity) | Automate |  |
| TC-066 | R14 -> propose R14.AC1 | /leads/:id/analysis (Activity) | Automate | FLAG: CSV expects 60-day = 0 and 90-day = 0 for 5 emails in the last 30 days, so it reads windows as separate bands. Needs O-1. |
| TC-067 | R14 -> propose R14.AC1 | /leads/:id/analysis (Activity) | Automate | Uses day 29 and day 31 only, so inclusive/exclusive day 30 does not matter. Depends on O-1. |
| TC-068 | R14 NFR10 | /leads/:id/analysis (Activity) | Automate (browser-visible part) | 'Computed in browser JavaScript' is not observable. Test blocks all /v1/analysis/* calls and checks Snapshot/Fit/Activity still render the same values, and that no Bedrock host is called. |
| TC-069 | R14 -> propose R14.AC1 + NFR1 | /leads/:id/analysis (Activity) | Automate | FLAG: 'performance acceptable (<3s per NFR1)': NFR1 is the cached p95 target, single run is only indicative. |
| TC-070 | R16.AC1 | /leads/:id/analysis (AI Summary) | Automate (browser-visible part) | AI wording is not deterministic on dev. Structural checks on real output: <=120 words, each statement has a source chip. Content checks use stubbed AI output. |
| TC-071 | R16.AC2 R-AI5 | /leads/:id/analysis (AI Summary) | Move to manual | Validator runs inside the BFF. The browser only sees the validated result, so a UI test would test the stub, not the rule. Needs BFF unit tests (developers' vitest validator.test.ts) or a manual staged-response check (MT-048). |
| TC-072 | R16.AC3 R-AI2 | /leads/:id/analysis (AI Summary) | Automate | FLAG wording: CSV 'Not enough data to summarize'; R16.AC3 gives no exact text (O-5). Uses a stubbed 'not enough data' AI response on dev. |
| TC-073 | R16 -> propose R16.AC1 | /leads/:id/analysis (AI Summary) | Move to manual | Validator runs inside the BFF. The browser only sees the validated result, so a UI test would test the stub, not the rule. Needs BFF unit tests (developers' vitest validator.test.ts) or a manual staged-response check (MT-048). |
| TC-074 | R16 -> propose R16.AC1 | /leads/:id/analysis (AI Summary) | Move to manual | Validator runs inside the BFF. The browser only sees the validated result, so a UI test would test the stub, not the rule. Needs BFF unit tests (developers' vitest validator.test.ts) or a manual staged-response check (MT-048). |
| TC-075 | R-AI1 | /leads/:id/analysis (AI Summary) | Automate (browser-visible part) | FLAG: the UI shows source references as non-clickable chips (text 'Lead field'); there are no links to click. Test asserts one source chip per statement/risk. Traceability to the real field stays manual (MT-046, MT-055). Rule R-AI1 'valid source' is unverifiable from the UI. |
| TC-076 | R-AI2 | /leads/:id/analysis (AI Summary) | Move to manual | Expected result ('says what data is missing', 'does not infer') is a semantic judgement on AI text; cannot be asserted reliably. Manual MT-047 covers it. |
| TC-077 | R-AI4 R-AI6 | /leads/:id/analysis (AI Summary) | Automate (browser-visible part) | Browser side only: POST goes to the BFF /v1/analysis/<section>, none to a Bedrock host. 'BFF calls Bedrock' is not visible (manual MT-049, MT-074). |
| TC-078 | R17.AC1 | /leads/:id/analysis (Risks and Gaps) | Automate | AI result stubbed on dev. Stalled and no-owner rules also checked against the oracle from raw data. |
| TC-079 | R17.AC2 | /leads/:id/analysis (Risks and Gaps) | Automate |  |
| TC-080 | R17.AC3 | /leads/:id/analysis (Risks and Gaps) | Automate (browser-visible part) | FLAG: expected result is loose ('appropriate cautionary language'). Asserts no 'stalled' claim is presented as confirmed fact and 'No activity recorded' style text is allowed. (O-8) |
| TC-081 | R17 -> propose R17.AC1 | /leads/:id/analysis (Risks and Gaps) | Automate | Threshold from the CSV: exactly 7 days = stalled, 6 days = not. Uses whole days at midday UTC (time zone not specified, O-4). |
| TC-082 | R17 -> propose R17.AC1 | /leads/:id/analysis (Risks and Gaps) | Automate | Threshold from the CSV: exactly 7 days = stalled, 6 days = not. Uses whole days at midday UTC (time zone not specified, O-4). |
| TC-083 | R17 -> propose R17.AC1 | /leads/:id/analysis (Risks and Gaps) | Automate | Order of listed fields not specified; compared as a set. |
| TC-084 | R17.AC4 | /leads/:id/analysis (Risks and Gaps) | Automate | TC-150 duplicates TC-084 with normalisation details. 'References lead Y' depends on how the risk text names Y (unspecified); checked by id or name in the risk text. |
| TC-085 | R-AI1 | /leads/:id/analysis (Risks and Gaps) | Automate (browser-visible part) | FLAG: the UI shows source references as non-clickable chips (text 'Lead field'); there are no links to click. Test asserts one source chip per statement/risk. Traceability to the real field stays manual (MT-046, MT-055). Rule R-AI1 'valid source' is unverifiable from the UI. |
| TC-086 | R-AI4 R-AI6 | /leads/:id/analysis (Risks and Gaps) | Automate (browser-visible part) | Browser side only: POST goes to the BFF /v1/analysis/<section>, none to a Bedrock host. 'BFF calls Bedrock' is not visible (manual MT-049, MT-074). |
| TC-087 | R18.AC1 | /leads/:id/analysis (Next Best Action) | Automate | Exactly one action label from the fixed Q4 list. Dev uses real AI output; mock uses scenarios. |
| TC-088 | R18.AC2 R-AI2 | /leads/:id/analysis (Next Best Action) | Automate | FLAG wording: CSV 'Not enough data to suggest a step' (O-5). |
| TC-089 | R19.AC1 | /leads/:id/analysis (Next Best Action) | Automate | TC-097/TC-099 duplicate TC-089/TC-090. FLAG: userName in localStorage vs NFR3 (O-2). Storage key 'decision:{leadId}' comes from design 5.4. |
| TC-090 | R19.AC2 | /leads/:id/analysis (Next Best Action) | Automate | TC-097/TC-099 duplicate TC-089/TC-090. FLAG: userName in localStorage vs NFR3 (O-2). Storage key 'decision:{leadId}' comes from design 5.4. |
| TC-091 | R19.AC3 | /leads/:id/analysis (Next Best Action) | Automate | Storage failure simulated by making localStorage.setItem throw. CSV text 'Decision was not recorded' matched case-insensitively as a substring. |
| TC-092 | R18 -> propose R18.AC1 | /leads/:id/analysis (Next Best Action) | Automate | Exactly one action label from the fixed Q4 list. Dev uses real AI output; mock uses scenarios. |
| TC-093 | R22.AC1 | /leads/:id/analysis (Next Best Action) | Automate (browser-visible part) | Browser side only: AI request body contains lead X and its activities only. 'Retrieved with rep's session token' is not visible. |
| TC-094 | R22.AC2 NFR4 | /leads/:id/analysis (Next Best Action) | Move to manual | These check the BFF->Bedrock payload. The browser cannot see it. Needs BFF-level tests (developers' deny-list.test.ts) or manual capture (MT-056). Browser-side check added as a framework test: the SPA request to /v1/analysis/* is allowed to carry these fields, so no UI claim is made. |
| TC-095 | R22.AC3 | /leads/:id/analysis (Next Best Action) | Automate (browser-visible part) | Browser side only: AI request has no activities and the section states activity data was missing. |
| TC-096 | R22.AC4 NFR4 | /leads/:id/analysis (Next Best Action) | Move to manual | These check the BFF->Bedrock payload. The browser cannot see it. Needs BFF-level tests (developers' deny-list.test.ts) or manual capture (MT-056). Browser-side check added as a framework test: the SPA request to /v1/analysis/* is allowed to carry these fields, so no UI claim is made. |
| TC-097 | R-AI3 NFR8 | /leads/:id/analysis (Next Best Action) | Automate | TC-097/TC-099 duplicate TC-089/TC-090. FLAG: userName in localStorage vs NFR3 (O-2). Storage key 'decision:{leadId}' comes from design 5.4. |
| TC-098 | R-AI4 R-AI6 | /leads/:id/analysis (Next Best Action) | Automate (browser-visible part) | Browser side only: POST goes to the BFF /v1/analysis/<section>, none to a Bedrock host. 'BFF calls Bedrock' is not visible (manual MT-049, MT-074). |
| TC-099 | NFR8 | /leads/:id/analysis (Next Best Action) | Automate | TC-097/TC-099 duplicate TC-089/TC-090. FLAG: userName in localStorage vs NFR3 (O-2). Storage key 'decision:{leadId}' comes from design 5.4. |
| TC-101 | NFR2 | /leads/:id/analysis (Performance) | Automate | FLAG: needs a changed lead in PlayClay and 10/20 min waits. Simulated with Playwright fake clock plus changed BFF data; runs on mock and on dev with stubbed BFF data only. Needs confirmation (O-10). 15-minute rule is from the NFR2 AC; how a change is detected is not specified. |
| TC-102 | NFR2 | /leads/:id/analysis (Performance) | Automate | FLAG: needs a changed lead in PlayClay and 10/20 min waits. Simulated with Playwright fake clock plus changed BFF data; runs on mock and on dev with stubbed BFF data only. Needs confirmation (O-10). 15-minute rule is from the NFR2 AC; how a change is detected is not specified. |
| TC-105 | NFR3 R23 | cross-page (security) | Automate (browser-visible part) | Duplicates TC-016. Heap and server session not visible (MT-067). |
| TC-107 | NFR4 R22 | cross-page (security) | Move to manual | These check the BFF->Bedrock payload. The browser cannot see it. Needs BFF-level tests (developers' deny-list.test.ts) or manual capture (MT-056). Browser-side check added as a framework test: the SPA request to /v1/analysis/* is allowed to carry these fields, so no UI claim is made. |
| TC-108 | NFR4 R22 | cross-page (security) | Move to manual | These check the BFF->Bedrock payload. The browser cannot see it. Needs BFF-level tests (developers' deny-list.test.ts) or manual capture (MT-056). Browser-side check added as a framework test: the SPA request to /v1/analysis/* is allowed to carry these fields, so no UI claim is made. |
| TC-109 | NFR5 R23 | cross-page (security) | Automate (browser-visible part) | Browser side only: every request goes to the BFF origin, none to PlayClay/Bedrock hosts. 'BFF calls PlayClay server-side' and 'no database access' are not visible (manual MT-073). TC-110 expects /v1/activity on Lead Details. |
| TC-110 | NFR5 R23 | cross-page (security) | Automate (browser-visible part) | Browser side only: every request goes to the BFF origin, none to PlayClay/Bedrock hosts. 'BFF calls PlayClay server-side' and 'no database access' are not visible (manual MT-073). TC-110 expects /v1/activity on Lead Details. |
| TC-114 | NFR10 | /leads/:id/analysis (Determinism) | Automate | Duplicate of TC-051 / TC-061 (CSV note says so). |
| TC-115 | NFR10 | /leads/:id/analysis (Determinism) | Automate | Repeated loads, same values. TC-115 duplicates TC-058. |
| TC-116 | NFR10 | /leads/:id/analysis (Determinism) | Automate | Duplicate of TC-051 / TC-061 (CSV note says so). |
| TC-117 | NFR10 | /leads/:id/analysis (Determinism) | Automate (browser-visible part) | 'Computed in browser JavaScript' is not observable. Test blocks all /v1/analysis/* calls and checks Snapshot/Fit/Activity still render the same values, and that no Bedrock host is called. |
| TC-119 | Multiple -> propose US-13.AC2, R1.AC1, R5.AC1, R8.AC1, R10.AC1, R11.AC1, R19.AC1, R4.AC1 | cross-page | Automate | Needs real data on dev; scenario data on mock. Also covers US-13.AC2 (smoke path). |
| TC-120 | Multiple/US-10 -> propose R21.AC2, R7.AC2, R8.AC3 | cross-page | Automate | FLAG: steps unclear ('navigate through application' while the Leads API is down). Interpreted as: (a) leads API fails, error shown; (b) activities API fails, each page degrades independently. Please confirm. |
| TC-121 | R-AI1 R-AI5 | cross-page | Automate (browser-visible part) | FLAG: the UI shows source references as non-clickable chips (text 'Lead field'); there are no links to click. Test asserts one source chip per statement/risk. Traceability to the real field stays manual (MT-046, MT-055). Rule R-AI1 'valid source' is unverifiable from the UI. |
| TC-122 | R-AI2 | cross-page | Automate (browser-visible part) | 'No inferred facts' is semantic. Asserts each AI section shows its not-enough-data message for the minimal lead (stubbed AI). |
| TC-123 | Multiple -> no AC (security, O-9); nearest R2.AC1 | cross-page (security) | Automate | Dev uses the injection string with a fake password; sign-in must fail with no navigation. No SQL layer is visible, so this is a negative-input test only. |
| TC-124 | Multiple -> no AC (security, O-9) | cross-page (security) | Automate | No requirement/AC covers XSS (see open item O-9). Asserts text rendered, no script executed (dialog/window flag). TC-124 duplicates TC-027 and adds Details/Analysis pages. |
| TC-125 | Multiple -> no AC (O-9); nearest R1.AC2 | cross-page (security) | Automate | FLAG: no AC and no maximum length defined. Asserts no crash/hang, page still usable, sign-in still possible after clearing. |
| TC-131 | R1 R23 -> propose R1.AC1, R23.AC2 | /sign-in (then /leads) | Move to manual | Fields sent from the BFF to PlayClay (appName, channel) and the server session are not visible in the browser. Manual MT-001 / BFF unit test (auth.test.ts). The browser-visible part (HttpOnly cookie, no token in JSON) is covered by TC-001 and TC-016. |
| TC-132 | R2.AC1 | /sign-in (then /leads) | Automate | Mock: exact statusDescription 'Invalid credentials' (statusCode 1001) via intercepted BFF response. |
| TC-138 | R5.AC4 | /leads | Automate | Names in the CSV (John Doe etc.) are fictional; generated equivalents are used. |
| TC-139 | R5.AC4 | /leads | Automate | Names in the CSV (John Doe etc.) are fictional; generated equivalents are used. |
| TC-140 | R5.AC4 | /leads | Automate | Names in the CSV (John Doe etc.) are fictional; generated equivalents are used. |
| TC-141 | R7.AC2 | /leads | Automate | Fault injected on the BFF leads call with the CSV statusCode/statusDescription. |
| TC-142 | R8.AC3 | /leads/:id | Automate | Fault injected on /v1/activity. statusDescription from CSV (1500). |
| TC-150 | R17.AC4 | /leads/:id/analysis (Risks and Gaps) | Automate | TC-150 duplicates TC-084 with normalisation details. 'References lead Y' depends on how the risk text names Y (unspecified); checked by id or name in the risk text. |
| TC-151 | R17.AC5 | /leads/:id/analysis (Risks and Gaps) | Automate |  |
| TC-153 | NFR3 R23 | cross-page (security) | Automate (browser-visible part) | Duplicates TC-016. Heap and server session not visible (MT-067). |
| TC-157 | NFR5 R23 -> US-12.AC1, US-13.AC1 | cross-page | Move to manual | Build, secret scan, deny-list unit checks and code review. Not a UI test. Belongs to the developers' pipeline (ci-cd.yml) and manual MT-071. |

### 7.4 Manual CSV rows

| Manual TC ID | Master ref | Requirement/AC (CSV) | Module | Manual or automated | Notes / flags |
|---|---|---|---|---|---|
| MT-001 | TC-001 | R1.AC1 | Authentication & Session | Manual (kept) | Automated twin: TC-001 |
| MT-002 | TC-002 / TC-004 | R1.AC2 | Authentication & Session | Manual (kept) | Automated twin: TC-002, TC-004 FLAG O-5: 'Username is required' text and disabled button (see TC-002). |
| MT-003 | TC-005 / TC-006 | R2.AC1 | Authentication & Session | Manual (kept) | Automated twin: TC-005, TC-006 |
| MT-004 | TC-014 | R4.AC1 | Authentication & Session | Manual (kept) | Automated twin: TC-014 |
| MT-005 | TC-015 | R4.AC2 | Authentication & Session | Manual (kept) | Automated twin: TC-015 |
| MT-006 | TC-009 / TC-011 | R3 | Authentication & Session | Manual (kept) | Automated twin: TC-009, TC-011 |
| MT-007 | TC-017 | R5.AC1 | Leads Page | Manual (kept) | Automated twin: TC-017 |
| MT-008 | TC-133 / TC-134 | R5.AC3 | Leads Page | Manual (kept) | Manual only (master TC-133, TC-134 not provided) Needs an org with exactly 42 leads. Mockup comparison is visual (manual only). Dev may not have 42. |
| MT-009 | TC-135 | R5.AC3 | Leads Page | Manual (kept) | Manual only (master TC-135 not provided) |
| MT-010 | TC-026 / TC-136 | R5 | Leads Page | Manual (kept) | Automated twin: TC-026; Master not provided: TC-136 FLAG: 30 per page (UI code shows 20). |
| MT-011 | TC-018 / TC-020 | R5.AC2 | Leads Page | Manual (kept) | Automated twin: TC-018, TC-020 |
| MT-012 | TC-023 | R7.AC1 | Leads Page | Manual (kept) | Automated twin: TC-023 |
| MT-013 | TC-024 | R7.AC2 | Leads Page | Manual (kept) | Automated twin: TC-024 |
| MT-014 | TC-137 / TC-148 / TC-033 | R9.AC1 | Leads Page | Manual (kept) | Manual only (master TC-137, TC-148, TC-033 not provided) Also covered by the extra automated test for R9.AC1. TC-033/137/148 are not in the automation CSV. |
| MT-015 | TC-021 | R6.AC1 | Leads Page | Manual (kept) | Automated twin: TC-021 |
| MT-016 | TC-022 | R6.AC2 | Leads Page | Manual (kept) | Automated twin: TC-022 |
| MT-017 | TC-029 / TC-143 | R8.AC1 / R8.AC4 | Lead Details | Manual (kept) | Manual only (master TC-029, TC-143 not provided) Visual compare with mockup. Master refs TC-029, TC-143 not provided. |
| MT-018 | TC-144 | R8.AC4 | Lead Details | Manual (kept) | Manual only (master TC-144 not provided) FLAG: 'Not-Converted' here vs 'Not Converted' in R8.AC4. |
| MT-019 | TC-145 | R8.AC4 | Lead Details | Manual (kept) | Manual only (master TC-145 not provided) |
| MT-020 | TC-146 | R8.AC4 | Lead Details | Manual (kept) | Manual only (master TC-146 not provided) |
| MT-021 | TC-147 | R8.AC4 | Lead Details | Manual (kept) | Manual only (master TC-147 not provided) |
| MT-022 | TC-030 | R8.AC2 | Lead Details | Manual (kept) | Automated twin: TC-030 FLAG O-5: 'There is no activity' vs R15 'No activity yet'. |
| MT-023 | TC-031 | R8.AC3 | Lead Details | Manual (kept) | Automated twin: TC-031 |
| MT-024 | TC-035 / TC-036 | R8 | Lead Details | Manual (kept) | Manual only (master TC-035, TC-036 not provided) |
| MT-025 | TC-149 | R10.AC3 | Lead Details | Manual (kept) | Manual only (master TC-149 not provided) |
| MT-026 | TC-037 | R10.AC1 | Lead Analysis Page | Manual (kept) | Automated twin: TC-037 |
| MT-027 | TC-038 | R10.AC2 | Lead Analysis Page | Manual (kept) | Automated twin: TC-038 |
| MT-028 | TC-039 | R11.AC1 | Lead Analysis Page | Manual (kept) | Manual only (master TC-039 not provided) |
| MT-029 | TC-040 / TC-041 | R11.AC2 / R21.AC1 | Lead Analysis Page | Manual (kept) | Manual only (master TC-040, TC-041 not provided) |
| MT-030 | TC-042 | R21.AC2 | Lead Analysis Page | Manual (kept) | Automated twin: TC-042 |
| MT-031 | TC-043 / TC-044 | R20 | Lead Analysis Page | Manual (kept) | Manual only (master TC-043, TC-044 not provided) FLAG: 'cache timestamp' and a v2.0 bump are not in R20. Needs a rules-version change in the app (not possible for QA). |
| MT-032 | TC-045 / TC-046 | R12.AC1 / R12.AC2 | Snapshot | Manual (kept) | Automated twin: TC-045, TC-046 |
| MT-033 | TC-047 | R12.AC3 | Snapshot | Manual (kept) | Automated twin: TC-047 |
| MT-034 | TC-048 / TC-049 / TC-050 | R12 | Snapshot | Manual (kept) | Automated twin: TC-048, TC-049, TC-050 |
| MT-035 | TC-052 / TC-057 | R13.AC1 | Fit | Manual (kept) | Automated twin: TC-052, TC-057 |
| MT-036 | TC-053 | R13 | Fit | Manual (kept) | Automated twin: TC-053 FLAG O-6: 'Missing' here, 'Not available' in TC-053 and in the R13 worked example. |
| MT-037 | TC-054 / TC-060 | R13.AC2 | Fit | Manual (kept) | Automated twin: TC-054, TC-060 |
| MT-038 | TC-055 / TC-056 | R13.AC3 | Fit | Manual (kept) | Automated twin: TC-055, TC-056 |
| MT-039 | TC-118 | NFR10 | Fit | Manual (kept) | Manual only (master TC-118 not provided) FLAG: R20 requires only the ICP version. Versions for snapshot and activity rules are not required by any AC (NFR10 says each rule set has a version). |
| MT-040 | TC-058 / TC-051 | R13 / NFR10 | Fit | Manual (kept) | Automated twin: TC-058, TC-051 |
| MT-041 | TC-061 / TC-066 | R14.AC1 | Activity | Manual (kept) | Automated twin: TC-061, TC-066 Depends on O-1 and O-7. |
| MT-042 | TC-064 / TC-065 | R15 | Activity | Manual (kept) | Automated twin: TC-064, TC-065 |
| MT-043 | TC-067 | R14 | Activity | Manual (kept) | Automated twin: TC-067 Depends on O-1 (windows). |
| MT-044 | TC-069 | R14 / NFR1 | Activity | Manual (kept) | Automated twin: TC-069 NFR1 is a cached p95 target. |
| MT-045 | TC-070 / TC-073 | R16.AC1 | AI Summary | Manual (kept) | Automated twin: TC-070; Moved from automation: TC-073 |
| MT-046 | TC-075 | R-AI1 | AI Summary | Manual (kept) | Automated twin: TC-075 |
| MT-047 | TC-072 / TC-076 / TC-088 | R16.AC2 / R16.AC3 / R-AI2 | AI Summary | Manual (kept) | Automated twin: TC-072, TC-088; Moved from automation: TC-076 FLAG O-5 wording. |
| MT-048 | TC-071 | R16.AC2 / R-AI5 | AI Summary | Manual (kept) | Moved from automation: TC-071 Needs a staged AI response in the BFF (developers' help) or a stubbed route. |
| MT-049 | TC-077 / TC-086 / TC-098 | R-AI4 / R-AI6 | AI Summary | Manual (kept) | Automated twin: TC-077, TC-086, TC-098 |
| MT-050 | TC-078 / TC-083 | R17.AC1 | Risks and Gaps | Manual (kept) | Automated twin: TC-078, TC-083 |
| MT-051 | TC-079 / TC-080 | R17.AC2 / R17.AC3 | Risks and Gaps | Manual (kept) | Automated twin: TC-079, TC-080 |
| MT-052 | TC-081 / TC-082 | R17 | Risks and Gaps | Manual (kept) | Automated twin: TC-081, TC-082 |
| MT-053 | TC-150 / TC-084 | R17.AC4 | Risks and Gaps | Manual (kept) | Automated twin: TC-150, TC-084 |
| MT-054 | TC-151 | R17.AC5 | Risks and Gaps | Manual (kept) | Automated twin: TC-151 |
| MT-055 | TC-085 | R-AI1 | Risks and Gaps | Manual (kept) | Automated twin: TC-085 |
| MT-056 | TC-094 / TC-096 | R22.AC2 / NFR4 | Risks and Gaps | Manual (kept) | Moved from automation: TC-094, TC-096 |
| MT-057 | TC-087 / TC-092 | R18.AC1 | Next Best Action | Manual (kept) | Automated twin: TC-087, TC-092 |
| MT-058 | TC-088 / TC-095 | R18.AC2 / R22.AC3 | Next Best Action | Manual (kept) | Automated twin: TC-088, TC-095 FLAG O-5 wording. |
| MT-059 | TC-089 / TC-097 / TC-099 | R19.AC1 / NFR8 | Next Best Action | Manual (kept) | Automated twin: TC-089, TC-097, TC-099 FLAG O-2: userName in localStorage vs NFR3. |
| MT-060 | TC-090 | R19.AC2 | Next Best Action | Manual (kept) | Automated twin: TC-090 |
| MT-061 | TC-091 | R19.AC3 | Next Best Action | Manual (kept) | Automated twin: TC-091 |
| MT-062 | TC-093 | R22.AC1 | Next Best Action | Manual (kept) | Automated twin: TC-093 |
| MT-063 | TC-127 | Multiple | Cross-cutting UI | Manual (kept) | Manual only (master TC-127 not provided) Requirement 'Multiple' -> propose R3.AC1, R6.AC1 (no AC covers navigation history except R4.AC2). |
| MT-064 | TC-128 | Multiple | Cross-cutting UI | Manual (kept) | Manual only (master TC-128 not provided) Requirement 'Multiple' -> propose R3.AC1 (session kept). |
| MT-065 | TC-129 | Multiple | Cross-cutting UI | Manual (kept) | Manual only (master TC-129 not provided) Requirement 'Multiple' -> no AC. |
| MT-066 | TC-126 | Multiple | Cross-cutting UI | Manual (kept) | Manual only (master TC-126 not provided) Requirement 'Multiple' -> no AC. |
| MT-067 | TC-016 | NFR3 | Cross-cutting UI | Manual (kept) | Automated twin: TC-016 Heap-search part of TC-016/105/153. |
| MT-068 | TC-100 | NFR1 | Performance | Manual (kept) | Manual only (master TC-100 not provided) NFR1 single-user. Needs 20+ measured loads. |
| MT-069 | TC-152 | NFR1 | Performance | Manual (kept) | Manual only (master TC-152 not provided) Needs a load tool (not in this framework). |
| MT-070 | TC-103 | NFR3 | Security | Manual (kept) | Manual only (master TC-103 not provided) Needs BFF log access. Not browser-observable. |
| MT-071 | TC-104 / TC-154 | NFR3 | Security | Manual (kept) | Manual only (master TC-104, TC-154 not provided) Repo and git-history scan. Developers' pipeline already has a secret scan. |
| MT-072 | TC-106 | NFR4 / R23 | Security | Manual (kept) | Manual only (master TC-106 not provided) Master TC-106 not provided. |
| MT-073 | TC-111 | NFR5 / R23 | Security | Manual (kept) | Manual only (master TC-111 not provided) |
| MT-074 | TC-155 | NFR4 / R-AI6 | Security | Manual (kept) | Manual only (master TC-155 not provided) Needs BFF egress logs. |
| MT-075 | TC-130 | NFR4 | Security | Manual (kept) | Manual only (master TC-130 not provided) Audit; no AC. Master TC-130 not provided. |
| MT-076 | TC-028 / TC-034 | NFR5 / R9.AC2 | Security | Manual (kept) | Automated twin: TC-028, TC-034 |
| MT-077 | TC-112 / TC-156 | NFR9 | Deployment / CI | Manual (kept) | Manual only (master TC-112, TC-156 not provided) Master refs TC-112 / TC-156 not provided. CI facts are in the developers' workflow. |
| MT-078 | TC-113 | NFR9 | Deployment / CI | Manual (kept) | Manual only (master TC-113 not provided) Master ref TC-113 not provided. |
| MT-079 | TC-112 | NFR9 | Deployment / CI | Manual (kept) | Manual only (master TC-112 not provided) BLOCKED by Q18: BFF has no staging host and no BFF CD (design 13). |

### 7.5 Rows with problems

| Problem | Rows |
|---|---|
| No specific requirement or AC (`Multiple`) | TC-119, 120, 123, 124, 125; MT-063, 064, 065, 066 |
| Requirement without AC (R-level only) | TC-026, 027, 048, 049, 050, 053, 057, 060, 066, 067, 069, 073, 074, 081, 082, 083, 092, 131 |
| No requirement covers the behaviour (security/extra) | TC-027, 123, 124, 125, MT-065, 066, 075 |
| Unclear steps | TC-020 (which lead), TC-084/150 (how the duplicate is named), TC-120 (what to navigate) |
| Unverifiable expected result | TC-071, 073, 074, 076, 094, 096, 107, 108, 131 (BFF internals); TC-075, 085, 121 (no source links in UI); TC-080 (cautionary language); TC-008, 025, 032, 063 ('after 30 seconds') |
| Duplicates of another row | TC-114=051, 115=058, 116=061/064, 124=027, 150=084, 097/099=089/090, 105/153=016, 109/110=028 |
| Expected text not in requirements | TC-002, 030, 072, 088, 091 (O-5) |
| Expected result contradicts spec/other row | TC-034 ('only GET'), TC-016/089 (O-2), TC-053 vs 054 (O-6), MT-018, MT-010 |
| Test data uses a product-domain account | TC-001..008, 131, MT-001..003 used a product-domain user name and password (replaced by placeholders). Not used by QA |

### 7.6 AC coverage by the CSVs (before any extras)

| AC | Covered by |
|---|---|
| US-11.AC1 | **NOT COVERED by either CSV** |
| US-12.AC1 | **NOT COVERED by either CSV** |
| US-13.AC1 | **NOT COVERED by either CSV** |
| US-13.AC2 | **NOT COVERED by either CSV** |
| US-14.AC1 | **NOT COVERED by either CSV** |
| US-14.AC2 | **NOT COVERED by either CSV** |
| US-14.AC3 | **NOT COVERED by either CSV** |
| R1.AC1 | AC: MT-001, TC-001 |
| R1.AC2 | AC: MT-002, TC-002, TC-003, TC-004 |
| R2.AC1 | AC: MT-003, TC-005, TC-006, TC-132 |
| R2.AC2 | AC: TC-007, TC-008 |
| R3.AC1 | AC: TC-009, TC-010 |
| R3.AC2 | AC: TC-011, TC-012, TC-013 |
| R4.AC1 | AC: MT-004, TC-014 |
| R4.AC2 | AC: MT-005, TC-015 |
| R5.AC1 | AC: MT-007, TC-017 |
| R5.AC2 | AC: MT-011, TC-018, TC-019, TC-020 |
| R5.AC3 | AC: MT-008, MT-009 |
| R5.AC4 | AC: TC-138, TC-139, TC-140 |
| R6.AC1 | AC: MT-015, TC-021 |
| R6.AC2 | AC: MT-016, TC-022 |
| R7.AC1 | AC: MT-012, TC-023 |
| R7.AC2 | AC: MT-013, TC-024, TC-025, TC-141 |
| R8.AC1 | AC: MT-017 |
| R8.AC2 | AC: MT-022, TC-030 |
| R8.AC3 | AC: MT-023, TC-031, TC-032, TC-142 |
| R8.AC4 | AC: MT-017, MT-018, MT-019, MT-020, MT-021 |
| R9.AC1 | AC: MT-014 |
| R9.AC2 | AC: MT-076, TC-034 |
| R10.AC1 | AC: MT-026, TC-037 |
| R10.AC2 | AC: MT-027, TC-038 |
| R10.AC3 | AC: MT-025 |
| R11.AC1 | AC: MT-028 |
| R11.AC2 | AC: MT-029 |
| R12.AC1 | AC: MT-032, TC-045 |
| R12.AC2 | AC: MT-032, TC-046 |
| R12.AC3 | AC: MT-033, TC-047 |
| R13.AC1 | AC: MT-035, TC-052, TC-058 |
| R13.AC2 | AC: MT-037, TC-054 |
| R13.AC3 | AC: MT-038, TC-055, TC-056 |
| R14.AC1 | AC: MT-041, TC-061 |
| R14.AC2 | AC: TC-062, TC-063 |
| R15.AC1 | AC: TC-064 |
| R15.AC2 | AC: TC-065 |
| R16.AC1 | AC: MT-045, TC-070 |
| R16.AC2 | AC: MT-047, MT-048, TC-071 |
| R16.AC3 | AC: MT-047, TC-072 |
| R17.AC1 | AC: MT-050, TC-078 |
| R17.AC2 | AC: MT-051, TC-079 |
| R17.AC3 | AC: MT-051, TC-080 |
| R17.AC4 | AC: MT-053, TC-084, TC-150 |
| R17.AC5 | AC: MT-054, TC-151 |
| R18.AC1 | AC: MT-057, TC-087 |
| R18.AC2 | AC: MT-058, TC-088 |
| R19.AC1 | AC: MT-059, TC-089 |
| R19.AC2 | AC: MT-060, TC-090 |
| R19.AC3 | AC: MT-061, TC-091 |
| R20.AC1 | R-level only: MT-031 |
| R20.AC2 | R-level only: MT-031 |
| R21.AC1 | AC: MT-029 |
| R21.AC2 | AC: MT-030, TC-042 |
| R22.AC1 | AC: MT-062, TC-093 |
| R22.AC2 | AC: MT-056, TC-094 |
| R22.AC3 | AC: MT-058, TC-095 |
| R22.AC4 | AC: TC-096 |
| R23.AC1 | R-level only: MT-072, MT-073, TC-105, TC-109 |
| R23.AC2 | R-level only: MT-072, MT-073, TC-105, TC-109 |
| R23.AC3 | R-level only: MT-072, MT-073, TC-105, TC-109 |

Non-functional and AI rules:

| ID | Covered by |
|---|---|
| NFR1 | AC: MT-044, MT-068, MT-069 |
| NFR2 | AC: TC-101, TC-102 |
| NFR3 | AC: MT-067, MT-070, MT-071, TC-016, TC-105, TC-153 |
| NFR4 | AC: MT-056, MT-072, MT-074, MT-075, TC-094, TC-096... |
| NFR5 | AC: MT-073, MT-076, TC-028, TC-109, TC-110, TC-157 |
| NFR6 | **NOT COVERED** |
| NFR7 | **NOT COVERED** |
| NFR8 | AC: MT-059, TC-097, TC-099 |
| NFR9 | AC: MT-077, MT-078, MT-079 |
| NFR10 | AC: MT-039, MT-040, TC-051, TC-059, TC-068, TC-114... |
| NFR1 | AC: MT-044, MT-068, MT-069 |
| NFR2 | AC: TC-101, TC-102 |
| NFR3 | AC: MT-067, MT-070, MT-071, TC-016, TC-105, TC-153 |
| NFR4 | AC: MT-056, MT-072, MT-074, MT-075, TC-094, TC-096... |
| NFR5 | AC: MT-073, MT-076, TC-028, TC-109, TC-110, TC-157 |
| NFR8 | AC: MT-059, TC-097, TC-099 |
| NFR9 | AC: MT-077, MT-078, MT-079 |
| NFR10 | AC: MT-039, MT-040, TC-051, TC-059, TC-068, TC-114... |
| R-AI1 | AC: MT-046, MT-055, TC-075, TC-085, TC-121 |
| R-AI2 | AC: MT-047, TC-072, TC-076, TC-088, TC-122 |
| R-AI3 | AC: TC-097 |
| R-AI4 | AC: MT-049, TC-077, TC-086, TC-098 |
| R-AI5 | AC: MT-048, TC-071, TC-121 |
| R-AI6 | AC: MT-049, MT-074, TC-077, TC-086, TC-098 |
| R-AI6 | AC: MT-049, MT-074, TC-077, TC-086, TC-098 |

**ACs/requirements with no CSV row (9):** US-11.AC1, US-12.AC1, US-13.AC1, US-13.AC2, US-14.AC1, US-14.AC2, US-14.AC3, NFR6, NFR7

Proposed handling for these: add the extra tests in section 6 where a browser check exists; the rest are marked `no test case provided` in the traceability report and fail `--fail-on-gap` until you decide (accept as manual-only, or supply a case). I will not invent test cases.

## 8. Next step

Confirmed. Results, defects and open items are in `qa-signoff-report.md`, `../test-cases/defect-log.csv` and the CI job summaries.
