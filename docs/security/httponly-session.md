# HttpOnly session cookie (T23 / NFR3 / P13)

The Capstone BFF sets a session cookie after PlayClay login. The SPA never reads the PlayClay `cognitoToken`.

| Flag | Value | Why |
|---|---|---|
| `httpOnly` | `true` | Not readable from Angular / DevTools Application JS |
| `secure` | `true` when served over HTTPS | Cookie only on TLS in staging |
| `sameSite` | `lax` (or stricter if SPA+BFF share a site) | CSRF hardening for cross-site POSTs |
| Name | `playclay.sid` (see BFF session config) | Opaque session id only |

**Checks:** SPA bundle must not contain `cognitoToken` or `AWS_` secrets. BFF `.env` is gitignored.
