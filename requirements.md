# Requirements — PlayClay Lead screens (Leads, Lead Details, Lead Analysis)

<!--
SDD · Owner: Business Analyst · Gate G2 (Product owner)
Purpose: WHAT the system must do, in testable statements an agent can implement and QA can verify.
Rules:
  - Only start after intent.md is approved (G1).
  - One behaviour per requirement, written in EARS (see cheat sheet in section 7).
  - Every requirement has acceptance criteria in Given/When/Then.
  - Describe behaviour, not implementation (no classes, tables or frameworks here).
  - Edge cases (empty, missing, invalid, error, timeout, permissions) are requirements, not afterthoughts.
-->

| Field | Value |
|---|---|
| Spec ID | `SPEC-playclay-lead-screens` |
| Feature | `Sign-in plus three pages: Leads, Lead Details, Lead Analysis` |
| Intent | `intent.md` (Approved) |
| Business analyst (owner) | Madhuri Yedida |
| Product owner | Abdul Khadar Md |
| Status | Approved |
| Version | 2.17 |
| Last updated | 2026-12-22 |

## 1. Summary
A standalone **Angular 19** web app (separate from PlayClay) lets a sales rep sign in with their own PlayClay account, pick a lead from the Leads page, open its read-only Lead Details and select **Analyse lead**. The browser talks **only** to a **Node.js Capstone BFF** (backend-for-frontend). That BFF calls **PlayClay** Login, Leads and Activity APIs server-side and holds the PlayClay authorisation token in an **HttpOnly session cookie** (not readable by JavaScript). The Lead Analysis page shows six sections (Snapshot, Fit, Activity, AI summary, Risks and gaps, Next best action) so the rep can prepare for a first call in one place. Every statement is computed from PlayClay data or linked to its source, and missing data is stated, not guessed. The three AI sections use **Amazon Bedrock — Claude Haiku 5.5** via the same BFF in the **approved staging/training environment** (intent §11, baseline R4). AWS access keys and secrets stay on the BFF only. Gender, email and phone are never sent to the model.

**UI visuals (Leads and Lead Details):** Approved mockups live under `design/UI/` and are specified in **section 2.1** and in `design.md` §6.3–6.4. Layout and labels follow those mockups except where **read-only** scope (section 8, R9) removes controls that change PlayClay data.

## 2. Glossary
| Term | Definition |
|---|---|
| Rep | Sales rep, the primary user. Sales managers use the same pages; there is no separate manager view in v1. |
| Authentication Service | PlayClay Login service (QA: `POST …/playclay/login/v1`). Returns `cognitoToken` and `organizationId`. See `API_docs/QA_PlayClay_Login_Service.docx`. |
| Authorisation token | PlayClay `cognitoToken` from the Login service. Used by the **Capstone BFF** when calling PlayClay Leads and Activity. Held in a **server-side session** and exposed to the browser only as an **HttpOnly, Secure, SameSite** cookie—not in JavaScript, `localStorage`, or the Angular bundle (NFR3, R23). |
| Lead Information API | PlayClay Leads service — `GET …/dev/playclay/leads` for list and single-lead detail. See `API_docs/PlayClay_Leads_List_API_Service.docx` and `PlayClay_Lead_Details_Service.docx`. Called **only** by the Capstone BFF. |
| Activities API | PlayClay Activity service — `GET …/dev/playclay/activity`. See `API_docs/PlayClay_Activity_Service.docx`. Called **only** by the Capstone BFF. |
| Organization ID | `organizationId` from login; required as `orgId` on lead and activity calls; stored in the BFF session with the token. |
| PlayClay business status | `statusCode` in response body; `1000` means success (HTTP may still be 200). |
| Approved environment | Staging/training deployment boundary for the Angular app, the **Capstone BFF**, PlayClay staging APIs, and sponsor-approved **Amazon Bedrock** in the staging AWS account/region (intent §11; baseline R4). No production rollout to PlayClay users. |
| Capstone BFF | Capstone **Node.js** backend-for-frontend. The **only** server the Angular app calls. Proxies PlayClay Login / Leads / Activity; manages the session cookie; strips the AI deny-list; calls Bedrock; validates grounded AI output. Holds AWS credentials and the PlayClay token **server-side only**. |
| AI model | **Amazon Bedrock — Claude Haiku 5.5** (inference profile `global.anthropic.claude-haiku-5-5`; Global routing; region `us-east-1`). Used only for AI summary, Risks and gaps, and Next best action; invoked **only** by the Capstone BFF. |
| Cached analysis | Browser storage (IndexedDB or `localStorage`) per lead; not PlayClay or a server database (`design.md` §5). |
| ICP | Ideal Customer Profile. Fit is matched against it, field by field. |
| ICP rules version | The version number of the fixed rules used to compute Fit. |
| Data completeness | Percentage of the defined completeness fields that are filled for a lead. |
| Stalled engagement | No activity on the lead for **7** UTC calendar days (confirmed Q2 and Q-B4; `design.md` §5.1). |
| Next best action | One suggested step, chosen from a fixed list, with a reason. The rep accepts or dismisses it. |
| Grounded | A statement that is present in the lead's data and linked to the field or record it came from. |
| Computed in code | Produced by fixed, versioned rules, never by AI (Snapshot, Fit, Activity). |
| UI mockup | A visual reference for layout and labelling; behaviour is still defined by requirements and read-only rules. |

## 2.1 UI visual references

| Screen | Mockup file | Primary requirements |
|---|---|---|
| Leads (list) | [`design/UI/LeadList (1).png`](design/UI/LeadList%20(1).png) | R5–R7, R9 |
| Lead Details | [`design/UI/LeadDetails (1).png`](design/UI/LeadDetails%20(1).png) | R8–R10, R9 |

Detailed layout, component list, and mockup deviations (for example omitted **Create Lead** / **Edit** controls) are in `design.md` §6.3–6.4. Shared chrome (branded header, sign-out, design tokens) is specified in `design.md` §6.4.1; Sign-in and Lead Analysis follow the same visual system without separate mockup files.

## 2.2 PlayClay API documentation

| Document | Used for |
|---|---|
| [`API_docs/README.md`](API_docs/README.md) | Index and shared conventions |
| [`API_docs/QA_PlayClay_Login_Service.docx`](API_docs/QA_PlayClay_Login_Service.docx) | R1–R4, NFR3 |
| [`API_docs/PlayClay_Leads_List_API_Service.docx`](API_docs/PlayClay_Leads_List_API_Service.docx) | R5–R7 |
| [`API_docs/PlayClay_Lead_Details_Service.docx`](API_docs/PlayClay_Lead_Details_Service.docx) | R6, R8–R10, R12–R13 |
| [`API_docs/PlayClay_Activity_Service.docx`](API_docs/PlayClay_Activity_Service.docx) | R8, R14–R15, R17 |

Field names, query parameters, and UI mapping tables are summarised in `design.md` §6.2.

**Network (Q16 superseded for browser→PlayClay):** The Angular app does **not** call PlayClay from the browser. The **Capstone BFF** calls PlayClay server-to-server (no browser CORS to PlayClay required). The SPA needs CORS (or same-site proxy) only to the **BFF** origin. Exact SPA↔BFF origins are recorded in `design.md`.

## 3. Epics and user stories
| Epic | Story ID | As a… | I want… | So that… | Requirements |
|---|---|---|---|---|---|
| E0 Platform (enabler) | `US-11` | Delivery team | a runnable Angular 19 app that builds and deploys to staging/training only | product stories can ship through CI for the SPA | NFR9 |
| E0 Platform (enabler) | `US-12` | Delivery team | typed Capstone BFF clients for auth, leads and activity with error mapping | every product page can load PlayClay data via the BFF safely | NFR5, R23 (supports R1–R8, R14) |
| E0 Platform (enabler) | `US-13` | Delivery team | automated security/quality gates and an end-to-end smoke path | PRs prove NFR3/NFR4/P19 and the critical journey before merge | NFR3, NFR4, P19; smoke R1–R11, R21 |
| E0 Platform (enabler) | `US-14` | Delivery team | a Node.js Capstone BFF that proxies PlayClay and calls Bedrock with server-side credentials | the SPA never holds PlayClay tokens or AWS keys | NFR3, NFR4, R23, R-AI4, R-AI6 |
| E1 Sign-in | `US-01` | Rep | to sign in with my own PlayClay user name and password | I can see the leads I am allowed to see | R1, R2 |
| E1 Sign-in | `US-02` | Rep | an expired session to return me to sign-in, and to be able to sign out | my access ends when it should | R3, R4 |
| E2 Leads | `US-03` | Rep | to see my organisation's leads in a list | I can find a lead quickly | R5, R7 |
| E2 Leads | `US-04` | Rep | to select a lead from the list | I can open its Lead Details | R6 |
| E3 Lead Details | `US-05` | Rep | to see the lead's full record, read-only | I have all lead information in one place | R8, R9 |
| E3 Lead Details | `US-06` | Rep | an **Analyse lead** button on Lead Details | I can open the analysis for that lead | R10 |
| E4 Lead Analysis | `US-07` | Rep | to see the lead's snapshot, ICP fit and activity | I know who the lead is, how well they fit and what they have done | R11, R12, R13, R14, R15, R20 |
| E4 Lead Analysis | `US-08` | Rep | an AI summary, risks and gaps, grounded in the lead's data | I can trust and check what I read before the first call | R16, R17, R-AI6 |
| E4 Lead Analysis | `US-09` | Rep | a suggested next best action that I can accept or dismiss | I know what to do next and stay in control | R18, R19, R22, R-AI6 |
| E4 Lead Analysis | `US-10` | Rep | each section to load on its own and say when it has no data | one missing section does not block the others | R21 |

### 3.1 Enabler stories (E0) — acceptance

E0 stories are **not** new product outcomes for the rep. They exist so every PR can cite a `US-xx` when gatekeepers require it. US-11 and US-13 introduce **no new functional R#** beyond NFRs/smoke. **US-12** / **US-14** are verified via **R23**, **R-AI6**, NFR3, and NFR4.

```gherkin
US-11.AC1
Given the repository on the main integration branch
When CI runs build and deploy for staging/training
Then an Angular 19 standalone app is produced
And there is no production PlayClay user deployment target (NFR9)

US-12.AC1
Given documented PlayClay Login, Leads and Activity contracts in API_docs/
When the Capstone BFF proxies those APIs and the SPA calls the BFF
Then envelopes with statusCode 1000 are parsed to typed records for the UI
And non-success responses expose statusDescription for the UI (NFR5, R23, design §5.3)

US-13.AC1
Given a pull request that touches application code
When security and quality gates run
Then secret scan and deny-list checks for gender/email/phone in model input can pass (NFR3, NFR4, P19)

US-13.AC2
Given staging or a mocked environment
When the e2e smoke suite runs
Then sign-in → Leads → Lead Details → Lead Analysis completes without blocking errors on the happy path

US-14.AC1
Given AWS credentials and PlayClay session state are configured only on the Capstone BFF (not in the Angular bundle or git)
When the rep signs in or loads leads, details, or AI sections
Then the browser calls only the Capstone BFF (R23)
And Bedrock is invoked only by the BFF (R-AI6, NFR3)
And gender, email and phone are absent from the model input (NFR4, R22)

US-14.AC2  (edge case)
Given the Capstone BFF is unavailable or returns an error for an AI section
When the rep opens Lead Analysis
Then each affected AI section shows a failure or empty message in that section only
And Snapshot, Fit and Activity still render when their data is already available (R21, P5)

US-14.AC3
Given a successful sign-in through the BFF
When JavaScript in the Angular app is inspected
Then the PlayClay cognitoToken is not present in application memory, localStorage, sessionStorage, or IndexedDB (NFR3)
And the session is carried by an HttpOnly cookie
```

## 4. Functional requirements

### R1 — Sign in
| Field | Value |
|---|---|
| Story | `US-01` |
| Priority | Must |
| Traces to | Intent section 4 (scope) · Intent baseline R9 · Section 7 (Sign in) |

**Requirement (EARS)**
```
WHEN a rep submits their PlayClay user name and password
THE SYSTEM SHALL send them to the Authentication Service and, on receiving an authorisation token, open the Leads page.
```

**Acceptance criteria**
```gherkin
R1.AC1
Given the rep is on the sign-in page and has valid PlayClay credentials
When the rep submits the user name and password
Then the credentials are passed to the Authentication Service
And an authorisation token is received
And the Leads page is shown

R1.AC2  (edge case)
Given the rep leaves the user name or password empty
When the rep submits the form
Then no sign-in is completed
And the empty user name shows "User name is required"
And the empty password shows "Password is required"
```

**Notes / examples:** **Q-B5 (2026-12-22):** empty-field messages are **"User name is required"** and **"Password is required"**. Passwords are not stored (NFR3). The Angular app posts credentials to the **Capstone BFF**; the BFF calls PlayClay Login (`API_docs/QA_PlayClay_Login_Service.docx`: `userName`, password per service rules, `appName` **PlayClay**, `channel` **Web**). On success the BFF stores `cognitoToken` and `organizationId` in the **server session** and sets an **HttpOnly** session cookie for the SPA (R23, NFR3).

---

### R2 — Failed sign-in
| Field | Value |
|---|---|
| Story | `US-01` |
| Priority | Must |
| Traces to | Intent section 4 (scope) · Intent baseline R9 · Section 7 (Sign in) |

**Requirement (EARS)**
```
IF the Authentication Service rejects the credentials or cannot be reached
THEN THE SYSTEM SHALL show a clear error message and SHALL NOT open any lead page.
```

**Acceptance criteria**
```gherkin
R2.AC1
Given the rep enters an incorrect user name or password
When the rep submits the form
Then the error message shown is the Authentication Service statusDescription when the API returns it
And the rep stays on the sign-in page

R2.AC2  (edge case)
Given the Authentication Service is unavailable or times out
When the rep submits valid credentials
Then an error message is shown (API statusDescription when available, otherwise a short generic unreachable message per design §5.3)
And no lead data is displayed
```

**Notes / examples:** **Q5:** On failure, show the PlayClay **`statusDescription`** from the login response when present (`design.md` §5.3). Treat Login `statusCode` ≠ `1000` or HTTP errors as failed sign-in (R2). Client-side empty field messages remain local (R1.AC2).

---

### R3 — Expired session
| Field | Value |
|---|---|
| Story | `US-02` |
| Priority | Must |
| Traces to | Intent section 4 (scope) · Intent baseline R9 · Section 7 (Sign in) |

**Requirement (EARS)**
```
IF the rep's session or authorisation token has expired
THEN THE SYSTEM SHALL return the rep to the sign-in page.
```

**Acceptance criteria**
```gherkin
R3.AC1
Given the rep is signed in and the session has expired
When the rep opens or refreshes any page, or an API call is rejected because of expiry
Then the rep is returned to the sign-in page

R3.AC2  (edge case)
Given the session has expired and the rep is not signed in
When the rep opens a Leads, Lead Details or Lead Analysis address directly
Then the sign-in page is shown
And no lead or activity data is displayed
```

**Notes / examples:**

---

### R4 — Sign out
| Field | Value |
|---|---|
| Story | `US-02` |
| Priority | Must |
| Traces to | Intent section 7 (Sign in: sign out) |

**Requirement (EARS)**
```
WHEN a signed-in rep selects sign out
THE SYSTEM SHALL end the rep's session and show the sign-in page.
```

**Acceptance criteria**
```gherkin
R4.AC1
Given the rep is signed in
When the rep selects sign out
Then the session ends
And the sign-in page is shown

R4.AC2  (edge case)
Given the rep has just signed out
When the rep uses the browser back button
Then no lead or activity data is displayed
And the sign-in page is shown
```

**Notes / examples:**

---

### R5 — List leads
| Field | Value |
|---|---|
| Story | `US-03` |
| Priority | Must |
| Traces to | Intent section 4 (scope) · Intent baseline R10, R12 · Section 10 (Access) · Measure M3 |

**Requirement (EARS)**
```
WHEN a signed-in rep opens the Leads page
THE SYSTEM SHALL list the organisation's leads, retrieved from the Lead Information API, showing name, company, email, status, source, owner and created date.
```

**Acceptance criteria**
```gherkin
R5.AC1
Given the rep is signed in and the Lead Information API returns leads
When the rep opens the Leads page
Then each lead is listed with name, company, email, status, source, owner and created date

R5.AC2  (edge case)
Given a lead has an empty value for one of the listed fields
When the Leads page is shown
Then the lead is still listed
And the empty field is shown as blank or "Not available", not as a made-up value

R5.AC3  (UI — mockup)
Given the rep is signed in and leads are returned
When the Leads page is shown
Then the page shows a "List of Leads" heading with the total lead count
And filters to search by lead name and company are shown
And each row shows name, company, email, status, source (labelled like "Enquiry Source" in the mockup), owner and created date
And phone is shown when the Lead Information API provides it
And pagination is shown when more leads exist than one page
And the layout matches the approved mockup except controls that change data are absent (see R9.AC1)

R5.AC4  (UI — filter)
Given the Leads page lists multiple leads
When the rep enters text in the name and/or company filters and applies search
Then only leads matching the entered name and/or company are listed on the current result set
```

**Notes / examples:** Every rep sees all leads in their organisation for the logged-in `organizationId` (`orgId` query param). List calls use PlayClay Leads `GET …/dev/playclay/leads` with `offset`, `limit` (30 per page in QA docs), and `includeTotal=true` for the count badge (`API_docs/PlayClay_Leads_List_API_Service.docx`). Display mapping: **name** ← `lead_name`; **company** ← `company`; **email** ← `email`; **phone** ← `phone`; **source** ← `enquiry_source` if present else `lead_source`; **status** ← `lead_status`; **owner** ← `owner[].owner_name`; **created date** ← `created_date`. Name/company filters are **client-side** on the loaded page until the Leads API documents server-side name/company parameters. Visual reference: `design/UI/LeadList (1).png` (section 2.1). The mockup shows **Create Lead**, **Upload Leads**, row **Actions** menus and bulk checkboxes; those are **not** in v1 (read-only app, intent non-goals).

---

### R6 — Open Lead Details from the list
| Field | Value |
|---|---|
| Story | `US-04` |
| Priority | Must |
| Traces to | Intent section 4 (scope) · Intent baseline R10 · Section 7 (Leads) |

**Requirement (EARS)**
```
WHEN a rep selects a lead on the Leads page
THE SYSTEM SHALL open the Lead Details page for that lead.
```

**Acceptance criteria**
```gherkin
R6.AC1
Given the Leads page lists a lead
When the rep selects that lead (for example by its name in the list)
Then the Lead Details page for that lead is shown

R6.AC2  (edge case)
Given the selected lead can no longer be retrieved from the Lead Information API
When the rep selects that lead
Then a clear message says the lead could not be loaded
And no data from another lead is shown
```

**Notes / examples:** Route and API `leadId` is the PlayClay lead `_id` from the list response.

---

### R7 — Leads list empty or unavailable
| Field | Value |
|---|---|
| Story | `US-03` |
| Priority | Must |
| Traces to | Intent section 2 (missing data is stated) · Intent baseline R10 |

**Requirement (EARS)**
```
IF the Lead Information API returns no leads or cannot be reached
THEN THE SYSTEM SHALL tell the rep which of the two occurred and SHALL NOT show invented leads.
```

**Acceptance criteria**
```gherkin
R7.AC1
Given the Lead Information API returns an empty list
When the rep opens the Leads page
Then a message states that there are no leads to show

R7.AC2  (edge case)
Given the Lead Information API fails or times out
When the rep opens the Leads page
Then the error message shown is the API statusDescription when the response includes it (Q5)
And no lead rows are displayed
```

**Notes / examples:** **Q5:** PlayClay business errors use `statusDescription` in the UI. Empty list (R7.AC1) is not an error.

---

### R8 — Show the lead record
| Field | Value |
|---|---|
| Story | `US-05` |
| Priority | Must |
| Traces to | Intent section 4 (scope) · Intent baseline R11, R12 · Section 7 (Lead Details) · Measure M1 |

**Requirement (EARS)**
```
WHEN a rep opens the Lead Details page for a lead
THE SYSTEM SHALL show the lead's header, status path, summary tiles, all fields and timeline, using data retrieved from the Lead Information API and the Activities API.
```

**Acceptance criteria**
```gherkin
R8.AC1
Given the rep is signed in and the lead exists
When the Lead Details page opens
Then the header, status path, summary tiles, all lead fields and the timeline are shown

R8.AC2  (edge case)
Given the lead has no activities
When the Lead Details page opens
Then the lead fields are shown
And the timeline shows "No activity yet"

R8.AC3  (edge case)
Given the Activities API fails or times out
When the Lead Details page opens
Then the lead fields are shown
And the timeline shows the API statusDescription when available (Q5) instead of activities

R8.AC4  (UI — mockup)
Given the lead exists
When the Lead Details page opens
Then breadcrumbs show Leads and the lead name
And the header shows the lead name, status badge, company and owner
And a horizontal status path shows stages including New, Open, Working, Converted and Not Converted with the current stage highlighted
And summary tiles show status, days as lead (with created date), expected revenue, open activities count and last activity
And an About area shows lead fields including company and created date and can expand to show empty fields
And a Timeline tab lists activities grouped by date (for example calls and "Lead created")
And a Next up panel shows the next scheduled or most recent follow-up activity when the Activities API provides one
And the layout matches the approved mockup except write controls are absent (see R9.AC1)
```

**Notes / examples:** **Q-B5 (2026-12-22):** Lead Details uses the same empty-activity text as Analysis: **"No activity yet"**. Layout and labelling follow `design/UI/LeadDetails (1).png` (section 2.1). Single-lead fetch: `GET …/dev/playclay/leads` with `orgId`, `leadId` (= `_id`), `offset=0`, `limit=1` (`API_docs/PlayClay_Lead_Details_Service.docx`). Activities: `GET …/dev/playclay/activity` with `orgId`, `leadId`, paging (`API_docs/PlayClay_Activity_Service.docx`). UI mapping summary in `design.md` §6.2.3–6.3.2.

---

### R9 — Lead Details is read-only
| Field | Value |
|---|---|
| Story | `US-05` |
| Priority | Must |
| Traces to | Intent section 5 (non-goals: no changing lead data) · Intent baseline R11 |

**Requirement (EARS)**
```
THE SYSTEM SHALL NOT allow a rep to change lead data, log an activity, convert a lead or create a new quote.
```

**Acceptance criteria**
```gherkin
R9.AC1
Given a rep is on the Lead Details page or Leads page
When the rep looks for ways to create or upload leads, edit a field, log an activity, convert the lead, create a quote or use row actions that change lead data
Then no such control is available (including **Create Lead**, **Upload Leads**, **Edit**, **Convert**, **Log activity**, **New quote** and per-row **Actions** menus shown in the PlayClay-style mockups)

R9.AC2  (edge case)
Given a rep opens a lead
When any page of the app is used
Then no create, update or delete request is sent to the Lead Information API or the Activities API
```

**Notes / examples:**

---

### R10 — Open Lead Analysis
| Field | Value |
|---|---|
| Story | `US-06` |
| Priority | Must |
| Traces to | Intent section 4 (scope) · Intent baseline R1 · Measure M4, M5 |

**Requirement (EARS)**
```
WHEN a rep selects "Analyse lead" on the Lead Details page
THE SYSTEM SHALL open `/leads/{id}/analysis` for that lead.
```

**Acceptance criteria**
```gherkin
R10.AC1
Given the rep is on the Lead Details page of lead X
When the rep selects "Analyse lead"
Then the page at /leads/X/analysis opens
And it shows the analysis for lead X

R10.AC2  (edge case)
Given the rep opens /leads/{id}/analysis for an id that does not exist
When the page loads
Then a clear "lead not found" message is shown
And no analysis is displayed

R10.AC3  (UI)
Given the rep is on the Lead Details page
When the page is rendered
Then an **Analyse lead** primary action is visible in the lead header action area (where the mockup shows Convert / Edit)
```

**Notes / examples:**

---

### R11 — Six analysis sections
| Field | Value |
|---|---|
| Story | `US-07` |
| Priority | Must |
| Traces to | Intent section 7 (Lead Analysis) · Intent baseline R1 · Measure M1 |

**Requirement (EARS)**
```
WHEN the Lead Analysis page opens for a lead
THE SYSTEM SHALL show six sections: Snapshot, Fit, Activity, AI summary, Risks and gaps, and Next best action.
```

**Acceptance criteria**
```gherkin
R11.AC1
Given the rep opens the analysis for a lead
When the page has loaded
Then all six sections are present with their names

R11.AC2  (edge case)
Given the lead has very little data
When the page has loaded
Then all six sections are still present
And each section without enough data says so
```

**Notes / examples:**

---

### R12 — Snapshot section (computed in code)
| Field | Value |
|---|---|
| Story | `US-07` |
| Priority | Must |
| Traces to | Intent section 7 (Snapshot) · Intent baseline R2, R3 |

**Requirement (EARS)**
```
WHEN the Snapshot section is shown
THE SYSTEM SHALL compute from lead data, without AI, and display the status, source, owner, lead age and data completeness percentage, and SHALL name each missing field.
```

**Acceptance criteria**
```gherkin
R12.AC1
Given a lead with all completeness fields filled
When the Snapshot is shown
Then status, source, owner and lead age are displayed
And data completeness shows 100%

R12.AC2  (edge case)
Given a lead with one or more completeness fields missing
When the Snapshot is shown
Then data completeness is below 100%
And each missing field is named

R12.AC3  (edge case)
Given a lead has no owner
When the Snapshot is shown
Then the owner is shown as missing, not as an invented value
```

**Notes / examples:** Completeness denominator (Q2 confirmed): **Email** (`email`), **Enquiry Source** (`enquiry_source`, else `lead_source`), **Rating** (`rating`), **Company Name** (`company`), **Status** (`lead_status`). See `design.md` §5.1 and `completeness-fields.json`. **Q-B4 (2026-12-22):** lead age is today’s UTC calendar date minus the lead `created_date` UTC calendar date. A lead created today has age 0. The same UTC calendar-day rule is used for Lead Details “days as lead”.

---

### R13 — Fit section (computed in code, versioned rules)
| Field | Value |
|---|---|
| Story | `US-07` |
| Priority | Must |
| Traces to | Intent section 7 (Fit) · Section 8 · Intent baseline R2 |

**Requirement (EARS)**
```
WHEN the Fit section is shown
THE SYSTEM SHALL match the lead against the ICP field by field using versioned rules, without AI, and SHALL flag each missing field.
```

**Acceptance criteria**
```gherkin
R13.AC1
Given a lead with values for all ICP fields
When the Fit section is shown
Then each ICP field shows whether the lead matches
And the result is the same every time for the same data and the same ICP rules version

R13.AC2  (edge case)
Given a lead is missing a value for an ICP field
When the Fit section is shown
Then that field is flagged as "Missing"
And that field is left out of the Fit score calculation

R13.AC3  (edge case)
Given company size and country are not available from the data source
When the Fit section is shown
Then the company size and country criteria show "Not available"

R13.AC4  (Q-B3 — whole-value match)
Given a lead title is "VP Sales"
When the Fit section is shown
Then Buyer role is not a Match for the ICP value "VP"

R13.AC5  (Q-B3 — unknown filled value)
Given a lead industry is "Agriculture"
When the Fit section is shown
Then Industry is "No match"
And Industry stays in the Fit score calculation

R13.AC6  (Q-B3 — bands)
Given a Fit score of 70% or more
When the Fit section is shown
Then the band is "Strong fit"
And a score from 40% to 69.9% shows "Moderate fit"
And a score below 40% shows "Weak fit"
```

**Notes / examples:** ICP rules **version 1.0** are confirmed (Q2). Implement in `icp-rules-v1.0.json` from the table below (`design.md` §5.1).

**Q-B3 (2026-12-22):**
- Matching is **whole-value** and case-insensitive after trim. The lead value must equal an ICP list value. Partial text such as `VP Sales` does not match `VP`. Extra PlayClay spellings belong in the ICP lists.
- A filled value that is not in the Match or Partial lists is **No match** (0 points, still included in the score).
- Bands: **Strong fit** at 70% or more; **Moderate fit** from 40% to 69.9%; **Weak fit** below 40%. If no ICP field has a value, the band is **Not enough data**.

**Q-B6 (2026-12-22):** an empty ICP field is **"Missing"** and is left out of the score. **"Not available"** is used only for company size and country (R13.AC3).

**Example ICP rules (version 1.0 — approved)**

| # | Criterion | PlayClay field | Match | Partial | No match | Weight |
|---|---|---|---|---|---|---|
| 1 | Industry | Industry | Wholesale/distribution, Manufacturing, Professional services, Financial services, Technology | Retail, Healthcare, Education | Government, Non-profit, Personal/individual | 25% |
| 2 | Buyer role | Title | Owner, CEO, Director, VP, Head of Sales, CIO/IT Head | Sales Manager, IT Manager, Operations Manager | Executive, Intern, Student, Consultant | 25% |
| 3 | Lead source | Lead Source | Referral, Partner, Demo request | Webinar, Trade show, Web form | Purchased list, Cold call | 20% |
| 4 | Engagement status | Lead Status | Working, Contacted | Open/New | Unqualified, Not interested | 15% |
| 5 | Lead rating | Rating | Hot | Warm | Cold | 15% |

Step 1: give each result a value

| Result | Value |
|---|---|
| Match | 1 (earns the full weight) |
| Partial | 0.5 (earns half the weight) |
| No match | 0 (earns nothing) |
| Missing | Left out of the calculation |
| Not available | Left out of the calculation; company size and country only |

Step 2: points = weight × value

Example lead: a Sales Manager at a manufacturing company, who came from a webinar, has status Working and has no rating.

| Criterion | Weight | Lead's value | Result | Points |
|---|---|---|---|---|
| Industry | 25 | Manufacturing | Match (1) | 25 × 1 = 25 |
| Buyer role | 25 | Sales Manager | Partial (0.5) | 25 × 0.5 = 12.5 |
| Lead source | 20 | Webinar | Partial (0.5) | 20 × 0.5 = 10 |
| Status | 15 | Working | Match (1) | 15 × 1 = 15 |
| Rating | 15 | (empty) | Missing | left out |

Step 3: divide by the weight that could be checked

Points earned: 25 + 12.5 + 10 + 15 = 62.5
Weight that had data: 25 + 25 + 20 + 15 = 85 (Rating's 15 is left out)
Fit score: 62.5 ÷ 85 = 73.5%, which is a Strong fit (70% or more).

| Band | Score |
|---|---|
| Strong fit | 70% or more |
| Moderate fit | 40% to 69.9% |
| Weak fit | below 40% |
| Not enough data | no ICP field has a value |

---

### R14 — Activity section (computed in code)
| Field | Value |
|---|---|
| Story | `US-07` |
| Priority | Must |
| Traces to | Intent section 7 (Activity) · Intent baseline R2, R12 · Measure M2 |

**Requirement (EARS)**
```
WHEN the Activity section is shown
THE SYSTEM SHALL compute from Activities API data, without AI, and display the activity timeline and the cumulative 30, 60 and 90-day trend by channel.
```

**Acceptance criteria**
```gherkin
R14.AC1
Given a lead has emails, calls, meetings and notes
When the Activity section is shown
Then the timeline lists them
And the 30, 60 and 90-day trend is shown for each channel
And each window is cumulative: the 60-day count includes activities already counted in 30 days, and the 90-day count includes activities already counted in 60 days

R14.AC2  (edge case)
Given the Activities API fails or times out
When the Activity section is shown
Then the section shows an error message
And no activity numbers are displayed

R14.AC3  (cumulative windows — Q-B1)
Given a lead has one call 10 days ago and one call 45 days ago
When the Activity section is shown
Then the Calls channel shows 1 in the 30-day column
And 2 in the 60-day column
And 2 in the 90-day column
```

**Notes / examples:** Channels are emails, calls, meetings and notes. **Q-B1 (2026-12-22):** the 30, 60 and 90-day trends are **cumulative** windows (last 30 days, last 60 days, last 90 days). They are not separate bands (0–30, 31–60, 61–90). An activity in the last 30 days is counted in all three columns. An activity 45 days ago is counted in the 60-day and 90-day columns only. **Q-B4 (2026-12-22):** “days ago” uses UTC calendar dates. An activity is in the N-day window when its UTC date is today or within the previous N UTC dates. Future UTC dates are excluded.

---

### R15 — No activity yet
| Field | Value |
|---|---|
| Story | `US-07` |
| Priority | Must |
| Traces to | Intent section 7 (Activity) · Intent baseline R3 |

**Requirement (EARS)**
```
IF a lead has no activity
THEN THE SYSTEM SHALL show "No activity yet" in the Activity section.
```

**Acceptance criteria**
```gherkin
R15.AC1
Given a lead with no emails, calls, meetings or notes
When the Activity section is shown
Then the text "No activity yet" is displayed

R15.AC2  (edge case)
Given a lead has activity only on some channels
When the 30, 60 and 90-day trend is shown
Then channels with no activity show zero or "No activity yet"
And the section does not show "No activity yet" for the whole lead
```

**Notes / examples:**

---

### R16 — AI summary
| Field | Value |
|---|---|
| Story | `US-08` |
| Priority | Must |
| Traces to | Intent section 7 (AI summary) · Section 8 · Intent baseline R5 |

**Requirement (EARS)**
```
WHEN the AI summary section is shown
THE SYSTEM SHALL present a summary of 120 words or fewer, stating only facts present in the lead's data, with each statement linked to the field or record it came from.
```

**Acceptance criteria**
```gherkin
R16.AC1
Given a lead with data
When the AI summary is shown
Then it has 120 words or fewer
And every statement links to a source field or record in the lead's data

R16.AC2  (edge case)
Given a generated statement cannot be linked to its source
When the AI summary is shown
Then that statement is not displayed

R16.AC3  (edge case)
Given the lead has too little data to summarise
When the AI summary is shown
Then the section shows "Not enough data for an AI summary."
And it does not infer missing facts
```

**Notes / examples:** **120-word** maximum is confirmed (Q2). Model call goes through the Capstone BFF (R-AI6), not Bedrock from the browser. **Enforcement:** the BFF prompt requests ≤120 words; the BFF `AiOutputValidator` **hard-rejects** a summary whose grounded text exceeds 120 words (no silent truncate). Unlinked statements are **soft-dropped** (R16.AC2 / R-AI5); if none remain, show "Not enough data for an AI summary." (R16.AC3). Bedrock or hard-validation failure → that section unavailable — do **not** substitute local rule-generated summary when AI is enabled.

---

### R17 — Risks and gaps
| Field | Value |
|---|---|
| Story | `US-08` |
| Priority | Must |
| Traces to | Intent section 7 (Risks and gaps) · Section 8 |

**Requirement (EARS)**
```
WHEN the Risks and gaps section is shown
THE SYSTEM SHALL list, grounded in the lead's data, any missing data, missing owner, stalled engagement (no activity for 7 days) and possible duplicates.
```

**Acceptance criteria**
```gherkin
R17.AC1
Given a lead with no owner and no activity for 7 days
When the Risks and gaps section is shown
Then a "no owner" risk and a "stalled engagement" risk are listed
And each is linked to its source

R17.AC2  (edge case)
Given a lead has none of the listed risks
When the Risks and gaps section is shown
Then the section states that no risks or gaps were found

R17.AC3  (edge case)
Given a lead has no activity at all
When the Risks and gaps section is shown
Then the stalled-engagement result is not presented as a confirmed fact beyond what the data shows

R17.AC4  (duplicate — Q3)
Given is_duplicate is not returned and lead X has email and phone
And another organisation lead Y (Y ≠ X) has the same normalised email and phone
When the Risks and gaps section is shown for lead X
Then a possible-duplicate risk is listed and cites email and phone as sources

R17.AC5  (edge case)
Given is_duplicate is not returned and lead X is missing email or phone
When the Risks and gaps section is shown
Then no email+phone duplicate heuristic is applied
```

**Notes / examples:** **Duplicates (Q3):** if `is_duplicate` is on the record, use it. Otherwise, when the lead has both email and phone, flag **possible duplicate** if another organisation lead has the **same normalised email and phone** (see `design.md` §5.2, `DuplicateCheckService`). Stalled threshold **7 UTC calendar days** (Q2, Q-B4): last activity UTC date is 7 or more days before today. **AI path:** unlinked risk items are soft-dropped by the BFF validator; if none remain, show "no risks or gaps were found". Hard Bedrock/validation failure → section unavailable (not a local-rule substitute when AI is enabled).

---

### R18 — Next best action suggestion
| Field | Value |
|---|---|
| Story | `US-09` |
| Priority | Must |
| Traces to | Intent section 7 (Next best action) · Section 8 |

**Requirement (EARS)**
```
WHEN the Next best action section is shown
THE SYSTEM SHALL present one suggested step chosen from a fixed list, with a reason grounded in the lead's data.
```

**Acceptance criteria**
```gherkin
R18.AC1
Given a lead with data
When the Next best action section is shown
Then exactly one step from the fixed list is shown
And a reason linked to the lead's data is shown

R18.AC2  (edge case)
Given the lead has too little data to suggest a step
When the Next best action section is shown
Then the section shows "Not enough data for a next best action."
And no step is invented outside the fixed list
```

**Notes / examples:** Fixed list (Q4): `schedule_first_call`, `send_follow_up_email`, `qualify_gather_fields`, `mark_low_priority_nurture` — labels in `design.md` §5.2 / `next-actions.json`. Follow-up email is a **category only** (no draft body). **Enforcement:** BFF validates `actionId` ∈ Q4 and that `reason.sourceRefs` resolve to payload fields (dotted keys normalized). Invalid `actionId` or unlinked reason → section **unavailable** (hard fail). Model `enoughData: false` → "Not enough data for a next best action." (R18.AC2). When AI is enabled, do **not** substitute the local rule `NextActionService` for a failed Bedrock call.

---

### R19 — Accept or dismiss, and log the decision
| Field | Value |
|---|---|
| Story | `US-09` |
| Priority | Must |
| Traces to | Intent section 7 (Next best action) · Section 8 · Intent baseline R6 · Measure M6 |

**Requirement (EARS)**
```
WHEN a rep accepts or dismisses the suggested next best action
THE SYSTEM SHALL record the decision.
```

**Acceptance criteria**
```gherkin
R19.AC1
Given a next best action is shown
When the rep selects Accept
Then the decision "accept" is recorded with leadId, suggestedActionId and decidedAt (Q7)

R19.AC2
Given a next best action is shown
When the rep selects Dismiss
Then the decision "dismiss" is recorded with leadId, suggestedActionId and decidedAt (Q7)

R19.AC3  (edge case)
Given recording the decision fails
When the rep selects Accept or Dismiss
Then the rep is told the decision was not recorded
```

**Notes / examples:** Accepting does not change lead data (see R9). **Q7 / Q-B2 (2026-12-22):** each stored decision includes **`leadId`**, **`decision`** (`accept` \| `dismiss`), **`suggestedActionId`**, **`decidedAt`** (ISO-8601 UTC) (`design.md` §5.4). Decisions are kept in browser storage only, not in a database, so the record does **not** include `userName` (NFR3). Latest decision per lead overwrites the previous.

---

### R20 — Analysis date and ICP rules version
| Field | Value |
|---|---|
| Story | `US-07` |
| Priority | Must |
| Traces to | Intent section 8 (AI behaviour) |

**Requirement (EARS)**
```
WHEN the Lead Analysis page is shown
THE SYSTEM SHALL display when the analysis was done and which version of the ICP rules was used.
```

**Acceptance criteria**
```gherkin
R20.AC1
Given an analysis exists for a lead
When the Lead Analysis page is shown
Then the date and time of the analysis is displayed
And the ICP rules version used is displayed

R20.AC2  (edge case)
Given the ICP rules version changes
When a new analysis is produced
Then the page shows the new version
And it does not show the old version for the new analysis
```

**Notes / examples:**

---

### R21 — Sections load independently
| Field | Value |
|---|---|
| Story | `US-10` |
| Priority | Must |
| Traces to | Intent section 7 (Lead Analysis) · Intent section 2 (missing data is stated) |

**Requirement (EARS)**
```
IF a section of the Lead Analysis page has no data or fails to load
THEN THE SYSTEM SHALL show a message in that section saying so and SHALL still show the other sections.
```

**Acceptance criteria**
```gherkin
R21.AC1
Given one analysis section has no data
When the Lead Analysis page loads
Then that section says it has no data
And the other five sections are shown normally

R21.AC2  (edge case)
Given one analysis section fails to load
When the Lead Analysis page loads
Then that section shows an error message
And the other sections are not blocked by it
```

**Notes / examples:** Each section loads on its own.

---

### R22 — Data the AI uses for the Next best action
| Field | Value |
|---|---|
| Story | `US-09` |
| Priority | Must |
| Traces to | Intent section 3 (Data flow) · Section 8 · Section 11 (Constraints) · Intent baseline R4, R5, R12 |

**Requirement (EARS)**
```
WHEN the AI generates the Next best action (or other AI sections) for a lead
THE SYSTEM SHALL give the AI the fields of that lead and of that lead's activities that were retrieved from the Lead Information API and the Activities API with the rep's authorisation token, and SHALL NOT give it gender, email or phone.
```

**Acceptance criteria**
```gherkin
R22.AC1
Given a rep is signed in and has opened the analysis for lead X
When the Next best action is generated
Then the data given to the AI comes only from the Lead Information API record for lead X and the Activities API records for lead X
And the AI picks one step from the fixed list
And the reason shown is linked to fields or records in that data

R22.AC2  (edge case)
Given the lead record contains gender, email and phone
When the Next best action is generated
Then none of gender, email or phone is in the data given to the AI

R22.AC3  (edge case)
Given the Activities API returns no activity for lead X, or fails
When the Next best action is generated
Then the AI is given only the lead fields that were retrieved
And the section says what data was missing
And the AI does not infer the missing facts

R22.AC4  (edge case)
Given the lead or activity record contains gender, email or phone (any casing)
When any AI section input is built
Then those keys are absent from the model payload (Q13 deny-list)
```

**Notes / examples:** **Q13:** Send **all** retrieved fields for this lead and its activities to the AI sections **except** **gender**, **email**, and **phone** (`design.md` §5.5 / `ai-field-denylist.json`). UI may still show email/phone. Do not use data from outside sources, other leads, or model assumptions (R-AI1).

---

### R23 — Capstone BFF is the only browser API
| Field | Value |
|---|---|
| Story | `US-12`, `US-14` |
| Priority | Must |
| Traces to | NFR3, NFR5 · Intent constraints (approved environment) |

**Requirement (EARS)**
```
WHEN the Angular app needs PlayClay login, lead, or activity data, or needs a Bedrock-backed AI section
THE SYSTEM SHALL perform that call only through the Capstone BFF.
THE SYSTEM SHALL NOT call PlayClay Login, Leads, or Activity APIs, or Amazon Bedrock Runtime, directly from the browser.
```

**Acceptance criteria**
```gherkin
R23.AC1
Given a signed-in or signing-in rep using the Angular app
When network traffic from the browser is observed
Then requests for auth, leads, activity, and AI sections go only to the Capstone BFF origin
And there are no browser requests to PlayClay Login/Leads/Activity hostnames or to Bedrock Runtime

R23.AC2
Given a successful sign-in
When the Capstone BFF calls PlayClay Leads or Activity
Then it attaches the PlayClay cognitoToken from the server session
And the Angular app does not supply that token in JavaScript (NFR3)

R23.AC3  (edge case)
Given the Capstone BFF session cookie is missing or invalid
When the rep opens a protected page or API route
Then the rep is returned to sign-in (R3)
And no lead or activity payload is returned to the browser
```

**Notes / examples:** Local (current supported end-to-end path): SPA `http://localhost:4200` → BFF `http://localhost:3000` (credentials: `include`). Staging SPA may deploy to GitHub Pages (NFR9), but the **Capstone BFF staging host is not decided (Q18)** — there is **no BFF CD** until that host is chosen; Pages alone does not provide a working BFF. PlayClay and AWS endpoints are configured only on the BFF.

---

## 5. Non-functional requirements
| ID | Category | Requirement (EARS) | Measure / threshold | Verified by |
|---|---|---|---|---|
| NFR1 | Performance | WHEN a rep opens the Lead Analysis page THE SYSTEM SHALL load it using the cached analysis. (Intent baseline R8) | **p95** page load **≤ 3 seconds** with warm cache (Q2/Q8 confirmed) | Load test / perf script |
| NFR2 | Freshness | WHEN a lead or its activities change THE SYSTEM SHALL update the analysis. (Intent baseline R7) | Updated within **15 minutes** of the change (Q2 confirmed) | Automated test with a changed lead and activity |
| NFR3 | Security | THE SYSTEM SHALL NOT store the password. THE SYSTEM SHALL NOT place a password or PlayClay authorisation token in source code, Angular application memory, or browser storage (localStorage, sessionStorage, IndexedDB), or logs. THE SYSTEM SHALL NOT place a user name in browser storage (localStorage, sessionStorage, IndexedDB) or logs. The signed-in user name MAY be held in Angular memory for the current session display only, restored from the Capstone BFF session. The PlayClay token SHALL be held only in the **Capstone BFF** server session and SHALL be associated with the browser only via an **HttpOnly** (and Secure in HTTPS) session cookie. THE SYSTEM SHALL NOT place AWS access keys, secret keys, or Bedrock credentials in the Angular client bundle, browser storage, or git; AWS credentials SHALL exist only in the Capstone BFF environment or secret store (local `.env` gitignored; host secrets in staging). | 0 passwords; 0 user names in browser storage; 0 PlayClay tokens readable by JS; 0 AWS keys in SPA/repo | SAST, secret scan, cookie flags review, network review |
| NFR4 | Privacy | THE SYSTEM SHALL NOT send lead personal data to services outside the **approved environment** (PlayClay staging APIs, the **Capstone BFF**, and sponsor-approved **Amazon Bedrock** in the staging AWS account/region). THE SYSTEM SHALL NOT send gender, email or phone to the AI model; other retrieved lead/activity fields for that lead may be sent (Q13). (Intent baseline R4) | 0 outbound AI/lead payloads outside approved endpoints; 0 gender/email/phone in Bedrock request bodies | Automated check in CI |
| NFR5 | Data access | THE SYSTEM SHALL retrieve lead data only from the Lead Information API and activity data only from the Activities API (via the Capstone BFF), and SHALL NOT read PlayClay's database directly. (Intent baseline R12) | 0 other data sources; 0 browser→PlayClay calls | Code review, network test |
| NFR6 | Availability | WHEN a rep opens Sign-in, Leads, Lead Details or Lead Analysis THE SYSTEM SHALL show the page or a clear error. THE SYSTEM SHALL NOT leave the page on a silent hang. v1 has no production uptime SLA. | Page or error shown; request timeout 30 seconds (Q-D1) | Timeout tests; page-load / error-path checks |
| NFR7 | Accessibility | THE SYSTEM SHALL meet **WCAG 2.2 AA** on Sign-in, Leads, Lead Details and Lead Analysis: text contrast at least 4.5:1, and every link and control has an accessible name. | 0 WCAG 2.2 AA contrast or name failures on the four v1 pages | axe / accessibility scan |
| NFR8 | Observability / audit | THE SYSTEM SHALL record every Accept and Dismiss decision (see R19). | Every decision recorded | Test of R19 |
| NFR9 | Delivery | THE SYSTEM SHALL build and deploy automatically from its own GitHub repository through its own CI/CD pipeline, to the staging/training environment only. For v1, **SPA CD** (e.g. GitHub Pages) is in scope; **Capstone BFF CD** waits on an agreed staging host (**Q18**). | No production deployment; SPA pipeline present; BFF host TBD | Pipeline review |
| NFR10 | Determinism | THE SYSTEM SHALL compute Snapshot, Fit and Activity by fixed rules in code, each with a version number, and SHALL NOT use AI for them. (Intent baseline R2) | 0 AI calls in these three sections | Code review, unit tests |
| NFR11 | Input safety | THE SYSTEM SHALL render lead and activity text as text, never as HTML. Sign-in user name and password SHALL be at most **128** characters. THE Capstone BFF SHALL reject a login body whose user name or password exceeds 128 characters. | 0 HTML injection from lead/activity text; login fields ≤ 128 | UI render review; login length tests |

## 6. AI behaviour requirements (if the feature contains AI)
| ID | Requirement (EARS) | Acceptance check |
|---|---|---|
| R-AI1 | THE SYSTEM SHALL only state facts present in the lead's data and SHALL link each statement to its source. | Every claim cites a valid source field or record |
| R-AI2 | IF source data is insufficient THEN THE SYSTEM SHALL say so and SHALL NOT infer missing facts. | Empty-data test cases |
| R-AI3 | WHEN AI suggests a next best action THE SYSTEM SHALL let the rep accept or dismiss it and SHALL log the decision. | Decision is stored (see R19) |
| R-AI4 | THE SYSTEM SHALL use AI only for the AI summary, Risks and gaps, and Next best action sections. | No AI call in Snapshot, Fit or Activity |
| R-AI5 | IF a statement cannot be linked to its source THEN THE SYSTEM SHALL NOT show it. | Unlinked statements/risks soft-dropped; next-action unlinked reason → hard unavailable |
| R-AI6 | WHEN an AI section needs the model THE SYSTEM SHALL invoke **Amazon Bedrock** only through the **Capstone BFF**; the Angular app SHALL NOT call Bedrock Runtime directly and SHALL NOT hold AWS credentials. | Network/code review: 0 Bedrock calls from the SPA; credentials only on the BFF |

<!-- Q10: no per-AI-output model/prompt version logging. Former browser PlayClay token (ADR-10) and Cognito identity pool Bedrock (ADR-11/Q17) are **superseded** by full Capstone BFF (R23, R-AI6, requirements v2.7). Former Q16 browser→PlayClay CORS is not required. -->

## 7. EARS cheat sheet
| Pattern | Template | Use for |
|---|---|---|
| Ubiquitous | `THE SYSTEM SHALL <response>.` | Always-true behaviour |
| Event-driven | `WHEN <trigger> THE SYSTEM SHALL <response>.` | Reactions to events or user actions |
| State-driven | `WHILE <state> THE SYSTEM SHALL <response>.` | Behaviour during a state |
| Unwanted behaviour | `IF <condition> THEN THE SYSTEM SHALL <response>.` | Errors, missing data, invalid input |
| Optional feature | `WHERE <feature is enabled> THE SYSTEM SHALL <response>.` | Configurable or flagged behaviour |
| Complex | `WHILE <state>, WHEN <trigger> THE SYSTEM SHALL <response>.` | Combinations |

## 8. Out of scope
<!-- Copy from intent non-goals and add anything clarified during refinement. -->
- Changes to the PlayClay application itself. The app is separate.
- Contacts, opportunities or cases.
- Changing lead data. The app is read-only: no log activity, convert, edit or new quote.
- Ranking leads against each other.
- Auto-assigning leads to reps.
- Drafting emails to leads.
- Adding lead information from outside sources (web or third-party data).
- Production deployment. Staging only.
- A separate manager view.
- **Similar converted leads (Q11 resolved):** Intent §4 stretch only—**not in v1/capstone**; no requirements, design, or tasks unless intent and G2 are updated later.

## 9. Traceability matrix
<!-- Completed progressively: tasks from tasks.md, tests from the test suite. -->
Intent measures are numbered here in the order listed in intent section 12: M1 rep preparation time before a first call; M2 time from lead creation to first contact; M3 time to locate a lead in the Leads list; M4 share of reps using the three pages weekly; M5 share of leads opened in Lead Analysis before first contact; M6 next best action accept rate.

| Requirement | Story | Intent measure | Tasks | Tests | Status |
|---|---|---|---|---|---|
| R1 | US-01 | — | T4 | | In Progress |
| R2 | US-01 | — | T4 | | In Progress |
| R3 | US-02 | — | T3, T5 | | In Progress |
| R4 | US-02 | — | T4, T7, T9, T10, T20 | | In Progress |
| R5 | US-03 | M3 | T6, T7 | | In Progress |
| R6 | US-04 | — | T7, T8 | | In Progress |
| R7 | US-03 | — | T6, T7 | | In Progress |
| R8 | US-05 | M1 | T8, T9 | | In Progress |
| R9 | US-05 | — | T7, T9, T20 | | In Progress |
| R10 | US-06 | M4, M5 | T9, T10 | | In Progress |
| R11 | US-07 | M1 | T10, T11–T19, T20 | | In Progress |
| R12 | US-07 | — | T11 | | In Progress |
| R13 | US-07 | — | T12 | | In Progress |
| R14 | US-07 | M2 | T13 | | In Progress |
| R15 | US-07 | — | T13 | | In Progress |
| R16 | US-08 | — | T17 | | In Progress |
| R17 | US-08 | — | T18 | | In Progress |
| R18 | US-09 | — | T19 | | In Progress |
| R19 | US-09 | M6 | T19 | | In Progress |
| R20 | US-07 | — | T12, T14 | | In Progress |
| R21 | US-10 | — | T10, T20 | | Done |
| R22 | US-09 | M6 | T15, T19 | | Done |
| R23 | US-12, US-14 | — | T26–T30 | | Done |
| NFR1 | US-07 | — | T14, T25 | | Done |
| NFR2 | US-07 | — | T21 | | Done |
| NFR3 | US-01, US-13, US-14 | — | T3, T4, T23, T27 | | Done |
| NFR4 | US-08, US-13, US-14 | — | T15, T23 | | Done |
| R-AI6 | US-08, US-09, US-14 | — | T15, T30 | | Done |
| NFR5 | US-03, US-05, US-12, US-14 | — | T2, T28 | | Done |
| NFR8 | US-09 | M6 | T19 | | Done |
| NFR9 | US-11 | — | T1, T22 | | Done |
| NFR6 | US-01, US-03, US-05, US-07 | — | T4, T6, T8, T10 | | Done |
| NFR7 | US-01, US-03, US-05, US-07 | — | T4, T6, T8, T10 | | In Progress |
| NFR10 | US-07 | — | T11, T13 | | Done |
| NFR11 | US-01, US-14 | — | T4, T26 | | Done |
| US-11 | — | — | T1, T22 | US-11.AC1 | Done |
| US-12 | — | — | T2, T29 | US-12.AC1 | Done |
| US-13 | — | — | T23, T24 | US-13.AC1–2 | Done |
| US-14 | — | — | T26–T30 | US-14.AC1–3 | Done |

## 10. Approval — Gate G2
| Role | Name | Decision | Date |
|---|---|---|---|
| Product owner | Abdul Khadar Md | Approved | 2026-12-22 |
| Business analyst | Madhuri Yedida | Approved | 2026-12-22 |
| QA lead (testability review) | | Pending QA re-test | |

## 11. Change log
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-17 | Madhuri Yedida | Initial draft |
| 1.1 | 2026-12-17 | Capstone team | UI mockups `design/UI/` referenced; R5–R10 acceptance criteria for Leads and Lead Details layout |
| 1.2 | 2026-12-17 | Capstone team | Aligned with `API_docs/` PlayClay Login, Leads, Activity services (§2.2, glossary, R5/R8/R17 notes) |
| 1.3 | 2026-12-17 | Capstone team | Synced with intent §11 (Angular, approved-env AI; no vendor-mandated model in requirements) |
| 1.4 | 2026-12-17 | Capstone team | §9 Tasks column pre-filled from `tasks.md` v1.1 |
| 1.5 | 2026-12-17 | Capstone team | Angular 19 SPA (no BFF); Bedrock Haiku 5.5; NFR3/NFR4 aligned with `design.md` v2.1 |
| 1.6 | 2026-12-17 | Capstone team | Q2: completeness 5 fields; ICP v1.0 approved; 7-day stall; 120 words; NFR1 p95 3s / NFR2 15m |
| 1.7 | 2026-12-17 | Capstone team | Q3 email+phone duplicate rule; Q4 four next-action IDs (`design.md` §5.2) |
| 1.8 | 2026-12-17 | Capstone team | Q5: display PlayClay `statusDescription` for sign-in and API errors (`design.md` §5.3) |
| 1.9 | 2026-12-17 | Capstone team | Q7: accept/dismiss audit fields (`design.md` §5.4) |
| 2.0 | 2026-12-17 | Capstone team | Q10: no per-AI-output model/prompt version logging |
| 2.1 | 2026-12-17 | Capstone team | Q16: PlayClay CORS confirmed for capstone origins |
| 2.2 | 2026-12-17 | Capstone team | Q11: similar converted leads out of scope for v1 |
| 2.3 | 2026-12-17 | Capstone team | Q13: AI gets all lead/activity fields except gender, email, phone |
| 2.4 | 2026-12-17 | Capstone team | Epic E0 enabler stories US-11–US-13 for platform/CI/security PRs |
| 2.5 | 2026-12-18 | Capstone team | Q14 partial: Haiku 5.5 allowed in approved staging; Global inference profile; Bedrock region `us-east-1` |
| 2.6 | 2026-12-20 | Capstone team | Analysis AI service (Node BFF) for Bedrock; R-AI6; US-14; NFR3/NFR4 updated; Cognito browser Bedrock path superseded |
| 2.7 | 2026-12-20 | Capstone team | **Full Capstone BFF:** SPA→BFF only; PlayClay + Bedrock server-side; HttpOnly session; R23; US-14 expanded; Q16 browser→PlayClay CORS superseded |
| 2.8 | 2026-12-21 | Capstone team | AI validator policy aligned with design v3.2: soft-drop unlinked claims; hard-fail summary >120 words; strict next-action; no local-mock fallback when AI enabled |
| 2.9 | 2026-12-21 | Capstone team | §2.1 points to design §6.4.1 shared chrome / tokens; visual polish does not change R9 omissions |
| 2.10 | 2026-12-21 | Capstone team | §9: T20–T25 closed — R21/NFR1/NFR2/US-13/US-14/R23/R-AI6 marked Done |
| 2.11 | 2026-12-21 | Capstone team | R23/NFR9 notes: Q18 BFF host undecided; SPA CD only; BFF remains local until host chosen |
| 2.12 | 2026-12-22 | Capstone team | Q-B1: R14 30/60/90-day activity trends are cumulative windows, matching current app behaviour |
| 2.13 | 2026-12-22 | Capstone team | Q-B2 / DEF-014: NFR3 wins; decision records stay in browser storage without `userName` because they are not kept in a database |
| 2.14 | 2026-12-22 | Capstone team | Q-B3 / DEF-010: Fit uses whole-value matching; unknown filled values are No match; bands are Strong / Moderate / Weak fit |
| 2.15 | 2026-12-22 | Capstone team | Q-B4: lead age, days as lead, 7-day stall, and 30/60/90 windows use UTC calendar days |
| 2.16 | 2026-12-22 | Capstone team | Q-B5: official empty-state copy — User name/Password is required; No activity yet; Not enough data for an AI summary / next best action |
| 2.17 | 2026-12-22 | Capstone team | Q-B6 Missing empty ICP fields; Q-B7 NFR11 input safety; Q-B8 NFR6/NFR7 criteria; Q-B10 G2 approval rows filled |
