# PlayClay Lead screens (Angular 19)

Standalone SPA for sign-in → Leads → Lead Details → Lead Analysis.  
Specs: `../intent.md`, `../requirements.md`, `../design.md` v2.10, `../tasks.md` (T1+).

## Prerequisites

- Node.js 20+ (or 22/24) and npm
- CORS allow-list for `http://localhost:4200` **and** the GitHub Pages staging URL on PlayClay Login / Leads / Activity (Q16)
- Staging host: **GitHub Pages** via `.github/workflows/ci-cd.yml` (see `../docs/staging-hosting.md`)

## Quick start

```bash
cd playclay-app
npm install
npm start
```

Open [http://localhost:4200](http://localhost:4200) → redirects to `/sign-in`.

| Script | Purpose |
|--------|---------|
| `npm start` | Dev server (`ng serve`) |
| `npm test` | Unit tests (Karma/Jasmine) |
| `npm run build` | Production build |
| `npm run build -- --configuration=staging` | Staging build (env file replace) |

## Environment

| Key | Purpose |
|-----|---------|
| `bedrockRegion` | Bedrock Runtime region (AI — T15) |
| `cognitoIdentityPoolId` | Cognito identity pool for temporary Bedrock creds (ADR-11). **Empty in git**; set via CI for staging. |
| PlayClay URLs | From `API_docs/` — see `src/environments/environment.ts` |

Do **not** commit passwords, PlayClay tokens, or long-lived AWS keys (NFR3, P19).

## Project layout

```
src/app/
  core/           # Auth, interceptors, API services (T2–T5)
  features/
    sign-in/
    leads/
    lead-detail/
    lead-analysis/
  shared/
src/assets/config/  # ICP, completeness, next-actions, denylist, llm (design §5)
src/environments/
```

## Routes (design §6.1)

| Path | Component |
|------|-----------|
| `/sign-in` | Sign-in (stub until T4) |
| `/leads` | Leads list (stub until T6/T7) |
| `/leads/:id` | Lead details (stub until T8/T9) |
| `/leads/:id/analysis` | Lead Analysis (stub until T10+) |

## Task progress

- **T1 (US-11):** Scaffold — done
- **T2 (US-12):** PlayClay API services + `PlayClayErrorMapper` — done
- **T3 / T5 (US-02):** In-memory `AuthService`, interceptor, `authGuard`, 401 → sign-in — done
- **T4 (US-01):** Sign-in page (API `statusDescription` on failure) — done
- **Next: T6–T7** Leads list API integration + UI
