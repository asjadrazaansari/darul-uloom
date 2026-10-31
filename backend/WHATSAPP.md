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
| `dawat-requested` | a visitor submits the **website Dawat request** (it is saved as *New request*) | the mobile typed in the request | 1 name, 2 dawat purpose, 3 request no. (DWT-…) |
| `dawat-accepted` | the admin **accepts** a website request, or the admin enters a **Dawat record** directly — only when an amount (Hadiya) is entered and a mobile is given | the mobile in the Dawat record | 1 name, 2 dawat purpose, 3 amount, 4 reference no. (DON-…) |
| `sadqa-requested` | a visitor submits the **website Sadqa Box request** | the mobile typed in the request | 1 name, 2 request no. (SBX-…) |
| `sadqa-approved` | admin **approves** the request (first time only) | the request's mobile | 1 name, 2 number of boxes, 3 request no. |
| `sadqa-delivered` | admin marks the request **Delivered** — this is also when the boxes are added to the Box register (first time only) | the request's mobile | 1 name, 2 box no(s). (BX-…) |
| `sadqa-collected` | **Record collection** on a Sadqa Box | the box holder's mobile (skipped if the box has none) | 1 holder name, 2 amount, 3 box no., 4 place (House, Shop …) |
| `application-declined` | admin declines the application (first time only; a written reason is mandatory) | same rule as admission | 1 student name, 2 application no., 3 reason |
| `student-absent` *(optional, off)* | attendance saved for today, newly marked A | student's mobile | 1 student name, 2 date |

Only `student-absent` is optional and stays off until you add a template id for it.

Re-saving the same attendance / decision does **not** message again. Editing a Dawat record never messages again. A website Dawat request sends *dawat-requested* at once and *dawat-accepted* only after the admin accepts it (its amount is counted in Finance at that moment, not before).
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
FAST2SMS_WA_TPL_APPLICATION_RECEIVED=38578
FAST2SMS_WA_TPL_APPLICATION_APPROVED=38579
FAST2SMS_WA_TPL_APPLICATION_DECLINED=38589
FAST2SMS_WA_TPL_DONATION_PLEDGED=<message id>
FAST2SMS_WA_TPL_DONATION_RECEIVED=38581
FAST2SMS_WA_TPL_SADQA_COLLECTED=38580
FAST2SMS_WA_TPL_DAWAT_REQUESTED=38595
FAST2SMS_WA_TPL_DAWAT_ACCEPTED=38597
```
6. Portal → **Settings → WhatsApp messages**: each type shows *On*; use **Send test message** with your own number.

Switch everything off at any time with `FAST2SMS_WA_ENABLED=false`. The API key lives only on the server.

## Template texts (same as shown in the Settings page)

All templates: category *Utility*, language English, **no header image**, footer
`Aalahazrat Educational and Welfare Society, Jalna - 431203`, one URL button "Visit our Website" -> https://aalahazrattrusts.in

**application-received** — Fast2SMS name `v1_application_submitted`, Message ID **38578** (Meta template ID 11275125…) — samples: Mohammad Ahmed | Hifz | DRLM-2026-000001
> السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ وَبَرَكَاتُهُ
>
> Dear {{1}},
> Your application for {{2}} has been submitted successfully and is under review by the institution.
> Your application number is {{3}}
>
> The Administration will contact you soon.
>
> جَزَاكَ اللَّهُ خَيْرًا
>
> Footer: `Darul Uloom Razvia Lateefia Misbahul Uloom`, Kharpudi Road, Jalna – 431203. Buttons: Visit our Website, Contact Us.

**application-approved** — Fast2SMS name `v1_admission_confirmed`, Message ID **38579** (Meta template ID 11187460…) — samples: Mohammad Ahmed | Hifz | STU-2026-003
> السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ وَبَرَكَاتُهُ
>
> Dear {{1}},
> Alhamdulillah, your admission for {{2}} has been CONFIRMED.
> Your Student ID is {{3}}.
>
> The office will contact you soon for further processes.
>
> جَزَاكَ اللَّهُ خَيْرًا
>
> Footer: `Darul Uloom Razvia Lateefia Misbahul Uloom`, Kharpudi Road, Jalna – 431203. Buttons: Visit our website, Contact Us.

**application-declined** — Fast2SMS name `v1_application_denied`, Message ID **38589** (Meta template ID 19760396…) — samples: Mohammad Ahmed | DRLM-2026-000001 | Required documents are incomplete
> السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ وَبَرَكَاتُهُ
>
> Dear {{1}},
> We regret to inform you that your admission application (No. {{2}}) could not be approved at this time.
>
> Reason: {{3}}
>
> جَزَاكَ اللَّهُ خَيْرًا
>
> Footer: `Darul Uloom Razvia Lateefia Misbahul Uloom`, Kharpudi Road, Jalna – 431203. Buttons: Visit our Website, Contact Us.

**donation-pledged** — samples: Imran Khan | 5000 | Sadqa | DON-2026-000001
> Dear {{1}},
>
> We have noted your pledge of ₹{{2}} towards {{3}}. Your reference number is {{4}}. Please quote it when you hand over the amount.
>
> May Allah accept your contribution and reward you abundantly.
>
> جزاكم الله خيرا

**donation-received** — Fast2SMS name `v1_donation_collected`, Message ID **38581** (Meta template ID 10834269…) — samples: Imran Khan | 5000 | Sadqa | DON-2026-000001
> السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ وَبَرَكَاتُهُ
>
> Dear {{1}},
> Alhamdulillah, your donation of ₹{{2}} towards {{3}} has been collected successfully.
>
> Your Reference Number is {{4}}.
>
> جَزَاكَ اللَّهُ خَيْرًا
>
> Footer: `Darul Uloom Razvia Lateefia Misbahul Uloom`, Kharpudi Road, Jalna – 431203. Buttons: Visit our Website, Contact Us.

**dawat-requested** — Fast2SMS name `v2_dawat_request_submitted`, Message ID **38595** (Meta template ID 87107704…) — samples: Haji Saleem | Fatiha | DWT-00012
> السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ وَبَرَكَاتُهُ
>
> Dear {{1}},
> Your Dawat request for {{2}} has been submitted successfully. The office will contact you soon.
>
> Your Reference Number is {{3}}.
>
> جَزَاكَ اللَّهُ خَيْرًا
>
> Footer: `Darul Uloom Razvia Lateefia Misbahul Uloom`, Kharpudi Road, Jalna – 431203. Buttons: Visit our Website, Contact Us.

**dawat-accepted** — Fast2SMS name `v2_dawat_accepted`, Message ID **38597** (Meta template ID 22614457…) — samples: Haji Saleem | Fatiha | 500 | DON-2026-000012
> السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ وَبَرَكَاتُهُ
>
> Dear {{1}},
> Alhamdulillah, your Dawat for {{2}} has been accepted. We acknowledge your Hadiya of ₹{{3}}.
>
> Your Reference Number is {{4}}.
>
> جَزَاكَ اللَّهُ خَيْرًا
>
> Footer: `Darul Uloom Razvia Lateefia Misbahul Uloom`, Kharpudi Road, Jalna – 431203. Buttons: Visit our Website, Contact Us.

**sadqa-collected** — Fast2SMS name `v1_sadqa_box`, Message ID **38580** (Meta template ID 10820806…) — samples: Gulam Jilani Misbahi | 1250 | BX-01 | House
> السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ وَبَرَكَاتُهُ
>
> Dear {{1}},
> Alhamdulillah, ₹{{2}} has been collected from Sadqa Box No. {{3}}, installed at your {{4}}.
>
> جَزَاكَ اللَّهُ خَيْرًا
>
> Footer: `Darul Uloom Razvia Lateefia Misbahul Uloom`, Kharpudi Road, Jalna – 431203. Buttons: Visit our Website, Contact Us.

**sadqa-requested** — samples: Gulam Jilani Misbahi | SBX-2026-000001
> Dear {{1}}, Your Sadqa Box request has been received successfully. Your Request Number is {{2}}. The office will contact you soon.

**sadqa-approved** — samples: Gulam Jilani Misbahi | 2 | SBX-2026-000001
> Dear {{1}}, Alhamdulillah, your request for {{2}} Sadqa Box(es) (Request No. {{3}}) has been approved. The box will be delivered to you soon.

**sadqa-delivered** — samples: Gulam Jilani Misbahi | BX-012, BX-013
> Dear {{1}}, Alhamdulillah, Sadqa Box No. {{2}} has been delivered to you. May Allah accept your sadaqah.

(Create these three as *Utility* templates, wait for Meta approval, then put each Fast2SMS message id in `FAST2SMS_WA_TPL_SADQA_REQUESTED / _APPROVED / _DELIVERED`. Until then they stay off.)

## Notes
* Templates must be approved by Meta first; keep them *Utility*.
* Variable values are cleaned before sending (no line breaks, no `|`, never empty, max 120 characters).
* Mobile numbers must be valid 10-digit Indian numbers (6–9…); anything else is skipped silently.
* Admin-added students (Students page / Excel import) are **not** messaged, so an import never messages hundreds of families.
* **Code:** `service/WhatsAppService.java` (all sending), `web/AdminWhatsAppController.java`, hooks in `ApplicationService`,
  `DonationService`, `SadqaService`, `AttendanceService`; Dawat amount in `web/AdminDawatRecordController.java`;
  panel `frontend/src/portal/WhatsAppPanel.tsx`.
* To add another message: add an entry to `WhatsAppService.Event`, a line in `application.yml`, and one `whatsapp.notify(...)` call.
