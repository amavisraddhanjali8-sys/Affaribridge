# AFFARI BRIDGE — API Register

> **Document Status**: Baseline Enterprise Audit (Pre-Implementation)
> **Total Audited Endpoints**: ~170 route handlers across `backend/server.ts` (6,364 LOC) and `backend/routes/affariRoutes.ts` (1,440 LOC).
> **Base Path**: Served on port `3000` alongside Vite/static SPA.

---

## 1. Legend & Auth Middleware Taxonomy

- **Public**: No authentication required.
- **`optionalAuth`**: Parses Bearer JWT / Firebase ID token if provided, otherwise continues anonymously (`req.user = undefined`).
- **`requireAuth`**: Requires valid custom HMAC-SHA256 JWT or Firebase ID token (`admin | staff | customer`).
- **`requireAdminOrStaff`**: Requires `req.user.role` in `['admin', 'staff']`.
- **Rate Limiters** (currently in-memory, non-distributed):
  - `strictLoginRateLimiter` (10 req / 15 min per IP)
  - `authRateLimiter` (25 req / 15 min per IP)
  - `publicSubmissionRateLimiter` (15 req / 15 min per IP)
  - `chatbotRateLimiter` (30 req / 1 min per IP)

---

## 2. AFFARI BRIDGE Ecosystem APIs (`backend/routes/affariRoutes.ts`)

| Method | Endpoint | Auth | Rate Limit | Persistence | Audit Status & Gaps |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/affari/bootstrap` | Public | None | `cms_documents` JSONB | Working (returns catalog, intentions, counts); uncached JSONB read. |
| `GET` | `/api/affari/properties` | Public | None | `cms_documents` JSONB | Working (filters in JS memory); **no pagination**, no geospatial search. |
| `GET` | `/api/affari/properties/:id` | Public | None | `cms_documents` JSONB | Working; no view counter or SEO slug lookup. |
| `POST` | `/api/affari/properties` | `optionalAuth` | **NONE** | `cms_documents` JSONB | **HIGH RISK**: Auto-sets `moderationStatus: "APPROVED"` even for anonymous users; ignores uploaded photos (hardcodes placeholder villa image & Colombo lat/lng). |
| `PATCH` | `/api/affari/properties/:id` | `requireAdminOrStaff` | None | `cms_documents` JSONB | Working for admin; property owners/agents cannot edit their own listings. |
| `POST` | `/api/affari/properties/:id/report` | **Public** | **NONE** | `cms_documents` JSONB | **HIGH RISK (DoS)**: 3 unauthenticated calls auto-suspend (`UNDER_REVIEW`) any live listing. |
| `POST` | `/api/affari/properties/:id/enquire` | `optionalAuth` | **NONE** | `cms_documents` JSONB | Working (creates enquiry + service case); missing rate limiter & email dispatch. |
| `GET` | `/api/affari/requirements` | `optionalAuth` | None | `cms_documents` JSONB | Working (redacts buyer PII for public via `redactRequirementForPublicFeed`). |
| `POST` | `/api/affari/requirements` | `optionalAuth` | **NONE** | `cms_documents` JSONB | Working; missing rate limiter, spam protection & expiry cron. |
| `POST` | `/api/affari/requirements/:id/respond` | `optionalAuth` | **NONE** | `cms_documents` JSONB | Working; allows unauthenticated respondents without verified owner/agent check. |
| `GET` | `/api/affari/nodes` | `optionalAuth` | None | `cms_documents` JSONB | Working (strips `privateCommercialTerms` for non-admin). |
| `POST` | `/api/affari/nodes/register` | `optionalAuth` | **NONE** | `cms_documents` JSONB | Incomplete: No KYC document upload, no partner user account provisioning, no rate limit. |
| `PATCH` | `/api/affari/nodes/:id/status` | `requireAdminOrStaff` | None | `cms_documents` JSONB | Working (verify/compliance/suspend toggles). |
| `GET` | `/api/affari/cases` | `optionalAuth` | None | `cms_documents` JSONB | **Privacy/UX Gap**: Returns hardcoded seeded demo preview cases when unauthenticated; no partner-scoped filtering. |
| `POST` | `/api/affari/cases` | `optionalAuth` | **NONE** | `cms_documents` JSONB | Working; missing rate limit & real coordinator notification. |
| `PATCH` | `/api/affari/cases/:id` | `requireAuth` | None | `cms_documents` JSONB | Partial: Enforces QA + customer acceptance before closure in JS, but no partner-node scoped permissions. |
| `POST` | `/api/affari/cases/:id/quotations` | `requireAdminOrStaff` | None | `cms_documents` JSONB | Partial: Blocks non-zero Affari fee on `legal_services`, but partners cannot submit their own quotes. |
| `PATCH` | `/api/affari/cases/:id/quotations/:quoteId` | `requireAuth` | None | `cms_documents` JSONB | Working (customer accept / revision request). |
| `POST` | `/api/affari/cases/:id/messages` | `requireAuth` | None | `cms_documents` JSONB | Partial: No legal-privilege separation from platform admins; no attachment support. |
| `GET` | `/api/affari/passports` | `optionalAuth` | None | `cms_documents` JSONB | Returns demo passport when unauthenticated; lacks document file storage. |
| `POST` | `/api/affari/passports/:id/records` | `requireAuth` | None | `cms_documents` JSONB | Working (appends JSON metadata only; no file attachments or expiry alerts). |
| `POST` | `/api/affari/complaints` | `optionalAuth` | **NONE** | `cms_documents` JSONB | Working; missing rate limit, SLA escalation, and QA officer notifications. |
| `PATCH` | `/api/affari/complaints/:id` | `requireAdminOrStaff` | None | `cms_documents` JSONB | Working. |
| `GET` | `/api/affari/founder/overview` | `requireAdminOrStaff` | None | `cms_documents` JSONB | Working (honest CSAT/First-20/BI aggregation from JSONB). |
| `POST` / `PATCH` | `/api/affari/founder/first20` (`/:id`) | `requireAdminOrStaff` | None | `cms_documents` JSONB | Working. |
| `POST` / `PATCH` | `/api/affari/founder/tasks` (`/:id`) | `requireAdminOrStaff` | None | `cms_documents` JSONB | Working. |
| `POST` / `PATCH` | `/api/affari/founder/opportunities` (`/:id`) | `requireAdminOrStaff` | None | `cms_documents` JSONB | Working (deterministic weighted score). |
| `POST` | `/api/affari/founder/research` | `requireAdminOrStaff` | None | `cms_documents` JSONB | Working. |
| `POST` / `PATCH` | `/api/affari/founder/campaigns` (`/:id`) | `requireAdminOrStaff` | None | `cms_documents` JSONB | Working. |
| `GET` | `/api/affari/locations` & `/:slug` | Public | None | `cms_documents` JSONB | Working (merges location guide with matching marketplace listings). |
| `PUT` / `POST` / `DELETE` | `/api/affari/locations` (`/:slug`, `/:id`, `/reorder`) | `requireAdminOrStaff` | None | `cms_documents` JSONB | Working. |

---

## 3. Core Platform, Health, Media & Identity APIs (`backend/server.ts`)

### 3.1 Health & Media Assets

| Method | Endpoint | Auth | Rate Limit | Status & Audit Notes |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | None | Working (`SELECT 1` + fallback flag); should also report readiness vs liveness separately. |
| `POST` | `/api/upload` | `requireAuth` | None | **Risk**: Writes to ephemeral `public/uploads` disk; 100MB cap; extension-only check (no magic-byte verification). |
| `GET` | `/api/media` | `requireAdminOrStaff` | None | Full-table scan + JS filter. |
| `POST` | `/api/media` | `requireAuth` | None | Working (external link / metadata registration). |
| `DELETE` | `/api/media/:id` | `requireAdminOrStaff` | None | Deletes DB record only; does not unlink local file from `public/uploads`. |

### 3.2 Authentication, Security Challenges, MFA & Audit Logs

| Method | Endpoint | Auth | Rate Limit | Status & Audit Notes |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/auth/captcha` | Public | `authRateLimiter` | Working (SVG CAPTCHA + PoW nonce challenge). |
| `POST` | `/api/auth/check-status`, `/auth/check-status` | Public | `authRateLimiter` | **HIGH VULNERABILITY**: Unauthenticated account enumeration + returns `userSummary` (id, username, name, email, role, totpEnabled). |
| `GET` | `/api/auth/bootstrap-status` | Public | None | Working (checks if admin exists). |
| `POST` | `/api/auth/bootstrap-admin` | Public | `strictLoginRateLimiter` | Working (first-run admin creation when 0 admins exist). |
| `POST` | `/api/auth/login`, `/auth/login`, `/customer/login` | Public | `strictLoginRateLimiter` | Working 3-step login Step 1 (password + brute-force 5-attempt lockout). |
| `POST` | `/api/auth/login/verify-captcha`, `/auth/login/verify-captcha` | Public (step token) | `strictLoginRateLimiter` | Working Step 2 (CAPTCHA + PoW + behavioral telemetry). |
| `POST` | `/api/auth/verify-totp`, `/api/auth/login/verify-customer-totp` | Public (mfa token) | `strictLoginRateLimiter` | Working Step 3A (Customer TOTP verification / inline enrollment). |
| `POST` | `/api/auth/login/verify-admin-secret`, `/auth/login/verify-admin-secret` | Public (mfa token) | `strictLoginRateLimiter` | Working Step 3B — **CRITICAL**: Default secret key hardcoded (`A9HF-4K28@`). |
| `GET` / `POST` | `/auth/refresh`, `/api/auth/refresh` | Public (refresh token) | None | **HIGH RISK**: `GET` accepts `refreshToken` in URL query string (log leak); access tokens never checked for revocation. |
| `POST` | `/api/auth/firebase-session` | `requireAuth` | None | Working (syncs Firebase Google Sign-In user to PostgreSQL). |
| `POST` | `/api/auth/send-verification-email` | `optionalAuth` | `authRateLimiter` | **HIGH RISK**: Returns plaintext `verificationPreview.code` in HTTP response if `RESEND_API_KEY` is unset; HTML injection on `user.name`. |
| `POST` | `/api/auth/verify-email`, `/customer/verify-email` | `optionalAuth` | `authRateLimiter` | Working (6-digit code or link token). |
| `GET` / `POST` | `/api/admin/totp/status`, `/setup`, `/enable`, `/disable` | `requireAdminOrStaff` | None | Working (TOTP issuer still hardcoded to `"Innovista Fabriconix Admin"`). |
| `GET` / `POST` | `/api/admin/secret-key`, `/recreate` | `requireAdminOrStaff` | None | **MEDIUM RISK**: Returns plaintext global secret key to any `staff` user; `staff` can rotate global key. |
| `PATCH` | `/api/admin/customers/:id/status` | `requireAdminOrStaff` | None | Working (verify/suspend + revokes refresh sessions). |
| `GET` | `/api/admin/audit-logs`, `/export.csv` | `requireAdminOrStaff` | None | Working (audit log viewer & CSV export; filename hardcoded `innovista-web-audit-report`). |
| `GET`/`POST`/`PUT`/`DELETE` | `/api/users` (`/:id`) | `requireAdminOrStaff` | None | Working (legacy 3-role CRUD). |
| `POST`/`GET`/`DELETE` | `/auth/register`, `/auth/getAllAdmins`, `/auth/RemoveAdmin` | `requireAdminOrStaff` | None | Duplicated legacy aliases of `/api/users`. |
| `POST` | `/auth/ResetPassword` | Public | `authRateLimiter` | **NON-FUNCTIONAL**: Generates token in DB but **never dispatches any reset email**. |
| `POST` | `/auth/forgot-password` | Public | `authRateLimiter` | **PLACEHOLDER**: Only writes audit log; does not create token or send email. |
| `POST` | `/api/auth/change-password` | `requireAuth` | None | Working (verifies old password + revokes sessions). |
| `POST` | `/auth/logout` | `optionalAuth` | None | Working (revokes refresh token), but `AuthContext.logout()` does not always invoke it. |
| `GET` | `/admin/summary` | `requireAdminOrStaff` | None | Working (8 parallel full-table loads). |

---

## 4. Legacy Fabriconix, CMS, Appointments & INNOASSIST AI APIs (`backend/server.ts`)

| Domain | Endpoints | Auth Pattern | Audit Notes |
| :--- | :--- | :--- | :--- |
| **Projects** | `GET /projects/getAllProjects`, `POST /projects/createProject`, `PUT /projects/updateProject`, `DELETE /projects/deleteProject` | Public read / `requireAdminOrStaff` write | Working (preserves 3-image cap). |
| **Products & Legacy Designs** | `GET/POST/PUT/DELETE /api/products(/:id)` + duplicated `/designs/all`, `/designs/byCategory`, `/designs/DesignDetails`, `/designs/:id`, `/designs/create`, `/designs/deleteDesign`, `/designs/updateDesign`, `/designs/:id/related` | Public read / `requireAdminOrStaff` write | Working but **duplicated** endpoint surface (9 legacy `/designs/*` routes duplicate `/api/products/*`). |
| **Customers (Legacy)** | `GET /customer/getAllCustomers`, `POST /customer/Customer_register`, `PUT /customer/updateCustomer`, `DELETE /customer/deleteCustomer`, `GET /customer/profile`, `PUT /customer/updateProfile`, `POST /customer/verifyCustomer` | Mixed `requireAuth` / `requireAdminOrStaff` | Working; **MUST preserve** existing customer records and profile contracts. |
| **Orders, RFQs & Inquiries** | `GET /order/getAllOrders`, `POST /order/createOrder`, `PUT /order/ChangeStates`, `GET/POST/PATCH /api/rfq(/:id)`, `GET/POST/PATCH /api/contact-inquiries(/:id)` | Public submit (rate-limited) / `requireAuth` / `requireAdminOrStaff` | Working; no server-side email alert to sales team (SMTP not implemented). |
| **Feedback & Notifications** | `GET/POST/PUT/PATCH/DELETE /feedback/*`, `GET /Notification/getalerts`, `POST /Notification/markAsRead` | Public read & submit / `requireAdminOrStaff` manage | Working. |
| **Site CMS & Home Editors** | `/about/{vision-mission,hero-slides,partners,clients}`, `/products/cms`, `/products/categories` & `/api/categories` (CRUD, reorder, apply-theme), `/api/hero-themes`, `/ads/cms(/:pageKey/ads/:adId)`, `/api/resources/download/:id`, `/api/resources/portals(/:id)`, `/api/site-settings`, `/api/home-slideshow(/slides/:id)`, `/api/home-services(/items/:id)`, `/api/home-featured-products(/accessories/:id)` | Public read / `requireAdminOrStaff` write | Working; ~45 CMS endpoints backed by `cms_documents`, `categories`, `related_portals`. |
| **Blogs & Blogger Sync** | `GET/POST/PUT/DELETE /api/blogs(/:id)` & `/api/blog-posts(/:id)`, `POST /api/blogs/sync-blogger`, `PUT /api/blogs/config`, `PUT /api/blogs/home-selection` | Public read / `requireAdminOrStaff` write | **HIGH VULNERABILITY**: `POST /api/blogs/sync-blogger` has **SSRF** (fetches arbitrary admin-supplied origins without host allowlist or private IP blocking); stores Blogger `apiKey` plaintext in `cms_documents`. |
| **Site Visits / Appointments** | `GET/POST/PUT/DELETE /api/site-visits/slots(/:slotId)` & `/api/appointments/slots`, `GET/POST/PATCH /api/site-visits(/:id)` & `/api/appointments(/:id)`, `GET /api/site-visits/schedule`, `PUT/DELETE /api/site-visits/schedule/monthly(/:monthKey)`, `POST/PATCH/DELETE /api/site-visits/dates(/:date)`, `POST /api/site-visits/slots/toggle-block` | Public schedule & submit / `requireAuth` list / `requireAdminOrStaff` manage | **HIGH VULNERABILITY**: `PATCH /api/site-visits/:id` uses `optionalAuth` allowing unauthenticated modification of `calendarEventId` & `emailSent` (IDOR). **Race condition** on slot booking. |
| **INNOASSIST AI Chatbot** | `GET/PUT /api/chatbot/config`, `GET /api/chatbot/admin/bundle`, `POST/PUT/DELETE /api/chatbot/faqs/:id`, `POST/PUT/DELETE /api/chatbot/kb/{preview,documents/:id}`, `GET/POST/DELETE /api/chatbot/workflows/:id`, `POST /api/chatbot/upload`, `POST /api/chatbot/ask`, `GET/POST /api/chatbot/session/:sessionId/{handover,feedback}`, `GET/POST /api/chatbot/sessions/:id/{history,takeover,reply,return-ai,note,assign,status}`, `GET/POST/DELETE /api/chatbot/unanswered/:id`, `GET/PATCH/POST /api/chatbot/leads/:id(/sync-rfq)`, `GET /api/chatbot/analytics(/export.csv)`, `POST /api/chatbot/ai-cache/clear` | Public chat (`chatbotRateLimiter`) / `requireAdminOrStaff` admin | Working (27 endpoints); **MEDIUM RISK**: `GET /api/chatbot/session/:sessionId` allows anyone who guesses/knows a sessionId to read transcript; potential ReDoS via custom admin workflow regexes. |

---

## 5. Missing Production APIs Required for Target AFFARI BRIDGE Ecosystem

| Domain | Required New Endpoints |
| :--- | :--- |
| **Tenant & Partner Auth** | `POST /api/v1/organizations/:orgId/invitations`, `GET /api/v1/me/memberships`, `POST /api/v1/auth/switch-organization`, `POST /api/v1/auth/password-reset/request` (real email), `POST /api/v1/auth/password-reset/confirm` |
| **Owner / Agent Property Lifecycle** | `POST /api/v1/properties/:id/media` (signed GCS/S3 upload), `PUT /api/v1/properties/:id` (owner/agent scoped), `POST /api/v1/properties/:id/submit-verification`, `GET/POST/DELETE /api/v1/me/bookmarks` |
| **Reverse Demand Consent** | `POST /api/v1/requirements/:id/responses/:respId/grant-consent`, `PATCH /api/v1/requirements/:id/status` |
| **Partner Node Portal** | `GET /api/v1/partner/cases`, `POST /api/v1/partner/cases/:id/quotations`, `POST /api/v1/partner/kyc-documents`, `PATCH /api/v1/partner/capacity` |
| **Legal Privilege Vault** | `GET/POST /api/v1/legal-vault/cases/:caseId/entries` (strictly client + assigned legal chamber; 403 for platform admins) |
| **Real Payments & Billing** | `POST /api/v1/payments/checkout-session` (PayHere / Stripe), `POST /api/v1/webhooks/payhere`, `POST /api/v1/webhooks/stripe`, `GET /api/v1/invoices/:id/pdf` |
| **PDPA Compliance** | `POST /api/v1/me/data-export`, `POST /api/v1/me/erasure-request` |
