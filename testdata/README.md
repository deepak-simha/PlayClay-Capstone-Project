# Synthetic test data (T23 / P19)

All fixtures under `testdata/` are **synthetic**. They are not production PlayClay leads,
credentials, tokens, or AWS keys.

## Seed

| Field | Value |
|---|---|
| Generator | Hand-authored fixtures (fixed JSON) |
| Seed id | `playclay-capstone-synthetic-v1` |
| Created | 2026-12-21 |
| Rule | Names, emails, phones, and companies are invented for unit/e2e tests only |

## Files

| Path | Use |
|---|---|
| `leads/sam-draft.json` | Single synthetic lead + empty activities (analysis / detail tests) |
| `leads/list-page.json` | Small list envelope shaped like PlayClay Leads API |

Regenerate or extend fixtures only with invented values. Document any new seed id here.
