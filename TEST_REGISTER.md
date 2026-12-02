# AFFARI BRIDGE — Test Register & Quality Assurance Plan

> **Document Status**: Baseline Test Audit (Pre-Implementation)
> **Test Runner**: `node --import tsx --test backend/**/*.test.ts shared/*.test.ts frontend/src/utils/*.test.ts`
> **Baseline Execution Result (2026-12-01)**: **173 / 173 tests PASS** across **13 suites** in `7.84s` (0 failures, 0 skipped).

---

## 1. Existing Automated Test Inventory (32 Test Files)

### 1.1 Backend Unit Tests (2 Files)
| Test File | Scope Covered | Gaps |
| :--- | :--- | :--- |
| `backend/db/schemaAndRepositories.test.ts` | Drizzle schema definitions and repository helper contracts | Does not test live PostgreSQL transactions, unique index race conditions, or migrations/rollbacks. |
| `backend/utils/securityHelpers.test.ts` | Password hashing, CAPTCHA/PoW verification, TOTP generation/verification, JWT signing, secret encryption, CSV escaping | Does not test `alg` confusion rejection, session revocation checks, or missing-secret fail-fast behavior. |

### 1.2 Shared Domain & Helper Tests (19 Files)
| Test File | Domain Covered |
| :--- | :--- |
| `shared/affariDomain.test.ts` | Intention catalog, 37-role taxonomy, tenant access helper, mortgage/affordability/yield/rent-vs-buy/renovation calculators, First-20 honest CSAT, opportunity scoring, reverse demand PII redaction |
| `shared/locationPagesHelpers.test.ts` | Location page normalization, templates, property filtering |
| `shared/aboutContentHelpers.test.ts` | About/vision/mission/team normalization |
| `shared/blogBloggerHelpers.test.ts` | Blogger JSON/Atom parsing, post merging, HTML stripping |
| `shared/chatbotHelpers.test.ts` | Chatbot workflow, intent matching, FAQ helpers |
| `shared/customerFeedbackHelpers.test.ts` | Rating validation, home selection, sorting |
| `shared/footerConsultationHelpers.test.ts` | Consultation link & schedule helpers |
| `shared/heroThemeHelpers.test.ts` | Hero color contrast & theme validation |
| `shared/homeServicesHelpers.test.ts` | Home service cards normalization |
| `shared/homeSlideshowHelpers.test.ts` | Home slideshow slide normalization |
| `shared/homeTopPicksHelpers.test.ts` | Featured product & accessories normalization |
| `shared/mediaAssetHelpers.test.ts` | Media asset type & URL sanitization |
| `shared/pageAdsHelpers.test.ts` | Page ad banner scheduling & normalization |
| `shared/productCatalogHelpers.test.ts` | Catalog filters, `.xlsx` spec parsing, certifications cap (8), related products |
| `shared/projectValidation.test.ts` | Project 3-image strict cap & deduplication |
| `shared/quoteModalHelpers.test.ts` | RFQ validation & order payload builder |
| `shared/seoMetadataHelpers.test.ts` | Canonical URLs, OG image resolution, HTML meta injection, JSON-LD |
| `shared/siteContentHelpers.test.ts` | News filters, resources, portal URLs, contact form validation |
| `shared/siteVisitSchedulerHelpers.test.ts` | Slot availability, monthly templates, Google Calendar & Gmail raw message builders |

### 1.3 Frontend Utility Tests (11 Files)
- `frontend/src/utils/adminPortalHelpers.test.ts`
- `frontend/src/utils/apiCacheHelpers.test.ts`
- `frontend/src/utils/authHelpers.test.ts`
- `frontend/src/utils/contactShowcaseHelpers.test.ts`
- `frontend/src/utils/customerPortalHelpers.test.ts`
- `frontend/src/utils/footerBuildingHelpers.test.ts`
- `frontend/src/utils/homeSearchHelpers.test.ts`
- `frontend/src/utils/mobileNavHelpers.test.ts`
- `frontend/src/utils/projectShowcaseHelpers.test.ts`
- `frontend/src/utils/siteVisitLocalStoreHelpers.test.ts`
- `frontend/src/utils/touchGestureHelpers.test.ts`

---

## 2. Critical Test Coverage Gaps (Must Build Across Phases)

| Gap ID | Test Layer | What Is Currently Untested | Required Acceptance Verification |
| :--- | :--- | :--- | :--- |
| **TEST-01** | **API Integration Tests** | **0 HTTP endpoint tests** across all ~170 Express routes (`server.ts` & `affariRoutes.ts`). | Add `supertest` suite exercising Auth, Marketplace, Reverse Demand, Partner Nodes, Service Cases, Legal Vault, Passport, and Legacy Customer/Order endpoints. |
| **TEST-02** | **Security & RBAC Isolation Tests** | No automated tests proving Tenant A cannot access Tenant B records, or that Platform Admin receives `403` on Legal Privilege Vault. | Add mandatory cross-tenant & privilege-boundary negative test suite in Phase 1 & Phase 4. |
| **TEST-03** | **Database Migration & Concurrency Tests** | No test running migrations + backfill against real PostgreSQL, nor testing concurrent writes / slot double-booking rejection. | Add PostgreSQL test container/staging migration + rollback drill + concurrent booking conflict (`409`) tests. |
| **TEST-04** | **SSRF, XSS & Auth Abuse Tests** | No negative tests for Blogger SSRF private IPs, unauthenticated report DoS, password reset email dispatch, or revoked token rejection. | Add security regression tests for every finding in `SECURITY_REGISTER.md` (`SEC-01`–`SEC-18`). |
| **TEST-05** | **End-to-End Browser Journeys** | No automated Playwright E2E regression suite covering full UI workflows. | Verify critical user journeys in headless Chromium at desktop & mobile viewports: (1) Intention Wizard -> Case Creation, (2) Verified Property Search -> Enquiry, (3) Anonymous Reverse Demand -> Consent Reveal, (4) Partner Login -> Quote -> Customer Acceptance -> QA Closure, (5) Legal Vault Privacy Isolation, (6) Legacy Innovista Catalog/RFQ preservation. |

---

## 3. Stage-Gate Testing Policy

Every future development stage MUST pass before updating `DEVELOPMENT_REGISTER.md` to `Verified`:
1. `npm test` — 100% unit & integration tests passing (0 regressions on legacy 173 tests).
2. `npm run lint` — 0 ESLint errors.
3. `npm run build` — clean Vite + TypeScript production build.
4. Security & RBAC negative test cases for every new or modified endpoint.
5. Browser visual + console/network zero-error verification for every UI change.
