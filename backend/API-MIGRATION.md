# Frontend ↔ backend connection

**Status: connected in code, not yet tested against a running server.**
Neither the backend nor the new connection code could be compiled / run where they were written (no JDK, Maven or MySQL).
Expect to fix a few small things the first time they meet. Walk through the checklist at the bottom.

## Turning it on

```bash
# 1. backend (see README.md)            → http://localhost:8080
# 2. website
cp .env.example .env.local              # VITE_API_URL=http://localhost:8080
npm run dev                             # http://localhost:5173  (already in the backend's default CORS_ORIGINS)
```

| `VITE_API_URL` | Mode | What happens |
|---|---|---|
| empty / not set | **demo** | Everything stays in this browser (as before). Nothing reaches a server. |
| set | **server** | Website forms, login and the whole staff portal use the Spring Boot API. The browser keeps only a short-lived token (sessionStorage). |

For a production build set it before `npm run build`, and put the website's address in the backend's `CORS_ORIGINS`.
The address is also placed into the page's Content-Security-Policy (`connect-src`) automatically.

## What is connected

| Part | How |
|---|---|
| Login (admin + teacher) | `POST /api/auth/login`. The password is checked on the server; a first-time / admin-set password forces a change screen. Expired token → back to the sign-in page. |
| Admission form | `POST /api/public/applications` (multipart: JSON + photo + one file per document). Nothing — not Aadhaar, PAN or documents — is kept in the browser afterwards. |
| Donation pledge, Sadqa Box request | `POST /api/public/donations`, `/api/public/sadqa-requests`; the server issues the numbers on the slips. |
| Three status pages | Number **and the registered mobile number** are required; the name comes back masked. |
| Staff portal — reading | After sign-in everything is loaded from the API (admin: all modules; teacher: only their own students, leave and salary) and turned into the shapes the pages already use. |
| Staff portal — writing | Pages still edit a local copy first (so the screen reacts instantly). The before / after difference is then sent as the matching REST calls (create / edit / delete, approve / decline, release, assign, pay, receive …) and the screen is refreshed from the server. A refusal shows the server's message. |
| Documents | Application and teacher documents open through the authenticated file endpoint (as a blob); new teacher documents are uploaded when saved. |
| Settings | Alert days, mess budget and leave quota are saved on the server; the admin login is changed through `/api/auth/change-credentials`. |

The code: `src/api/client.ts` (requests, token, errors), `src/api/server.ts` (read everything + send changes),
`src/api/public.ts` (website forms), `src/portal/ServerGate.tsx` and `ForcePassword.tsx`, `src/pages/ServerStatusCheck.tsx`.
Three small endpoints were added to the backend for this: `GET /api/admin/attendance/range`, `/mess/range`, `/expenses/range`
and `GET /api/teacher/attendance/range`.

## Known limits (read these)

* **Not tested end to end** — see the top.
* **The screen can show a success message a moment before the server answers.** If the server refuses, a red message follows and the screen goes back to the server's data.
* **History window**: attendance of the last 62 days, kitchen records of the last ~13 months and expenses of the last ~2 years are loaded; older rows stay on the server. Reports in the portal cover what is loaded.
* **Student photos are not shown in lists** (initials are shown) because the photo endpoint needs the token; the photo appears in the opened application.
* **Everything is loaded at sign-in** — fine for one institution (hundreds of students). For thousands, switch the lists to paged endpoints.
* Demo-only tools (sample data, JSON backup / restore, "clear portal data") are disabled in server mode. Back up MySQL instead.
* Teacher passwords are typed by the admin and sent to the server over HTTPS — use **HTTPS** in production. The teacher must change it at first sign-in (8+ characters, a letter and a number).
* The client-side lock after 5 wrong attempts is only a courtesy; the real lock is on the server.
* A second tab that edits the same thing at the same moment can overwrite it (no edit-conflict detection).

## First-run checklist

- [ ] `mvn test`, then start the backend with MySQL (README.md)
- [ ] `.env.local` with `VITE_API_URL`, then `npm run dev`
- [ ] Sign in as admin (first password change screen appears if the password is weak)
- [ ] Submit an admission on the website → appears in Applications → open it (documents open) → approve → a student appears
- [ ] Add a teacher with documents → teacher signs in (forced password change) → sees only own students → takes attendance → admin sees it
- [ ] Teacher requests leave → admin approves (paid / unpaid) → pay salary → slip
- [ ] Donation pledge → mark received → appears in Reports; Sadqa request → approve → boxes → record a collection
- [ ] Wrong password 5 times → locked; token expiry → back to sign in

## Still before real data

- [ ] HTTPS in front, `SPRING_PROFILES_ACTIVE=prod`, real secrets, `DATA_ENCRYPTION_KEY` copied safely, daily MySQL backup (see SECURITY.md)
