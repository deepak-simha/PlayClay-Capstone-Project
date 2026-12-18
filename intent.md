# Intent: PlayClay Lead screens (Leads, Lead Details, Lead Analysis)

This document covers *why* and *what outcome*, not detailed testable
requirements. Those come later in `requirements.md` at G2.

| Field | Value |
|---|---|
| Product | A standalone capstone app, built and owned by this team, that reads PlayClay lead data through an API. PlayClay itself is not changed. |
| Feature | Sign-in plus three pages: Leads, Lead Details, Lead Analysis |
| Intent owner (BA) | Madhuri Yedida |
| Sponsor | PlayClay product owner, Abdul Khadar Md |
| Team Lead | Sai Pabboju |
| Status | Approved |

## 1. Problem

Lead fields, activities, emails, meetings and notes sit across different
tabs in PlayClay. Before every first call, a rep pieces a lead together
by hand.

- **Reps:** preparation takes time, and first contact is slower and
  less relevant.
- **Managers:** they can't see how well their team understands its leads.

## 2. Outcome

A rep signs in with their PlayClay account, picks a lead from the Leads
page, opens its Lead Details and selects **Analyse lead**. The Lead
Analysis page tells them who the lead is, how well they fit, what they
have done, what the risks are, and what to do next.

Every statement on the page is either computed from PlayClay data or
linked to the field or record it came from. Where data is missing, the
page says so rather than guessing.

## 3. Solution

This is a standalone application, not a change to PlayClay. The team
builds and owns its own app, in its own GitHub repository, that reads
lead data from PlayClay through an API. It does not touch PlayClay's UI
or database directly.

```
Sign in → Leads (list) → select a lead → Lead Details → [Analyse lead]
    → Lead Analysis (/leads/{id}/analysis)
```

### Data flow

```
Rep enters PlayClay credentials → App → Authentication Service → authorisation token
App → Lead Information API (with token) → lead data
App → Activities API (with token) → activity data
```

1. The rep signs in with their own PlayClay user name and password. The
   app passes these to the **Authentication Service** and receives an
   authorisation token. Credentials are not stored.
2. The app sends that token with each request to the **Lead Information
   API** to retrieve lead data, and to the **Activities API** to retrieve
   the lead's emails, calls, meetings and notes.
3. Lead and activity data are used to render all pages. The Lead
   Analysis page's rule-based and AI-written sections (section 7) are
   derived from it.

### Activity data

Activities (emails, calls, meetings, notes) come from PlayClay through
the **Activities API**, called with the same authorisation token.

### Tech stack

Angular.

## 4. Scope

  - We build our own web app with three pages (Leads, Lead Details, Lead Analysis) plus sign-in.
    PlayClay itself is not changed. "Analyse lead" sits on our Lead Details page.
  - Lead data comes from PlayClay. Each rep signs in with their own PlayClay account.
  - Activities (emails, calls, meetings, notes) come from PlayClay through the Activities API.
  - Stretch: similar converted leads (**out of v1/capstone — Q11 resolved**; see `requirements.md` §8).

## 5. Non-goals (v1)

  - No changes to the PlayClay application itself. Our app is separate.
  - No contacts, opportunities or cases.
  - No changing lead data. The app is read-only: no log activity, convert, edit or new quote.
  - No ranking leads against each other.
  - No auto-assigning leads to reps.
  - No drafting emails to leads.
  - No adding lead information from outside sources (web or third-party data).
  - No production deployment. Staging only.
  - No separate manager view.

## 6. Baseline requirements (R1–R12)

These are the capstone brief's baseline requirements, reworded only
where the delivery model changed. The intent behind each is unchanged.
`requirements.md` refines them into testable stories at G2.

| ID | Requirement |
|---|---|
| R1 | Selecting "Analyse lead" on the Lead Details page opens `/leads/{id}/analysis` for that lead, with all six sections. |
| R2 | Fit and activity are computed from lead data using versioned rules, not AI. |
| R3 | A lead with no activity shows "No activity yet"; data completeness is shown below 100% when fields are missing. |
| R4 | No lead personal data is sent to services outside the approved environment. |
| R5 | The AI summary states only facts present in the lead's data and links each statement to its source. |
| R6 | The rep can accept or dismiss the next best action, and the decision is logged. |
| R7 | The analysis refreshes within 15 minutes of a change to the lead or its activities. |
| R8 | The page loads within 3 seconds, using the cached analysis. |
| R9 | A rep signs in with their own PlayClay user name and password via the Authentication Service; a failed sign-in shows a clear error, and an expired session returns to sign-in. |
| R10 | The Leads page lists the organisation's leads (name, company, email, status, source, owner, created date) retrieved from the Lead Information API; selecting a lead opens its Lead Details. |
| R11 | The Lead Details page shows the lead's full record, read-only, retrieved from the Lead Information API, with the Analyse lead button. |
| R12 | All lead and activity data shown in the app is retrieved through the Lead Information API and Activities API; the app does not read PlayClay's database directly. |

## 7. What each page shows

### Sign in
User name and password; a clear message on failure; expired sessions
return to sign-in; sign out.

### Leads
List of the organisation's leads (name, company, email, status, source,
owner, created date). Selecting a lead opens Lead Details.

### Lead Details
Read-only view like today's PlayClay lead record: header, status path,
summary tiles, all fields, timeline. Includes the **Analyse lead** button.

### Lead Analysis (six sections)

Three are computed in code with versioned rules; three are written by AI
and grounded in the lead's data.

| # | Section | Made by | What it shows |
|---|---|---|---|
| 1 | Snapshot | Code | Status, source, owner, lead age, data completeness % with missing fields named. |
| 2 | Fit | Code, versioned rules | Match against the Ideal Customer Profile (ICP), field by field, missing fields flagged. Company size and country aren't available, so those criteria show "Not available". |
| 3 | Activity | Code | Timeline and 30/60/90-day trend by channel. Shows "No activity yet" when there is none. |
| 4 | AI summary | AI, grounded | 120 words or fewer; every statement linked to its source. |
| 5 | Risks and gaps | AI, grounded | Missing data, no owner, stalled engagement (no activity for 7 days), possible duplicates. |
| 6 | Next best action | AI, grounded; rep decides | One suggested step from a fixed list, with a reason. The rep accepts or dismisses it. |

Each section loads on its own. A section without data says so, and the
others still show.

## 8. AI behaviour

- Snapshot, Fit and Activity are worked out by fixed rules in code,
  never by AI. Each set of rules has a version number.
- Only three sections are written by AI: AI summary, Risks and gaps, and
  Next best action.
- The AI only says things that are in the lead's data. If a statement
  can't be linked to where it came from, it isn't shown.
- The page shows when the analysis was done and which version of the ICP
  rules was used.
- The analysis is cached so the page loads within 3 seconds. It is
  updated within 15 minutes after the lead or its activities change.
- Next best action: the AI picks one step from a fixed list and gives
  the reason. The rep decides, and every Accept or Dismiss is recorded.

## 9. Users

- **Sales rep (primary):** find a lead quickly, see its details, and
  prepare for a first call in one place.
- **Sales manager (secondary):** uses the same pages as reps. No separate
  manager view or dashboard in v1.

## 10. Access

In v1, every rep sees all leads in their organisation, as the Lead
Information API returns them.

## 11. Constraints

- Lead data comes only from the Lead Information API; activity data
  only from the Activities API.
- Lead and activity fields retrieved for that lead may be sent to the
  model except gender, email and phone (Q13 deny-list).
- No user name, password or token in code, the browser, or logs.
- Snapshot, Fit, Activity: always code, never AI.
- AI summary, Risks and gaps, Next best action: always AI, grounded only
  in lead data, every statement linked to its source.
- Own CI/CD pipeline required; builds and deploys automatically from the
  repo.
- Staging/training environment only; no production rollout to PlayClay
  users.
- **Training defaults (confirmed Q2, `requirements.md` v1.6):** ICP rules v1.0
  (see R13), data completeness fields (Email, Enquiry Source, Rating,
  Company Name, Status), stalled threshold **7 days**, page load **p95 ≤ 3
  seconds** (cached), refresh within **15 minutes**, AI summary **≤ 120
  words**.

## 12. Success measures

  - Rep preparation time before a first call: [DATA NEEDED]
  - Time from lead creation to first contact: [DATA NEEDED] (can be derived from the Activities API)
  - Time to locate a lead in the Leads list: [DATA NEEDED]
  - Share of reps using the Leads, Lead Details and Lead Analysis pages weekly: [DATA NEEDED]
  - Share of leads opened in Lead Analysis before first contact: [DATA NEEDED]
  - Next best action accept rate: [DATA NEEDED]

## 13. Approval (G1)

| Role | Name | Decision | Date |
|---|---|---|---|
| Sponsor (PlayClay PO) | Abdul Khadar Md | | |
| Team Lead | Sai Pabboju | | |
| BA | Madhuri Yedida | | |
