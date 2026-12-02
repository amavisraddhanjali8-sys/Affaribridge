# AFFARI BRIDGE — Feature Register & Functional Audit

> **Document Status**: Baseline Enterprise Audit (Pre-Implementation)
> **Audit Policy**: Preserve all existing customer records and working functionality. Classify every feature honestly—flagging incomplete, duplicated, and non-functional modules so no fake dashboards, simulated payments, or placeholder business logic survive into production.

---

## 1. Classification Legend

- **Working**: End-to-end functional with real persistence and verified UI/API flow.
- **Incomplete / Partial**: Core UI or API exists, but critical enterprise mechanics (normalization, auth/RBAC, file uploads, notifications, or persistence) are missing.
- **Duplicated / Legacy Overlap**: Overlapping routes, components, or data flows caused by overlaying AFFARI BRIDGE onto legacy Innovista Fabriconix.
- **Non-Functional / Missing**: Broken, stubbed/placeholder endpoint, or required for production real estate SaaS but not yet built.

---

## 2. AFFARI BRIDGE Real Estate Ecosystem Modules

| Module | Feature | Status | Evidence & Audit Findings |
| :--- | :--- | :--- | :--- |
| **MOD-01 Identity & RBAC** | 3-Step Login (ID/Password + CAPTCHA/PoW + Customer TOTP / Admin Secret Key) | **Working** | `backend/server.ts:1200-1848`; needs hardening (`SEC-01`, `SEC-04`, `SEC-06`, `SEC-08`). |
| **MOD-01 Identity & RBAC** | Firebase Google Sign-In & User Sync | **Working** | `frontend/src/lib/firebase.ts`, `POST /api/auth/firebase-session`. |
| **MOD-01 Identity & RBAC** | Password Reset / Forgot Password | **Non-Functional** | `POST /auth/ResetPassword` creates DB challenge but **never sends email**; `POST /auth/forgot-password` only logs an audit row and returns a placeholder success message. |
| **MOD-01 Identity & RBAC** | 37-Role Multi-Tenant RBAC & Organization Scoping | **Non-Functional / Missing** | Defined only as constants in `shared/affariDomain.ts` (`AFFARI_ROLE_CATALOG`); DB `users.role` is locked to `admin|staff|customer`; `AuthContext.tsx` only knows `admin|customer`. |
| **MOD-02 Marketplace** | Property Browse, Search & Filtering (Intent, Type, District, Text) | **Incomplete / Partial** | `MarketplacePage.tsx` + `GET /api/affari/properties` works against `cms_documents` JSONB, but lacks SQL pagination, geospatial map view, and SEO slug routes. |
| **MOD-02 Marketplace** | Public Property Submission ("List Property" Modal) | **Incomplete / Partial** | `POST /api/affari/properties` auto-approves anonymous posts (`APPROVED`), ignores image uploads (hardcodes `/assets/reference/reference_villa_main.jpg` & Colombo lat/lng), and omits bed/bath/area inputs. |
| **MOD-02 Marketplace** | Saved Properties & Side-by-Side Comparison | **Incomplete / Partial** | Stored only in React `useState` (`savedIds`, `compareIds`) — **lost on every page refresh**. |
| **MOD-02 Marketplace** | Property Verification Workflow (Owner-Provided vs Independently Verified) | **Incomplete / Partial** | Data model cleanly separates both objects, but no inspector/valuer upload workflow or verification audit trail exists. |
| **MOD-02 Marketplace** | Property Enquiry -> Auto Service Case Creation | **Working** | `POST /api/affari/properties/:id/enquire` logs enquiry and spawns a case; needs rate limiting & email/WhatsApp dispatch. |
| **MOD-03 Reverse Demand** | Anonymous Buyer Requirement Publishing & Redacted Feed | **Working** | `ReverseMarketplacePage.tsx` + `redactRequirementForPublicFeed()` masks buyer PII cleanly; needs DB normalization & rate limits. |
| **MOD-03 Reverse Demand** | Off-Market Owner/Agent Responses & Consent-Gated Identity Reveal | **Incomplete / Partial** | Responses can be submitted anonymously without owner verification; **no explicit customer consent-grant workflow** exists to disclose contact details to a chosen respondent. |
| **MOD-04 Partner Nodes** | Public Verified Partner Directory & Application Form | **Incomplete / Partial** | `PartnerNetworkPage.tsx` lists nodes and captures registration requests, but has no KYC file upload, no partner user provisioning, and **no Partner Portal** for partners to log in and work cases. |
| **MOD-04 Partner Nodes** | Capacity Management, SLA Tracking & Node Verification Toggle | **Incomplete / Partial** | Admin can toggle `verified`/`complianceCleared` in `AffariFounderAdmin.tsx`, but SLA breach alerts and real-time capacity rebalancing are not automated. |
| **MOD-05 Service Cases** | 9-Category Service Catalog & Multi-Service Bundle Case Creation | **Working** | `ServicesCatalogPage.tsx` creates multi-category service cases cleanly; needs normalized DB persistence. |
| **MOD-05 Service Cases** | 14-Stage Customer Workspace & Itemised Quotation Acceptance | **Incomplete / Partial** | `CustomerWorkspacePage.tsx` renders cases & allows accept/revision on quotes; unauthenticated visitors see hardcoded demo data; partners cannot submit quotes directly; no document attachment support. |
| **MOD-05 Service Cases** | QA Checkpoint & Customer Acceptance Closure Gate | **Working (JS only)** | Enforced in `affariRoutes.ts`, needs PostgreSQL `CHECK` constraint + dedicated QA Officer sign-off role. |
| **MOD-06 Legal Vault** | Independent Attorney-Client Privilege Vault & Zero Legal Commission | **Non-Functional / Missing** | Promised in `PoliciesAndHelpPage.tsx:100`, but zero privilege isolation exists in storage or API (`SEC-02`); zero legal fee checked only in JS. |
| **MOD-07 Property Passport** | Digital Property Passport Viewer, Record Append & JSON Export | **Incomplete / Partial** | `CustomerWorkspacePage.tsx` appends JSON metadata and exports `.json`; lacks PDF/deed file uploads, expiry reminder notifications, and ownership transfer workflow. |
| **MOD-08 Calculators** | 7 Interactive Real Estate Tools (Mortgage, Affordability, Yield, Rent-vs-Buy, Renovation, Document Readiness, Quiz) | **Working** | `PropertyToolsPage.tsx` + pure unit-tested calculators in `shared/affariDomain.ts` (zero login barrier). |
| **MOD-09 Locations & SEO** | Curated Sri Lanka Location Landing Pages & Admin Editor | **Working (with SEO caveat)** | `LocationLandingPage.tsx`, `LocationsAdmin.tsx`, `LocationShowcaseCarousel.tsx` work cleanly, **but `HashRouter` breaks server-side SEO meta tags** on `/#/locations/:slug`. |
| **MOD-10 Governance & Founder Ops** | First-20 Execution Tracker, Honest CSAT, Tasks, Opportunities, Research, Campaigns, Complaints | **Working** | `AffariFounderAdmin.tsx` + `PoliciesAndHelpPage.tsx` compute real metrics with zero fabricated CSAT; needs relational persistence and automated campaign attribution. |
| **MOD-11 Payments & Billing** | Real Payment Checkout, Invoicing & Subscription Billing | **Non-Functional / Missing** | Not implemented yet. Must integrate real Sri Lanka / global payment gateways (PayHere / Stripe) — **zero simulated payments permitted**. |
| **MOD-12 PDPA Compliance** | Customer Data Export (DSAR) & Account Erasure Workflow | **Non-Functional / Missing** | Promised in `PoliciesAndHelpPage.tsx:118` (*"Users may request data export or deletion via their account portal"*), but no backend or UI exists. |

---

## 3. Preserved Legacy Innovista Fabriconix Modules (Must Retain Compatibility)

| Module | Status | Notes & Overlap Analysis |
| :--- | :--- | :--- |
| **Products & Categories Showcase + Admin CMS** | **Working (Duplicated APIs)** | Full 39-table relational backing; `/designs/*` duplicates `/api/products/*` — keep legacy aliases during deprecation window. |
| **Completed Projects Gallery & Admin Editor** | **Working** | Enforces 3-image cap; linked to architectural fabrication showcase. |
| **Customer Manager, Orders, RFQs & Contact Inquiries** | **Working** | **MUST preserve all existing customer records, orders, and RFQs.** Needs real outbound notification emails (SMTP/Resend). |
| **Site Visit Scheduler + Google Calendar & Gmail OAuth** | **Working (2 defects)** | Client-side Workspace OAuth works; fix unauthenticated `PATCH /api/site-visits/:id` IDOR (`SEC-10`) and add partial unique index against double-booking. |
| **Blogs & Blogger Auto-Sync** | **Working (Security risk)** | Fix SSRF (`SEC-05`) and regex HTML sanitizer (`SEC-11`) before production. |
| **INNOASSIST AI Chatbot & Live Agent Handover** | **Working** | 12 PostgreSQL tables + Gemini integration + live takeover + FAQ/KB/workflow editors. Rebrand prompt/persona for AFFARI BRIDGE while keeping Fabriconix knowledge base; fix session auth (`SEC-17`). |
| **Home Slideshow, Services, Featured Accessories, Page Ads, Related Portals, About Vision/Mission** | **Working** | Preserved CMS modules; review dual branding on `Home.tsx` so AFFARI BRIDGE leads and Innovista is clearly positioned as the Architectural Glazing & Renovation Division. |
| **Admin Security Audit & CSV Export** | **Working** | Audit logs viewer and CSV export functional; restrict secret key display/rotation to Super Admin. |

---

## 4. Non-Functional / Misleading Elements Flagged for Immediate Cleanup

1. **`POST /auth/forgot-password` & `POST /auth/ResetPassword`**: Returns success message claiming recovery instructions were sent, when zero email is dispatched.
2. **PDPA Data Export / Deletion Claim (`PoliciesAndHelpPage.tsx:118`)**: Promises self-service export/deletion in the account portal that is not yet implemented.
3. **Attorney-Client Privilege Claim (`PoliciesAndHelpPage.tsx:100`)**: Promises platform admins cannot view privileged legal files, which is not yet technically enforced.
4. **SMTP Documentation (`MAIL_SETUP.md` & `.env.example` `SMTP_*` vars)**: Documents SMTP mail delivery even though `nodemailer` is not installed and zero backend code reads `SMTP_*`.
5. **Dual Branding Artifacts**: TOTP QR issuer (`"Innovista Fabriconix Admin"` / `"Client"`), verification emails (`"Verify your Innovista Fabriconix email address"`), audit CSV filename (`innovista-web-audit-report`), and `package.json`/`metadata.json` still say Innovista instead of AFFARI BRIDGE.
