# Staging hosting (T22)

## Host

| Item | Value |
|---|---|
| Host | **GitHub Pages** (static SPA) |
| Scope | **Staging/training only** — not PlayClay production (NFR9, P14) |
| URL pattern | `https://<owner>.github.io/<repo>/` |

Example after first deploy: `https://YOUR_GITHUB_USER.github.io/PlayClay-Capstone-project/`

## CI/CD

Workflow: `.github/workflows/ci-cd.yml`

| Trigger | Action |
|---|---|
| Pull request | Install → unit tests → staging build |
| Push to `main` / `master` | Same + deploy to GitHub Pages |
| Manual | `workflow_dispatch` |

Optional GitHub **Actions secrets** (repo → Settings → Secrets):

| Secret | Purpose |
|---|---|
| `COGNITO_IDENTITY_POOL_ID` | Temporary Bedrock creds (ADR-11). Leave empty until Q17. |
| `BEDROCK_REGION` | Defaults to `us-east-1` if unset. |

Do **not** store IAM access keys / secrets for the SPA.

## CORS (Q16)

Tell the PlayClay API owner to allow this origin **exactly** (after you know the repo name):

```text
https://<owner>.github.io/<repo>
```

Also keep local: `http://localhost:4200`

## Enable Pages in GitHub

1. Push this project to a GitHub repository  
2. Repo → **Settings** → **Pages** → Source: **GitHub Actions**  
3. Merge/push to `main` (or run the workflow manually)  
4. Open the Pages URL from the workflow summary  

## SPA routing

The workflow copies `index.html` → `404.html` so Angular routes (`/leads`, `/leads/:id/analysis`) work on GitHub Pages.
