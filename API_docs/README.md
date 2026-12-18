# PlayClay QA API documentation

Source-of-truth contracts for the capstone Angular app (direct PlayClay calls). CORS for dev/staging origins: confirmed Q16 (`design.md` §6.2.1). Spec references: `design.md` §6.2, `requirements.md` §2.2.

| Document | Intent / requirements name | HTTP | Base |
|---|---|---|---|
| [`QA_PlayClay_Login_Service.docx`](QA_PlayClay_Login_Service.docx) | Authentication Service | `POST` | `https://api.devfocal.net/dev/baton/auth/playclay/login/v1` |
| [`PlayClay_Leads_List_API_Service.docx`](PlayClay_Leads_List_API_Service.docx) | Lead Information API (list) | `GET` | `https://ycf2a8ddeg.execute-api.ap-south-1.amazonaws.com/dev/playclay/leads` |
| [`PlayClay_Lead_Details_Service.docx`](PlayClay_Lead_Details_Service.docx) | Lead Information API (single lead) | `GET` | Same path as list (`leadId` + `limit=1`) |
| [`PlayClay_Activity_Service.docx`](PlayClay_Activity_Service.docx) | Activities API | `GET` | `https://ycf2a8ddeg.execute-api.ap-south-1.amazonaws.com/dev/playclay/activity` |

**Shared conventions (QA):** JSON responses use `statusCode` (`1000` = success), `statusDescription`, and `records[]`.
Lead and activity calls send the login `cognitoToken` in the `authorization` header (raw token observed; confirm `Bearer` prefix with API owner).