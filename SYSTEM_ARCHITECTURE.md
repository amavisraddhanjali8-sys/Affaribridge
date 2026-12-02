# AFFARI BRIDGE — System Architecture

> **Document Status**: Baseline Enterprise Audit (Pre-Implementation)
> **Repository**: AFFARI BRIDGE Real Estate Service Ecosystem (with preserved Innovista Fabriconix Division)
> **Audit Date**: 2026-12-01
> **Governance**: Every subsequent development stage MUST update this document alongside `DEVELOPMENT_REGISTER.md` and `CHANGELOG.md`.

---

## 1. Executive Architectural Overview

The current codebase operates as a **dual-identity monolithic full-stack TypeScript application**:

1. **Legacy Foundation — Innovista Metal Fabriconix (Pvt) Ltd**: A complete architectural aluminium/glazing showcase, product catalog, project gallery, RFQ/order management, site-visit scheduler (with Google Calendar & Gmail OAuth), blog/Blogger sync, CMS, and **INNOASSIST AI** customer-support chatbot backed by 39 normalized PostgreSQL tables.
2. **Overlaid Ecosystem — AFFARI BRIDGE Realtors**: An intention-first Sri Lankan real estate marketplace, anonymous reverse property demand board, verified independent partner node network, 14-stage service case orchestrator, digital property passport, financial calculators, location landing pages, and founder executive command center.

**Core Architectural Finding**: While the legacy Innovista subsystem is backed by normalized relational PostgreSQL tables via Drizzle ORM, **the entire AFFARI BRIDGE real estate domain is currently persisted inside two monolithic JSONB blobs in `cms_documents`** (`affari_bridge_ecosystem_v1` and `affari_locations_cms`), served through a 1,440-line router (`backend/routes/affariRoutes.ts`) mounted inside a 6,364-line monolithic Express server (`backend/server.ts`).

---

## 2. Current Technology Stack

| Layer | Technology | Version / Details | Source Location |
| :--- | :--- | :--- | :--- |
| **Frontend Runtime** | React + TypeScript | React `19.1.1`, TS `~5.8.3` | `frontend/src/` |
| **Build Tool** | Vite | `7.1.2` (`root: frontend/`, `outDir: dist/`) | `vite.config.ts` |
| **Routing** | React Router DOM | `7.8.2` (**`HashRouter`** — SEO mismatch with server SEO injector) | `frontend/src/Context/PageRoute.tsx` |
| **UI & Styling** | Tailwind CSS v4 + Ant Design v5 + CSS Modules + Styled Components | `@tailwindcss/vite 4.1.13`, `antd 5.28.1`, 22 `.module.css` files, `styled-components 6.1.19` (1 file) | `frontend/src/index.css`, `frontend/src/cssModules/` |
| **Animation / 3D** | Framer Motion, GSAP, Lenis, Three.js, Swiper | `framer-motion 12.23.12`, `gsap 3.13.0`, `lenis 1.3.16`, `three 0.187.0`, `swiper 12.0.3` | `frontend/src/components/` |
| **HTTP Client** | Axios (with custom GET cache + 401 refresh queue) | `axios 1.12.2` | `frontend/src/Context/AxiosConfig.tsx` |
| **Backend Runtime** | Node.js ESM + Express 5 + `tsx` | `express 5.3.0`, `tsx 4.23.15` | `backend/server.ts` |
| **ORM & Database** | Drizzle ORM + `pg` (PostgreSQL / Cloud SQL) | `drizzle-orm 0.45.4`, `drizzle-kit 0.31.11`, `pg 8.23.1` | `backend/db/` |
| **Fallback Store** | In-Memory Store (`memoryStore.ts`, `memoryRepositories.ts`) | Automatic 15s circuit-breaker fallback when `SQL_*` missing or unreachable | `backend/db/index.ts` |
| **Auth / Identity** | Custom HMAC-SHA256 JWT + Scrypt + TOTP 2FA + Admin Secret Key + Firebase Auth / Admin SDK | `firebase 12.11.0`, `firebase-admin 14.5.1`, `qrcode 1.5.4` | `backend/middleware/auth.ts`, `backend/utils/securityHelpers.ts` |
| **AI Engine** | Google GenAI SDK (`gemini-4-hydrogen`) | `@google/genai 3.3.0` | `backend/services/innoassistEngine.ts` |
| **File Uploads** | Multer (Local Disk `public/uploads`) | `multer 2.5.0`, 100 MB cap | `backend/server.ts` |
| **Shared Domain** | Pure TypeScript domain helpers & calculators | 19 helper modules + 19 test suites | `shared/` |
| **Testing** | Node Built-in Test Runner (`node --import tsx --test`) | 173 unit tests across 13 suites (all pure/unit) | `backend/**/*.test.ts`, `shared/*.test.ts`, `frontend/src/utils/*.test.ts` |

---

## 3. Current System Topology & Data Flow

```text
+----------------------------------------------------------------------------------+
|                           BROWSER (React 19 SPA - HashRouter)                    |
|  Public Affari Pages | Legacy Innovista Pages | Customer Portal | Admin Portal   |
|  AxiosConfig (GET TTL cache + Bearer sessionStorage JWT + 401 Refresh Queue)     |
|  Client-side Google Workspace OAuth (Calendar + Gmail direct REST calls)         |
+----------------------------------------+-----------------------------------------+
                                         | HTTPS / JSON / Multipart
                                         v
+----------------------------------------------------------------------------------+
|               EXPRESS 5 MONOLITH (backend/server.ts — 6,364 LOC)                 |
|  - Wildcard CORS (*) & 50MB JSON body parser                                     |
|  - In-memory IP rate limiters (unbounded Map; NOT applied to /api/affari/*)      |
|  - Dual Auth Middleware: Custom HMAC-SHA256 JWT OR Firebase ID Token             |
|  - Legacy Routes (~130 endpoints) + Affari Router (backend/routes/affariRoutes)  |
|  - SSR HTML Meta Injector (buildSeoHtml) — runs 7 uncached DB queries/request    |
|  - Static Asset Serving: dist/ + public/uploads/ (ephemeral container disk)      |
+--------------------+----------------------------------+--------------------------+
                     |                                  |
                     v                                  v
+----------------------------------------+  +--------------------------------------+
|  PostgreSQL / Cloud SQL (39 tables)    |  |  External Services                   |
|  - 38 normalized Innovista/AI tables   |  |  - Gemini API (INNOASSIST AI)        |
|  - cms_documents (JSONB key-value):    |  |  - Resend API (email verify only)    |
|    * affari_bridge_ecosystem_v1 (ALL   |  |  - Blogger Feeds/API v3 (blog sync)  |
|      13 Affari domain collections!)    |  |  - Firebase Auth (Google sign-in)    |
|    * affari_locations_cms              |  +--------------------------------------+
|  Fallback: memoryStore.ts (ephemeral)  |
+----------------------------------------+
```

---

## 4. Identified Architectural & Performance Bottlenecks

| ID | Category | Current Defect | Production Impact |
| :--- | :--- | :--- | :--- |
| **ARCH-01** | Data Architecture | All 13 Affari Bridge entities stored in one `cms_documents` JSONB row (`affari_bridge_ecosystem_v1`) with full read-modify-write on every mutation (`backend/db/affariStore.ts`). | **Lost updates** under concurrent requests; zero SQL indexing, foreign keys, pagination, or row-level tenant isolation; O(N) serialization on every write. |
| **ARCH-02** | Monolithic Server | `backend/server.ts` is 6,364 LOC containing routing, validation, business logic, SQL orchestration, mail, SEO, and uploads in one file. | High regression risk, difficult code review, impossible to unit-test routes in isolation, slow onboarding. |
| **ARCH-03** | Multi-Tenancy & RBAC Gap | `shared/affariDomain.ts` defines 37 roles & `canAccessTenantData()`, but DB `users.role` is locked via CHECK constraint to `('admin','staff','customer')` with no `organizations` table or tenant-scoped JWT claims. | Partner organisations, independent legal chambers, valuers, and coordinators cannot log in or operate in isolated workspaces. |
| **ARCH-04** | Routing vs SEO Mismatch | SPA uses `HashRouter` (`/#/marketplace`, `/#/locations/colombo-05`) while `backend/server.ts` runs server-side SEO meta injection (`buildSeoHtml`) expecting pathname routes (`/marketplace`, `/locations/colombo-05`). | Search engines and social unfurlers receive generic root tags for hash routes; 7 uncached DB queries fire on every HTML request. |
| **ARCH-05** | Ephemeral File Storage | `multer` writes uploads to local disk (`public/uploads`). | On Cloud Run / containerized deployments, all uploaded property photos, KYC docs, and attachments are **permanently lost** on container restart or horizontal scaling. |
| **ARCH-06** | Full-Table Scans in Repositories | `resolveProductRowByAnyId`, `updateCategoryRecord`, `updateAppointmentStatusRecord`, `listMediaAssets`, and `loadSessionsList` fetch entire tables into Node.js memory and filter in JS. | Latency and memory spike linearly as rows grow; risk of OOM under load. |
| **ARCH-07** | N+1 Query Loops | `upsertChatSession()` inserts messages/notes one-by-one in a loop; `buildSeoHtml()` executes 7 sequential/parallel DB queries on every HTML page hit without caching. | High DB connection pool pressure (`SQL_POOL_MAX=10`). |
| **ARCH-08** | Silent In-Memory Fallback | `backend/db/index.ts` silently falls back to `memoryStore.ts` for 15s on DB errors or missing env vars. | Split-brain data loss in production if DB transiently blips; writes appear to succeed (HTTP 200/201) then vanish. |
| **ARCH-09** | Non-Distributed Rate Limiting | `rateLimitBuckets` (`server.ts:319`) and `sessionLastAiCallAt` (`innoassistEngine.ts:107`) use unbounded in-memory `Map` objects. | Memory leak over long uptime; ineffective across multi-instance auto-scaling. |
| **ARCH-10** | Dual-Identity Brand & Config Drift | `package.json`, `metadata.json`, `README.md`, `seed.ts`, `innoassistEngine.ts`, and email templates still brand the system as "Innovista Fabriconix", while UI headers present "Affari Bridge Realtors". | Customer confusion during auth/TOTP/verification emails; broken `npm start` (`node backend/server.ts` fails without TS loader or compiled JS). |
| **ARCH-11** | Slot Booking Race Condition | `POST /api/site-visits` checks slot availability in JS memory then inserts without a DB unique constraint or transaction lock. | Concurrent requests can double-book identical consultation slots. |

---

## 5. Target Modular Monolith Architecture

To preserve all working Innovista customer records and functionality while scaling AFFARI BRIDGE into a multi-tenant enterprise real estate SaaS ecosystem, the system will evolve into a **strictly layered Modular Monolith** (upgradeable to microservices only when domain traffic justifies extraction):

```text
backend/
  config/          -> Validated env schema (fail-fast in prod), CORS allowlist, DB & storage config
  middleware/      -> Auth (JWT + Firebase + session revocation check), RBAC & Tenant Guard,
                      Legal Privilege Guard, Rate Limiter (Redis/PG-backed), Request Validation (Zod)
  modules/
    identity/      -> Users, Organizations/Tenants, RBAC Roles & Assignments, Sessions, MFA, Audit Logs
    marketplace/   -> Normalized Properties, Media, Verification Logs, Moderation, Saved/Compare, Enquiries
    reverseDemand/ -> Anonymous Buyer Requirements, Off-Market Responses, Consent-Gated Identity Reveal
    partnerNodes/  -> Organization Node Onboarding, KYC/Credential Verification, Capacity & SLA Engine
    caseEngine/    -> 14-Stage Service Cases, Workflows, Itemised Quotations, Messaging, QA & Closure Gates
    legalVault/    -> Strict Attorney-Client Privilege Partition (zero platform-admin read access, zero commission)
    passport/      -> Digital Property Passport, Immutable Document Ledger, Expiry Alerts, Ownership Transfer
    billing/       -> Invoices, Transparent Fee Splits, Real Payment Gateway Webhooks (PayHere / Stripe)
    notifications/ -> Unified Transactional Dispatch (Resend / SMTP / WhatsApp Business / In-App Queue)
    locations/     -> Normalized District & Precinct Guides + Dynamic SEO Cache
    founderOps/    -> First-20 Execution Tracker, Opportunities, Research, Campaigns, Honest BI Views
    legacyFabriconix/ -> Preserved Innovista Products, Categories, Projects, Orders, RFQs, Site Visits, Blogs, INNOASSIST AI
  db/
    schema/        -> Modular Drizzle schema files + versioned SQL migrations (`drizzle/`)
    storage/       -> Object Storage abstraction (Google Cloud Storage / S3 signed URLs)
```

### Key Architectural Invariants
1. **Preserve Working Legacy Value**: All 39 existing Innovista tables, customer records, orders, RFQs, appointments, blogs, and INNOASSIST AI workflows remain operational under `legacyFabriconix/`, with Innovista linked as a first-class verified Partner Node (`node-fab-01`).
2. **Tenant Isolation by Construction**: Every partner-scoped query requires an explicit `organizationId` predicate derived from the verified server-side session/membership record—never trusted from request bodies.
3. **Legal Privilege & Bar Compliance**: Privileged legal files and attorney-client messages reside in an isolated `legal_vault` schema/table with row-level authorization excluding platform `admin`/`staff` roles, and application + database constraints enforcing `affari_coordination_fee_lkr = 0` on legal quotations.
4. **BrowserRouter + Cached SSR Meta**: Migrate from `HashRouter` to `BrowserRouter` with hash-URL backward redirect shim (`/#/...` → `/...`) so server-side SEO tags, canonical URLs, and OpenGraph cards work natively across Google Search and social shares.
5. **Production Fail-Closed Persistence**: Disable silent in-memory fallback when `NODE_ENV=production`; return explicit `503 Service Unavailable` with healthcheck alerts instead of silently discarding customer writes.

---

## 6. Architecture Decision Records (ADRs)

| ADR | Decision | Rationale |
| :--- | :--- | :--- |
| **ADR-01** | Keep Modular Monolith on Express 5 + PostgreSQL + Drizzle ORM | Minimizes operational overhead for a lean team while cleanly decomposing the 6,364-line monolith into domain modules with strict boundaries. |
| **ADR-02** | Normalize Affari JSONB blob into Relational PostgreSQL Tables | Eliminates concurrent lost updates, enables SQL indexing/pagination/FK integrity, supports tenant isolation, and protects PII from `cms_documents`. |
| **ADR-03** | Zero-Downtime Expand-and-Contract Migration | Keep `affari_bridge_ecosystem_v1` intact as a read-only backup snapshot while migrating data into normalized tables and switching reads/writes per domain module. |
| **ADR-04** | Move Uploads from Local Disk to Cloud Object Storage (GCS/S3) | Prevents permanent file loss on Cloud Run restarts and enables signed private URLs for KYC documents, deeds, and legal vault attachments. |
| **ADR-05** | Replace `localStorage`/`sessionStorage` Refresh Tokens with `HttpOnly` Secure Cookies | Mitigates XSS session hijacking while keeping short-lived access tokens in memory. |
