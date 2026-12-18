# Design — PlayClay Lead screens (Sign-in, Leads, Lead Details, Lead Analysis)

<!--
SDD · Owner: Developer / Tech lead · Gate G3 (Tech lead)
Purpose: HOW the requirements will be met. Detailed enough for an agent to implement task by task;
not so detailed that it becomes the code.
Rules:
  - Only start after requirements.md is approved (G2).
  - Every component and interface maps to requirement IDs.
  - Follow `.cursor/rules/principles.mdc`; record any deviation as a decision (section 12).
  - Humans approve the design before any implementation task starts.
-->

| Field | Value |
|---|---|
| Spec ID | `SPEC-playclay-lead-screens` |
| Intent | `intent.md` (Approved) |
| Principles | `.cursor/rules/principles.mdc` v0.8 (Approved, 2026-12-17) |
| Requirements | `requirements.md` v2.4 (Approved, 2026-12-17) |
| Author | Capstone development team |
| Tech lead (approver) | Sai Pabboju |
| Status | Draft |
| Version | 2.10 |
| Last updated | 2026-12-17 |

## 1. Overview

We deliver one **standalone Angular 19** application (separate from PlayClay) deployed to staging/training. There is
**no custom backend or BFF**. The browser app calls **PlayClay APIs** directly (`API_docs/`) using `HttpClient`,
and implements all UI and analysis logic in TypeScript services and standalone components.

After sign-in, the app keeps the PlayClay **`cognitoToken`** and **`organizationId`** in an **in-memory session service**
only (cleared on sign-out or tab close—not written to `localStorage`). An HTTP interceptor attaches the token to
PlayClay requests per `API_docs`. **Leads** and **Lead Details** follow `design/UI/` mockups; PlayClay data stays
read-only (R9).

**Lead Analysis** runs entirely in the browser: three **rule-based** sections (Snapshot, Fit, Activity) and three
**Amazon Bedrock** sections (summary, risks/gaps, next best action) using **Claude Haiku 5.5**. Results are **cached in the browser** (IndexedDB or
`localStorage`, per lead) for fast reloads (NFR1, P10). When cache is older than fifteen minutes or lead data
changed, sections refresh on the next visit to the analysis page (NFR2). Accept/dismiss for next best action is
stored locally (R19, NFR8)—not sent to PlayClay.

Navigation: sign-in → Leads → Lead Details → Lead Analysis. Each analysis section loads in its own component so one
failure does not block the others (R21, P5).

**Spec note:** This layout **supersedes** the earlier BFF design (ADR-10). It diverges from strict readings of NFR3
and principles P13 (token in browser session); sponsor/tech lead must accept for G3 or amend `requirements.md`—see
§12 ADR-10, Q15–Q17.

## 2. Requirements covered

| Requirement | Covered by (Angular) |
|---|---|
| R1 | `SignInComponent`, `AuthService.login()` → PlayClay Login |
| R2 | `AuthService` error mapping on sign-in |
| R3 | `authGuard`, interceptor 401 → `/sign-in` |
| R4 | `AuthService.logout()` clears session |
| R5 | `LeadApiService.listLeads()`, `LeadsComponent` |
| R6 | Router `/leads/:id` |
| R7 | `LeadsComponent` empty vs error states |
| R8 | `LeadDetailComponent`, `forkJoin` lead + activities |
| R9 | Read-only templates; no PlayClay mutating HTTP calls |
| R10 | `/leads/:id/analysis`, **Analyse lead** button |
| R11 | `AnalysisPageComponent` + six section child components |
| R12 | `SnapshotService` |
| R13 | `FitService` + `assets/config/icp-rules-v1.0.json` |
| R14, R15 | `ActivityAnalysisService` (analysis view trends) |
| R16 | `AiSummaryService` + `AiOutputValidator` |
| R17 | `RisksGapsService` |
| R18 | `NextActionService` |
| R19 | `NextActionDecisionService` (browser storage) |
| R20 | `AnalysisCacheService` metadata on analysis page |
| R21 | Independent section components + async loaders |
| R22 | `ModelInputBuilder` (deny-list Q13) |
| NFR1 | Read analysis from browser cache first |
| NFR2 | `AnalysisCacheService` stale check (15 min) on page open |
| NFR3 | No secrets in repo; token memory-only (see ADR-10) |
| NFR4 | `ModelInputBuilder` deny-list; Bedrock invoke from app (ADR-11) |
| NFR5 | `LeadApiService`, `ActivityApiService` only |
| NFR6, NFR7 | Placeholder until Q9 |
| NFR8 | Local persistence of accept/dismiss |
| NFR9 | GitHub Actions build/deploy Angular to staging |
| NFR10 | No Bedrock/LLM in Snapshot/Fit/Activity services |
| R-AI1–R-AI5 | §7 + `AiOutputValidator` |

## 3. Architecture

```mermaid
flowchart LR
  subgraph app [Angular 19 SPA — staging]
    ROUTES[Routes + standalone components]
    AUTH[AuthService in-memory session]
    API[LeadApiService / ActivityApiService]
    RULES[Snapshot / Fit / ActivityAnalysis services]
    FACADE[AnalysisFacadeService]
    CACHE[(AnalysisCacheService browser storage)]
    LLM[BedrockLlmService Haiku 5.5]
    UI[Pages: sign-in, leads, details, analysis]
  end

  subgraph external [External HTTPS]
    PC[PlayClay Login + Leads + Activity APIs]
    BR[Amazon Bedrock Runtime]
  end

  UI --> ROUTES
  ROUTES --> AUTH
  ROUTES --> API
  ROUTES --> FACADE
  FACADE --> RULES
  FACADE --> CACHE
  FACADE --> LLM
  AUTH --> PC
  API --> PC
  LLM --> BR
```

**Suggested project layout (single app):**

```
src/app/
  core/           # AuthService, interceptors, guards, API services, BedrockLlmService, Cognito creds for Bedrock
  features/
    sign-in/
    leads/
    lead-detail/
    lead-analysis/   # parent + 6 section components
  shared/
assets/config/      # icp-rules, completeness-fields, next-actions, ai-field-denylist, llm (Bedrock Haiku 5.5)
```

**Key flows:**

1. **Sign-in (R1–R2):** `SignInComponent` → `AuthService` `POST` PlayClay Login (`API_docs`) → store `cognitoToken` +
   `organizationId` in memory → navigate to `/leads`. Password not stored.
2. **Leads / details (R5–R8):** `HttpInterceptor` adds `authorization` header → `GET` PlayClay Leads / Activity with
   `orgId`, paging, `leadId`.
3. **Analysis (R10–R21, NFR1–NFR2):** `AnalysisPageComponent` loads six sections in parallel via `AnalysisFacadeService`.
   Each section reads **browser cache** first; on miss or stale (&gt;15 min), recomputes (rules) or calls **Bedrock** (AI sections).
   UI shows loading / error per section without blocking siblings.

## 4. Components

| Angular piece | Responsibility | Requirements |
|---|---|---|
| `SignInComponent` | Login form, errors | R1, R2 |
| `AuthService` | PlayClay login; in-memory `cognitoToken`, `organizationId`; logout | R1–R4, NFR3 (ADR-10) |
| `PlayClayErrorMapper` | Map API/HTTP failures → display string (`statusDescription`, Q5) | R2, R7, R8 |
| `playclayAuthInterceptor` | Attach token; route to sign-in on 401 | R3, NFR5 |
| `authGuard` | Block routes when not signed in | R3 |
| `LeadApiService` | PlayClay Leads `GET` list + detail | R5–R8, NFR5 |
| `ActivityApiService` | PlayClay Activity `GET` | R8, R14, NFR5 |
| `LeadsComponent` | List UI, filters, paging | R5–R7, R6, R9 |
| `LeadDetailComponent` | Details UI, timeline, **Analyse lead** | R8–R10, R9 |
| `AnalysisPageComponent` | Shell for six sections | R10, R11 |
| Six section components | Snapshot, Fit, Activity, AI summary, Risks, Next action panels | R11–R19, R21 |
| `SnapshotService` | Rule-based snapshot | R12, NFR10 |
| `FitService` | ICP scoring | R13, R20 |
| `ActivityAnalysisService` | Trends for analysis section (detail timeline uses API data directly) | R14, R15 |
| `AnalysisFacadeService` | Orchestrates section load, cache read/write, stale refresh | R20, R21, NFR1, NFR2 |
| `AnalysisCacheService` | IndexedDB / `localStorage` per `leadId` | NFR1, NFR2 |
| `ModelInputBuilder` | Pass lead + activity fields for this lead; **deny** gender/email/phone (Q13) | R22, NFR4 |
| `BedrockLlmService` | `InvokeModel` / Converse to Bedrock Runtime (`@aws-sdk/client-bedrock-runtime`) | R16–R18, ADR-9, ADR-11 |
| `DuplicateCheckService` | Org lead list compare for email+phone duplicate (Q3) | R17 |
| `AiSummaryService` / `RisksGapsService` / `NextActionService` | Build prompts, call `BedrockLlmService`, validate | R16–R18, R-AI |
| `AiOutputValidator` | Grounding contract | P16, R-AI5 |
| `NextActionDecisionService` | Persist accept/dismiss locally | R19, NFR8 |
| `AppShellComponent` | Header, user menu, sign-out on all main routes | R4 |

## 5. Data model

No server database. **Browser-only** persistence plus static config files.

| Store | Key / shape | Purpose |
|---|---|---|
| `AuthService` (memory) | `cognitoToken`, `organizationId`, `userName` | PlayClay calls until logout/tab close (ADR-10) |
| `AnalysisCacheService` | `analysis:{leadId}` → JSON blob | `generatedAt`, `icpRulesVersion`, `leadUpdatedMarker`, six section payloads (NFR1, R20) |
| `NextActionDecisionService` | `decision:{leadId}` → JSON | Q7 audit fields (§5.4) |

**Static config** under `src/assets/config/`:

| File | Purpose |
|---|---|
| `completeness-fields.json` | R12 — five fields (Q2 resolved, §5.1) |
| `icp-rules-v1.0.json` | R13 — canonical rules in `requirements.md` R13 example table (Q2 resolved, §5.1) |
| `analysis-defaults.json` | Stalled engagement **7** days; AI summary **120** words max; cache stale **15** min; NFR1 target **3** s (Q2 resolved, §5.1) |
| `next-actions.json` | R18 — four actions (Q4 resolved, §5.2) |
| `duplicate-rules.json` | R17 — email+phone match heuristic (Q3 resolved, §5.2) |
| `ai-field-denylist.json` | R22 — strip `gender`, `email`, `phone` (Q13 resolved, §5.5) |
| `llm.json` | Bedrock **inference profile** `global.anthropic.claude-haiku-5-5` (Haiku 5.5), `maxTokens`, `anthropic_version` (Bedrock API parameter) |

**Environment** (`src/environments/environment.staging.ts` — no long-lived AWS secrets in git):

| Key | Purpose |
|---|---|
| `bedrockRegion` | e.g. `us-east-1` — Bedrock Runtime endpoint region |
| `cognitoIdentityPoolId` | Staging pool id for **temporary** credentials with `bedrock:InvokeModel` on Haiku 5.5 (ADR-11) |

PlayClay lead/activity shapes follow `API_docs/` response `records[]` fields (§6.2).

### 5.1 Training defaults (Q2 resolved, 2026-12-17)

Sponsor confirmed at G1/G3. Implement in `src/assets/config/`; unit tests use the same values.

**Data completeness (R12)** — denominator is exactly these five lead fields (each must be non-empty after trim):

| Label | PlayClay field key |
|---|---|
| Email | `email` |
| Enquiry Source | `enquiry_source` (fallback `lead_source` if `enquiry_source` absent) |
| Rating | `rating` |
| Company Name | `company` |
| Status | `lead_status` |

`completeness-fields.json` example:

```json
{
  "version": "1.0",
  "fields": [
    { "label": "Email", "keys": ["email"] },
    { "label": "Enquiry Source", "keys": ["enquiry_source", "lead_source"] },
    { "label": "Rating", "keys": ["rating"] },
    { "label": "Company Name", "keys": ["company"] },
    { "label": "Status", "keys": ["lead_status"] }
  ]
}
```

**ICP rules (R13)** — use **`requirements.md` §R13 “Example ICP rules (version 1.0 draft)”** as the authoritative match tables, weights, and scoring steps (Industry, Buyer role, Lead source, Engagement status, Lead rating). Export the same content to `icp-rules-v1.0.json` with `version: "1.0"` for `FitService`. Company size and country remain **Not available** per R13.AC3.

**Stalled engagement (R17)** — **7** calendar days with no activity on the lead (code + rules checks in `RisksGapsService` / deterministic pre-checks before AI).

**AI summary length (R16)** — **120** words maximum (enforced in `AiOutputValidator`).

**Performance and freshness (NFR1, NFR2, P17)** — Lead Analysis interactive load **≤ 3 seconds** when serving **cached** analysis (**p95**, Q8); refresh stale cache when older than **15 minutes** or lead/activity marker changes.

### 5.2 Product rules (Q3, Q4 resolved, 2026-12-17)

**Q3 — Possible duplicates (R17, ADR-6)**

| Priority | Rule |
|---|---|
| 1 | If PlayClay returns **`is_duplicate`** on the lead record → list a duplicate risk citing `is_duplicate` (and related fields returned by the API). |
| 2 | If `is_duplicate` is **absent** and the current lead has **both** `email` and `phone` populated → **possible duplicate** when **another lead in the same organisation** has the **same normalized email and the same normalized phone** (both must match). |

Normalization (deterministic): email → trim, lowercase; phone → digits only (strip spaces, dashes, country formatting).

Implementation: **`DuplicateCheckService`** (or pre-step in `RisksGapsService`) calls **`LeadApiService.list()`** with paging (`orgId`, `offset`/`limit`) and compares other records (exclude current `_id` / `leadId`). Results are passed to the Risks section as computed facts (`matchedLeadIds`, `sourceRefs: ["email","phone"]`)—**not** by asking the model to search other leads (R22, P12). If email or phone is missing, heuristic path 2 does not run.

`duplicate-rules.json` example:

```json
{
  "version": "1.0",
  "match": ["email", "phone"],
  "requireBothFields": true,
  "normalize": { "email": "lowercase_trim", "phone": "digits_only" }
}
```

**Q4 — Fixed next-action list (R18, P9, P16)**

The model must return `actionId` from this list only (`next-actions.json`):

| `actionId` | Label shown to rep |
|---|---|
| `schedule_first_call` | Schedule first call |
| `send_follow_up_email` | Send follow-up email |
| `qualify_gather_fields` | Qualify lead / gather missing fields |
| `mark_low_priority_nurture` | Mark as low priority / nurture |

```json
{
  "version": "1.0",
  "actions": [
    { "id": "schedule_first_call", "label": "Schedule first call" },
    { "id": "send_follow_up_email", "label": "Send follow-up email", "note": "Category only; no draft email body" },
    { "id": "qualify_gather_fields", "label": "Qualify lead / gather missing fields" },
    { "id": "mark_low_priority_nurture", "label": "Mark as low priority / nurture" }
  ]
}
```

`NextActionService` prompts and `AiOutputValidator` reject any other `actionId`.

### 5.3 Error messages — PlayClay APIs (Q5 resolved, 2026-12-17)

For **sign-in** and **all PlayClay API failures** (Login, Leads, Activity), the UI shows the **error text returned by the API** when present:

| Source | Display in UI |
|---|---|
| PlayClay envelope, `statusCode` ≠ `1000` | **`statusDescription`** from the response body (trimmed; escape HTML for Angular binding) |
| HTTP error with JSON body containing `statusDescription` | Same field |
| HTTP error with body but no `statusDescription` | First useful string from body per `API_docs` sample shape, if any |

**Not replaced** with custom marketing copy—show what the service returned (Q5).

**Exceptions (not Q5):**

- **Client validation** (R1.AC2): empty user name/password → local inline “required field” messages before any API call.
- **Empty data** (R7.AC1, R15): “no leads” / “no activity” are **not** errors; keep requirement-specific empty-state copy.
- **No response** (network timeout, CORS, offline): no API message exists → short generic fallback (e.g. “Unable to reach the service”) plus optional HTTP status for support; do not invent PlayClay `statusDescription`.

Implement once in **`PlayClayErrorMapper`** (or equivalent in `core/`) used by `AuthService`, `LeadApiService`, and `ActivityApiService`; components bind the mapped string to banners/alerts on sign-in, leads list, detail timeline, and analysis data fetch strips.

### 5.4 Accept/dismiss audit record (Q7 resolved, 2026-12-17)

When a rep **Accept**s or **Dismiss**es the next best action, `NextActionDecisionService` persists **one record per lead** in browser storage (key `decision:{leadId}`). A new accept/dismiss **overwrites** the previous record for that lead.

| Field | Type | Source |
|---|---|---|
| `leadId` | string | Current analysis route / lead `_id` |
| `decision` | `"accept"` \| `"dismiss"` | User action |
| `suggestedActionId` | string | `actionId` from Q4 list shown at click time |
| `decidedAt` | ISO-8601 UTC string | Client timestamp at click |
| `userName` | string | `AuthService` PlayClay login `userName` |

Example:

```json
{
  "leadId": "abc123",
  "decision": "accept",
  "suggestedActionId": "schedule_first_call",
  "decidedAt": "2026-12-17T15:30:00.000Z",
  "userName": "rep.jane"
}
```

Not stored: AI reason text, model/prompt version per AI output (Q10—not required). Not sent to PlayClay (R9, NFR8).

### 5.5 AI model input fields (Q13 resolved, 2026-12-17)

**Policy:** For AI summary, Risks and gaps, and Next best action, `ModelInputBuilder` may send **all fields** from the retrieved **lead** record and that lead’s **activity** records **except** the deny-list below.

| Denied keys (never sent to Bedrock) | Notes |
|---|---|
| `gender` | Also strip case variants (`Gender`, etc.) |
| `email` | UI may still display email (Leads/Details); not in model input |
| `phone` | Same; normalize/strip any phone-like keys used by PlayClay (`phone`, `mobile`, etc. if present—confirm against `API_docs` samples and extend deny-list) |

`ai-field-denylist.json` example:

```json
{
  "version": "1.0",
  "deniedKeys": ["gender", "email", "phone"],
  "deniedKeyPatterns": ["(?i)^gender$", "(?i)^email$", "(?i)^phone$", "(?i)^mobile$"]
}
```

**Scope:** This lead only (`_id` / `leadId`); activities for this lead only. No other org leads’ PII in the LLM payload (duplicate matches from Q3 are passed as **computed** risk facts without embedding raw email/phone strings when possible). Nested objects: recursively omit denied keys. Empty/missing fields after strip are omitted.

## 6. Interfaces (routes, services, external APIs)

### 6.1 Angular routes (internal)

| Route | Component | Guard | Requirements |
|---|---|---|---|
| `/sign-in` | `SignInComponent` | — (redirect if already signed in) | R1, R2 |
| `/leads` | `LeadsComponent` | `authGuard` | R5–R7 |
| `/leads/:id` | `LeadDetailComponent` | `authGuard` | R6, R8–R10 |
| `/leads/:id/analysis` | `AnalysisPageComponent` | `authGuard` | R10, R11 |

Default redirect: unknown path → `/sign-in` or `/leads` if authenticated.

### 6.2 API contracts — where they are defined

| API set | Purpose | Defined in | Called by |
|---|---|---|---|
| **PlayClay** | Login, Leads, Activity | [`API_docs/`](API_docs/README.md) | `AuthService`, `LeadApiService`, `ActivityApiService` |
| **Amazon Bedrock** | Haiku 5.5 for three AI sections | **§7** + `assets/config/llm.json` | `BedrockLlmService` (browser) |
| **Analysis / decisions** | Not HTTP—Angular services + browser storage | §5 | `AnalysisFacadeService`, `NextActionDecisionService` |

### 6.2.1 PlayClay services (QA)

| Service | Doc | Method and URL | Auth |
|---|---|---|---|
| Login | `QA_PlayClay_Login_Service.docx` | `POST https://api.devfocal.net/dev/baton/auth/playclay/login/v1` | None (credentials in JSON body) |
| Leads (list + detail) | `PlayClay_Leads_List_API_Service.docx`, `PlayClay_Lead_Details_Service.docx` | `GET https://ycf2a8ddeg.execute-api.ap-south-1.amazonaws.com/dev/playclay/leads` | `authorization: <cognitoToken>` (raw token observed; confirm `Bearer` with API owner) |
| Activity | `PlayClay_Activity_Service.docx` | `GET https://ycf2a8ddeg.execute-api.ap-south-1.amazonaws.com/dev/playclay/activity` | Same as Leads |

**Login body (from Angular):** `userName`, `password` (encode per doc when `isEncrypted: true`), `isEncrypted`, `appName: "PlayClay"`, `channel: "Web"`.

**Success login fields used by capstone:** `cognitoToken`, `organizationId`, `userName` (display), `statusCode` 1000 — returned at the **response root** (Login is not wrapped in `records[]`; Leads/Activity still use `records[]`).

**Leads list query:** `orgId` (= `AuthService.organizationId`), `offset`, `limit` (default **30**), `includeTotal=true`. Optional filters from docs: `leadStage`, `enquiryCategory`, `enquirySource`, `leadStatus`, `startDate`, `endDate`.

**Lead detail query:** same path with `orgId`, `leadId` (= `_id`), `offset=0`, `limit=1`.

**Activity query:** `orgId`, `leadId`, `offset`, `limit` (e.g. 100), `includeTotal=true`.

**Response envelope:** `statusCode`, `statusDescription`, `records[]`; list includes `total` when `includeTotal=true`. Services treat `statusCode` ≠ 1000 as errors; UI shows **`statusDescription`** (Q5, §5.3).

**CORS (Q16 resolved):** API owner will configure **Login**, **Leads**, and **Activity** endpoints to return CORS headers for capstone origins. Provide API owner the exact allow-list before staging cutover:

| Environment | Origin (set at deploy; examples) |
|---|---|
| Local dev | `http://localhost:4200` (and port if different) |
| Staging/training | GitHub Pages URL from CI (`https://<owner>.github.io/<repo>/`) — see `docs/staging-hosting.md` |

Preflight (`OPTIONS`) must allow `GET`/`POST` and headers **`authorization`**, **`content-type`**. If a call fails with browser CORS errors after deploy, re-check the listed origin matches the deployed URL exactly (scheme + host + port).

### 6.2.2 UI ↔ PlayClay field mapping

**Leads table** (`design/UI/LeadList (1).png`)

| UI column | PlayClay field | Notes |
|---|---|---|
| NAME | `lead_name` | Link uses `_id` as route id |
| COMPANY | `company` | |
| EMAIL | `email` | |
| PHONE | `phone` | Normalise number/string |
| ENQUIRY SOURCE | `enquiry_source` | Fallback `lead_source` |
| LEAD STATUS | `lead_status` | Badge styling |
| LEAD OWNER | `owner[].owner_name` | First owner if array |
| Created date | `created_date` | ISO UTC → local display |
| Count badge | `total` | From list response |

Name/company search (R5.AC4): filter **client-side** on the current page of `records` until the Leads API documents name/company query params.

**Lead Details** (`design/UI/LeadDetails (1).png`)

| UI area | PlayClay field(s) |
|---|---|
| Title / breadcrumb | `lead_name`, `_id` |
| Status badge / Status tile | `lead_status`, `lead_source` / `enquiry_source` |
| Company (header / About) | `company` |
| Owner | `owner[]`, `ownerName` |
| Days as lead | `created_date` |
| Expected revenue tile | `expected_revenue` |
| Open activities / Last activity | Activity `records` (shape TBC in Activity doc) + lead fields |
| About / empty fields | Remaining lead record keys; hide `gender` from AI input (NFR4) not necessarily from read-only UI |
| Possible duplicate (R17) | `is_duplicate`; else Q3 email+phone match via `DuplicateCheckService` |

Activity object fields: complete `API_docs/PlayClay_Activity_Service.docx` §4.2 from first QA sample response.

### 6.2.3 Angular service → PlayClay mapping

| User action | Angular | PlayClay call(s) |
|---|---|---|
| Sign in | `AuthService.login()` | Login v1 |
| Open Leads | `LeadApiService.list()` | Leads list + `orgId` |
| Open details | `LeadApiService.getById()`, `ActivityApiService.list()` | `forkJoin` parallel |
| Open analysis | `AnalysisFacadeService` | Reuse lead/activity data or refetch if stale; no PlayClay write APIs |

### 6.2.4 External dependencies (failure summary)

| Dependency | Failure mode |
|---|---|
| Login service | R2 — HTTP or `statusCode` ≠ 1000 |
| Leads service | R7, R6.AC2, R8 — empty `records`, 404-style business codes TBC |
| Activity service | R8.AC3, R14.AC2 — section/timeline error |
| LLM service | P16 — section unavailable |

### 6.3 UI routes and states

| Route | Entry | Loading | Empty / error |
|---|---|---|---|
| `/sign-in` | App root when unauthenticated | Disable submit while posting | R2: API `statusDescription`; inline validation R1.AC2 |
| `/leads` | After sign-in | Skeleton table | R7: empty state vs API error `statusDescription` |
| `/leads/:id` | Row click / name link | Header skeleton | R6.AC2 not found; R8 timeline error strip |
| `/leads/:id/analysis` | **Analyse lead** button | Six section placeholders | R21 per-section messages; R10.AC2 not found |

**Sign-out** control on all authenticated routes (R4). **Analyse lead** only on Lead Details (R10).

#### 6.3.1 Leads page (`/leads`) — from `LeadList (1).png`

| Area | Implementation |
|---|---|
| Chrome | App shell with product branding; signed-in user menu (sign-out per R4). |
| Title row | **List of Leads** + total count badge (from API list length or paginated total). |
| Filters | **Enter the Name**, **Enter the Company**, search control — client- or server-side filter per R5.AC4. |
| Table columns | Per §6.2.2 (`lead_name`, `company`, `email`, `phone`, source, `lead_status`, owner, `created_date`). |
| Pagination | `offset` / `limit=30` / `total` from PlayClay Leads API (§6.2.1). |
| **Omitted (R9)** | **Create Lead**, **Upload Leads**, bulk row checkboxes, row **Actions** ⋮ menus that edit or delete leads. **Columns** picker: optional stretch; not required for v1. |
| Floating control | Sparkle/assistant FAB in mockup: **omit** or reuse later for analysis shortcut—**not** in v1 unless added via ADR. |

#### 6.3.2 Lead Details page (`/leads/:id`) — from `LeadDetails (1).png`

| Area | Implementation |
|---|---|
| Chrome | Top bar: logo, notifications (read-only count from API if available, else hide), user greeting. |
| Navigation | Breadcrumb **Leads > {lead name}**; optional **lead pager** (prev/next in current list context). |
| Header card | Initials avatar, name, status badge (e.g. New), company, owner block. |
| Primary actions | **Analyse lead** (R10) as primary button in the action strip. |
| **Omitted (R9)** | **Log activity**, **New quote**, **Convert**, **Edit** (header and About **Edit** link). **Show empty fields** remains read-only expand/collapse. |
| Status path | Chevron strip: New → Open → Working → Converted → Not Converted; highlight current `status`. |
| Summary tiles | Status (+ source subtitle), Days as lead / created date, Expected revenue, Open activities count, Last activity (type + relative date). |
| About | Company, created date; expandable list of empty fields (no edit). |
| Timeline | Tab **Timeline** / **Activities (n)**; filters All / Activities; entries grouped by month from Activities API. |
| Next up | Right column: next open activity or latest follow-up from Activities API; empty state when none. |

Field-to-API mapping: §6.2.2 and `API_docs/`.

### 6.4 Visual mockups

| Screen | File | Requirements |
|---|---|---|
| Leads list | ![Leads list mockup](UI/LeadList%20(1).png) (`design/UI/LeadList (1).png`) | R5–R7, R9 |
| Lead Details | ![Lead Details mockup](UI/LeadDetails%20(1).png) (`design/UI/LeadDetails (1).png`) | R8–R10, R9 |

Implementation targets **visual parity** with these mockups for layout, typography hierarchy and spacing, using the team's Angular design tokens/CSS. Behaviour and omissions are governed by requirements, not by every control visible in the PlayClay reference screenshots.

## 7. AI components

| Item | Detail |
|---|---|
| Purpose | Produce AI summary (≤120 words), risks/gaps list, and one next best action with reason for the signed-in rep |
| Model / environment | **Amazon Bedrock Runtime** — **Claude Haiku 5.5** (`anthropic.claude-haiku-5-5`). Sponsor confirmed model allowed in approved staging; inference routing **Global** → profile **`global.anthropic.claude-haiku-5-5`** in `assets/config/llm.json` (Q14 partial, 2026-12-18). `BedrockLlmService` uses **`@aws-sdk/client-bedrock-runtime`** from the Angular app (P11, ADR-9). |
| Authentication | **Temporary AWS credentials** from **Amazon Cognito identity pool** (`environment.cognitoIdentityPoolId`); IAM role allows `bedrock:InvokeModel` only on the configured Haiku 5.5 profile. No IAM user access keys in the repo or client bundle (ADR-11). |
| Prompt location & version | `prompts/ai-summary/v1.0.0/system.md`, `prompts/risks-gaps/v1.0.0/system.md`, `prompts/next-action/v1.0.0/system.md` (+ matching `user.md` templates). Versioned in **git** only; **not** logged on each AI output or in analysis cache (Q10 resolved). Model id lives in `llm.json` / config—no per-section metadata in UI beyond **R20** (`generatedAt`, `icpRulesVersion`). |
| Invocation | `InvokeModel` (or **Converse** when adopted) with Anthropic messages body: `anthropic_version: bedrock-2023-05-31`, `messages`, `max_tokens`; system prompt requests **JSON only** matching §7 output contract |
| Input (grounding data) | `ModelInputBuilder`: **all** retrieved lead + activity fields for **this lead only**, minus deny-list **gender / email / phone** (Q13, §5.5). No other leads, no web retrieval |
| Output contract | JSON Schema per section, e.g. `AiSummary`: `{ statements: [{ text, sourceRefs: string[] }], wordCount }`; `Risks`: `{ items: [{ type, text, sourceRefs }] }`; `NextAction`: `{ actionId, reason, sourceRefs }` where `actionId` ∈ configured list |
| Grounding rules | Every statement/reason must cite `sourceRefs` that resolve to fields in the input payload; drop otherwise (R-AI1, R-AI5, P6) |
| Guardrails | Bedrock guardrails optional stretch; client-side deny-list for email/phone/gender in `ModelInputBuilder`; max tokens for 120-word summary |
| Human in the loop | Rep reviews text; accept/dismiss on next action only—no auto-execution (P9, R19) |
| Failure handling | Validate → on fail retry LLM up to **2** retries with tightened prompt → then section returns `{ status: "unavailable", message }` without uncited text (P16) |
| Caching / refresh | `AnalysisCacheService` stores sections per lead; page reads cache first (NFR1). On open, if stale &gt;15 min vs `lastModified` marker, refresh sections (NFR2) |
| Cost & latency budget | Show cached sections immediately; refresh AI sections in background with per-section spinners (R21) |
| Evaluation | Golden set of synthetic leads in `testdata/ai-golden/`; metrics: citation coverage 100%, hallucinated field rate 0%, schema pass rate ≥99% |

## 8. Error handling and edge cases

| Scenario | Expected behaviour | Requirement |
|---|---|---|
| Missing / empty data | Section-specific copy: named missing fields, "No activity yet", "not enough data" for AI | R12, R15, R16.AC3, R18.AC2 |
| Invalid input | Sign-in field validation; reject unknown `actionId` in decisions | R1.AC2, R18 |
| Dependency unavailable / timeout | Clear message; no fabricated leads or activities; other analysis sections still load | R2, R7, R8.AC3, R14.AC2, R21 |
| PlayClay `statusCode` ≠ 1000 | Show `statusDescription` in UI (Q5, §5.3) | R2, R7, R8 |
| CORS blocked | User-visible message; escalate Q16 with API owner | R5, R8 |
| Permission denied | Treat expired session as sign-in redirect (PlayClay token invalid) | R3 |
| Duplicate / concurrent updates | Last successful cache write wins; `generated_at` and `lead_updated_marker` updated atomically | NFR2 |
| AI unlinked statement | Stripped by validator before response | R16.AC2, R-AI5 |
| Stalled engagement with no activity | Risks section does not over-claim stall beyond data (R17.AC3) | R17 |
| Record decision failure | Toast/banner if browser storage write fails (R19.AC3) | R19 |

## 9. Security and privacy

- **Authentication:** PlayClay Login returns `cognitoToken`; held in **`AuthService` memory only** (not `localStorage`;
  cleared on logout). Interceptor adds token to PlayClay requests. **ADR-10** documents deviation from strict NFR3/P13.
- **Passwords:** Never stored; used once on login POST only.
- **Personal data:** Displayed from PlayClay; lead/activity fields sent to **Bedrock** except gender/email/phone (Q13, R22, NFR4). Data stays in the configured AWS account/region (geo/global profile per sponsor, Q14).
- **AWS credentials:** Short-lived only via Cognito identity pool (ADR-11); identity pool id is public by design; risk is IAM policy scope—deny all Bedrock models except Haiku 5.5 profile.
- **Threats:** XSS could read in-memory PlayClay token and abuse pooled Bedrock credentials—minimize third-party scripts; use Angular sanitization; restrict IAM to InvokeModel on one profile.

## 10. Performance, scalability and observability

| Concern | Design decision | Target (from NFRs) |
|---|---|---|
| Latency | Six section components load from browser cache first; AI refresh async | Lead Analysis **≤ 3 s** p95 when cache warm (NFR1; Q2/Q8) |
| Volume | Browser storage per user; staging demo scale | Adequate for training |
| Caching | `AnalysisCacheService` per lead | NFR1, NFR2 |
| Observability | Console logging in dev only; no token/key logging | Q9 |

## 11. Test strategy

| Level | What is tested | Requirements | Tooling |
|---|---|---|---|
| Unit | Karma/Jasmine (or Jest): ICP, snapshot, trends, `ModelInputBuilder`, `AiOutputValidator` | R12–R15, R22, R-AI | Angular CLI test |
| Integration | `HttpClientTestingModule` mocks for PlayClay; mock `BedrockLlmService` | R1–R8, R19 | Angular tests |
| Contract / API | Service tests against `API_docs` fixtures | NFR5 | JSON fixtures in `src/assets/test-data/` |
| AI output | Golden files for validator; mock `BedrockLlmService` | R16–R18 | Unit tests |
| UI / e2e | Playwright/Cypress against `ng serve` or staging | R10, R21 | e2e/ |
| Non-functional | Secret scan; no keys in git; deny-list on model input | NFR3, NFR4 | gitleaks, unit test |

**Test data:** Synthetic only (`testdata/generator/`, documented seed) per P19. No real PlayClay credentials in repo.

## 12. Decisions and alternatives

| ID | Decision | Alternatives considered | Reason |
|---|---|---|---|
| ADR-4 | **Angular 19** standalone SPA (single project) | Monorepo + BFF | Team choice: simplest delivery |
| ADR-10 | **No backend**; PlayClay from browser; token in memory | BFF + HttpOnly cookie (ADR-1 v1.4) | Capstone simplicity; **departs from P13/NFR3 strict reading**—sponsor approval (Q15) |
| ADR-2 | Six independent section components + `AnalysisFacadeService` | Monolithic analysis page | R21, P5 |
| ADR-3 | Browser `AnalysisCacheService` + local decisions | Server DB | Matches no-backend architecture |
| ADR-5 | Refresh stale cache when analysis page opens (15 min) | Background worker | No server process in v2 |
| ADR-6 | Duplicates: `is_duplicate` when present; else **same email + phone** on another org lead (Q3) | — | R17 |
| ADR-7 | Mockups with read-only omissions | Minimal UI | `design/UI/` |
| ADR-8 | Login password Base64 when `isEncrypted: true` | Plain password | `API_docs` |
| ADR-9 | **Amazon Bedrock — Claude Haiku 5.5** (`global.anthropic.claude-haiku-5-5`) for three AI sections | OpenAI, other models | Team capstone choice; aligned with approved AWS environment |
| ADR-11 | Bedrock from browser via **Cognito identity pool** + scoped IAM (no custom BFF) | Server-side proxy for Bedrock | SPA-only architecture; temporary creds—not static API keys (Q17) |
| ~~ADR-1~~ | *(Superseded by ADR-10)* | — | — |

Deviations from strict historical NFR3 (token in memory, ADR-10) and **ADR-11** (browser Bedrock credentials) are documented in requirements v1.5 and principles v0.4; sponsor acceptance via Q15, Q17.

## 13. Rollout and rollback

- **Feature flag:** Not required for staging capstone; optional `ENABLE_ANALYSIS_AI` to disable LLM calls in dev.
- **Environments and promotion:** GitHub Actions: build → test → deploy to **staging/training only** (NFR9, P14).
  No production PlayClay user rollout.
- **Rollback plan:** Redeploy previous static Angular build. PlayClay unaffected.
- **Monitoring after release:** Manual smoke on staging; optional browser analytics for failed API calls (no server logs in v2).

## 14. Risks and open questions

Resolved decisions are recorded in §5.1–§5.5, §12 ADRs, and the change log—not listed here.

| # | Item | Owner | Status |
|---|---|---|---|
| Q9 | Availability and accessibility NFRs (NFR6, NFR7) | PO / Tech lead | Open |
| Q14 | Confirm Bedrock Haiku 5.5 in approved environment; lock region + inference profile id | Tech lead + sponsor | **Mostly resolved** — Haiku 5.5 allowed; routing **Global** → `global.anthropic.claude-haiku-5-5`; region **`us-east-1`** (2026-12-18). Remaining: Cognito identity pool provisioning (Q17) |
| Q15 | Accept ADR-10 (browser PlayClay token vs NFR3/P13) | Sponsor + tech lead | Open — required for G3 |
| Q17 | Accept ADR-11 (browser Bedrock via Cognito identity pool + IAM) | Sponsor + AWS admin | Open — pool and role must be provisioned in staging |
| R1 | PlayClay API contract changes during build | Tech lead | Watch |

## 15. Approval — Gate G3

| Role | Name | Decision | Date |
|---|---|---|---|
| Tech lead | Sai Pabboju | | |
| Security reviewer (if personal data or AI) | TBD | | |

## 16. Change log

| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-17 | Capstone development team | Initial design from intent.md, requirements.md v1.0, principles.md v0.1 (Approved) |
| 1.1 | 2026-12-17 | Capstone development team | UI mockups `design/UI/`; §6.3–6.4; API contract locations §6.2; Angular ADR-4; Q6 resolved |
| 1.2 | 2026-12-17 | Capstone development team | Integrated `API_docs/` Login, Leads, Activity services; §6.2.1–6.2.3; session orgId + cognitoToken |
| 1.3 | 2026-12-17 | Capstone development team | Intent §11 sync: LLM vendor-agnostic (`LlmClient`, ADR-9, Q14); principles v0.2 |
| 1.4 | 2026-12-17 | Capstone development team | OpenAI API + `OPENAI_API_KEY` on BFF (§7, ADR-9); default model `gpt-4o` in `config/llm.json` |
| 2.0 | 2026-12-17 | Capstone development team | **Simplified:** Angular 19 only, no BFF; PlayClay + OpenAI from browser (ADR-10, ADR-11); supersede v1.4 BFF diagram |
| 2.1 | 2026-12-17 | Capstone development team | AI provider → **Amazon Bedrock Claude Haiku 5.5** (`BedrockLlmService`, ADR-9/11); Cognito identity pool credentials |
| 2.2 | 2026-12-17 | Capstone development team | **Q2 resolved:** completeness 5 fields, ICP = R13; 7-day stall; 120 words; 3s p95 / 15m (§5.1); Q8 closed |
| 2.3 | 2026-12-17 | Capstone development team | **Q3** email+phone duplicate rule; **Q4** next-action list (§5.2); `DuplicateCheckService` |
| 2.4 | 2026-12-17 | Capstone development team | **Q5:** API `statusDescription` shown in UI (§5.3); `PlayClayErrorMapper` |
| 2.5 | 2026-12-17 | Capstone development team | **Q7:** accept/dismiss audit fields (§5.4) |
| 2.6 | 2026-12-17 | Capstone development team | **Q10:** no per-output model/prompt version logging |
| 2.7 | 2026-12-17 | Capstone development team | **Q16:** API owner will allow CORS for Login + Leads + Activity (§6.2.1) |
| 2.8 | 2026-12-17 | Capstone development team | **Q11:** similar converted leads out of scope for v1 |
| 2.9 | 2026-12-17 | Capstone development team | **Q13:** AI input = all fields except gender/email/phone (§5.5) |
| 2.10 | 2026-12-17 | Capstone development team | §14 lists open items only (resolved Qs removed) |