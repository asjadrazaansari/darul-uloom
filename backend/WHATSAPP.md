# WhatsApp (Fast2SMS) — setup

The portal sends **WhatsApp template messages** through Fast2SMS (`GET https://www.fast2sms.com/dev/whatsapp`).
Nothing is sent until you finish the steps below; a message type with no template id stays **off**.

## What is sent automatically

| Key | When | To | Variables |
|---|---|---|---|
| `application-received` | website admission form submitted | **student's own mobile**; if it is missing / invalid → father's → mother's | 1 student name, 2 programme, 3 application no. |
| `application-approved` | admin approves the application (first time only) | same rule | 1 student name, 2 programme, 3 student ID |
| `donation-pledged` | donation pledge from the website form | donor mobile | 1 donor name, 2 amount, 3 purpose, 4 reference no. |
| `donation-received` | pledge marked received, **Add donation entry** (offline) | donor mobile (skipped if empty) | 1 donor name, 2 amount, 3 purpose, 4 reference no. |
| `dawat-received` | an amount is entered in the **Dawat form** (and a mobile is given) | the mobile in the Dawat form | 1 name, 2 amount, 3 dawat purpose (Fatiha, Quran Khwani …), 4 reference no. |
| `sadqa-collected` | **Record collection** on a Sadqa Box | the box holder's mobile (skipped if the box has none) | 1 holder name, 2 amount, 3 box no., 4 place (House, Shop …) |
| `application-declined` *(optional, off)* | admin declines | same rule as admission | 1 student name, 2 application no., 3 reason |
| `student-absent` *(optional, off)* | attendance saved for today, newly marked A | student's mobile | 1 student name, 2 date |

Create the first six templates (`sadqa-collected` is already approved, so five are new). The two optional ones stay off until you add a template id for them.

Re-saving the same attendance / decision does **not** message again. Editing a Dawat record never messages again.
Sending never blocks or breaks the screen: it happens after the save, in the background; failures go to the Activity log
(numbers are masked, the API key is never logged).

## Dawat form amount

The Dawat form has an **Amount received (₹)** box. When an amount is entered the portal also creates a *received* collection
entry with purpose **Maintenance** (mode Cash, reference `DON-…`), so it appears in Donations, Finance, Reports and the Dashboard.
Editing the amount updates that entry; clearing it or deleting the Dawat record removes it.
**Run `dawat_record_amount.sql` once on the production database** (prod uses `DDL_AUTO=validate`).

## Steps

1. **Fast2SMS panel → WhatsApp**: connect your WhatsApp Business number.
2. **Create the templates** (WhatsApp Manager → Templates, category *Utility*, language English) using the texts below, wait for approval. `sadqa-collected` already exists — just use its message id.
3. Note the **phone number id** and each template's **message id**.
4. Panel → **Dev API** → copy your **API key**.
5. Put them in `backend/.env` (see `.env.example`) and restart the backend:

```
FAST2SMS_API_KEY=...
FAST2SMS_WA_PHONE_NUMBER_ID=...
FAST2SMS_WA_TPL_APPLICATION_RECEIVED=<message id>
FAST2SMS_WA_TPL_APPLICATION_APPROVED=<message id>
FAST2SMS_WA_TPL_DONATION_PLEDGED=<message id>
FAST2SMS_WA_TPL_DONATION_RECEIVED=<message id>
FAST2SMS_WA_TPL_SADQA_COLLECTED=<message id>
FAST2SMS_WA_TPL_DAWAT_RECEIVED=<message id>
```
6. Portal → **Settings → WhatsApp messages**: each type shows *On*; use **Send test message** with your own number.

Switch everything off at any time with `FAST2SMS_WA_ENABLED=false`. The API key lives only on the server.

## Template texts (same as shown in the Settings page)

All templates: category *Utility*, language English, **no header image**, footer
`Aalahazrat Educational and Welfare Society, Jalna - 431203`, one URL button "Visit our Website" -> https://aalahazrattrusts.in

**application-received** — samples: Mohammad Ahmed | Hifz | DRLM-2026-000001
> Dear {{1}},
>
> We are pleased to inform you that your application for {{2}} has been received by Darul Uloom. Your application number is {{3}}.
>
> You can check the status anytime on our website using your application number and mobile number.
>
> May Allah bless and guide you.

**application-approved** — samples: Mohammad Ahmed | Hifz | STU-2026-003
> Dear {{1}},
>
> Alhamdulillah, we are pleased to inform you that your admission for {{2}} at Darul Uloom has been confirmed. Your student ID is {{3}}.
>
> Please contact the office for the next steps.
>
> May Allah grant you success in your studies.

**donation-pledged** — samples: Imran Khan | 5000 | Sadqa | DON-2026-000001
> Dear {{1}},
>
> We have noted your pledge of ₹{{2}} towards {{3}}. Your reference number is {{4}}. Please quote it when you hand over the amount.
>
> May Allah accept your contribution and reward you abundantly.
>
> جزاكم الله خيرا

**donation-received** — samples: Imran Khan | 5000 | Sadqa | DON-2026-000001
> Dear {{1}},
>
> We are pleased to inform you that we have received your donation of ₹{{2}} towards {{3}}. Your reference number is {{4}}.
>
> May Allah accept your contribution and reward you abundantly.
>
> جزاكم الله خيرا

**dawat-received** — samples: Haji Saleem | 500 | Fatiha | DON-2026-000012
> Dear {{1}},
>
> We are pleased to inform you that we have received your contribution of ₹{{2}} for the Dawat ({{3}}) at Darul Uloom. Your reference number is {{4}}.
>
> May Allah accept your contribution and reward you abundantly.
>
> جزاكم الله خيرا

**sadqa-collected** — already approved in the Fast2SMS panel; samples: Gulam Jilani Misbahi | 1250 | BX-01 | House
> Dear {{1}},
>
> We are pleased to inform you that an amount of ₹{{2}} has been collected from Sadqa Box No. {{3}}, installed at your {{4}}.
>
> May Allah accept your contribution and reward you abundantly.

## Notes
* Templates must be approved by Meta first; keep them *Utility*.
* Variable values are cleaned before sending (no line breaks, no `|`, never empty, max 120 characters).
* Mobile numbers must be valid 10-digit Indian numbers (6–9…); anything else is skipped silently.
* Admin-added students (Students page / Excel import) are **not** messaged, so an import never messages hundreds of families.
* **Code:** `service/WhatsAppService.java` (all sending), `web/AdminWhatsAppController.java`, hooks in `ApplicationService`,
  `DonationService`, `SadqaService`, `AttendanceService`; Dawat amount in `web/AdminDawatRecordController.java`;
  panel `frontend/src/portal/WhatsAppPanel.tsx`.
* To add another message: add an entry to `WhatsAppService.Event`, a line in `application.yml`, and one `whatsapp.notify(...)` call.
