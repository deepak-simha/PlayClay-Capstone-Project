# Reply to QA — `developer-issues.md`

**From:** Capstone development team  
**To:** QA  
**Date:** 2026-12-22  
**Branch:** `feature/capstone-complete-adr13-ui-ci`  
**QA baseline:** `6a13a69`  
**Specs after this reply:** `requirements.md` v2.17 · `design.md` v3.10  

This note answers every item in the QA file `developer-issues.md`. It lists what we changed, and what QA should change on the suite, CSV, defect log, and expected texts.

Please re-test after this branch is pushed. Per your process, tests marked `@pytest.mark.defect("DEF-xx")` should then **XPASS(strict)** until you close the defect in `defect-log.csv`. A red XPASS after the push means the fix landed.

Do **not** put staging passwords, tokens, or real lead payloads in git. Send `QA_USER`, `QA_PASSWORD`, and lead ids out of band.

---

## 1. What QA should change (summary)

| QA item | Change on the QA side |
|---|---|
| DEF-004, TC-008 / 025 / 032 / 063 | Expect a timeout after **30 seconds**. Message: **Unable to reach the service**. Close DEF-004 after XPASS. |
| DEF-006, TC-085 / 087 / 121 | Expect chips to show the **actual source field or record name** (for example `lead_status`, `owner`). Do not expect a generic `Lead field` or `Risk` chip. Close DEF-006 after XPASS. |
| DEF-007, TC-084 / 150 | Duplicate facts are computed in the SPA and sent as `computedHints`. Close DEF-007 after XPASS. |
| DEF-001, TC-002 / 003 / 004 | **Sign in** stays enabled. Empty submit shows **User name is required** and **Password is required**. Close DEF-001 after XPASS. |
| DEF-003 | Expect the status path **New, Open, Working, Converted, Not Converted**, with the current stage highlighted. Close DEF-003 after XPASS. |
| DEF-013, TC-030 | Expect **No activity yet** when the lead has no activities. Close DEF-013 after XPASS. |
| DEF-008, TC-061 | Expect **all** activities on the Analysis timeline, not the first 8. Close DEF-008 after XPASS. |
| DEF-015, TC-069 | Expect counts and timeline to use **all** paged activities, not only the first 100. Close DEF-015 after XPASS. |
| DEF-012, TC-083 | Missing-field facts (names only) are sent to the risks route. Close DEF-012 after XPASS. |
| DEF-005, TC-026 | Expect **30** leads per page. Close DEF-005 after XPASS. |
| Q-B1 / DEF-009, TC-061 / 066, MT-041 | Change CSV from separate bands (0–30, 31–60, 61–90) to **cumulative** windows (last 30, last 60, last 90). An activity in the last 30 days counts in all three columns. |
| Q-B2 / DEF-014, TC-016 / 089 / 097 / 099 | Decision records stay in browser storage **without** `userName`. Stored keys: `leadId`, `decision`, `suggestedActionId`, `decidedAt`. NFR3 wins because decisions are not kept in a database. |
| Q-B3 / DEF-010, TC-057 and fit tests | Bands are **Strong fit / Moderate fit / Weak fit**. Matching is **whole-value**, case-insensitive. `VP Sales` does not match `VP`. A filled unknown value is **No match**. Drop **Poor fit**. |
| Q-B4, TC-048..050, TC-081 / 082 | Use **UTC calendar days** for lead age, days as lead, 7-day stall, and 30/60/90 windows. |
| Q-B5 / DEF-002 / 011 / 013, TC-002 / 030 / 072 / 088 | Update expected copy to the app texts in §4 below. |
| Q-B6, TC-053 / MT-036 | Empty ICP field is **Missing** and left out of the score. **Not available** is only for company size and country. |
| Q-B7, TC-027 / 123..125 | New **NFR11**: lead/activity text is rendered as text; sign-in user name and password max **128**; BFF rejects longer login values with **User name is too long** / **Password is too long**. |
| Q-B8, availability + axe | **NFR6:** page or clear error; 30 s timeout; no production SLA. **NFR7:** WCAG 2.2 AA on the four v1 pages. Contrast and unnamed-link findings are now pass/fail defects. |
| Q-B9 | Staging account and lead ids will be sent **out of band**. They will not be committed. |
| Q-B10 | G2 / G3 approval rows are filled in the specs. QA lead row stays **Pending QA re-test**. |
| Accessibility | Re-run axe. Unnamed Leads name links now have an accessible name. Contrast tokens were darkened. |
| DR-01..07 | `data-testid` attributes were **not** added in this batch. Keep current locators, or raise a follow-up if you still need them. |
| DR-08 | Timeout is configurable: SPA `requestTimeoutMs` (default 30000); BFF `PLAYCLAY_TIMEOUT_MS` (default 30000). Session lifetime remains **8 hours**. |
| DR-09 | There is **no** staged/mock AI switch on the BFF for staging. Unit tests mock Bedrock. Staging AI tests still need Bedrock on a test BFF, or a later DR-09 switch. |
| DR-10 | ICP rules remain **v1.0** only. No second rules version in this build. |
| DR-11 | Done with DEF-007 and DEF-012: `computedHints` now include duplicate and missing-field facts. |

---

## 2. Developer defects — what we fixed

### DEF-004 — silent hang (High)
SPA HTTP calls time out after 30 seconds. BFF PlayClay `fetch` uses `PLAYCLAY_TIMEOUT_MS` (default 30000). The page shows **Unable to reach the service** instead of staying on Loading / Signing in.

**QA:** keep the 30 s value in the CSV. Assert the error message, not a hang.

### DEF-006 — AI source chips (High)
AI summary, risks, and next-action reason now show the real `sourceRefs` (field or record names).

**QA:** assert the field name on the chip. Do not accept a chip that only says `Lead field` or `Risk`.

### DEF-007 — duplicate check never reached AI risks (High)
The SPA runs the duplicate check in code and posts `computedHints` (`possibleDuplicate`, `matchedLeadIds`, `duplicateSourceFields`) to `/v1/analysis/risks`. Email and phone stay on the deny-list for the model; only the computed fact is sent.

**QA:** a possible-duplicate lead can now produce a duplicate risk when AI is enabled.

### DEF-001 — Sign in disabled / no required message (Medium)
**Sign in** is enabled. Empty submit marks fields touched and shows **User name is required** / **Password is required**.

### DEF-003 — no status path (Medium)
Lead Details shows New → Open → Working → Converted → Not Converted, with the current stage highlighted.

### DEF-013 — “no activity” never shown (Medium)
Lead Details shows **No activity yet** when the activities list is empty, even if a “Lead created” row is present.

### DEF-008 — Analysis timeline capped at 8 (Medium)
The Analysis Activity timeline lists every retrieved activity.

### DEF-015 — only first 100 activities (Medium)
The SPA pages `/v1/activity` until all records are loaded. Counts and timelines use the full set.

### DEF-012 — missing email/phone never in risks (Medium)
The SPA sends `missingFields` and `missingFieldKeys` (names only, no values) in `computedHints`.

### DEF-005 — 20 leads per page (Low)
Leads page size is **30**.

---

## 3. BA rulings — what QA should update in the CSV

### Q-B1 — 30/60/90 windows (DEF-009)
**Ruling:** cumulative, matching the app.

- 30-day column: activities in the last 30 UTC calendar days  
- 60-day column: last 60 UTC calendar days (includes the 30-day set)  
- 90-day column: last 90 UTC calendar days (includes the 60-day set)

**QA:** rewrite TC-066 / MT-041. Do not expect exclusive bands 0–30, 31–60, 61–90.

### Q-B2 — decision record vs NFR3 (DEF-014)
**Ruling:** Option A. NFR3 wins. Decisions are not stored in a database, so the browser record does **not** include `userName`.

Stored shape:

```json
{
  "leadId": "...",
  "decision": "accept",
  "suggestedActionId": "...",
  "decidedAt": "2026-12-22T10:00:00.000Z"
}
```

**QA:** TC-016 / 089 / 097 / 099 should assert those four fields and assert that `userName` is absent from browser storage.

### Q-B3 — Fit matching and bands (DEF-010)
**Ruling:**

- Bands: **Strong fit** ≥ 70%; **Moderate fit** 40–69.9%; **Weak fit** below 40%
- Matching: whole value, trim, case-insensitive
- `VP Sales` is not a match for `VP`
- A filled value that is not in Match or Partial is **No match** (0 points, still in the score)

**QA:** replace **Poor fit** with **Weak fit**. Update TC-057 and the other fit cases.

### Q-B4 — time zone and rounding
**Ruling:** UTC calendar days.

- Lead age / days as lead = today UTC date − created UTC date (created today → 0)
- Stall = last activity UTC date is 7 or more days before today
- An activity is in the N-day window when its UTC date is today or within the previous N UTC dates

**QA:** TC-048..050 and TC-081/082 should use UTC dates, not local midnight or elapsed 24-hour periods.

### Q-B5 — exact message texts (DEF-002, DEF-011, DEF-013)
**Ruling:** keep the current app copy. Update the CSV, not the app.

| Use this text | Do not use |
|---|---|
| User name is required | Username is required |
| Password is required | — |
| No activity yet | There is no activity |
| Not enough data for an AI summary. | Not enough data to summarize |
| Not enough data for a next best action. | Not enough data to suggest a step |

### Q-B6 — empty ICP field label
**Ruling:** empty ICP field → **Missing**, left out of the score. **Not available** is only for company size and country.

The R13 worked example now reads: Rating `(empty)` → **Missing** → left out. Score stays 73.5% Strong fit.

**QA:** TC-053 / MT-036 should expect **Missing**, not **Not available**, for an empty rating.

### Q-B7 — security NFR
**Ruling:** added **NFR11**.

- Lead and activity text is rendered as text, never as HTML
- Sign-in user name and password: max 128 characters
- BFF returns 400 with **User name is too long** or **Password is too long** when a login field exceeds 128

**QA:** TC-027 / 123..125 can now be scored against NFR11.

### Q-B8 — NFR6 / NFR7 (Q9)
**Ruling:**

- **NFR6:** each of the four v1 pages loads or shows a clear error. It must not hang. Timeout is 30 seconds. v1 has no production uptime SLA.
- **NFR7:** WCAG 2.2 AA on Sign-in, Leads, Lead Details, and Lead Analysis. Text contrast at least 4.5:1. Every link and control has an accessible name.

**QA:** availability tests and axe scans are now pass/fail. Re-run `reports/a11y`.

What we changed for NFR7:

- Darker faint text (`#4f5d6b`)
- Accent links and the leads total pill use `#9a3d00`
- Empty lead names show **Unnamed lead** with `aria-label="Open lead unnamed"`
- Named lead links have `aria-label="Open lead {name}"`

### Q-B9 — staging account and lead ids
We cannot put `QA_USER`, `QA_PASSWORD`, or real lead ids in the repo (NFR3, P19). The product owner / tech lead will send:

- staging user name and password
- `dev-lead-ids.json` values for each scenario

out of band, for your secret store only.

Until Q18 is closed, staging sign-in against GitHub Pages still cannot complete, because the BFF is local only (`http://localhost:3000`). Mock mode (`qa/run-mock.ps1`) does not need those secrets.

### Q-B10 — approval rows
- `requirements.md` §10: Product owner and Business analyst marked Approved 2026-12-22. QA lead remains **Pending QA re-test**.
- `design.md` §15: Tech lead marked Approved 2026-12-22. Security reviewer remains **Pending**.

---

## 4. Official UI copy for assertions

| Screen | Text |
|---|---|
| Sign-in empty user name | User name is required |
| Sign-in empty password | Password is required |
| Sign-in user name > 128 | User name is too long |
| Sign-in password > 128 | Password is too long |
| Timeout / no response | Unable to reach the service |
| Lead Details / Analysis, no activities | No activity yet |
| AI summary, not enough data | Not enough data for an AI summary. |
| Next best action, not enough data | Not enough data for a next best action. |
| Fit empty ICP field | Missing |
| Fit company size / country | Not available |
| Fit bands | Strong fit / Moderate fit / Weak fit |
| Empty lead name on Leads | Unnamed lead |

---

## 5. Developer / tech-lead questions (Q-D)

| # | Answer |
|---|---|
| Q-D1 | **30 seconds** on SPA and BFF. SPA: `environment.requestTimeoutMs`. BFF: `PLAYCLAY_TIMEOUT_MS`. |
| Q-D2 | Q18 is still open. There is no hosted BFF URL yet. Local: SPA `http://localhost:4200`, BFF `http://localhost:3000`. See `docs/staging-hosting.md`. |
| Q-D3 | Q19 is still blocked on Q18. Local cookies use `SameSite=Lax`. Production-mode BFF is coded for `SameSite=None; Secure`. Pages → hosted BFF is not available until Q18/Q19 close. |
| Q-D4 | No staging mock-AI switch (DR-09) in this build. Local BFF uses Bedrock when AWS keys are in `.env`. CI unit tests mock Bedrock. |
| Q-D5 | The matching rule is Q-B3: whole-value, case-insensitive. Partial text does not match. |
| Q-D6 | We still do not have an official Activity API sample of real `activity_type` values. The app displays the API value as returned. Please ask the API owner for a sample if TC needs exact channel mapping. |
| Q-D7 | The deploy workflow name is **`CI/CD (staging)`** (`.github/workflows/ci-cd.yml`). It currently runs on push/PR to `main`/`master` and `workflow_dispatch`. It does **not** run on every feature-branch push. |
| Q-D8 | Merge of `feature/capstone-complete-adr13-ui-ci` to `main` is a team decision and is not done in this reply. Your `workflow_run` trigger still needs the default branch. |

---

## 6. Testability requests (DR)

| ID | Status |
|---|---|
| DR-01..07 `data-testid` | Not added. Locators can stay on roles, labels, and visible text. |
| DR-08 configurable timeout / session | Timeout is configurable. Session max age is 8 hours. |
| DR-09 mock AI switch | Not added. |
| DR-10 second ICP version | Not added. Rules stay v1.0. |
| DR-11 computed facts to AI routes | Done (`computedHints` for duplicates and missing fields). |

---

## 7. Suggested QA close-out order

1. Update CSV / expected texts for Q-B1 to Q-B8 (section 3 and 4).
2. Pull this branch and re-run the suite (mock first: `qa/run-mock.ps1`).
3. Treat XPASS(strict) on DEF-001, 003, 004, 005, 006, 007, 008, 012, 013, 015 as confirmation, then close those rows in `defect-log.csv`.
4. Re-run axe against NFR7.
5. Leave staging / Bedrock / Pages cookie cases blocked on Q-B9, Q-D2, Q-D3, and Q-D4 until those are supplied.

---

## 8. Still blocked (not a code defect in this reply)

- Hosted BFF URL (Q18 / Q-D2)
- Pages → BFF cookie (Q19 / Q-D3)
- Staging QA account and lead ids (Q-B9) — out of band
- Staging Bedrock or mock-AI switch (Q-D4 / DR-09)
- Real Activity `activity_type` sample (Q-D6)
- Merge to `main` (Q-D8)
- QA lead and security-reviewer sign-off (Q-B10 remainder)
