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
| Principles | `.cursor/rules/principles.mdc` v0.9 |
| Requirements | `requirements.md` v2.7 |
| Design | `design.md` v3.1 (ADR-13 full Capstone BFF) |
| Owner | Capstone development team |
| Tech lead | Sai Pabboju |
| Status | Approved |
| Version | 3.0 |
| Last updated | 2026-12-20 |

## 0. Alignment with design and principles

**Architecture (ADR-13, P11–P14, R23):** **Angular 19 SPA** + **Node.js Capstone BFF**. Browser calls **only** the BFF (`bffBaseUrl`). BFF proxies **PlayClay** Login / Leads / Activity and calls **Amazon Bedrock Claude Haiku 5.5**. PlayClay `cognitoToken` in **BFF server session** + **HttpOnly** cookie (not in JS). AWS access key + secret on BFF only. Rule sections (Snapshot/Fit/Activity) stay in SPA; analysis cache + accept/dismiss in browser storage.

```
SPA → Capstone BFF → PlayClay
                  → Bedrock (3 AI sections)
```

**Resolved product defaults** (from `design.md` §5; do not re-open):

| Topic | Spec |
|---|---|
| Completeness (R12) | Five fields (§5.1) |
| ICP (R13) | R13 v1.0 → `icp-rules-v1.0.json` |
| Stall (R17) | **7** days |
| AI summary | **≤ 120** words |
| NFR1 / NFR2 | **p95 ≤ 3 s** warm cache; refresh **15** min |
| Duplicates (R17) | `is_duplicate` or same **email + phone** (§5.2) |
| Next actions (R18) | Four `actionId`s (§5.2) |
| API errors | Show **`statusDescription`** (§5.3) |
| Accept/dismiss (R19) | Five Q7 fields (§5.4) |
| AI input (R22) | All fields except gender, email, phone (§5.5); BFF enforces |
| Model/prompt logging | **Not** per AI output (Q10) |
| Similar converted leads | **Out of scope** (Q11) |
| Browser→PlayClay CORS | **Not required** (Q16 superseded); SPA CORS only to BFF |
| Bedrock model/region | Global Haiku 5.5, `us-east-1` (Q14 resolved) |

**Still open (`design.md` §14):** **Q18** (BFF staging host — **undecided; no BFF CD**), **Q19** (cross-site cookies Pages→BFF; blocked on Q18). **Q9** resolved 2026-12-22 (NFR6/NFR7). **R1** watch: PlayClay contract drift. Cancelled: Q15–Q17. Bedrock IAM for local BFF: **resolved** (ops).

**Principles DoD:** P6 grounded; P7 AI only three sections; P9 rep owns next step; P11/P13 BFF + HttpOnly; P16 validate; P19 no secrets in git.

**E0 stories:** **US-11** SPA/CI, **US-12** BFF clients, **US-13** security + e2e, **US-14** Capstone BFF. Product **US-01–US-10**.

**Migration note:** T1–T13 and T17–T19 / T22 shipped against the old SPA→PlayClay path. **T26–T30** implement ADR-13; T29/T30 cut the SPA over. Keep product UI behaviour; change the transport.

---

## 1. Task overview

| ID | Task | Story | Requirements | Depends on | Status | Branch / PR |
|---|---|---|---|---|---|---|
| T1 | Angular 19 app scaffold | US-11 | NFR9 (partial) | — | Done | `feature/T1-scaffold` |
| T2 | PlayClay-shaped clients + error mapper *(pre-BFF; cut over in T29)* | US-12 | NFR5 | T1 | Done | `feature/T2-playclay-services` |
| T3 | AuthService + interceptor *(pre-BFF memory token; cut over in T29)* | US-02 | NFR3, R3 | T2 | Done | `feature/T3-auth-service` |
| T4 | Sign-in / sign-out UI | US-01, US-02 | R1, R2, R4 | T3 | Done | `feature/T4-sign-in` |
| T5 | `authGuard` + 401 → sign-in | US-02 | R3 | T4 | Done | `feature/T5-auth-guard` |
| T6–T13 | Leads / details / analysis rules UI | US-03–US-07 | R5–R15 | T5… | Done | (as before) |
| T14 | `AnalysisCacheService` + `AnalysisFacadeService` | US-07 | R20, NFR1, P10 | T10 | Done | `feature/T14-analysis-cache` |
| T17–T19 | AI sections (grounded mock / rules) | US-08, US-09 | R16–R19 | T10 | Done (mock; Bedrock in T30) | (as before) |
| T20 | Per-section load isolation | US-10 | R21, P5 | T11–T19 | Done | `feature/T20-section-isolation` |
| T21 | Stale analysis refresh (15 min) | US-07 | NFR2, P17 | T14, T11–T19 | Done | `feature/T21-cache-refresh` |
| T22 | CI/CD SPA → GitHub Pages | US-11 | NFR9, P14 | T1 | Done | `feature/T22-cicd` |
| T23 | Security gates + synthetic data | US-13 | NFR3, NFR4, P19 | T27, T15 | Done | `feature/T23-security-gates` |
| T24 | E2E smoke (SPA + local BFF) | US-13 | R1–R11, R21, R23 | T20, T29, T22 | Done | `feature/T24-e2e` |
| T25 | NFR1 perf check (cached analysis) | US-07 | NFR1, P17 | T20, T22 | Done | `feature/T25-nfr1-perf` |
| **T26** | **Capstone BFF scaffold** (Node/TS, health, CORS, `.env.example`) | US-14 | R23, NFR3, US-14 | — | Done | `feature/T26-bff-scaffold` |
| **T27** | **BFF auth** — PlayClay login proxy + HttpOnly session | US-01, US-02, US-14 | R1–R4, R23, NFR3 | T26 | Done | `feature/T27-bff-auth` |
| **T28** | **BFF leads + activity proxy** | US-12, US-14 | R5–R8, R14, R23, NFR5 | T27 | Done | `feature/T28-bff-playclay-proxy` |
| **T29** | **SPA cutover** — all HTTP to BFF (`withCredentials`, `bffBaseUrl`) | US-12, US-14 | R23, NFR3, P13 | T28, T5 | Done | `feature/T29-spa-bff-cutover` |
| **T15** | **BFF Bedrock client** + deny-list; SPA `AnalysisAiClient` stub | US-08, US-09, US-14 | R22, R-AI6, NFR4, P8, P11 | T26, T14 | Done | `feature/T15-bff-bedrock` |
| **T16** | **BFF prompts + `AiOutputValidator`** | US-08, US-09 | R-AI1–R-AI5, P6, P16 | T15 | Done | `feature/T16-ai-validator` |
| **T30** | **Wire AI sections** to BFF `/v1/analysis/*` (replace mocks) | US-08, US-09 | R16–R18, R-AI6 | T16, T29, T17–T19 | Done | `feature/T30-ai-bff-wire` |
| **T31** | **UI polish** — design tokens, AppShell, mockup parity | US-01, US-03–US-07, US-10 | R1, R5–R10, R9, R20 | T4, T6–T13, T30 | Done | `feature/T31-ui-polish` |

Status values: `Not started` · `In progress` · `In review` · `Done` · `Blocked`

**Recommended next order:** All product tasks T1–T31 Done. Remaining: G3 design approval; **Q18** BFF staging host (then Q19 + BFF CD). SPA CD to Pages is in place; BFF stays local until Q18.

**Traceability:** `requirements.md` §9. Every PR cites a **US-xx** (including **US-14** for BFF work).

---

## 2. Standard definition of done (all tasks)

- [ ] Code follows `.cursor/rules/principles.mdc` **v0.10** and `design.md` **v3.5**
- [ ] Tests for every acceptance criterion listed in the task; all pass locally and in CI
- [ ] Lint and project quality gates pass
- [ ] No secrets, real PlayClay credentials, AWS keys, or real lead PII in git (P19, NFR3)
- [ ] PlayClay `cognitoToken` **never** in Angular memory or browser storage; HttpOnly cookie only after T29 (ADR-13 / P13)
- [ ] SPA does not call PlayClay or Bedrock hosts directly after T29 (R23)
- [ ] PR references task ID, **story (`US-xx`)**, and requirement IDs; label `ai-assisted` if applicable
- [ ] PR records AI tool, model, and human edits (P24)
- [ ] Peer review approved (G4)
- [ ] If behaviour changed, update spec + `requirements.md` §9 before merge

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

**Objective:** Runnable Angular 19 standalone SPA with test/lint scripts. Env placeholder: `bffBaseUrl` (ADR-13). *(Done historically; new work uses T26+ for BFF.)*

**Files likely touched:** `playclay-app/` scaffold; `src/environments/`; README.

**Implementation notes:**
- Routes: `/sign-in`, `/leads`, `/leads/:id`, `/leads/:id/analysis`.
- SPA talks to Capstone BFF only after T29 (not direct PlayClay).

**Tests to add:**
- [x] `ng test` passes (smoke)
- [x] Angular builds and serves default route

**Definition of done:** §2 Standard definition of done.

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
- [ ] Lead age uses UTC calendar days (Q-B4)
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

**Objective:** Versioned ICP scoring from approved R13 table; whole-value match; unknown filled values → No match; bands Strong / Moderate / Weak fit; company size / country → "Not available" (R13.AC3).

**Tests to add:**
- [ ] R13.AC1, R13.AC2, R13.AC3, R13.AC4, R13.AC5, R13.AC6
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

**Objective:** Timeline + cumulative 30/60/90-day channel trends in UTC calendar days; "No activity yet" when empty (P3).

**Tests to add:**
- [ ] R14.AC1, R14.AC2, R14.AC3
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
- [x] R20.AC1, R20.AC2
- [x] Warm cache returns immediately
- [x] Cache blob has no `modelId` / `promptVersion` fields

**Definition of done:** §2 Standard definition of done.

---

### T15 — BFF Bedrock client + deny-list; SPA AnalysisAiClient
| Field | Value |
|---|---|
| Story | US-08, US-09, US-14 |
| Requirements | R22, R-AI6, NFR4, P8, P11 |
| Depends on | T26, T14 |
| Design reference | `design.md` §5.5, §6.2.3, §7, §9; ADR-9, ADR-13 |
| Estimated size | M |
| Branch | `feature/T15-bff-bedrock` |

**Objective:** On **Capstone BFF**: AWS SDK Converse to **`global.anthropic.claude-haiku-5-5`** using env `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` / `AWS_REGION` (never in SPA). Deny-list strip gender/email/phone before invoke. On **SPA**: `AnalysisAiClient` targeting `POST /v1/analysis/*` (can stub until T30).

**Blocked / open:** Need real AWS keys in local `.env` for live Bedrock; otherwise mock Bedrock in BFF tests. Q14 model/region resolved.

**Tests to add:**
- [x] R22.AC1–4 (BFF deny-list)
- [x] Deny-list strips nested gender/email/phone
- [x] 0 AWS keys in `playclay-app` bundle (NFR3)
- [x] BFF can invoke or mock Bedrock Converse

**Definition of done:** §2 Standard definition of done.

---

### T16 — BFF prompts + AiOutputValidator
| Field | Value |
|---|---|
| Story | US-08, US-09 |
| Requirements | R-AI1, R-AI2, R-AI5, P6, P16 |
| Depends on | T15 |
| Design reference | `design.md` §7; `next-actions.json` |
| Estimated size | M |
| Branch | `feature/T16-ai-validator` |

**Objective:** Versioned prompts under `capstone-bff/prompts/*/v1.0.0/`; BFF validator enforces grounding, **≤120** words, `actionId` ∈ Q4 four IDs.

**Tests to add:**
- [x] Rejects unlinked statements
- [x] Rejects summary word count &gt; 120
- [x] Rejects unknown `actionId`
- [x] Accepts each of the four Q4 action IDs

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

**Objective:** Grounded summary ≤120 words; validate; cache; "not enough data" when applicable (P3). **Shipped with grounded mock** — live Bedrock via BFF in **T30**.

**Tests to add:**
- [x] R16.AC1, R16.AC2, R16.AC3 (mocked / grounded path)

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
- [ ] Stall threshold = 7 UTC calendar days from `analysis-defaults.json` (Q-B4)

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

**Objective:** One suggestion from Q4 list; accept/dismiss stores **exactly** `{ leadId, decision, suggestedActionId, decidedAt }` (§5.4); overwrite per lead; not sent to PlayClay (R9).

**Tests to add:**
- [ ] R18.AC1, R18.AC2
- [ ] R19.AC1, R19.AC2, R19.AC3
- [ ] Stored JSON includes all four Q7 fields only (no `userName`, reason, or model version)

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
- [x] R21.AC1, R21.AC2
- [x] R4.AC1 (sign-out from analysis)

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
- [x] Stale cache triggers refresh (facade + `isFresh` age/marker)
- [x] Fresh cache skips Bedrock on hot path

**Definition of done:** §2 Standard definition of done.

---

### T22 — CI/CD static deploy to staging
| Field | Value |
|---|---|
| Story | US-11 |
| Requirements | NFR9, P14; US-11.AC1 |
| Depends on | T1 |
| Design reference | `design.md` §13 |
| Estimated size | M |
| Branch | `feature/T22-cicd` |

**Objective:** GitHub Actions: build, test, deploy **static** SPA to GitHub Pages (staging only). SPA env uses `bffBaseUrl` (not Cognito pool id). BFF deploy is separate (Q18)—document in `docs/staging-hosting.md`.

**Implementation:** `.github/workflows/ci-cd.yml` → GitHub Pages. **SPA CD only.** BFF is **not** deployed by this workflow while **Q18** remains open (`docs/staging-hosting.md`).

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
| Depends on | T27, T15 |
| Design reference | `design.md` §9, §11; §5.5 |
| Estimated size | S |
| Branch | `feature/T23-security-gates` |

**Objective:** Secret scan (SPA + BFF); `.env` gitignored; deny-list unit proof; no tokens/AWS keys in git; HttpOnly cookie flags documented.

**Tests to add:**
- [x] Secret scan passes (`scripts/security-scan.mjs` + CI job)
- [x] BFF deny-list never emits gender/email/phone (vitest)
- [x] SPA bundle has no `AWS_` / `cognitoToken` literals (scan + staging env)
- [x] Documented synthetic seed (`testdata/README.md`)

**Definition of done:** §2 Standard definition of done.

---

### T24 — E2E smoke
| Field | Value |
|---|---|
| Story | US-13 |
| Requirements | Smoke: R1→R11, R21, R23; US-13.AC2 |
| Depends on | T20, T29, T22 |
| Design reference | `design.md` §6.3, §11 |
| Estimated size | M |
| Branch | `feature/T24-e2e` |

**Objective:** Playwright/Cypress against `ng serve` + **local Capstone BFF**: sign-in → list → details → analysis. Assert browser does not call PlayClay hostnames (R23).

**Tests to add:**
- [x] Happy-path smoke with BFF routes mocked (Playwright)
- [x] Sign-in failure shows API/generic error (R2)
- [x] Network: no requests to PlayClay / Bedrock hosts from browser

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

**Objective:** Warm browser cache; BFF/Bedrock mocked; **p95 ≤ 3 seconds** interactive load for analysis page.

**Tests to add:**
- [x] Scripted run with warm cache + mocked BFF (`scripts/nfr1-perf.mjs`)
- [x] Results in `docs/perf/nfr1-baseline.md`

**Definition of done:** §2 Standard definition of done.

---

### T26 — Capstone BFF scaffold
| Field | Value |
|---|---|
| Story | US-14 |
| Requirements | R23 (partial), NFR3, US-14 |
| Depends on | — |
| Design reference | `design.md` §3 layout, §6.2.3, ADR-13 |
| Estimated size | M |
| Branch | `feature/T26-bff-scaffold` |

**Objective:** Create `capstone-bff/` Node + TypeScript (Express or Fastify): `GET /health`, CORS for `http://localhost:4200`, `cookie-parser` / session stub, `.env.example` (`AWS_*`, PlayClay URLs, `SESSION_SECRET`, `PORT`, `CORS_ORIGINS`), README run instructions. No real secrets committed.

**Tests to add:**
- [x] `/health` returns 200
- [x] `.env` / `.env.example` gitignore verified
- [x] Package builds / starts locally

**Definition of done:** §2 Standard definition of done.

---

### T27 — BFF auth (PlayClay login + HttpOnly session)
| Field | Value |
|---|---|
| Story | US-01, US-02, US-14 |
| Requirements | R1–R4, R23, NFR3; US-14.AC3 |
| Depends on | T26 |
| Design reference | `design.md` §6.2.1, §6.2.3, §9; ADR-8, ADR-13 |
| Estimated size | M |
| Branch | `feature/T27-bff-auth` |

**Objective:** `POST /v1/auth/login` → PlayClay Login; store `cognitoToken` + `organizationId` in **server session**; set **HttpOnly** cookie; response JSON **without** token. `POST /v1/auth/logout`, `GET /v1/auth/session`. Map `statusDescription` on failure (R2).

**Tests to add:**
- [x] R1.AC1 / R2.AC1 against mocked PlayClay
- [x] Login response body has no `cognitoToken`
- [x] Cookie is HttpOnly
- [x] Logout clears session

**Definition of done:** §2 Standard definition of done.

---

### T28 — BFF leads + activity proxy
| Field | Value |
|---|---|
| Story | US-12, US-14 |
| Requirements | R5–R8, R14, R23, NFR5; US-12.AC1 |
| Depends on | T27 |
| Design reference | `design.md` §6.2.1, §6.2.3–6.2.4 |
| Estimated size | M |
| Branch | `feature/T28-bff-playclay-proxy` |

**Objective:** Session-required `GET /v1/leads`, `/v1/leads/:id`, `/v1/activity` → PlayClay with `authorization` from session + `orgId`. Forward envelopes; 401 if no session.

**Tests to add:**
- [x] List/detail/activity success with mocked PlayClay
- [x] Unauthenticated → 401
- [x] Non-1000 → error with `statusDescription`

**Definition of done:** §2 Standard definition of done.

---

### T29 — SPA cutover to Capstone BFF
| Field | Value |
|---|---|
| Story | US-12, US-14 |
| Requirements | R23, NFR3, P12, P13; US-14.AC1, US-14.AC3 |
| Depends on | T28, T5 |
| Design reference | `design.md` §3–4, §6.2.3–6.2.4, ADR-13 |
| Estimated size | L |
| Branch | `feature/T29-spa-bff-cutover` |

**Objective:** Point SPA at `environment.bffBaseUrl`; all auth/leads/activity via BFF with `withCredentials: true`. Remove in-memory PlayClay token and direct PlayClay base URLs from SPA. Sign-in/out/guard work against BFF cookie session.

**Tests to add:**
- [x] R23.AC1–3 (mocked BFF)
- [x] No `cognitoToken` in SPA services after login
- [x] Existing leads/details UI still works against BFF mocks

**Definition of done:** §2 Standard definition of done.

---

### T30 — Wire AI sections to BFF Bedrock
| Field | Value |
|---|---|
| Story | US-08, US-09 |
| Requirements | R16–R18, R-AI6, R21 |
| Depends on | T16, T29, T17–T19 |
| Design reference | `design.md` §6.2.3, §7 |
| Estimated size | M |
| Branch | `feature/T30-ai-bff-wire` |

**Objective:** Replace grounded mocks in AI summary / risks / next-action with `AnalysisAiClient` → BFF `/v1/analysis/*`. Keep per-section failure isolation. Optional: BFF re-fetches lead/activity from session if body omitted.

**Tests to add:**
- [x] R16–R18 with mocked BFF responses
- [x] BFF unavailable → that section fails; Snapshot/Fit/Activity still show (US-14.AC2)
- [x] R-AI6: no Bedrock calls from SPA

**Definition of done:** §2 Standard definition of done.

### T31 — UI polish (design tokens + AppShell + mockup parity)

| Field | Value |
|---|---|
| Story | US-01, US-03–US-07, US-10 |
| Requirements | R1, R5–R10, R9, R20 |
| Depends on | T4, T6–T13, T30 |
| Estimated size | M |
| Branch | `feature/T31-ui-polish` |

**Objective:** Shared `--pc-*` design tokens and `AppShellComponent`; polish Sign-in, Leads, Lead Details, and Lead Analysis for mockup parity while keeping R9 omissions. Specs: `design.md` §6.4.1, `requirements.md` §2.1.

**Tests to add / keep:**
- [x] Existing Leads / Details / Analysis / Sign-in unit tests still pass (R5–R10, R7 empty copy)
- [x] No Create/Upload/Edit/Convert controls introduced (R9)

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
Principles / design: principles.mdc v0.10 · design.md v3.3 · Story: US-xx (required)
```

## 5. Progress log
| Date | Task | Note (blockers, spec changes, decisions) |
|---|---|---|
| 2026-12-17 | — | Initial task breakdown through v2.2 (SPA-only / Cognito Bedrock era) |
| 2026-12-17 | T1–T5 | SPA scaffold, PlayClay clients, memory AuthService, sign-in, guard |
| 2026-12-17+ | T6–T13, T17–T19, T22 | Leads/details/analysis rules + AI mocks; Pages CI |
| 2026-12-20 | — | **v3.0:** Full Capstone BFF (requirements v2.7, design v3.1, principles v0.9). Added T26–T30; rewrote T15–T16; T29 cutover; T30 Bedrock wire |
| 2026-12-20 | T26–T29 | Capstone BFF scaffold + auth (HttpOnly) + leads/activity proxy; SPA cutover to `bffBaseUrl` / `withCredentials` (no SPA cognitoToken) |
| 2026-12-20 | T14 | AnalysisCacheService + AnalysisFacadeService; analysis page uses cache metadata (R20) |
| 2026-12-20 | T15 | BFF deny-list + Bedrock Converse client; SPA `AnalysisAiClient` stub → `/v1/analysis/*` |
| 2026-12-20 | T16, T30 | Versioned prompts + AiOutputValidator; SPA wires AI sections to BFF Bedrock |
| 2026-12-21 | T16/T30 align | Validator: soft-drop unlinked; hard-fail >120 words; strict next-action; no SPA local-AI fallback; specs design v3.2 / requirements v2.8 / P16 |
| 2026-12-21 | T31 | UI polish: tokens + AppShell + Sign-in/Leads/Details/Analysis; design v3.3 / requirements v2.9 |
| 2026-12-21 | T31 | Brand pass: navy+orange palette, sidebar shell, split Sign-in; design v3.4 |
| 2026-12-21 | T20–T25 | Closed remaining tasks: R21 isolation tests; NFR2 stale refresh tests; T23 scan+synthetic seed; Playwright e2e; NFR1 p95 baseline |
| 2026-12-21 | — | Spec align: Q18 BFF host undecided / no BFF CD; Bedrock ops fixed; ready for main push after review |

## 6. Change log
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0–2.2 | 2026-12-17 | Capstone development team | SPA-only task board (see prior entries) |
| 3.0 | 2026-12-20 | Capstone development team | Align to full Capstone BFF: §0 ADR-13; DoD HttpOnly/R23; T26–T30; T15/T16 on BFF; T23/T24 updated; next-order T26→T30 |
| 3.1 | 2026-12-21 | Capstone development team | T31 UI polish (tokens, AppShell, mockup parity); DoD → design v3.3 |
| 3.2 | 2026-12-21 | Capstone development team | T20–T25 Done; CI adds security + BFF + e2e jobs; synthetic `testdata/` |
| 3.3 | 2026-12-21 | Capstone development team | Spec Status → Approved; Q18 documented; ready for PR to main |
