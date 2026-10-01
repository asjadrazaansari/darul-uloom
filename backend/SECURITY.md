# Security, privacy and error handling — what is in place and what is still yours to do

Honest status: this code has **not been compiled, run or penetration-tested** in the environment where it was written.
Treat it as a carefully reviewed starting point, run `mvn test`, and have a developer review it before real student data goes in.

## Already built in

| Risk | Protection |
|---|---|
| Stolen / guessed admin token | No default JWT secret. Missing secret → random one (dev) or refuse to start (`prod`). The once-published example secret is rejected. Tokens last 8 h. |
| Default password left behind | First admin with a weak password, and every teacher password typed by the admin, sets **must change password**: only `/api/auth/change-credentials` works until it is changed. |
| Old sessions after a password change | A password change / admin reset invalidates every older token. Deactivating an account blocks its token at once. |
| Brute force on sign-in | 5 wrong passwords per username + IP → 10 min lock; 20 per IP → IP locked. Keyed by IP, so a stranger cannot lock the real admin out. Same error for wrong user and wrong password, same response time. |
| Weak passwords | 8–72 English characters with a letter and a number. |
| Guessing application / donation / request numbers | Status look-ups need the **registered mobile number** as well. Wrong number and wrong mobile give the same answer; names are masked (`M****** A****`). Look-ups and form posts are rate-limited per IP. |
| Personal data in API responses | The website only gets small receipts, never entities. The admin application **list** has no Aadhaar / PAN; they appear only in the single-application view. |
| Database dump / backup stolen | Aadhaar and PAN are encrypted with AES-256-GCM (`DATA_ENCRYPTION_KEY`). Uploaded files are served to admin only, `nosniff`, `no-store`. |
| Who opened personal data | Every opening of a full application or a document writes an `AUDIT` log line (who, which). Sign-ins and failures are logged with the client IP. |
| Malicious uploads | Only real JPG / PNG / WEBP / GIF / PDF (header checked), 10 MB each, at most 8 documents; file names cleaned. |
| Oversized requests | JSON bodies over 1 MB are refused before reading; multipart limits in `application.yml`. |
| SQL injection | Spring Data / JPA parameters only — there is no hand-written SQL. |
| Browser attacks on API replies | `nosniff`, `frame-ancestors 'none'`, `Referrer-Policy: no-referrer`, HSTS (over HTTPS), permissions policy, CORS limited to `CORS_ORIGINS`, no cookies (so no CSRF surface). |
| Information leaks in errors | One global handler: same JSON for every failure, **no stack trace, SQL, class name or path** ever reaches the client. A 5xx returns an `errorId` equal to the `X-Request-Id` header and the `[rid]` in the log line, so you can find the exact failure. Covers validation, bad JSON, wrong URL / method / content type, upload too big, database conflicts, lock timeouts and anything unexpected. |
| Accidental exposure | Static-file serving off, only `/actuator/health` exposed (no details), `ddl-auto=validate` in `prod`. |

## You still have to do (cannot be done in code)

1. **HTTPS** in front of everything (nginx / Caddy / a cloud load balancer). Set `FORWARD_HEADERS=framework` behind it.
2. Run with `SPRING_PROFILES_ACTIVE=prod` and **real secrets** (`JWT_SECRET`, `DATA_ENCRYPTION_KEY`, `ADMIN_PASSWORD`, DB passwords).
3. **Back up the database daily, and keep a copy of `DATA_ENCRYPTION_KEY` separately.** Lose the key and the Aadhaar / PAN values are gone.
4. Limit who can reach MySQL (compose binds it to 127.0.0.1) and use the limited DB user, not root.
5. Keep dependencies updated (`mvn versions:display-dependency-updates`, Dependabot / OWASP dependency-check).
6. Decide how long applications of declined students are kept, and delete them when the time is up (privacy law expects this).
7. Get a security review / penetration test before publishing widely.

## Known limits
* Login throttle and rate limits live in memory — with several servers use a shared store (Redis) or the proxy.
* Client IP is trusted from `X-Forwarded-For` only when `FORWARD_HEADERS=framework`, which is correct only behind your own proxy.
* Stateless tokens cannot be revoked one by one (only by password change or deactivating the account).
* No e-mail / SMS, so “forgot password” is an admin reset.
* Name, mobile and address are stored in plain text (needed for searching). Only Aadhaar and PAN are encrypted.
