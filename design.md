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
| Principles | `.cursor/rules/principles.mdc` v0.11 |
| Requirements | `requirements.md` v2.17 (2026-12-22) |
| Author | Capstone development team |
| Tech lead (approver) | Sai Pabboju |
| Status | Approved |
| Version | 3.10 |
| Last updated | 2026-12-22 |
| Gate G3 | Spec header Status set to **Approved** (2026-12-21); formal sign-off row below may still be filled by tech lead |

## 1. Overview

We deliver a **standalone Angular 19** SPA plus a **Node.js Capstone BFF** that is the **only** backend the browser calls (**full BFF**, R23, requirements v2.7). The SPA deploys to staging/training (e.g. GitHub Pages). The BFF runs **locally first** (`localhost:3000`); staging host is TBD (Q18).

```
SPA  →  Capstone BFF  →  PlayClay (Login, Leads, Activity)
                     →  Amazon Bedrock (Haiku 5.5) for three AI sections
```

The BFF holds the PlayClay **`cognitoToken`** and **`organizationId`** in a **server session** and sets an **HttpOnly** (Secure on HTTPS, SameSite) cookie for the SPA. JavaScript never reads the PlayClay token (NFR3, US-14.AC3). AWS access key + secret live only in BFF env (gitignored `.env` / host secrets)—never in the Angular bundle (NFR3, R-AI6).

Rule-based analysis (Snapshot, Fit, Activity) stays in the SPA. AI sections call BFF analysis routes; BFF strips the deny-list, calls Bedrock, validates, returns JSON. **Leads** / **Lead Details** follow `design/UI/`; PlayClay data stays read-only (R9).

Analysis results are **cached in the browser** (IndexedDB / `localStorage`, per lead) for NFR1; refresh when older than 15 minutes or data changed (NFR2). Accept/dismiss for next best action is local (R19)—not sent to PlayClay.

Navigation: sign-in → Leads → Lead Details → Lead Analysis. Per-section isolation (R21, P5).

**Spec note:** Supersedes ADR-10 (in-memory PlayClay token), ADR-11 (Cognito browser Bedrock), and ADR-12 (AI-only BFF). **ADR-13** = full Capstone BFF. Update principles P11/P13 in a follow-on change.

## 2. Requirements covered

| Requirement | Covered by |
|---|---|
| R1 | `SignInComponent` → BFF `POST /v1/auth/login` → PlayClay Login |
| R2 | BFF maps PlayClay errors; SPA shows `statusDescription` |
| R3 | BFF 401 + missing cookie → SPA `/sign-in`; `authGuard` |
| R4 | BFF `POST /v1/auth/logout` clears server session + cookie |
| R5–R8 | SPA `LeadApiService` / `ActivityApiService` → BFF → PlayClay |
| R9 | Read-only templates; no PlayClay mutating calls |
| R10–R11 | Analysis routes + six section components |
| R12–R15 | Snapshot / Fit / ActivityAnalysis in SPA |
| R16–R18 | AI section services → BFF analysis routes → Bedrock |
| R19 | `NextActionDecisionService` (browser storage) |
| R20–R21 | Cache metadata; per-section loaders |
| R22 | Deny-list on BFF (authoritative); SPA may pre-strip |
| R23 | SPA `bffBaseUrl` only; 0 browser→PlayClay / Bedrock |
| NFR1–NFR2 | `AnalysisCacheService` |
| NFR3 | HttpOnly session; AWS keys on BFF only |
| NFR4–NFR5 | Deny-list; PlayClay only via BFF |
| NFR8–NFR10 | Decisions local; SPA deploy; no AI in rule sections |
| R-AI1–R-AI6 | §7 validators; Bedrock only on BFF |
| US-14 | `capstone-bff/` (or `analysis-ai-service/` renamed) |

## 3. Architecture

```mermaid
flowchart LR
  subgraph spa [Angular 19 SPA]
    UI[Pages]
    AUTH[AuthService cookie session]
    API[Lead / Activity clients]
    RULES[Snapshot / Fit / Activity]
    FACADE[AnalysisFacadeService]
    CACHE[(Browser analysis cache)]
    AICLIENT[AnalysisAiClient]
  end

  subgraph bff [Capstone BFF — Node.js]
    SESS[Session store + HttpOnly cookie]
    PROXY[PlayClay proxy]
    AI[AI routes + deny-list + validator]
    BRSDK[Bedrock Runtime client]
  end

  subgraph external [External]
    PC[PlayClay Login / Leads / Activity]
    BR[Amazon Bedrock Haiku 5.5]
  end

  UI --> AUTH
  UI --> API
  UI --> FACADE
  FACADE --> RULES
  FACADE --> CACHE
  FACADE --> AICLIENT
  AUTH --> SESS
  API --> PROXY
  AICLIENT --> AI
  SESS --> PROXY
  PROXY --> PC
  AI --> BRSDK
  BRSDK --> BR
```

**Suggested repo layout:**

```
playclay-app/                 # Angular 19 SPA — calls BFF only
  src/app/core/               # AuthService, withCredentials interceptor, BFF API clients
  src/app/features/…          # sign-in, leads, lead-detail, lead-analysis
  src/assets/config/          # rules config (no secrets)
capstone-bff/                 # Node.js + TypeScript full BFF (US-14, R23)
  src/
    routes/                   # auth, leads, activity, analysis
    playclay/                 # server-side PlayClay HTTP client
    bedrock/                  # Converse client
    session/                  # cookie session
    prompts/                  # versioned AI prompts
  .env.example                # AWS_*, PLAYCLAY_* URLs, SESSION_SECRET, PORT, CORS_ORIGINS
```

**Key flows:**

1. **Sign-in (R1–R2, R23):** SPA `POST /v1/auth/login` with credentials (`withCredentials`) → BFF → PlayClay Login → BFF stores token+orgId in session → **HttpOnly cookie** → navigate `/leads`. Password not stored.
2. **Leads / details (R5–R8):** SPA `GET` BFF `/v1/leads`, `/v1/leads/:id`, `/v1/activity` with cookie → BFF attaches PlayClay `authorization` → PlayClay → JSON to SPA.
3. **Analysis (R10–R21, R-AI6):** Rule sections in SPA. AI: cache miss → `POST` BFF `/v1/analysis/*` with lead+activities (or BFF re-fetches using session) → deny-list → Bedrock → validate → SPA.

## 4. Components

| Piece | Responsibility | Requirements |
|---|---|---|
| `SignInComponent` | Login form | R1, R2 |
| `AuthService` | BFF login/logout/session-check; **no** PlayClay token in JS | R1–R4, NFR3, R23 |
| `bffCredentialsInterceptor` | `withCredentials: true` on BFF calls; 401 → `/sign-in` | R3, R23 |
| `authGuard` | Block routes when BFF session missing | R3 |
| `LeadApiService` / `ActivityApiService` | Call **BFF** leads/activity routes | R5–R8, NFR5, R23 |
| `LeadsComponent` / `LeadDetailComponent` | UI mockups; **Analyse lead** | R5–R10, R9 |
| Analysis page + six sections | Parallel section load | R11–R21 |
| `SnapshotService` / `FitService` / `ActivityAnalysisService` | Rules in SPA | R12–R15, NFR10 |
| `AnalysisAiClient` | BFF analysis routes | R16–R18, R-AI6 |
| `AiSummaryService` / `RisksGapsService` / `NextActionService` | Cache + AI client | R16–R18 |
| `AiOutputValidator` | Grounding (SPA and/or BFF) | P16, R-AI5 |
| `NextActionDecisionService` | Local accept/dismiss | R19, NFR8 |
| **Capstone BFF** | Session; PlayClay proxy; Bedrock; deny-list; CORS | R23, R-AI6, NFR3, NFR4, US-14 |

## 5. Data model

No PlayClay database. **BFF** holds session + secrets; **browser** holds analysis cache and decisions only (not the PlayClay token).

| Store | Key / shape | Purpose |
|---|---|---|
| BFF session (server) | `cognitoToken`, `organizationId`, `userName` | PlayClay calls; bound to HttpOnly cookie (NFR3) |
| HttpOnly cookie | Session id (opaque) | SPA auth to BFF; not readable by JS |
| `AnalysisCacheService` | `analysis:{leadId}` | NFR1, R20 |
| `NextActionDecisionService` | `decision:{leadId}` | Q7 / §5.4 |
| BFF `.env` | `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION`, `BEDROCK_MODEL_ID`, PlayClay base URLs, `SESSION_SECRET`, `CORS_ORIGINS`, `PORT` | NFR3; never committed |

**Static config** under `playclay-app/src/assets/config/` (deny-list / `llm.json` / `next-actions.json` also on BFF):

| File | Purpose |
|---|---|
| `completeness-fields.json` | R12 |
| `icp-rules-v1.0.json` | R13 |
| `analysis-defaults.json` | Stall 7d; summary 120 words; cache 15m; NFR1 3s |
| `next-actions.json` | R18 |
| `duplicate-rules.json` | R17 / Q3 |
| `ai-field-denylist.json` | R22 / Q13 |
| `llm.json` | Haiku profile id, maxTokens (no credentials) |

**SPA environment** (no AWS / no PlayClay secrets):

| Key | Purpose |
|---|---|
| `bffBaseUrl` | e.g. `http://localhost:3000` or staging BFF URL |

**Removed from SPA:** PlayClay API URLs, `cognitoIdentityPoolId`, in-memory `cognitoToken`.

PlayClay shapes follow `API_docs/` (§6.2.1); BFF maps them 1:1 to SPA-facing JSON.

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

**ICP rules (R13)** — use **`requirements.md` §R13 “Example ICP rules (version 1.0 draft)”** as the authoritative match tables, weights, and scoring steps (Industry, Buyer role, Lead source, Engagement status, Lead rating). Export the same content to `icp-rules-v1.0.json` with `version: "1.0"` for `FitService`. Company size and country remain **Not available** per R13.AC3. An empty ICP field is **Missing** and is left out of the score (Q-B6, R13.AC2). **Q-B3:** `FitService` matches whole values only (trim + case-insensitive equality). A filled value absent from Match and Partial is **No match**. Bands: Strong fit ≥ 70%, Moderate fit 40–69.9%, Weak fit < 40%.

**Date rules (Q-B4)** — lead age, Lead Details days as lead, stalled engagement, and the 30/60/90-day windows all use **UTC calendar days**. Age = today UTC date − created UTC date. Stall = last activity UTC date is **7** or more days before today. An activity is in the N-day window when its UTC date is today or within the previous N UTC dates.

**Stalled engagement (R17)** — **7** UTC calendar days with no activity on the lead (code + rules checks in `RisksGapsService` / deterministic pre-checks before AI).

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

### 5.4 Accept/dismiss audit record (Q7 resolved, 2026-12-17; Q-B2, 2026-12-22)

When a rep **Accept**s or **Dismiss**es the next best action, `NextActionDecisionService` persists **one record per lead** in browser storage (key `playclay:next-action-decision:{leadId}`). A new accept/dismiss **overwrites** the previous record for that lead. Decisions are **not** stored in a database, so the browser record omits `userName` (NFR3, Q-B2).

| Field | Type | Source |
|---|---|---|
| `leadId` | string | Current analysis route / lead `_id` |
| `decision` | `"accept"` \| `"dismiss"` | User action |
| `suggestedActionId` | string | `actionId` from Q4 list shown at click time |
| `decidedAt` | ISO-8601 UTC string | Client timestamp at click |

Example:

```json
{
  "leadId": "abc123",
  "decision": "accept",
  "suggestedActionId": "schedule_first_call",
  "decidedAt": "2026-12-17T15:30:00.000Z"
}
```

Not stored: `userName`, AI reason text, model/prompt version per AI output (Q10—not required). Not sent to PlayClay (R9, NFR8).

### 5.5 AI model input fields (Q13 resolved, 2026-12-17)

**Policy:** For AI summary, Risks and gaps, and Next best action, the Capstone BFF may use **all fields** from the retrieved **lead** record and that lead’s **activity** records **except** the deny-list below. The **BFF applies** the deny-list before calling Bedrock (authoritative).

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
| **Capstone BFF** (SPA-facing) | Auth, leads, activity, AI | **§6.2.3** | Angular `HttpClient` + `withCredentials` |
| **PlayClay** | Login, Leads, Activity | [`API_docs/`](API_docs/README.md) | **BFF only** (server-to-server) |
| **Amazon Bedrock** | Haiku 5.5 | **§7** + `llm.json` | **BFF only** |
| **Analysis / decisions cache** | Browser storage | §5 | SPA services |

### 6.2.1 PlayClay services (QA) — called by BFF only

| Service | Doc | Method and URL | Auth |
|---|---|---|---|
| Login | `QA_PlayClay_Login_Service.docx` | `POST https://api.devfocal.net/dev/baton/auth/playclay/login/v1` | None (credentials in JSON body) |
| Leads (list + detail) | `PlayClay_Leads_List_API_Service.docx`, `PlayClay_Lead_Details_Service.docx` | `GET https://ycf2a8ddeg.execute-api.ap-south-1.amazonaws.com/dev/playclay/leads` | `authorization: <cognitoToken>` from BFF session |
| Activity | `PlayClay_Activity_Service.docx` | `GET https://ycf2a8ddeg.execute-api.ap-south-1.amazonaws.com/dev/playclay/activity` | Same as Leads |

**Login body (BFF → PlayClay):** `userName`, `password` (encode when `isEncrypted: true`), `isEncrypted`, `appName: "PlayClay"`, `channel: "Web"`.

**Success fields BFF keeps in session:** `cognitoToken`, `organizationId`, `userName`; `statusCode` 1000. SPA receives **safe** profile fields only (e.g. `userName`, `organizationId`)—**not** the raw token.

**Leads / Activity query:** same as docs (`orgId` from session, `offset`, `limit`, `includeTotal`, `leadId`, …). BFF forwards query params from SPA where appropriate.

**Response envelope:** `statusCode`, `statusDescription`, `records[]`; BFF maps non-1000 / HTTP errors to SPA error JSON; UI shows **`statusDescription`** (Q5, §5.3).

**CORS / network (requirements v2.7):** Browser does **not** call PlayClay. No PlayClay CORS for the SPA origin is required. BFF needs outbound HTTPS to PlayClay and Bedrock. SPA↔BFF CORS (or reverse-proxy same site):

| Environment | SPA origin → BFF |
|---|---|
| Local | `http://localhost:4200` → `http://localhost:3000` (`credentials: include`) |
| Staging | GitHub Pages origin → hosted BFF URL (`CORS_ORIGINS` on BFF) |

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

### 6.2.3 Capstone BFF — SPA-facing HTTP contract

Base URL: SPA `bffBaseUrl` (local `http://localhost:3000`). All browser calls use **`credentials: 'include'`**.

| Method / path | Purpose | Requirements |
|---|---|---|
| `GET /health` | Liveness | US-14 |
| `POST /v1/auth/login` | Body: credentials → PlayClay Login; set HttpOnly session cookie | R1, R2, R23, NFR3 |
| `POST /v1/auth/logout` | Clear session + cookie | R4 |
| `GET /v1/auth/session` | `{ authenticated, userName, organizationId }` (no token) | R3 |
| `GET /v1/leads` | Proxy PlayClay list | R5–R7, R23 |
| `GET /v1/leads/:id` | Proxy PlayClay detail | R6, R8, R23 |
| `GET /v1/activity` | Proxy PlayClay activity (`leadId` query) | R8, R14, R23 |
| `POST /v1/analysis/summary` | AI summary | R16, R-AI6 |
| `POST /v1/analysis/risks` | Risks and gaps | R17, R-AI6 |
| `POST /v1/analysis/next-action` | Next action | R18, R22, R-AI6 |

**Auth routes:** On login success, BFF must **not** return `cognitoToken` in JSON. Cookie: `HttpOnly`; `Secure` when HTTPS; `SameSite=Lax` or `None`+`Secure` cross-site (Pages → BFF).

**AI request body:** `{ leadId, lead?, activities?, options? }`. If lead/activities omitted, BFF may re-fetch via session. Always strip deny-list before Bedrock.

**AI processing:** deny-list → prompt → Bedrock Converse → validate → JSON or `{ status: "unavailable", message }`.

**Failure:** BFF down → SPA errors for auth/leads; AI section-only failure leaves Snapshot/Fit/Activity intact when data already loaded (R21, US-14.AC2).

### 6.2.4 Angular → BFF → external mapping

| User action | Angular | BFF | Upstream |
|---|---|---|---|
| Sign in | `AuthService.login()` | `POST /v1/auth/login` | PlayClay Login |
| Sign out | `AuthService.logout()` | `POST /v1/auth/logout` | — |
| Open Leads | `LeadApiService.list()` | `GET /v1/leads` | PlayClay Leads |
| Open details | `LeadApiService` + `ActivityApiService` | `/v1/leads/:id`, `/v1/activity` | PlayClay |
| Analysis (rules) | Snapshot / Fit / Activity services | — | — |
| Analysis (AI) | `AnalysisAiClient` | `/v1/analysis/*` | Bedrock |

### 6.2.5 External dependencies (failure summary)

| Dependency | Failure mode |
|---|---|
| Capstone BFF | R2/R3/R7 — unreachable; sign-in or data pages fail closed |
| PlayClay Login | R2 — HTTP or `statusCode` ≠ 1000 |
| PlayClay Leads / Activity | R7, R6.AC2, R8, R14.AC2 |
| Bedrock | P16, R-AI6 — that AI section unavailable |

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

### 6.4 Visual mockups and design system

| Screen | File | Requirements |
|---|---|---|
| Leads list | ![Leads list mockup](UI/LeadList%20(1).png) (`design/UI/LeadList (1).png`) | R5–R7, R9 |
| Lead Details | ![Lead Details mockup](UI/LeadDetails%20(1).png) (`design/UI/LeadDetails (1).png`) | R8–R10, R9 |

Implementation targets **visual parity** with these mockups for layout, typography hierarchy and spacing. Behaviour and omissions are governed by requirements, not by every control visible in the PlayClay reference screenshots.

#### 6.4.1 Shared UI chrome (SPA)

| Piece | Location / behaviour |
|---|---|
| Brand palette | **Navy** `#002D56` (sidebar, primary buttons, headings); **Orange** `#E85D04` (logo mark, total pill, accent links); canvas `#F4F7F9`; panel `#F0F2FA` |
| Design tokens | `playclay-app/src/styles.scss` — `--pc-*` variables for the palette above, radii, spacing, shadows |
| Logo mark | `assets/playclay-mark.svg` (orange P + navy play triangle) + wordmark |
| Utility classes | `.pc-page`, `.pc-surface`, `.pc-btn*`, `.pc-input`, `.pc-badge`, `.pc-error`, `.pc-crumbs`, `.pc-brand`, `.pc-link-accent` |
| `AppShellComponent` | White top bar (logo, “Hi {name}”, **Sign out** R4) + slim navy left nav (Leads); content in `.pc-page` |
| Sign-in | Split layout: left brand panel (“Light weight CRM”), right form (“Hello again!”); no authenticated shell |
| Lead Analysis | Same shell + six `SectionCardComponent`s; source/risk chips; Accept/Dismiss; freshness meta (R20) |

**Omitted (R9)** still apply: no Create/Upload/Edit/Convert/Log activity controls, even if present in mockups. Visual polish targets the cleanliness of the approved reference screenshots without requiring pixel-perfect clone.

## 7. AI components

| Item | Detail |
|---|---|
| Purpose | AI summary (≤120 words), risks/gaps, one next best action + reason |
| Runtime path | **SPA → Capstone BFF `/v1/analysis/*` → Bedrock** (R-AI6, R23, ADR-13). No Bedrock SDK or AWS keys in the SPA. |
| Model | Claude Haiku 5.5 Global profile `global.anthropic.claude-haiku-5-5`, region `us-east-1` (Q14) |
| AWS auth | Access key + secret (or IAM role) on **BFF only** (NFR3) |
| Prompts | `capstone-bff/prompts/…` versioned in git (Q10: not logged per output) |
| Invocation | AWS SDK Converse (preferred); JSON-only output contract |
| Input | Lead + activities for this lead; deny-list gender/email/phone (Q13); BFF authoritative |
| Output contract | Same schemas as before (`AiSummary`, `Risks`, `NextAction` with `sourceRefs` / `actionId`) |
| Grounding | R-AI1, R-AI5, P6; **soft-drop** unlinked summary statements / risk items (normalize dotted keys e.g. `lead.lead_status` → `lead_status`); if none remain → "not enough data" / no risks |
| Word limit | Prompt asks ≤120; **validator hard-fails** if kept summary text exceeds 120 words — **no truncate** (avoids misleading UI). Section → `{ status: "unavailable" }` |
| Next action | Exactly one Q4 `actionId`; reason must have ≥1 grounded `sourceRef`. Unknown `actionId` or unlinked reason → **hard fail** / unavailable. Model `enoughData: false` → UI "not enough data" |
| Failure | ≤2 retries → `unavailable` (generic user message; details in BFF log); section isolation (R21). When `enableAnalysisAi` is true, SPA **must not** substitute local rule mocks for failed AI sections |
| Offline / demo | `enableAnalysisAi: false` may use local grounded services (T17–T19) — not presented as live Bedrock output |
| Cache | Browser `AnalysisCacheService` (NFR1/NFR2); do not cache entries that include AI `unavailable` |
| Local first | `ng serve` + BFF `:3000`; then host BFF and set `bffBaseUrl` (Q18) |

## 8. Error handling and edge cases

| Scenario | Expected behaviour | Requirement |
|---|---|---|
| Missing / empty data | Named missing fields; **"No activity yet"** on Lead Details and Analysis; **"Not enough data for an AI summary."**; **"Not enough data for a next best action."** | R8.AC2, R12, R15, R16.AC3, R18.AC2 |
| Invalid input | Sign-in shows **"User name is required"** / **"Password is required"**; reject unknown `actionId` in decisions | R1.AC2, R18 |
| Dependency unavailable / timeout | Clear message; no fabricated leads or activities; other analysis sections still load | R2, R7, R8.AC3, R14.AC2, R21 |
| PlayClay `statusCode` ≠ 1000 | Show `statusDescription` in UI (Q5, §5.3) | R2, R7, R8 |
| SPA↔BFF CORS / cookie blocked | User-visible message; check `CORS_ORIGINS` + `SameSite` | R5, R8, R23 |
| Permission denied | Missing/invalid BFF session cookie → sign-in | R3 |
| Duplicate / concurrent updates | Last successful cache write wins; `generated_at` and `lead_updated_marker` updated atomically | NFR2 |
| AI unlinked statement / risk | Soft-dropped by BFF validator; remaining grounded items shown | R16.AC2, R-AI5 |
| AI summary > 120 words (after grounding) | Hard reject → section unavailable (no truncate) | R16, P16 |
| AI next-action invalid `actionId` or unlinked reason | Hard reject → section unavailable | R18, P16 |
| Bedrock / validation hard fail | That AI section shows unavailable; Snapshot/Fit/Activity unchanged; no local-AI fake | R21, R-AI6 |
| Stalled engagement with no activity | Risks section does not over-claim stall beyond data (R17.AC3) | R17 |
| Record decision failure | Toast/banner if browser storage write fails (R19.AC3) | R19 |

## 9. Security and privacy

- **Authentication:** PlayClay `cognitoToken` lives **only on the Capstone BFF** (server session). Browser gets an **HttpOnly** session cookie—not readable by JS (NFR3, R23, US-14.AC3). **ADR-10 / Q15 in-memory token path is superseded.**
- **Passwords:** Never stored; used once on BFF→PlayClay login POST.
- **Personal data:** SPA receives lead/activity JSON from BFF; AI path strips gender/email/phone before Bedrock (Q13, NFR4). Approved environment = SPA + Capstone BFF + PlayClay staging + Bedrock.
- **AWS credentials:** Access key + secret only on BFF. No Cognito identity pool for Bedrock. IAM scoped to Haiku 5.5.
- **Threats:** XSS cannot read HttpOnly cookie contents via `document.cookie`; still harden SPA (sanitization, minimal third-party scripts). Protect BFF with CORS allow-list, session expiry, and rate limits as needed. No AWS keys in SPA or git.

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
| Unit | SPA rules + validators; BFF deny-list, session, PlayClay client mocks | R12–R15, R22, R23, R-AI | Angular + Node tests |
| Integration | SPA mocks BFF HTTP; BFF mocks PlayClay + Bedrock | R1–R8, R19, R23, R-AI6 | HttpTesting / nock |
| Contract | BFF ↔ `API_docs` fixtures; SPA ↔ §6.2.3 | NFR5, R23 | Fixtures |
| AI output | Golden validator; mock Bedrock | R16–R18 | Unit tests |
| UI / e2e | `ng serve` + local BFF | R10, R21, US-14 | e2e/ |
| Non-functional | Secret scan; no token/keys in SPA; HttpOnly cookie flags | NFR3, NFR4 | gitleaks, review |

**Test data:** Synthetic only (`testdata/generator/`, documented seed) per P19. No real PlayClay credentials in repo.

## 12. Decisions and alternatives

| ID | Decision | Alternatives considered | Reason |
|---|---|---|---|
| ADR-4 | **Angular 19** SPA for UI | — | Unchanged UI stack |
| ~~ADR-10~~ | *(Superseded by ADR-13)* In-memory PlayClay token in SPA | — | Token XSS risk; requirements v2.7 NFR3 |
| ADR-2 | Six independent section components + `AnalysisFacadeService` | Monolithic analysis page | R21, P5 |
| ADR-3 | Browser analysis cache + local decisions | Server DB for cache | NFR1; BFF stays without lead DB |
| ADR-5 | Refresh stale cache on analysis page open (15 min) | Background worker | — |
| ADR-6 | Duplicates: `is_duplicate` or same email+phone (Q3) | — | R17 |
| ADR-7 | Mockups with read-only omissions | Minimal UI | `design/UI/` |
| ADR-8 | Login password Base64 when `isEncrypted: true` | Plain password | `API_docs` |
| ADR-9 | Bedrock Claude Haiku 5.5 Global profile | Other models | Approved AWS env |
| ~~ADR-11~~ | *(Superseded)* Browser Bedrock via Cognito identity pool | — | — |
| ~~ADR-12~~ | *(Superseded by ADR-13)* AI-only BFF; PlayClay still from browser | — | requirements v2.6 interim |
| ADR-13 | **Full Capstone BFF:** SPA→BFF only; BFF proxies PlayClay + calls Bedrock; HttpOnly session; AWS keys on BFF | Browser PlayClay + AI-only BFF; Python BFF | requirements v2.7 R23, R-AI6, NFR3, US-14 |
| ~~ADR-1~~ | *(Historical)* | — | — |

**Principles note:** Update P11 (Bedrock path) and P13 (session) in `.cursor/rules/principles.mdc` to cite **ADR-13** / HttpOnly BFF session. Q15 (accept in-memory token) is **cancelled**.

## 13. Rollout and rollback

- **Feature flag:** Optional mock AI responses on BFF for UI-only demos without Bedrock.
- **Environments:** CI/CD deploys the **SPA only** to GitHub Pages (NFR9). The **Capstone BFF is not deployed by this pipeline** until a host is chosen (**Q18** open). Until then the supported path is local SPA (`:4200`) + local BFF (`:3000`); Pages builds may substitute `BFF_BASE_URL` later but have no reachable BFF by default. Cross-origin cookies (Pages → remote BFF) need HTTPS + correct `SameSite` (**Q19**).
- **Rollback:** Prior SPA build + prior BFF image/process. PlayClay unaffected.
- **Monitoring:** BFF `/health`; no tokens/keys in logs.

## 14. Risks and open questions

Resolved decisions are recorded in §5.1–§5.5, §12 ADRs, and the change log—not listed here.

| # | Item | Owner | Status |
|---|---|---|---|
| Q9 | Availability and accessibility NFRs (NFR6, NFR7) | PO / Tech lead | **Resolved 2026-12-22 (Q-B8):** NFR6 = page or clear error, 30s timeout, no production SLA; NFR7 = WCAG 2.2 AA on the four v1 pages |
| Q14 | Bedrock Haiku 5.5 + region + profile | Tech lead + sponsor | **Resolved** (`us-east-1`, Global Haiku 5.5) |
| Q15 | ~~Accept in-memory PlayClay token~~ | — | **Cancelled** — ADR-13 HttpOnly BFF session |
| Q16 | ~~Browser CORS to PlayClay~~ | — | **Superseded** — BFF calls PlayClay server-side; SPA CORS only to BFF |
| Q17 | ~~Cognito identity pool for Bedrock~~ | — | **Superseded** — AWS keys on BFF (ADR-13) |
| Q18 | Staging host for Capstone BFF | Tech lead | **Open — undecided.** No BFF CD in current pipeline; local BFF only (`localhost:3000`). See `docs/staging-hosting.md` |
| Q19 | Cross-site cookie (`SameSite`) for Pages → BFF | Tech lead | Open — blocked on Q18; may use reverse proxy same-site later |
| R1 | PlayClay API contract changes during build | Tech lead | Watch |

## 15. Approval — Gate G3
 
| Role | Name | Decision | Date |
|---|---|---|---|
| Tech lead | Sai Pabboju | Approved | 2026-12-22 |
| Security reviewer (if personal data or AI) | TBD | Pending | |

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
| 3.0 | 2026-12-20 | Capstone development team | **ADR-12:** Node Analysis AI BFF for Bedrock; supersede ADR-11; align with requirements v2.6 (R-AI6, US-14); §6.2.3 HTTP contract; local SPA+BFF first (Q18) |
| 3.1 | 2026-12-20 | Capstone development team | **ADR-13 full Capstone BFF** per requirements v2.7: SPA→BFF only; HttpOnly session; PlayClay + Bedrock on BFF; R23; supersede ADR-10/12; Q15/Q16/Q17 cancelled or superseded |
| 3.2 | 2026-12-21 | Capstone development team | §7 AI validator policy: soft-drop unlinked claims; hard-fail summary >120 words (no truncate); strict next-action grounding; no SPA local-mock fallback when AI enabled |
| 3.3 | 2026-12-21 | Capstone development team | §6.4.1 design tokens + `AppShellComponent`; Sign-in / Leads / Details / Analysis visual polish aligned with mockups (R9 omissions unchanged) |
| 3.4 | 2026-12-21 | Capstone development team | §6.4.1 brand palette (navy `#002D56` + orange `#E85D04`), sidebar+topbar shell, split Sign-in; reference screenshot cleanliness |
| 3.5 | 2026-12-21 | Capstone development team | §13/§14 Q18: BFF staging host undecided; CI/CD deploys SPA only; Bedrock via local BFF (IAM ops resolved); Status → Approved |
| 3.6 | 2026-12-22 | Capstone development team | Q-B2: §5.4 decision record drops `userName`; browser storage only, no database |
| 3.7 | 2026-12-22 | Capstone development team | Q-B3: Fit whole-value matching, unknown filled values = No match, Strong/Moderate/Weak bands |
| 3.8 | 2026-12-22 | Capstone development team | Q-B4: UTC calendar days for lead age, days as lead, stall, and activity windows |
| 3.9 | 2026-12-22 | Capstone development team | Q-B5: official empty-state and sign-in validation copy |
| 3.10 | 2026-12-22 | Capstone development team | Q-B6–Q-B8: Fit Missing label; NFR6/NFR7/NFR11; Q9 resolved; G3 tech-lead row filled |