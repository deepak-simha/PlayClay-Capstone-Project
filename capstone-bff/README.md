# Capstone BFF

Node.js + TypeScript backend-for-frontend for the PlayClay Lead screens SPA (**ADR-13**, **US-14**, **R23**).

The Angular app talks **only** to this service. This BFF:

- Proxies PlayClay Login / Leads / Activity (server-side)
- Holds the PlayClay `cognitoToken` in an **HttpOnly** session cookie
- Calls Amazon Bedrock for the three AI analysis sections
- Keeps AWS keys in `.env` / host secrets — never in the SPA

## Local setup

```bash
cd capstone-bff
cp .env.example .env
# edit .env — set SESSION_SECRET; add AWS_* when testing Bedrock
npm install
npm run dev
```

Health check: [http://localhost:3000/health](http://localhost:3000/health)

SPA (`ng serve` on port 4200) should set `bffBaseUrl` to `http://localhost:3000` and use `withCredentials: true` (T29).

## HTTP surface (v1)

| Method | Path | Auth | Notes |
|---|---|---|---|
| `GET` | `/health` | — | Liveness |
| `POST` | `/v1/auth/login` | — | Body: `userName`, `password`, `isEncrypted?`. Sets HttpOnly `playclay.sid`. JSON **never** includes `cognitoToken`. |
| `POST` | `/v1/auth/logout` | session | Clears session + cookie |
| `GET` | `/v1/auth/session` | cookie | `{ authenticated, userName?, organizationId? }` |
| `GET` | `/v1/leads` | session | Proxies PlayClay list (`orgId` from session) |
| `GET` | `/v1/leads/:leadId` | session | Proxies single lead |
| `GET` | `/v1/activity?leadId=` | session | Proxies activities |
| `POST` | `/v1/analysis/preview-input` | session | Returns deny-listed model input |
| `POST` | `/v1/analysis/summary` | session | AI summary (Bedrock + validator) |
| `POST` | `/v1/analysis/risks` | session | AI risks/gaps (Bedrock + validator) |
| `POST` | `/v1/analysis/next-action` | session | AI next action (Bedrock + validator; Q4 actionIds) |
| `POST` | `/v1/analysis/_bedrock-ping` | session | Optional Bedrock reachability check (needs `AWS_*` in `.env`) |

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Start with hot reload (`tsx watch`) |
| `npm run build` | Compile to `dist/` |
| `npm start` | Run compiled server |
| `npm test` | Vitest unit tests |

## Security

- Do **not** commit `.env`
- Do **not** return `cognitoToken` in JSON responses
- Cookie flags: `httpOnly: true`; `secure` + `sameSite: none` in production (cross-site Pages → BFF)
