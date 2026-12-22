# Issues for developers and open questions

Found by the QA suite on `feature/capstone-complete-adr13-ui-ci` at `6a13a69` (2026-12-22).
Full details, steps and evidence: `qa/test-cases/defect-log.csv` and the Allure report from the
"QA suite" workflow.

**How re-testing works:** fix on your branch and push. The "QA suite" workflow runs on every
push and PR. Each defect below is linked to tests marked `@pytest.mark.defect("DEF-xx")`. Once
your fix lands, those tests pass, and the run fails with "XPASS(strict)" until QA closes the
defect in `defect-log.csv`. A red XPASS after your push means the fix works; tell QA and we
close it. To run the same checks locally, run `qa/run-mock.ps1` (no secrets needed).

## 1. Defects to fix (developers)

| ID | Sev | Problem | Where to look | Expected (requirement) | Tests that will confirm the fix |
|---|---|---|---|---|---|
| DEF-004 | High | Sign-in, Leads, Lead Details and Activity wait forever when the upstream service does not answer. The page stays on "Loading…" or "Signing in…". | SPA HTTP calls (no `timeout()`), BFF `fetch` to PlayClay (no `AbortSignal.timeout`) | An error message is shown when the service times out (R2.AC2, R7.AC2, R8.AC3, R14.AC2). The CSV uses 30 s; confirm the value (Q-D1) | TC-008, TC-025, TC-032, TC-063 |
| DEF-006 | High | Risk rows show only a "Risk" chip. The next-action reason has no source. Summary chips all say "Lead field" and do not name the field. | `analysis-page.component.ts` (risks, next action, chips) | Every AI statement links to the field or record it came from (R-AI1, R17.AC1, R18.AC1) | TC-085, TC-087, TC-121 |
| DEF-007 | High | The duplicate check never reaches the AI risks route. The SPA sends only lead X and its activities, and email/phone are deny-listed, so "Possible duplicate" can never appear. | `analysis-facade.service.ts` (no `options`), `duplicate-check.service.ts` is not used when AI is enabled | Compute the duplicate match in code and pass it as a fact (matched lead id, sources email+phone) to `/v1/analysis/risks` (R17.AC4, design 5.2) | TC-084, TC-150 |
| DEF-001 | Medium | Sign-in shows no "required" message if the user never clicked into the empty field. The Sign in button is disabled, so clicking it does nothing. | `sign-in.component.ts` (`touched` check, `[disabled]="form.invalid"`) | On submit, the rep is told which input is missing (R1.AC2) | TC-002, TC-003, TC-004 |
| DEF-003 | Medium | Lead Details has no status path. `STATUS_PATH` is defined but not used in the template. | `lead-detail.component.ts` | A path with New, Open, Working, Converted, Not Converted and the current stage highlighted (R8.AC4) | `test_status_path_shows_stages_with_current_highlighted` |
| DEF-013 | Medium | A lead with no activities shows only the "Lead created" entry on Lead Details. The "no activity" text never appears because that entry makes the list non-empty. | `lead-detail.component.ts` (`timeline().length === 0`) | The timeline states that there is no activity (R8.AC2). Wording: see Q-B5 | TC-030 |
| DEF-008 | Medium | The Analysis Activity timeline shows only 8 entries (`slice(0, 8)`). | `analysis-page.component.ts` | The timeline lists the activities (R14.AC1), or pages them | TC-061 |
| DEF-015 | Medium | Only the first 100 activities are used. `/v1/activity` is called once with `limit=100` and never paged. | `activity-api.service.ts` / `lead-detail.facade.ts` | Counts and timeline use all activities (TC-069) | TC-069 |
| DEF-012 | Medium | A missing email or phone cannot appear in "Missing data" risks. Those fields are stripped before the model, and the SPA sends no computed "missing fields" fact. | `analysis-facade.service.ts` | Pass missing-field facts (field names only, no values) to the risks route (R17.AC1 with R22.AC2) | TC-083 |
| DEF-005 | Low | The Leads page shows 20 leads per page (`limit=20`). | `leads.component.ts` (`PAGE_SIZE = 20`) | 30 per page (R5 notes, PlayClay Leads doc) | TC-026 |

Accessibility findings (report only, NFR7 has no criteria yet):
- Colour contrast: Sign-in 1 element, Leads 1, Lead Details 10.
- Leads has 2 links without an accessible name.

Details are in `reports/a11y/*.json` in the CI artifact.

## 2. Testability requests (developers)

- **DR-01..07:** add `data-testid` attributes (full list in `qa/docs/testids.md`). Today's locators rely on CSS classes and text.
- **DR-08:** make the upstream timeout and the session lifetime configurable (with DEF-004).
- **DR-09:** add a staged/mock AI response switch on the BFF (design 13) so AI rendering can be tested on staging without Bedrock.
- **DR-10:** provide a second ICP rules version (for example v2.0) in a test build, so R20.AC2 can be tested.
- **DR-11:** send computed facts (duplicate matches, missing fields) to the AI routes (with DEF-007 and DEF-012).

## 3. Questions and decisions QA is waiting on

### Developers / tech lead

| # | Question | Blocks |
|---|---|---|
| Q-D1 | What request timeout should the SPA and BFF use? The CSV says 30 s; the requirements give no value. | DEF-004 fix, TC-008/025/032/063 |
| Q-D2 | Where will the BFF be hosted for staging (Q18), and when? We need the URL as `QA_APP_URL` / `QA_BFF_URL`. | dev mode, staging sign-in, MT-069/070/072/079 |
| Q-D3 | How will the cookie work from GitHub Pages to the hosted BFF (SameSite=None; Secure, or a same-site proxy) (Q19)? | sign-in on staging, cookie test on HTTPS |
| Q-D4 | Can QA runs get Bedrock access (AWS credentials on a test BFF), or a mock-AI switch (DR-09)? | All AI content tests in integration and dev mode, MT-045..062 |
| Q-D5 | Please send the details of the "matching bug" in your O-3 reply ("See the matching bug below"); it was not in the message. | Fit tests (TC-052..060) |
| Q-D6 | What are the real `activity_type` values from the Activity API? Please share a sample response (API owner). The Activity doc has none. | R14/R15 on real data |
| Q-D7 | Can you confirm the deploy workflow name stays `CI/CD (staging)`? QA's staging job triggers on it. | QA staging job |
| Q-D8 | When will `feature/capstone-complete-adr13-ui-ci` merge to `main`? The QA PR targets your branch and will be re-based to `main` then. | QA PR base, `workflow_run` trigger (works only from the default branch) |

### BA / product owner (developers: no action until these are ruled)

| # | Question | Blocks |
|---|---|---|
| Q-B1 | 30/60/90-day activity windows: cumulative (0-30, 0-60, 0-90) or separate bands (0-30, 31-60, 61-90)? The app is cumulative; CSV TC-066 expects bands. (DEF-009) | TC-061, TC-066, MT-041 |
| Q-B2 | NFR3 forbids storing the user name; R19 requires `userName` in the decision record in localStorage. Which rule wins? (DEF-014) | TC-016, TC-089, TC-097, TC-099 |
| Q-B3 | Fit: band names below 70% (CSV "Poor fit", app "Weak fit"); whole-value or partial-text matching; result for values not in the ICP lists. (DEF-010) | TC-057, fit tests |
| Q-B4 | Time zone and rounding for lead age and the 7-day stall. | TC-048..050, TC-081/082 |
| Q-B5 | Exact message texts: "Username is required" vs "User name is required"; "There is no activity" vs "No activity yet"; "Not enough data to summarize" / "...to suggest a step" vs the app texts. Update the CSV or the app. (DEF-002, DEF-011, DEF-013) | TC-002, TC-030, TC-072, TC-088 |
| Q-B6 | The R13 worked example says "Not available" for an empty rating, but R13.AC2 says "Missing". Please fix the example and TC-053/MT-036. | TC-053 |
| Q-B7 | Add a security NFR for XSS, injection and input length? | TC-027, TC-123..125 |
| Q-B8 | Criteria for NFR6 availability and NFR7 accessibility (Q9). | availability test, axe pass/fail |
| Q-B9 | A QA staging account (`QA_USER` / `QA_PASSWORD`) and real lead ids for each scenario (`dev-lead-ids.json`). | dev mode |
| Q-B10 | G2 / G3 approval rows are blank in the specs. | sign-off |
