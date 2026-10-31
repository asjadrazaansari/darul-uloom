# Darul Uloom Portal — Backend

Java 17 · Spring Boot 3.3 · Spring Data JPA (Hibernate 6) · MySQL 8 · Spring Security + JWT

REST API for the whole project: website forms (admission, donation, Sadqa Box), admin portal
(applications, students, hostel, teachers, attendance, leave, salary, mess, bills, maintenance,
Sadqa boxes, donations, reports) and the teacher portal.

> **Status:** written and reviewed by hand, but **not compiled or run** where it was generated (no JDK / Maven / MySQL).
> Expect to fix a small typo on the first `mvn compile`. Read **[SECURITY.md](SECURITY.md)** before using real data.

## Run (development)

```bash
cd backend
cp .env.example .env     # fill every value (commands to generate secrets are inside)
docker compose up -d db
export JWT_SECRET="$(openssl rand -base64 48)"
export DATA_ENCRYPTION_KEY="$(openssl rand -base64 32)"   # keep a copy!
mvn spring-boot:run      # http://localhost:8080
mvn test                 # unit tests: salary maths, encryption, login lock, masking

# or everything in Docker
docker compose up --build
```

First start creates the tables, counters, settings and the first admin (`ADMIN_USER` / `ADMIN_PASSWORD`).
A weak admin password (or any password the admin types for a teacher) **forces a change at first sign-in**.

## Run (production)
`SPRING_PROFILES_ACTIVE=prod` — the server **refuses to start** without `JWT_SECRET`, `DATA_ENCRYPTION_KEY`, a real
`ADMIN_PASSWORD`, `DB_PASSWORD` and `CORS_ORIGINS`, and checks (never changes) the schema.
First deployment on an empty database: add `DDL_AUTO=update` once, then remove it. Put HTTPS in front and set `FORWARD_HEADERS=framework`.

| Variable | Default | Meaning |
|---|---|---|
| `DB_HOST` `DB_PORT` `DB_NAME` `DB_USER` `DB_PASSWORD` | localhost / 3306 / darul_uloom / root / root (dev only) | MySQL |
| `JWT_SECRET` | *none* (random per start in dev) | 32+ characters. Required in prod |
| `DATA_ENCRYPTION_KEY` | *none* (Aadhaar / PAN stored plain, with a warning) | base64 of 32 bytes. Required in prod |
| `JWT_EXPIRY_HOURS` | 8 | token life |
| `ADMIN_USER` `ADMIN_PASSWORD` | admin / admin@123 (dev only) | used only when no admin exists yet |
| `CORS_ORIGINS` | localhost:5173, :3000 | comma separated website origins |
| `FORWARD_HEADERS` | none | `framework` behind a proxy / load balancer |
| `DDL_AUTO` | update (dev) / validate (prod) | Hibernate schema mode |
| `APP_TIMEZONE` | Asia/Kolkata | "today", months and salary periods |
| `CLOUDINARY_CLOUD_NAME` `CLOUDINARY_API_KEY` `CLOUDINARY_API_SECRET` | *none* — **required** | all documents (private) + gallery pictures live on Cloudinary; MySQL keeps only the address. Uploads are refused without them; prod refuses to start |
| `MIGRATE_FILES_ON_START` | true | on start, moves files still stored in MySQL to Cloudinary (background, safe to repeat) |

## WhatsApp (Fast2SMS)
Admission, donation and absence notices over WhatsApp — off until configured. Setup and template texts: **[WHATSAPP.md](WHATSAPP.md)**.

## Security & error handling (short)
* Login → JWT. Roles `ADMIN` (`/api/admin/**`), `TEACHER` (`/api/teacher/**`), anonymous (`/api/public/**`). A teacher's id comes from the token only.
* BCrypt passwords, 8–72 characters with a letter and a number. Sign-in lock (5 tries / 10 min per IP + user). Password change signs out old sessions.
* Public status pages need the **application / reference number and the registered mobile**; names are masked. Forms and look-ups are rate-limited.
* Aadhaar and PAN encrypted in the database (AES-256-GCM). Admin list view never shows them; opening a full application or a document is written to the `AUDIT` log.
* One global exception handler: uniform JSON, no stack traces / SQL / paths; 5xx carries an `errorId` = `X-Request-Id` header = `[rid]` in the log.
* Secure headers, CORS allow-list, upload type sniffing (real JPG / PNG / WEBP / GIF / PDF, 10 MB), body-size limit, no static files.
* Full list, plus what you must still do (HTTPS, backups, key safety, retention): **[SECURITY.md](SECURITY.md)**.

Errors always look like `{ "timestamp", "status", "message", "errors": {field: message}, "errorId" }`.

## Data model (Hibernate → MySQL)
`app_user` · `teacher` · `teacher_document` · `student` · `room` · `admission_application` (+ `admission_document`) ·
`attendance_record` (unique per student per day) · `student_leave` · `teacher_leave` · `salary_record` (unique per teacher per month) ·
`assignment_history` · `mess_entry` · `bill` · `maintenance_task` · `expense` · `sadqa_request` · `sadqa_box` · `box_collection` ·
`donation` · `activity_log` · `portal_setting` · `sequence_counter` · `stored_file` (file name / type / size + Cloudinary address; the LONGBLOB column stays empty).

Application / donation / request numbers come from `sequence_counter` read with a row lock — two people can never get the same number.

## API summary
Enums are sent as names (`UNDER_REVIEW`, `APPROVED`, `AWAITING_PAYMENT`…). Dates `2026-05-31`, months `2026-05`.

### Public (no login)
| Method & path | What |
|---|---|
| `GET /api/public/catalog` | programmes, document names |
| `POST /api/public/applications` | **multipart**: `data` (JSON part), `photo`, one `doc:<label>` file per document (e.g. `doc:Student Aadhaar`) → number + masked name |
| `GET /api/public/applications/{appNo}/status?mobile=…` | status + office remarks |
| `POST /api/public/donations` → small receipt · `GET …/donations/{ref}/status?mobile=…` | donation pledge / status |
| `POST /api/public/sadqa-requests` → small receipt · `GET …/sadqa-requests/{no}/status?mobile=…` | Sadqa Box request / status |

Admission rules enforced on the server: Student / Father / Mother Aadhaar, Parent PAN document and photo are required;
**Ration Card or Electricity Bill — any one**; TC / Marksheet if a modern school is selected; Madrasa certificates if a madrasa
or certificate is entered; at least one PAN number of Father or Mother; both declarations accepted.

### Activity tracking (admin only)
Every sign-in, sign-out and failed sign-in, and every add / edit / delete, is written to `activity_log` with the person, their real role, IP and device. If a staff member makes a change from the admin screens through access the admin gave (`viaGrant`), the line says which access and who gave it. Changes that have no descriptive line of their own get a generic one from `AuditFilter`, so nothing goes untracked.
`GET /api/admin/activity?kind&user&viaAccess&from&to&q&page&size` · `GET /api/admin/activity/people` · `POST /api/auth/logout` (only records the sign-out). Not grantable: staff can never read the log. Run `activity_log_tracking.sql` first in production. Behind Nginx set `FORWARD_HEADERS=native` so the real client IP is recorded.

### Auth
`POST /api/auth/login` (→ `mustChangePassword`) · `GET /api/auth/me` · `POST /api/auth/change-credentials` (sign in again afterwards)

### Admin (`/api/admin/…`)
| Area | Endpoints |
|---|---|
| Dashboard | `GET /dashboard` · `GET /alerts` · `GET /search?q&type&from&to` · `GET /logs` · `GET/PUT /settings` · `GET /files/{id}` |
| Reports | `GET /reports/ledger?from&to&q&kind&source` · `GET /reports/year?year` · `GET /reports/overall` |
| Applications | `GET /applications?status&q` (summary rows) · `GET /applications/{id}` (full, audited) · `PUT /applications/{id}/decision` |
| Students | `GET /students?q&status&teacherId&unassigned&hostel&program&joinedFrom&joinedTo` · `POST` · `PUT /{id}` · `POST /{id}/release` · `POST /{id}/readmit` |
| Assignment | `POST /assignments` · `POST /assignments/transfer` · `GET /assignments/history` |
| Attendance | `GET /attendance?date&teacherId` · `POST /attendance` · `GET /attendance/monthly?month` |
| Teachers | `GET/POST /teachers` · `GET/PUT /teachers/{id}` · `GET/POST /teachers/{id}/documents` · `DELETE …/documents/{docId}` |
| Teacher leave | `GET /teacher-leaves?status&teacherId` · `POST` · `PUT /{id}/decision` · `GET /balance` |
| Student leave | `GET/POST /student-leaves` · `DELETE /{id}` |
| Salary | `GET /payroll?month` · `POST /payroll/pay` · `DELETE /payroll/{id}` · `GET /payroll/history/{teacherId}` |
| Hostel | `GET/POST /rooms` · `PUT/DELETE /rooms/{id}` · `GET /rooms/{id}/occupants` |
| Mess | `GET /mess/day?date` · `GET /mess/month?month` · `POST /mess` · `PUT /mess/{id}` · `PUT /mess/{id}/cooked` · `POST /mess/copy-previous` |
| Bills · repairs · expenses | `/bills` (+ `PUT /{id}/pay`) · `/maintenance` · `/expenses?month` |
| Donations | `GET /donations?status&q&purpose&mode&from&to` · `PUT /{id}/receive` · `PUT /{id}/cancel` |
| Sadqa Boxes | `GET /sadqa-requests` · `PUT /{id}/decision` · `GET/POST /boxes` · `PUT /boxes/{id}` · `GET /boxes/totals` · `/box-collections` |

### Teacher (`/api/teacher/…`)
`GET /me` · `GET /students` · `GET/POST /attendance` · `GET /attendance/monthly` · `GET/POST /student-leaves` · `DELETE /student-leaves/{id}` ·
`GET/POST /leaves` · `DELETE /leaves/{id}` · `GET /leaves/balance` · `GET /salary`

## Business rules worth knowing
* **Approve application** → a `student` row is created. **Decline** needs a written reason.
* **Room capacity** is checked when a student is placed; **release** frees the bed and keeps attendance history.
* **Salary**: `base ÷ days in month × unpaid leave days` (rounded, never above the salary); one payment per teacher per month.
* **Teacher leave**: paid leave counts against `leaveQuota` per year; unpaid leave is deducted from that month's salary.
* **Donation** counts as collection only after `receive`. **Collection** = received donations + Sadqa box collections;
  **expenses** = salary + paid bills + repairs with cost + mess actual cost + other expenses.

## Wiring the React app to this API
**Not done yet** — see **[API-MIGRATION.md](API-MIGRATION.md)** for the phased plan (Phase 0 is to compile and run this backend first).
The React front-end still keeps everything in the browser (`localStorage` / IndexedDB) and does **not** call this API yet,
so its staff login and data are not truly secure (anyone with the browser's developer tools can read them).
To switch: replace the storage calls in `src/portal/db.ts` and the website forms with `fetch` calls to the endpoints above
(JWT in `Authorization`, admission form as `FormData`, status pages send the mobile number) and add the API address to
`connect-src` in `index.html`. Password rules here are stricter (8+ characters with a letter and a number) than the current front-end (6).

## Known limits
* No payment gateway — donations are pledges confirmed by the office.
* Lists are filtered in memory (fine for one institution; add paging / JPQL filters for tens of thousands of rows).
* Files live in MySQL; raise `max_allowed_packet` (compose sets 64M). Move to S3 / disk for heavy use.
* No e-mail / SMS; no refresh tokens (sign in again after `JWT_EXPIRY_HOURS`).


## Cloudinary (document storage)

Set these environment variables and every uploaded photo / PDF (student, teacher, admission, madarsa documents) is saved on Cloudinary instead of MySQL:

```
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret
CLOUDINARY_FOLDER=darul-uloom        # optional
```

Files are stored as private ("authenticated") assets and are opened only through `GET /api/admin/files/{id}` by a signed-in admin.
Files uploaded earlier stay in MySQL and keep working. On a DB with `DDL_AUTO=validate`, run `stored_file_cloudinary.sql` first.

### Website Gallery

Admin portal → **Website Gallery** → *Add picture* (title, category, picture up to 10 MB). The picture is saved on Cloudinary as a public asset
(folder `<CLOUDINARY_FOLDER>/gallery`) and appears at once on the public Gallery page and the home-page preview, before the built-in pictures.
The website reads them from `GET /api/public/gallery`. Gallery upload needs the `CLOUDINARY_*` variables (there is no database fallback).
On a DB with `DDL_AUTO=validate`, run `gallery_image.sql` first.
