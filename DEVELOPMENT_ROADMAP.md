# AFFARI BRIDGE — Development Roadmap & Safest Implementation Sequence

> **Document Status**: Baseline Architectural Roadmap (Pre-Implementation)
> **Core Principle**: **Security & Data Safety First, Zero-Downtime Expand-and-Contract Migration Second, Modular Feature Build Third.** Preserve all existing Innovista customer records and working features throughout every phase. Every completed stage MUST update `DEVELOPMENT_REGISTER.md` and all impacted registers.

---

## 1. Why This Implementation Sequence Is the Safest

1. **No new features before closing Critical/High security holes** (`SEC-01`–`SEC-12`): Launching partner portals or paid listings while default admin passwords (`admin29`), unmoderated anonymous publishing, SSRF, and wildcard CORS exist would expose customer PII and production infrastructure immediately.
2. **No Affari UI expansion on top of the JSONB blob**: Adding property media, partner portals, or payments on `cms_documents.affari_bridge_ecosystem_v1` would compound lost-update data corruption and make later migration far riskier.
3. **Zero-downtime expand-and-contract DB migration** preserves 100% of existing Innovista tables (`users`, `orders`, `rfq_requests`, `appointments`, `products`, `blog_posts`) and archives the legacy JSONB snapshot before switching reads/writes.
4. **Real integrations only**: Payment processing (Phase 5) is sequenced *after* multi-tenant RBAC, normalized case/quotation tables, and legal zero-commission constraints are enforced at the database level.

---

## 2. Phased Implementation Sequence

### Phase 0 — Backup Baseline, Security Hardening & Operational Fixes (Highest Priority)
*Objective: Eliminate all Critical/High vulnerabilities, fix broken auth/mail/start scripts, and establish versioned SQL migrations without breaking any existing route.*

- **P0.1 Backup & Migration Baseline**: Execute full backup drill (`DATABASE_SCHEMA.md` §4); generate baseline Drizzle SQL migrations (`./drizzle/0000_baseline.sql`); add partial unique index on `appointments(visit_date, slot_time) WHERE status <> 'CANCELLED'` after deduplication check.
- **P0.2 Secret, Auth & Session Hardening**: Remove hardcoded `"admin29"` and `"A9HF-4K28@"` defaults (`SEC-01`); require dedicated `APP_AUTH_SECRET` & `DATA_ENCRYPTION_KEY` in prod (`SEC-08`); enforce JWT `alg === "HS256"` check; remove `GET /api/auth/refresh` query-param token (`SEC-12`); fix `POST /api/auth/check-status` enumeration/PII leak (`SEC-04`); remove production `verificationPreview.code` leak (`SEC-06`); disable silent `memoryStore.ts` fallback in `NODE_ENV=production`.
- **P0.3 Endpoint & Network Hardening**: Restrict CORS to `CORS_ALLOWED_ORIGINS` (`SEC-03`); add `helmet` security headers & lower JSON body cap to `1mb` (`SEC-13`, `SEC-18`); patch Blogger SSRF with host allowlist + private-IP DNS block (`SEC-05`); fix `PATCH /api/site-visits/:id` IDOR (`SEC-10`); require auth + `PENDING_REVIEW` on `POST /api/affari/properties` and per-user auth/rate-limiting on `/report` + all `/api/affari/*` mutations (`SEC-07`); replace regex blog sanitizer with `DOMPurify` + `sanitize-html` (`SEC-11`).
- **P0.4 Functional Auth Mail & Runtime Fixes**: Wire real Resend/SMTP dispatch to `POST /auth/ResetPassword` & `POST /auth/forgot-password` (re-brand templates to AFFARI BRIDGE); fix `"start"` script in `package.json` & add graceful `SIGTERM` DB pool shutdown; prune dead unused packages (`cloudinary`, `@emailjs/browser`, `motion`, `@react-spring/web`, `lucide-react`, `@fortawesome/*`).
- **Rollback Gate**: Zero schema drops; all changes reversible by container rollback; 173 existing tests + new security regression tests must pass 100%.

---

### Phase 1 — Multi-Tenant RBAC & Normalized AFFARI BRIDGE Database Migration
*Objective: Move AFFARI BRIDGE off the single JSONB blob onto indexed relational PostgreSQL tables and activate multi-tenant organization RBAC.*

- **P1.1 Multi-Tenant Identity Schema**: Add `organizations`, `rbac_roles`, `user_organization_roles`, and `partner_kyc_documents` tables; seed the 37 `AFFARI_ROLE_CATALOG` roles; keep `users.role` intact for backward compatibility with all legacy Innovista routes.
- **P1.2 Normalized Real Estate Schema**: Create `properties`, `property_media`, `property_reports`, `property_bookmarks`, `property_enquiries`, `reverse_requirements`, `reverse_requirement_responses`, `service_cases`, `case_node_assignments`, `case_quotations` (with DB `CHECK` enforcing zero legal commission), `case_messages`, `legal_privilege_vault_entries`, `property_passports`, `passport_records`, `complaints`, `location_guides`, and `founder_*` tables.
- **P1.3 Idempotent Backfill & Dual-Flag Cutover**: Run transactional backfill from `affari_bridge_ecosystem_v1` and `affari_locations_cms`, archive snapshots, switch `/api/affari/*` behind `AFFARI_RELATIONAL_STORE=true`, and add `supertest` API + cross-tenant isolation integration tests.
- **P1.4 Frontend Auth Context Upgrade**: Extend `AuthContext.tsx` to carry active `organizationId` and `roles[]`, move refresh token to `HttpOnly` cookie, wire `logout()` to `POST /auth/logout`, and add `RequireRoleRoute` guard.
- **Rollback Gate**: Pre-migration snapshot verified; toggle `AFFARI_RELATIONAL_STORE=false` reverts cleanly if anomalies arise within 72h soak period.

---

### Phase 2 — Modular Backend Decomposition, Cloud Storage & Query Optimization
*Objective: Decompose the 6,364-line `backend/server.ts` monolith into domain modules, eliminate ephemeral disk uploads, and remove full-table scan bottlenecks.*

- **P2.1 Domain Router Extraction**: Split `backend/server.ts` into modular routers under `backend/modules/` (`identity`, `marketplace`, `reverseDemand`, `partnerNodes`, `caseEngine`, `legalVault`, `passport`, `locations`, `founderOps`, `legacyFabriconix`) with `zod` request validation and `pino` structured logging.
- **P2.2 Cloud Object Storage Integration**: Replace local `public/uploads` disk writes with Google Cloud Storage (or S3) signed upload/download URLs + `file-type` magic-byte verification + EXIF stripping.
- **P2.3 Repository Query & Caching Refactor**: Replace JS-filtered full-table scans in `backend/db/repositories.ts` with parameterized SQL `WHERE` + `LIMIT/OFFSET` pagination; batch message inserts in `upsertChatSession()`; cache `buildSeoHtml()` metadata with 60s TTL + invalidation on CMS write.
- **P2.4 BrowserRouter + SEO Alignment**: Migrate `PageRoute.tsx` from `HashRouter` to `BrowserRouter` with automatic `/#/...` redirect shim so clean URLs (`/marketplace`, `/locations/colombo-05`, `/products/:slug`) receive accurate SSR OpenGraph & canonical tags.

---

### Phase 3 — Production Real Estate Marketplace, Verification & Reverse Demand
*Objective: Upgrade public-facing marketplace and reverse-demand workflows from MVP to production grade.*

- **P3.1 Full Property Listing & Moderation Workflow**: Multi-image/floorplan upload (via signed URLs), structured specs (bed/bath/perches/sq.ft/utilities), real Google Maps pin picker (replacing hardcoded Colombo lat/lng), owner/agent self-edit portal, and moderator approval queue (`PENDING_REVIEW -> APPROVED`).
- **P3.2 Persistent Bookmarks, Comparison & Saved Alerts**: Persist saved properties (`property_bookmarks`) and saved searches per authenticated user with email/WhatsApp new-match notifications.
- **P3.3 Independent Verification Audit Trail**: Dedicated inspector/valuer workflow to attach verification findings (`ownershipStatus`, `documentReadiness`, `inspectionStatus`, `environmentalRiskSummary`) separately from owner claims with timestamped verifier attribution.
- **P3.4 Reverse Demand Consent-Gated Reveal**: Verified owner/agent off-market response submission + explicit buyer "Grant Contact Consent" button recording PDPA consent timestamp before unlocking contact details.

---

### Phase 4 — Partner Node Portals, Legal Privilege Vault & Property Passport
*Objective: Deliver the multi-tenant professional ecosystem and strictly enforce Sri Lankan legal privilege and PDPA compliance.*

- **P4.1 Partner Node Workspace Portal (`/partner-portal`)**: Dedicated tenant-isolated portal for Lawyers, Valuers, Surveyors, Contractors, Agencies, Banks, and Innovista Fabrication division to upload KYC credentials, manage case capacity, submit itemised quotations directly, update milestones, and communicate with assigned clients.
- **P4.2 Independent Attorney-Client Privilege Vault**: Isolated encrypted workspace for legal nodes and their clients (`legal_privilege_vault_entries`) where platform admins/staff receive HTTP `403 Forbidden` (verified by automated negative security tests), with DB-enforced zero legal commission (`affari_coordination_fee_lkr = 0`).
- **P4.3 Full Digital Property Passport**: Private signed-URL document vault (deeds, survey plans, COC, tax receipts, warranties), automated expiry reminders (insurance, lease, municipal rates), PDF summary export, and verified ownership-transfer handoff.
- **P4.4 Sri Lanka PDPA Self-Service Portal**: Authenticated DSAR JSON/ZIP export (`POST /api/v1/me/data-export`) and account erasure/anonymization workflow (`POST /api/v1/me/erasure-request`) fulfilling the commitment in `PoliciesAndHelpPage.tsx`.

---

### Phase 5 — Real Payments, Billing & Unified Communications
*Objective: Monetize legally compliant revenue streams using real licensed gateways—zero simulated payments.*

- **P5.1 Real Payment Gateway Integration**: Integrate **PayHere** (Sri Lanka LKR) and **Stripe** (international diaspora currencies) for permitted Affari coordination fees, Partner Node SaaS subscriptions, Diaspora Property Passport annual plans, and verified featured listing boosts—with HMAC/webhook signature verification and immutable `payment_transactions` ledger.
- **P5.2 Automated Invoicing & Fee Transparency**: Generate itemized LKR/USD PDF tax invoices clearly separating provider fee, Affari coordination fee (always `0` on legal services), and statutory government charges.
- **P5.3 Unified Notification Engine & AI Rebrand**: Queue-backed transactional Email (Resend/SMTP) + WhatsApp Business Cloud API alerts for case milestones, quotes, and complaints; rebrand INNOASSIST AI prompts and knowledge base for AFFARI BRIDGE real estate guidance while preserving Innovista glazing expertise.

---

### Phase 6 — Enterprise Observability, Load Testing & Commercial Launch
*Objective: Prepare for scale, investor/enterprise audits, and sustained Sri Lanka + diaspora growth.*

- **P6.1 Observability & Alerting**: Structured logs (`pino`), health readiness/liveness probes, slow-query monitoring, SLA breach alerts, and error tracking with strict PII redaction.
- **P6.2 Performance, Load & E2E Regression Suite**: Playwright E2E coverage of all core journeys + k6 load testing on marketplace search and concurrent bookings + automated monthly backup restore drills.
- **P6.3 First-20 Execution & Commercial Launch**: Launch Partner Node subscription tiers, Diaspora Property Care packages, and district SEO campaigns tracked honestly inside the Founder Executive Command Center.
