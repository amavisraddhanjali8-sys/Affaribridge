# AFFARI BRIDGE — Deployment & Operations Guide

> **Document Status**: Baseline Infrastructure & DevOps Audit (Pre-Implementation)
> **Runtime Target**: Node.js (ESM) + Express 5 on Port `3000` serving Vite SPA (`dist/`) + PostgreSQL (Cloud SQL)
> **Security Rule**: Environment variable **names and purposes only** — NEVER commit or document real secret values.

---

## 1. Environment Variable Reference

### 1.1 Currently Referenced in Codebase

| Variable | Required in Prod | Purpose | Audit Status |
| :--- | :--- | :--- | :--- |
| `NODE_ENV` | Yes (`production`) | Switches Express from Vite dev middleware to compiled `dist/` static serving & prod security mode | Missing from `.env.example` |
| `PORT` / `DEFAULT_APP_PORT` | Yes (`3000`) | Listening HTTP port (must remain `3000` in AI Studio/Cloud Run container) | `PORT` missing from `.env.example` |
| `HOST` | Optional (`0.0.0.0`) | Bind interface | In `.env.example` |
| `APP_URL` | Yes | Canonical public HTTPS origin for SEO meta tags & email verification/reset links | Missing from `.env.example` |
| `SQL_HOST`, `SQL_PORT`, `SQL_DB_NAME` | Yes | PostgreSQL / Cloud SQL endpoint & database name | In `.env.example` |
| `SQL_USER`, `SQL_PASSWORD` | Yes | Least-privilege runtime DB credentials (DML only) | In `.env.example` |
| `SQL_ADMIN_USER`, `SQL_ADMIN_PASSWORD` | Migrations Only | Privileged DB credentials for `drizzle-kit` schema migrations (never used by web runtime) | In `.env.example` |
| `SQL_SSL` | Yes (`verify-full` / `true`) | Enables PostgreSQL TLS (**fix `rejectUnauthorized: false`** -> add `SQL_SSL_CA`) | Needs hardening (`SEC-09`) |
| `SQL_POOL_MAX` | Optional (`10`) | Max `pg.Pool` connections per container instance | Tune to Cloud SQL connection limit / max replicas |
| `APP_AUTH_SECRET` / `SESSION_SECRET` | Yes (>= 32 random bytes) | HMAC-SHA256 JWT signing secret (must be decoupled from DB password) | Needs fail-fast enforcement (`SEC-08`) |
| `ADMIN_SEED_UID`, `ADMIN_SEED_PASSWORD` | Bootstrap Only | Initial super-admin bootstrap (remove hardcoded `"admin29"` default!) | Critical fix (`SEC-01`) |
| `ADMIN_DEFAULT_SECRET_KEY` | Bootstrap Only | Initial Step-3 admin key (remove hardcoded `"A9HF-4K28@"` default!) | Critical fix (`SEC-01`) |
| `GEMINI_API_KEY` | Yes (for AI chat) | Server-side Google GenAI SDK key for INNOASSIST AI | Missing from `.env.example` |
| `RESEND_API_KEY`, `EMAIL_FROM` | Yes | Server-side transactional email dispatch via Resend | In `.env.example` |
| `CONTACT_PHONE`, `CONTACT_EMAIL`, `WHATSAPP_NUMBER` | Optional | Default contact seed settings | In `.env.example` |
| `DISABLE_HMR` | Dev/Preview | Disables Vite HMR WebSocket in proxied iframe environments | In `.env.example` |

### 1.2 Variables Present in `.env.example` But Currently Unused (Dead Config)
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `CONTACT_RECEIVER_EMAIL` — **not read anywhere in `backend/`**. Either wire `nodemailer` in Phase 0 or remove.

### 1.3 New Variables Required for Production Hardening & Target Ecosystem
- `DATA_ENCRYPTION_KEY`: Dedicated 32-byte key for AES-256-GCM encryption of TOTP secrets, buyer PII, and Legal Vault keys (separate from `APP_AUTH_SECRET`).
- `CORS_ALLOWED_ORIGINS`: Comma-separated allowlist of trusted origins.
- `SQL_SSL_CA` (or Cloud SQL Unix socket path): Verified root CA certificate for PostgreSQL TLS.
- `GCS_BUCKET_PUBLIC`, `GCS_BUCKET_PRIVATE`, `GOOGLE_APPLICATION_CREDENTIALS` (or Workload Identity): Durable object storage for property media, KYC docs, passports, and legal vault.
- `PAYHERE_MERCHANT_ID`, `PAYHERE_MERCHANT_SECRET`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`: Real payment gateway credentials (Phase 5).
- `AFFARI_RELATIONAL_STORE`: Feature flag (`true`/`false`) controlling cutover from JSONB to normalized PostgreSQL tables during zero-downtime migration.

---

## 2. Critical Build & Startup Defects Found

1. **Broken Production Start Script (`package.json:9`)**:
   - Currently: `"start": "node backend/server.ts"`.
   - Standard Node.js cannot execute `.ts` files with extensionless TypeScript imports unless run via `tsx` or compiled via `tsc`/`esbuild` to JS.
   - **Required Fix (Phase 0)**: Compile backend (`tsup` / `tsc` -> `dist-server/server.js`) OR update `"start": "NODE_ENV=production tsx backend/server.ts"` and verify startup cleanly on port `3000`.
2. **Ephemeral Local Disk Uploads (`public/uploads`)**:
   - Container restarts on Cloud Run erase local disk files. Must migrate uploads to Cloud Object Storage (GCS/S3) before onboarding real property listings or KYC documents.
3. **Silent In-Memory Fallback in Production (`backend/db/index.ts`)**:
   - If PostgreSQL is unreachable, `backend/db/index.ts` silently diverts writes to ephemeral RAM for 15 seconds. Must fail closed (`503`) when `NODE_ENV=production`.
4. **Firebase Admin Credentials**:
   - Verify Workload Identity / ADC (`GOOGLE_APPLICATION_CREDENTIALS`) is configured in the container runtime so `firebase-admin` token verification never silently degrades.

---

## 3. Safe Production Deployment Procedure

1. **Pre-Deploy Checks (CI Gate)**:
   - Run `npm run lint`, `npm test`, `npm run build`, and container security scan.
2. **Database Backup & Migration**:
   - Execute `DATABASE_SCHEMA.md` Section 4 backup procedure (Cloud SQL on-demand snapshot + `pg_dump`).
   - Run versioned migrations (`drizzle-kit migrate`) using dedicated migration credentials (`SQL_ADMIN_USER`).
3. **Zero-Downtime Container Rollout**:
   - Deploy new revision with readiness probe on `GET /api/health` (must verify `database === "postgresql"`).
   - Route 10% canary traffic -> verify error rate `< 0.5%`, p95 latency `< 300ms`, zero `5xx` spikes -> promote to 100%.
4. **Graceful Shutdown & Connection Draining**:
   - Add `SIGTERM`/`SIGINT` handlers in `backend/server.ts` to stop accepting new connections, finish in-flight requests, and close `pg.Pool` cleanly (`pool.end()`).
5. **Automated Backups & Disaster Recovery**:
   - Cloud SQL automated daily backups (30-day retention) + PITR WAL archiving (`RPO <= 5 min`, `RTO <= 30 min`).
   - Monthly automated restore test into an isolated staging DB to verify backup integrity.
