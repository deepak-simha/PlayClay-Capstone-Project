# Staging hosting notes (T22 / Q18)

| Piece | Status for current main push |
|---|---|
| **SPA CD** | Yes — GitHub Actions → GitHub Pages (`.github/workflows/ci-cd.yml`) |
| **BFF CD** | **No** — host not chosen (**Q18** open). BFF is not deployed by the pipeline |
| Capstone BFF (runtime) | Local only: `http://localhost:3000` with gitignored `.env` (PlayClay + AWS for Bedrock) |
| SPA local | `http://localhost:4200` → `bffBaseUrl: http://localhost:3000` |
| SPA Pages build | `environment.staging.ts` substitutes `${BFF_BASE_URL}` when secret exists; **without a hosted BFF, Pages alone cannot complete sign-in / leads / AI** |

## Decision needed (Q18)

Tech lead / sponsor must pick where the Capstone BFF runs in staging (e.g. container host, PaaS, campus VM). After that:

1. Deploy BFF with HTTPS and secrets store  
2. Set GitHub secret `BFF_BASE_URL`  
3. Resolve **Q19** (`SameSite` / proxy) for Pages → BFF cookies  

Until Q18 is closed, **demo and verification stay on local SPA + local BFF**. Bedrock is invoked only by that local BFF (AWS keys in `.env`); IAM for Bedrock is considered fixed for the team’s staging account.

See `design.md` §13–§14.
