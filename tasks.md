# Tasks — PlayClay Lead screens (Sign-in, Leads, Lead Details, Lead Analysis)

<!--
SDD · Owner: Developer · Gate G4 (peer review on each task's PR)
Purpose: break the approved design into small, ordered tasks an agent can implement one at a time.
Rules:
  - Only start after design.md is approved (G3).
  - One task = one agent session = one branch = one PR. Aim for <= 1 day of work.
  - Every task names its requirement IDs and the tests that prove it.
  - Tests are written from acceptance criteria in requirements.md, not from the implementation.
  - If a task reveals a spec gap: stop, update the spec, get it re-approved, then continue.
-->

| Field | Value |
|---|---|
| Spec ID | `SPEC-playclay-lead-screens` |
| Intent | `intent.md` (Approved) |
| Principles | `.cursor/rules/principles.mdc` v0.8 (Approved) |
| Requirements | `requirements.md` v2.4 (Approved) |
| Design | `design.md` v2.10 (Draft — confirm G3 before starting T1) |
| Owner | Capstone development team |
| Tech lead | Sai Pabboju |
| Status | Draft |
| Version | 2.2 |
| Last updated | 2026-12-17 |

## 0. Alignment with design and principles

**Architecture (ADR-4, ADR-10, P11–P14):** Single **Angular 19** SPA; **no BFF**. PlayClay Login / Leads / Activity via browser `HttpClient`. PlayClay `cognitoToken` in **memory only** (P13, NFR3). AI via **Amazon Bedrock Claude Haiku 5.5** (`BedrockLlmService`, Cognito identity pool — ADR-9, ADR-11). Analysis cache + accept/dismiss in **browser storage**.

**Resolved product defaults** (implement from `design.md` §5; do not re-open):

| Topic | Spec |
|---|---|
| Completeness (R12) | Five fields: Email, Enquiry Source, Rating, Company Name, Status (§5.1) |
| ICP (R13) | `requirements.md` R13 v1.0 → `icp-rules-v1.0.json` |
| Stall (R17) | **7** days |
| AI summary | **≤ 120** words |
| NFR1 / NFR2 | **p95 ≤ 3 s** warm cache; refresh **15** min |
| Duplicates (R17) | `is_duplicate` or same normalised **email + phone** (§5.2) |
| Next actions (R18) | Four `actionId`s (§5.2) |
| API errors (R2, R7, R8) | Show PlayClay **`statusDescription`** (§5.3) |
| Accept/dismiss (R19) | `leadId`, `decision`, `suggestedActionId`, `decidedAt`, `userName` (§5.4) |
| AI input (R22) | All lead/activity fields **except** gender, email, phone (§5.5) |
| Model/prompt logging | **Not** per AI output (Q10) |
| Similar converted leads | **Out of scope** (Q11) |
| CORS | Enabled for Login + Leads + Activity (Q16) |

**Still open (`design.md` §14)** — do not invent answers in code; escalate if blocked: **Q9** (NFR6/NFR7), **Q14** (lock Bedrock region/profile), **Q15** (ADR-10 G3), **Q17** (Cognito pool/IAM). **R1** watch: PlayClay contract drift.

**Principles DoD reminders:** P6 grounded or silent; P7 AI only in three sections; P9 rep owns next step; P16 validate before display; P19 synthetic data only.

**E0 enabler stories** (gatekeepers require a `US-xx` on every PR): **US-11** scaffold/CI, **US-12** PlayClay clients, **US-13** security gates + e2e smoke. Product journey remains **US-01–US-10** (E1–E4). See `requirements.md` §3 / §3.1.

---

## 1. Task overview

| ID | Task | Story | Requirements | Depends on | Status | Branch / PR |
|---|---|---|---|---|---|---|
| T1 | Angular 19 app scaffold (routes, test/lint scripts) | US-11 | NFR9 (partial) | — | Done | `feature/T1-scaffold` |
| T2 | PlayClay API services + `PlayClayErrorMapper` | US-12 | NFR5, R2/R7/R8 (errors) | T1 | Done | `feature/T2-playclay-services` |
| T3 | In-memory `AuthService` + PlayClay auth interceptor | US-02 | NFR3, R3 (partial), P13 | T2 | Done | `feature/T3-auth-service` |
| T4 | Sign-in / sign-out page (direct PlayClay login) | US-01, US-02 | R1, R2, R4 | T3 | Done | `feature/T4-sign-in` |
| T5 | `authGuard` + 401 → sign-in | US-02 | R3 | T4 | Done | `feature/T5-auth-guard` |
| T6 | Leads list — `LeadApiService` integration | US-03 | R5, R7 | T5 | Done | `feature/T6-leads-list` |
| T7 | Leads list UI + app shell / sign-out | US-03, US-04 | R4, R5, R6, R7, R9 | T6 | Done | `feature/T7-leads-ui` |
| T8 | Lead details data (`forkJoin` lead + activities) | US-05 | R8 | T5, T2 | Done | `feature/T8-lead-details-data` |
| T9 | Lead details UI + **Analyse lead** | US-05, US-06 | R8, R9, R10 | T7, T8 | Done | `feature/T9-lead-details-ui` |
| T10 | Analysis page shell + six section placeholders | US-07, US-10 | R10, R11, R21 (partial) | T9 | Done | `feature/T10-analysis-shell` |
| T11 | Snapshot section (rules, no LLM) | US-07 | R12, NFR10, P7 | T10 | Done | `feature/T11-snapshot` |
| T12 | Fit section + `icp-rules-v1.0` config | US-07 | R13, R20 (partial), NFR10 | T10 | Done | `feature/T12-fit` |
| T13 | Activity section (trends for analysis) | US-07 | R14, R15, NFR10 | T10, T2 | Done | `feature/T13-activity-section` |
| T14 | `AnalysisCacheService` + `AnalysisFacadeService` | US-07 | R20, NFR1 (partial), P10 | T10 | Not started | `feature/T14-analysis-cache` |
| T15 | `ModelInputBuilder` + `BedrockLlmService` (Haiku 5.5) | US-08, US-09 | R22, NFR4, P8, P11 | T14 | Not started | `feature/T15-bedrock-client` |
| T16 | Prompts + `AiOutputValidator` | US-08, US-09 | R-AI1–R-AI5, P6, P16 | T15 | Not started | `feature/T16-ai-validator` |
| T17 | AI summary section | US-08 | R16 | T16, T14 | Done (grounded mock; Bedrock later) | `feature/T17-ai-summary` |
| T18 | Risks and gaps + `DuplicateCheckService` | US-08 | R17 | T16, T14, T2 | Done (grounded rules; Bedrock later) | `feature/T18-risks` |
| T19 | Next best action + accept/dismiss (browser storage) | US-09 | R18, R19, R22, NFR8, P9 | T16, T14 | Done (grounded rules; Bedrock later) | `feature/T19-next-action` |
| T20 | Per-section load + error isolation (UI) | US-10 | R4, R21, P5 | T11–T19 | Not started | `feature/T20-section-isolation` |
| T21 | Stale analysis refresh on page open (15 min) | US-07 | NFR2, P17 | T14, T11–T19 | Not started | `feature/T21-cache-refresh` |
| T22 | CI/CD static deploy to staging only | US-11 | NFR9, P14 | T1 | Done (GitHub Pages) | `feature/T22-cicd` |
| T23 | Security gates + synthetic test data | US-13 | NFR3, NFR4, P19 | T15 | Not started | `feature/T23-security-gates` |
| T24 | E2E smoke (sign-in → analysis) | US-13 | R1–R11, R21 (smoke) | T20, T22 | Not started | `feature/T24-e2e` |
| T25 | NFR1 perf check (cached analysis in browser) | US-07 | NFR1, P17 | T20, T22 | Not started | `feature/T25-nfr1-perf` |

Status values: `Not started` · `In progress` · `In review` · `Done` · `Blocked`

**Traceability:** Task → requirement mapping is in `requirements.md` §9; update **Tests** and **Status** as work lands. No tasks for Q11 stretch or per-output model/prompt logging (Q10). Every PR cites a **US-xx** (E0 enablers US-11–US-13 or product US-01–US-10).

---

## 2. Standard definition of done (all tasks)

- [ ] Code follows `.cursor/rules/principles.mdc` v0.8 and `design.md` v2.10
- [ ] Tests for every acceptance criterion listed in the task; all pass locally and in CI
- [ ] Lint and project quality gates pass
- [ ] No secrets, real PlayClay credentials, long-lived AWS keys, or real lead PII in code, tests, or fixtures (P19, NFR3)
- [ ] PlayClay token never written to persistent browser storage (ADR-10 / P13)
- [ ] PR references task ID, **story (`US-xx`)**, and requirement IDs; label `ai-assisted` if applicable
- [ ] PR records AI tool, model, and human edits (P24)
- [ ] Peer review approved (G4)
- [ ] If behaviour changed, update spec + `requirements.md` §9 traceability before merge

---

## 3. Task details

### T1 — Angular 19 app scaffold
| Field | Value |
|---|---|
| Story | US-11 |
| Requirements | NFR9 (partial); US-11.AC1 |
| Depends on | — |
| Design reference | `design.md` §3–4, §6.1; ADR-4 |
| Estimated size | M |
| Branch | `feature/T1-scaffold` |

**Objective:** Runnable **single** Angular 19 standalone project with test/lint scripts and environment placeholders (`bedrockRegion`, `cognitoIdentityPoolId` documented, not committed).

**Files likely touched:** `angular.json`, `src/app/` layout (`core/`, `features/`, `shared/`); `src/environments/`; README.

**Implementation notes:**
- Routes stub: `/sign-in`, `/leads`, `/leads/:id`, `/leads/:id/analysis`.
- No PlayClay or Bedrock calls yet.
- Document CORS origins for API owner (`localhost:4200` + staging URL) per §6.2.1.

**Tests to add:**
- [ ] `ng test` passes (smoke)
- [ ] Angular builds and serves default route

**Definition of done:** §2 Standard definition of done.

**Agent prompt:**
```
Implement task T1 only per tasks.md, .cursor/rules/principles.mdc, design.md.
Scaffold Angular 19 standalone SPA (no BFF). No secrets in repo.
```

---

### T2 — PlayClay API services + PlayClayErrorMapper
| Field | Value |
|---|---|
| Story | US-12 |
| Requirements | NFR5; US-12.AC1; underpins R5–R8, R14; error display R2/R7/R8 |
| Depends on | T1 |
| Design reference | `design.md` §4, §5.3, §6.2.1–6.2.3; `API_docs/` |
| Estimated size | M |
| Branch | `feature/T2-playclay-services` |

**Objective:** `HttpClient` services for Login, Leads, Activity; parse `statusCode` 1000 envelopes; query params `orgId`, `offset`, `limit`, `leadId`. **`PlayClayErrorMapper`** maps failures to UI string from **`statusDescription`** (§5.3).

**Tests to add:**
- [ ] Login success → `cognitoToken` + `organizationId`
- [ ] Leads list → `records` + `total`
- [ ] Lead detail → `limit=1` + `leadId`
- [ ] Non-1000 `statusCode` → typed error carrying `statusDescription`
- [ ] Only documented PlayClay base URLs (NFR5)

**Definition of done:** §2 Standard definition of done.

---

### T3 — In-memory AuthService + interceptor
| Field | Value |
|---|---|
| Story | US-02 |
| Requirements | NFR3, R3 (partial), P13 |
| Depends on | T2 |
| Design reference | `design.md` §4–5, §9; ADR-10 |
| Estimated size | S |
| Branch | `feature/T3-auth-service` |

**Objective:** `AuthService` holds `cognitoToken`, `organizationId`, `userName` in memory only; interceptor attaches PlayClay auth header; `logout()` clears memory (not `localStorage` / `sessionStorage` / IndexedDB for token).

**Tests to add:**
- [ ] Token not written to persistent browser storage on login
- [ ] Interceptor adds authorisation header when signed in
- [ ] Logout clears auth state

**Definition of done:** §2 Standard definition of done.

---

### T4 — Sign-in / sign-out page
| Field | Value |
|---|---|
| Story | US-01 |
| Requirements | R1, R2, R4 |
| Depends on | T3 |
| Design reference | `design.md` §5.3, §6.1; `API_docs` Login; ADR-8 |
| Estimated size | M |
| Branch | `feature/T4-sign-in` |

**Objective:** `SignInComponent` → PlayClay Login; on failure show API **`statusDescription`** when present (§5.3); success → `/leads`; Base64 password when `isEncrypted: true` (ADR-8).

**Tests to add:**
- [ ] R1.AC1, R1.AC2
- [ ] R2.AC1 (message = `statusDescription` when returned), R2.AC2
- [ ] R4.AC1, R4.AC2

**Definition of done:** §2 Standard definition of done.

---

### T5 — authGuard + PlayClay 401 handling
| Field | Value |
|---|---|
| Story | US-02 |
| Requirements | R3 |
| Depends on | T4 |
| Design reference | `design.md` §4 `authGuard`, §6.1 |
| Estimated size | S |
| Branch | `feature/T5-auth-guard` |

**Objective:** Guard blocks protected routes when unsigned-in; PlayClay **401** clears session → `/sign-in`.

**Tests to add:**
- [ ] R3.AC1, R3.AC2

**Definition of done:** §2 Standard definition of done.

---

### T6 — Leads list (PlayClay direct)
| Field | Value |
|---|---|
| Story | US-03 |
| Requirements | R5, R7 |
| Depends on | T5 |
| Design reference | `design.md` §6.2.2–6.2.3; Leads API doc |
| Estimated size | M |
| Branch | `feature/T6-leads-list` |

**Objective:** Load leads with `orgId`, paging; empty vs API error (`statusDescription`) distinguished.

**Tests to add:**
- [x] R5.AC1, R5.AC2
- [x] R7.AC1, R7.AC2

**Definition of done:** §2 Standard definition of done.

---

### T7 — Leads list UI
| Field | Value |
|---|---|
| Story | US-03, US-04 |
| Requirements | R5.AC3–4, R6, R9 (list), R4 |
| Depends on | T6 |
| Design reference | `design.md` §6.3.1, §6.4; `design/UI/LeadList (1).png` |
| Estimated size | M |
| Branch | `feature/T7-leads-ui` |

**Objective:** Mockup parity minus write controls (R9); name → details; client-side name/company filter; **AppShell** with sign-out (P2 flow).

**Tests to add:**
- [x] R5.AC3, R5.AC4
- [x] R6.AC1
- [x] R4.AC1 (sign-out from Leads)
- [x] R9.AC1 (no Create / Upload / row Actions)

**Definition of done:** §2 Standard definition of done.

---

### T8 — Lead details data layer
| Field | Value |
|---|---|
| Story | US-05 |
| Requirements | R8 (R8.AC1–3); R6.AC2 |
| Depends on | T5, T2 |
| Design reference | `design.md` §6.2.2–6.2.3 |
| Estimated size | M |
| Branch | `feature/T8-lead-details-data` |

**Objective:** `forkJoin` lead + activities; timeline error shows API `statusDescription` when available (R8.AC3).

**Tests to add:**
- [x] R8.AC1, R8.AC2, R8.AC3
- [x] R6.AC2

**Definition of done:** §2 Standard definition of done.

---

### T9 — Lead details UI + Analyse lead
| Field | Value |
|---|---|
| Story | US-05, US-06 |
| Requirements | R8.AC4, R9, R10 |
| Depends on | T7, T8 |
| Design reference | `design.md` §6.3.2, §6.4; `design/UI/LeadDetails (1).png` |
| Estimated size | M |
| Branch | `feature/T9-lead-details-ui` |

**Objective:** Read-only Lead Details; **Analyse lead** → `/leads/:id/analysis`; omit Edit / Convert / Log activity / New quote (R9, P14).

**Tests to add:**
- [x] R8.AC4
- [x] R9.AC1, R9.AC2
- [x] R10.AC3
- [x] R4.AC1 (sign-out from Details)

**Definition of done:** §2 Standard definition of done.

---

### T10 — Analysis page shell
| Field | Value |
|---|---|
| Story | US-07, US-10 |
| Requirements | R10, R11, R21 (partial) |
| Depends on | T9 |
| Design reference | `design.md` §3, §6.1 |
| Estimated size | M |
| Branch | `feature/T10-analysis-shell` |

**Objective:** Six section placeholders; show `generatedAt` / `icpRulesVersion` slots (R20); shell + sign-out.

**Tests to add:**
- [ ] R10.AC1, R10.AC2
- [ ] R11.AC1, R11.AC2

**Definition of done:** §2 Standard definition of done.

---

### T11 — Snapshot section
| Field | Value |
|---|---|
| Story | US-07 |
| Requirements | R12, NFR10, P7, P15 |
| Depends on | T10 |
| Design reference | `design.md` §4, §5.1; `completeness-fields.json` |
| Estimated size | M |
| Branch | `feature/T11-snapshot` |

**Objective:** Rule-based Snapshot; completeness over **Email, Enquiry Source, Rating, Company Name, Status** only; name missing fields (P3).

**Tests to add:**
- [ ] R12.AC1, R12.AC2, R12.AC3
- [ ] Completeness denominator uses exactly the five Q2 fields
- [ ] No LLM in snapshot path (NFR10)

**Definition of done:** §2 Standard definition of done.

---

### T12 — Fit section
| Field | Value |
|---|---|
| Story | US-07 |
| Requirements | R13, R20 (partial), NFR10 |
| Depends on | T10 |
| Design reference | `design.md` §5.1; `requirements.md` R13 ICP v1.0; `icp-rules-v1.0.json` |
| Estimated size | M |
| Branch | `feature/T12-fit` |

**Objective:** Versioned ICP scoring from approved R13 table; company size / country → "Not available" (R13.AC3).

**Tests to add:**
- [ ] R13.AC1, R13.AC2, R13.AC3
- [ ] Deterministic score for fixed fixture (example in requirements)

**Definition of done:** §2 Standard definition of done.

---

### T13 — Activity section (analysis)
| Field | Value |
|---|---|
| Story | US-07 |
| Requirements | R14, R15, NFR10 |
| Depends on | T10, T2 |
| Design reference | `design.md` §4 `ActivityAnalysisService` |
| Estimated size | M |
| Branch | `feature/T13-activity-section` |

**Objective:** Timeline + 30/60/90-day channel trends in code; "No activity yet" when empty (P3).

**Tests to add:**
- [ ] R14.AC1, R14.AC2
- [ ] R15.AC1, R15.AC2
- [ ] No LLM in activity analysis path (NFR10)

**Definition of done:** §2 Standard definition of done.

---

### T14 — AnalysisCacheService + AnalysisFacadeService
| Field | Value |
|---|---|
| Story | US-07 |
| Requirements | R20, NFR1 (partial), P10 |
| Depends on | T10 |
| Design reference | `design.md` §4–5, §3; ADR-3 |
| Estimated size | M |
| Branch | `feature/T14-analysis-cache` |

**Objective:** Browser cache per `leadId`; facade orchestrates sections. Metadata: **`generatedAt`**, **`icpRulesVersion`**, `leadUpdatedMarker` only—**no** model/prompt version (Q10).

**Implementation notes:**
- Invoked on analysis open and by T21.
- No Bedrock in this task.

**Tests to add:**
- [ ] R20.AC1, R20.AC2
- [ ] Warm cache returns immediately
- [ ] Cache blob has no `modelId` / `promptVersion` fields

**Definition of done:** §2 Standard definition of done.

---

### T15 — ModelInputBuilder + BedrockLlmService (Haiku 5.5)
| Field | Value |
|---|---|
| Story | US-08, US-09 |
| Requirements | R22, NFR4, P8, P11 |
| Depends on | T14 |
| Design reference | `design.md` §5.5, §7, §9; `ai-field-denylist.json`; ADR-9, ADR-11 |
| Estimated size | M |
| Branch | `feature/T15-bedrock-client` |

**Objective:** Temporary Cognito credentials → Bedrock Runtime **`global.anthropic.claude-haiku-5-5`** (override per Q14 when locked). `ModelInputBuilder`: **all** lead/activity fields for this lead **minus** gender/email/phone (and `mobile` if present).

**Blocked / open:** Staging needs identity pool + IAM (**Q17**); region/profile confirm (**Q14**). Local: mock Bedrock if pool unavailable.

**Tests to add:**
- [ ] R22.AC1–4
- [ ] Deny-list strips gender, email, phone (case-insensitive) from nested objects
- [ ] No long-lived AWS access keys in bundle (NFR3)

**Definition of done:** §2 Standard definition of done.

---

### T16 — Prompts + AiOutputValidator
| Field | Value |
|---|---|
| Story | US-08, US-09 |
| Requirements | R-AI1, R-AI2, R-AI5, P6, P16 |
| Depends on | T15 |
| Design reference | `design.md` §7; §5.2 `next-actions.json` |
| Estimated size | M |
| Branch | `feature/T16-ai-validator` |

**Objective:** Versioned prompts under `prompts/*/v1.0.0/`; validator enforces grounding, **≤120** words, `actionId` ∈ {`schedule_first_call`, `send_follow_up_email`, `qualify_gather_fields`, `mark_low_priority_nurture`}.

**Tests to add:**
- [ ] Rejects unlinked statements
- [ ] Rejects summary word count &gt; 120
- [ ] Rejects unknown `actionId`
- [ ] Accepts each of the four Q4 action IDs

**Definition of done:** §2 Standard definition of done.

---

### T17 — AI summary section
| Field | Value |
|---|---|
| Story | US-08 |
| Requirements | R16 |
| Depends on | T16, T14 |
| Design reference | `design.md` §4 `AiSummaryService`, §7 |
| Estimated size | M |
| Branch | `feature/T17-ai-summary` |

**Objective:** Grounded summary ≤120 words via Bedrock; validate; cache; "not enough data" when applicable (P3).

**Tests to add:**
- [ ] R16.AC1, R16.AC2, R16.AC3 (mocked `BedrockLlmService`)

**Definition of done:** §2 Standard definition of done.

---

### T18 — Risks and gaps + DuplicateCheckService
| Field | Value |
|---|---|
| Story | US-08 |
| Requirements | R17 |
| Depends on | T16, T14, T2 |
| Design reference | `design.md` §5.1–5.2, §4; ADR-6; `duplicate-rules.json` |
| Estimated size | M |
| Branch | `feature/T18-risks` |

**Objective:** Risks: missing data, no owner, **7-day** stall, possible duplicates. **`DuplicateCheckService`**: `is_duplicate` or same normalised email **and** phone on another org lead (paged list). Pass computed duplicate facts without putting raw email/phone into Bedrock when possible (§5.5).

**Tests to add:**
- [ ] R17.AC1, R17.AC2, R17.AC3
- [ ] R17.AC4, R17.AC5
- [ ] Stall threshold = 7 days from `analysis-defaults.json`

**Definition of done:** §2 Standard definition of done.

---

### T19 — Next best action + accept/dismiss
| Field | Value |
|---|---|
| Story | US-09 |
| Requirements | R18, R19, R-AI3, NFR8, P9 |
| Depends on | T16, T14 |
| Design reference | `design.md` §5.2, §5.4; `next-actions.json` |
| Estimated size | M |
| Branch | `feature/T19-next-action` |

**Objective:** One suggestion from Q4 list; accept/dismiss stores **exactly** `{ leadId, decision, suggestedActionId, decidedAt, userName }` (§5.4); overwrite per lead; not sent to PlayClay (R9).

**Tests to add:**
- [ ] R18.AC1, R18.AC2
- [ ] R19.AC1, R19.AC2, R19.AC3
- [ ] Stored JSON includes all five Q7 fields only (no reason/model version)

**Definition of done:** §2 Standard definition of done.

---

### T20 — Per-section load isolation (UI)
| Field | Value |
|---|---|
| Story | US-10 |
| Requirements | R4, R21, P5 |
| Depends on | T11–T19 |
| Design reference | `design.md` §6.1, ADR-2 |
| Estimated size | M |
| Branch | `feature/T20-section-isolation` |

**Objective:** Six independent section loads; one failure does not block others; sign-out on analysis.

**Tests to add:**
- [ ] R21.AC1, R21.AC2
- [ ] R4.AC1 (sign-out from analysis)

**Definition of done:** §2 Standard definition of done.

---

### T21 — Stale analysis refresh (15 min)
| Field | Value |
|---|---|
| Story | US-07 |
| Requirements | NFR2, P17 |
| Depends on | T14, T11–T19 |
| Design reference | `design.md` §5.1, §7; ADR-5 |
| Estimated size | M |
| Branch | `feature/T21-cache-refresh` |

**Objective:** On analysis open, if cache age &gt; **15 minutes** or `leadUpdatedMarker` changed, refetch and refresh (AI in background). No server worker.

**Tests to add:**
- [ ] Stale cache triggers refresh (mock clock)
- [ ] Fresh cache skips Bedrock on hot path

**Definition of done:** §2 Standard definition of done.

---

### T22 — CI/CD static deploy to staging
| Field | Value |
|---|---|
| Story | US-11 |
| Requirements | NFR9, P14; US-11.AC1 |
| Depends on | T1 |
| Design reference | `design.md` §13, §6.2.1 |
| Estimated size | M |
| Branch | `feature/T22-cicd` |

**Objective:** GitHub Actions: build, test, deploy **static** SPA to staging/training only; inject `cognitoIdentityPoolId` / `bedrockRegion` from secrets; record staging origin for CORS whitelist.

**Implementation:** `.github/workflows/ci-cd.yml` → **GitHub Pages** (staging only). Runbook: `docs/staging-hosting.md`.

**Tests to add:**
- [x] Pipeline fails if tests fail
- [x] Workflow documents staging-only promotion

**Definition of done:** §2 Standard definition of done.

---

### T23 — Security gates + synthetic data
| Field | Value |
|---|---|
| Story | US-13 |
| Requirements | NFR3, NFR4, P19; US-13.AC1 |
| Depends on | T15 |
| Design reference | `design.md` §9, §11; §5.5 |
| Estimated size | S |
| Branch | `feature/T23-security-gates` |

**Objective:** Secret scan; synthetic fixtures; unit proof deny-list; no tokens/passwords/AWS keys in git.

**Tests to add:**
- [ ] Secret scan passes
- [ ] `ModelInputBuilder` never emits gender/email/phone
- [ ] Documented seed; no real emails/phones in fixtures

**Definition of done:** §2 Standard definition of done.

---

### T24 — E2E smoke
| Field | Value |
|---|---|
| Story | US-13 |
| Requirements | Smoke: R1→R11, R21; US-13.AC2 |
| Depends on | T20, T22 |
| Design reference | `design.md` §6.3, §11 |
| Estimated size | M |
| Branch | `feature/T24-e2e` |

**Objective:** Playwright/Cypress: sign-in → list → details → analysis (independent sections). Prefer mocks if Q17/CORS not ready.

**Tests to add:**
- [ ] Happy-path smoke
- [ ] Sign-in failure shows API/generic error (R2)

**Definition of done:** §2 Standard definition of done.

---

### T25 — NFR1 perf check (cached analysis)
| Field | Value |
|---|---|
| Story | US-07 |
| Requirements | NFR1, P17 |
| Depends on | T20, T22 |
| Design reference | `design.md` §10; §5.1 |
| Estimated size | S |
| Branch | `feature/T25-nfr1-perf` |

**Objective:** Warm browser cache; Bedrock mocked; **p95 ≤ 3 seconds** interactive load for analysis page.

**Tests to add:**
- [ ] Scripted run with pre-seeded cache
- [ ] Results in `docs/perf/nfr1-baseline.md` or CI artifact

**Definition of done:** §2 Standard definition of done.

---

## 4. PR description template
```
## <Task ID>: <title>
Story: <US-xx> · Requirements: <R-IDs, NFR-xx>
What: <summary of the change>
Tests: <number added / updated, all passing>
AI assistance: <tool, model> drafted <what> from tasks.md#<Task ID>
Human changes: <what the developer changed or fixed>
Reviewer: <name>
Principles / design: principles.mdc v0.8 · design.md v2.10 · Story: US-xx (required)
```

## 5. Progress log
| Date | Task | Note (blockers, spec changes, decisions) |
|---|---|---|
| 2026-12-17 | — | Initial task breakdown v1.0 from approved intent, requirements v1.3, design v1.4, principles.mdc v0.3 |
| 2026-12-17 | — | v1.1: T14 orchestrator, T25 NFR1 load test, sign-out shell, in_progress contract; §9 traceability |
| 2026-12-17 | — | v2.0: Angular 19 SPA only; Bedrock Haiku 5.5 (T15); browser cache facade; T21 on-page stale refresh |
| 2026-12-17 | — | v2.1: Aligned to design.md v2.10 + principles.mdc v0.7; §0 alignment; Q2–Q13/Q16 defaults in T11–T19; open Q9/Q14/Q15/Q17 noted |
| 2026-12-17 | — | v2.2: E0 enablers US-11–US-13 on T1/T2/T22/T23/T24 (requirements v2.4) |
| 2026-12-17 | T1 | Scaffolded `playclay-app/` Angular 19; routes + env + config; build + unit tests green |
| 2026-12-17 | T2–T5 | PlayClay clients, error mapper, AuthService (memory), sign-in UI, authGuard + 401 |

## 6. Change log
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-17 | Capstone development team | 24 tasks T1–T24 mapped to US-01–US-10 and R1–R22 / NFRs |
| 1.1 | 2026-12-17 | Capstone development team | Gaps: AnalysisOrchestrator (T14), NFR1 load (T25), sign-out shell, in_progress; traceability §9 |
| 2.0 | 2026-12-17 | Capstone development team | Aligned with `design.md` v2.1: no BFF; `BedrockLlmService`; `AnalysisFacadeService`; requirements v1.5 |
| 2.1 | 2026-12-17 | Capstone development team | Full sync with `design.md` v2.10 and `principles.mdc` v0.7: §0 alignment table; T2 error mapper; T11–T19 product defaults; T15 Q14/Q17; T18 duplicates + 7-day stall; T19 Q7 audit; DoD token/P13 |
| 2.2 | 2026-12-17 | Capstone development team | E0 enabler stories US-11–US-13; all tasks have a US-xx for PRs |
