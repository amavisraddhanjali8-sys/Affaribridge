# Changelog

All notable changes to the **AFFARI BRIDGE Real Estate Service Ecosystem** (and preserved Innovista Fabriconix Division) will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Every subsequent development stage MUST append an entry here and update `DEVELOPMENT_REGISTER.md` along with any impacted technical registers.

---

## [Unreleased]

### Added — Enterprise Architecture, Database, Security & Commercialization Audit Baseline (2026-12-01)
- Completed comprehensive 10-point inspection of the full repository (`backend/`, `frontend/`, `shared/`, database schema, routes, dependencies, security posture, integrations, and test baseline) prior to making any application code or schema changes.
- Created enterprise governance and technical baseline documentation suite:
  - `SYSTEM_ARCHITECTURE.md` — Dual-identity monolith audit, 11 architectural bottlenecks (`ARCH-01`–`ARCH-11`), target modular monolith design, and ADRs.
  - `DATABASE_SCHEMA.md` — Full 39-table PostgreSQL baseline inventory, `cms_documents` JSONB anti-pattern analysis, target normalized AFFARI BRIDGE relational schema, and mandatory Backup & Rollback Plan.
  - `API_REGISTER.md` — Complete inventory of ~170 backend routes across `backend/server.ts` and `backend/routes/affariRoutes.ts` with auth, rate-limit, and gap classifications.
  - `FEATURE_REGISTER.md` — Classification of all Working, Incomplete/Partial, Duplicated, and Non-Functional/Missing modules across AFFARI BRIDGE and preserved Innovista Fabriconix subsystems.
  - `DEPENDENCY_REGISTER.md` — Usage audit of all dependencies, identifying 10 unused/duplicated packages (`cloudinary`, `@emailjs/browser`, `motion`, `@react-spring/web`, `lucide-react`, `@fortawesome/*`) and required production additions.
  - `SECURITY_REGISTER.md` — 18 verified security findings (`SEC-01`–`SEC-18`) prioritized by severity, plus Sri Lanka PDPA & BASL legal privilege compliance controls.
  - `INTEGRATION_REGISTER.md` — Catalog of active, partial, broken/unused, and planned third-party integrations.
  - `DEVELOPMENT_ROADMAP.md` — 7-phase implementation roadmap (Phase 0 through Phase 6) defining the safest zero-downtime execution sequence.
  - `DEVELOPMENT_REGISTER.md` — Persistent module/feature tracking register (`MOD-00`–`MOD-12`) with dependencies, DB/API/FE/test statuses, and acceptance criteria.
  - `TEST_REGISTER.md` — Inventory of all 32 unit test files (173/173 baseline passing) and API/RBAC/migration/E2E coverage plan.
  - `DEPLOYMENT_GUIDE.md` — Environment variable reference (zero secrets), startup bug findings, Cloud SQL TLS & backup guidelines, and canary rollout checklist.
  - `COMMERCIALIZATION_PLAN.md` — Sri Lanka & diaspora SaaS monetization blueprint aligned with BASL zero-commission and non-custody rules.
  - `CHANGELOG.md` — Initial baseline release history.

---

## [0.9.0-baseline] — Pre-Audit Snapshot
- Existing dual-identity codebase combining Innovista Metal Fabriconix (39 PostgreSQL tables, catalog, projects, orders, RFQs, site-visit scheduler with Google Workspace OAuth, blogs, INNOASSIST AI) and AFFARI BRIDGE Realtors MVP (intention hero, property marketplace, reverse demand board, 9-category services, 7 calculators, partner directory, customer workspace, property passport, location landing pages, and founder command center stored in `cms_documents` JSONB).
- Baseline unit test suite: 173 tests passing across 13 suites (`npm test`).
