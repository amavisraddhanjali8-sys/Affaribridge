# AFFARI BRIDGE — Third-Party Integration Register

> **Document Status**: Baseline Integration Audit (Pre-Implementation)
> **Rule**: All real integrations must use official SDKs/APIs with server-side secrets (except client-side Google Workspace OAuth). Never simulate production payments or fake external webhooks.

---

## 1. Active & Partially Configured Integrations

| Integration | Provider / SDK | Layer | Status | Scope & Audit Findings |
| :--- | :--- | :--- | :--- | :--- |
| **PostgreSQL / Cloud SQL** | `pg 8.23.1` + `drizzle-orm` | Backend | **Active (Needs Hardening)** | Connected via `SQL_HOST`, `SQL_PORT`, `SQL_DB_NAME`, `SQL_USER`, `SQL_PASSWORD`, `SQL_SSL`. **Defects**: `rejectUnauthorized: false` TLS (`SEC-09`); silent fallback to `memoryStore.ts` on outage; missing `./drizzle` migrations. |
| **Firebase Authentication & Admin SDK** | `firebase 12.11.0`, `firebase-admin 14.5.1` | Frontend + Backend | **Active** | Configured via `firebase-applet-config.json`. Powers Google Sign-In (`frontend/src/lib/firebase.ts`) and backend ID-token verification (`backend/lib/firebase-admin.ts`). Syncs users via `POST /api/auth/firebase-session`. |
| **Google Workspace (Calendar & Gmail)** | Firebase Auth Popup + Direct REST (`calendar/v3`, `gmail/v1`) | Frontend (Client-Only) | **Active** | `frontend/src/services/googleWorkspaceService.ts` requests `calendar.events` and `gmail.send`, keeps OAuth access token strictly in JS memory, checks busy slots, creates Calendar events, and sends Gmail confirmations for site visits. |
| **Google Gemini AI (INNOASSIST)** | `@google/genai 3.3.0` (`gemini-4-hydrogen`) | Backend (Server-Side) | **Active** | `backend/services/innoassistEngine.ts` uses `GEMINI_API_KEY` (missing from `.env.example`!), caches replies in `chatbot_ai_cache`, tracks token usage in `chatbot_ai_usage`. Needs rebranding from Innovista to AFFARI BRIDGE + real estate knowledge grounding. |
| **Resend Transactional Email** | Direct REST (`https://api.resend.com/emails`) | Backend | **Partial** | Used **only** in `dispatchEmailVerification()` (`backend/server.ts:761`). Not wired to password reset, property enquiries, reverse demand alerts, or case notifications. Leaks verification code when `RESEND_API_KEY` is unset (`SEC-06`). |
| **Blogger Feed / API v3 Sync** | Direct `fetch()` (JSON/Atom feed or Google Blogger v3) | Backend | **Active (SSRF Risk)** | `syncFromBloggerSource()` (`backend/server.ts:487`). **Defect**: Unvalidated origin URL allows SSRF (`SEC-05`), and Blogger `apiKey` is stored plaintext inside `cms_documents`. |
| **WhatsApp & SMS Click-to-Chat** | Deep links (`wa.me/`, `sms:`) | Frontend | **Active (Link-only)** | Client-side click-to-chat links using `WHATSAPP_NUMBER` / `CONTACT_PHONE`. No WhatsApp Business Cloud API webhook/delivery automation yet. |

---

## 2. Documented / Installed But Non-Functional Integrations

| Integration | Evidence | Audit Finding |
| :--- | :--- | :--- |
| **SMTP Mail Relay** | `.env.example` (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_SECURE`, `CONTACT_RECEIVER_EMAIL`) & `MAIL_SETUP.md` | **Not implemented.** Zero code reads `SMTP_*` variables and `nodemailer` is not installed. Either implement real `nodemailer` fallback or remove misleading env vars/docs. |
| **Cloudinary Media CDN** | `cloudinary`, `@cloudinary/react`, `@cloudinary/url-gen` in `package.json` | **Unused (0 imports).** Uploads go to local `public/uploads` disk via `multer`. Replace with GCS/S3 or wire Cloudinary properly and remove unused packages. |
| **EmailJS** | `@emailjs/browser` in `package.json` | **Unused (0 imports).** Remove in favor of server-side transactional email service. |

---

## 3. Planned Production Integrations (AFFARI BRIDGE Target Ecosystem)

| Integration | Purpose | Recommended Provider(s) | Implementation Constraints |
| :--- | :--- | :--- | :--- |
| **Cloud Object Storage** | Durable storage & signed private URLs for property galleries, KYC documents, Property Passport deeds, and encrypted Legal Vault attachments | Google Cloud Storage (`@google-cloud/storage`) or AWS S3 | Private buckets for KYC/Passport/Legal Vault; public CDN bucket for approved property photography; magic-byte validation + EXIF stripping. |
| **Maps, Geocoding & Location Intelligence** | Real property pin placement, radius/polygon search, district boundary overlays, and nearby amenities (schools, hospitals, transit) across Sri Lanka | Google Maps Platform (Maps JS, Places, Geocoding) | Provision via Google Maps setup flow; store verified `latitude`/`longitude` on `properties` table; replace hardcoded Colombo coordinates (`6.9271, 79.8612`). |
| **Sri Lanka & International Payments** | Real collection of permitted Affari coordination fees, Partner Node SaaS subscriptions, Diaspora Property Passport annual plans, and featured verified listings | **PayHere** (Sri Lanka LKR cards, Frimi, Genie, bank transfer) + **Stripe** (Diaspora USD/GBP/AUD/EUR) | **NEVER simulate production payments.** Strictly verify HMAC/webhook signatures server-side; enforce zero commission on legal services; maintain non-custody compliance (no unlicensed escrow holding of property purchase principal). |
| **Transactional Email & WhatsApp Business API** | Password resets, email verification, case milestone notifications, quotation alerts, complaint SLA escalations, and expiry reminders | Resend (or Postmark/SES) + Meta WhatsApp Cloud API | Queue-backed asynchronous delivery with retry & dead-letter logging; PDPA opt-in tracking. |
| **Automated Backups & Observability** | Scheduled DB backups, error tracking, uptime probes, structured telemetry | Cloud SQL PITR + Cloud Logging / Sentry / OpenTelemetry | Redact PII, tokens, and legal vault fields before log shipping. |
