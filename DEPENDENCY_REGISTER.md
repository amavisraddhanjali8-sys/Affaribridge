# AFFARI BRIDGE — Dependency Register

> **Document Status**: Baseline Dependency Audit (Pre-Implementation)
> **Source**: `package.json`, `vite.config.ts`, static import scan across `frontend/src/`, `backend/`, and `shared/`.
> **Lockfile**: `bun.lock` (no `package-lock.json` present).

---

## 1. Runtime Dependencies Audit

### 1.1 Actively Used Core Dependencies (Keep & Maintain)

| Package | Version | Layer | Purpose | Usage Count | Notes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `react`, `react-dom` | `^19.1.1` | Frontend | Core UI runtime | Core | React 19; paired with `@ant-design/v5-patch-for-react-19`. |
| `react-router-dom` | `^7.8.2` | Frontend | SPA routing | Core | Migrate from `HashRouter` to `BrowserRouter`. |
| `antd`, `@ant-design/icons`, `@ant-design/v5-patch-for-react-19` | `^5.28.1` / `^6.1.0` / `^1.0.3` | Frontend | Modals, toasts, admin controls | 60 refs | Heavy bundle (~1MB chunk); keep for admin portal, prefer lightweight Tailwind primitives on public pages. |
| `tailwindcss`, `@tailwindcss/vite` | `^4.1.13` | Frontend | Primary styling system | Core | Consolidate legacy CSS Modules (22 files) & `styled-components` over time. |
| `axios` | `^1.12.2` | Frontend | HTTP client + GET TTL cache + 401 refresh queue | Core | Migrate refresh flow to `HttpOnly` cookies. |
| `framer-motion` | `^12.23.12` | Frontend | Route transitions & UI animations | 22 refs | Keep; remove duplicated `motion` package. |
| `gsap`, `@gsap/react` | `^3.13.0` / `^2.1.2` | Frontend | Scroll/hero motion | 40 refs | Active in showcase components. |
| `lenis` | `^1.3.16` | Frontend | Smooth scroll | 14 refs | Active; verify accessibility & mobile perf. |
| `three` (+ `@types/three`) | `^0.187.0` | Frontend | 3D receptionist avatar & interactive contact stage | 7 refs | Lazy-load strictly on pages that render 3D scenes. |
| `swiper` | `^12.0.3` | Frontend | Sliders & location carousel | 9 refs | Active. |
| `react-icons` | `^5.5.0` | Frontend | Primary icon library | 85 refs | Standardize here; prune unused icon packs. |
| `xlsx`, `file-saver` | `^0.18.5` / `^2.0.5` | Shared/FE | Product specification Excel import/export | 22 / 2 refs | **Security note**: `xlsx` (SheetJS 0.18.5) has known prototype pollution / ReDoS advisories when parsing untrusted `.xlsx` files — restrict strictly to authenticated admin uploads or migrate to `exceljs`. |
| `firebase`, `firebase-admin` | `^12.11.0` / `^14.5.1` | FE / BE | Google Sign-In, Workspace OAuth popup & server token verification | Active | Keep; verify Firebase Admin credentials in prod. |
| `express` | `^5.3.0` | Backend | HTTP server & API router | Core | Express 5; decompose `backend/server.ts`. |
| `cors` | `^2.8.6` | Backend | Cross-origin headers | Active | Replace wildcard `cors()` with allowlist (`SEC-03`). |
| `drizzle-orm`, `pg` (+ `@types/pg`) | `^0.45.4` / `^8.23.1` | Backend | PostgreSQL ORM & connection pool | Core | Add versioned migrations (`./drizzle`) and strict TLS. |
| `multer` (+ `@types/multer`) | `^2.5.0` | Backend | Multipart upload parser | Active | Switch from `diskStorage` to memory/stream -> GCS/S3 + magic-byte validation. |
| `qrcode` (+ `@types/qrcode`) | `^1.5.4` | Backend | TOTP 2FA QR generation | Active | Keep. |
| `@google/genai` | `^3.3.0` | Backend | INNOASSIST AI (`gemini-4-hydrogen`) | Active | Keep server-side only. |
| `dotenv` | `^17.4.0` | Backend | Local `.env` loading | Active | Add strict boot-time env validation. |
| `tsx` | `^4.23.15` | Backend | TypeScript execution (`dev` script) | Active | **Build/Start Bug**: `package.json` `"start": "node backend/server.ts"` fails without `tsx` or compiled JS output; fix to build backend or run `tsx`. |

---

### 1.2 Unused, Dead, or Duplicated Packages (Safe Removal Candidates)

| Package | Version | Static Import Count | Audit Finding & Recommendation |
| :--- | :--- | :--- | :--- |
| `cloudinary` | `^2.8.0` | **0** | Unused; remove unless Cloudinary is chosen over GCS/S3. |
| `@cloudinary/react` | `^1.14.3` | **0** | Unused; remove. |
| `@cloudinary/url-gen` | `^1.22.0` | **0** | Unused; remove. |
| `@emailjs/browser` | `^4.4.1` | **0** | Unused client-side mailer; remove (use server-side Resend/SMTP). |
| `motion` | `^12.23.16` | **0** | Direct duplicate of `framer-motion` (listed in `vite.config.ts` `vendor-motion` chunk); remove. |
| `@react-spring/web` | `^10.0.3` | **0** | Unused animation library; remove. |
| `lucide-react` | `^0.545.0` | **0** | Unused duplicate icon pack (`react-icons` has 85 refs); remove. |
| `@fortawesome/fontawesome-svg-core` | `^7.1.0` | **0** | Unused icon pack; remove. |
| `@fortawesome/free-solid-svg-icons` | `^7.1.0` | **0** | Unused icon pack; remove. |
| `@fortawesome/react-fontawesome` | `^3.1.0` | **0** | Unused icon pack; remove. |
| `styled-components` | `^6.1.19` | **1** (`ContactButton.tsx`) | Only 1 component uses it; replace with Tailwind classes and remove dependency. |

---

## 2. Recommended Production Dependencies to Add (In Later Phases)

| Package | Purpose | Phase |
| :--- | :--- | :--- |
| `helmet` | HTTP security headers (`HSTS`, `X-Content-Type-Options`, `CSP`, `Referrer-Policy`) | Phase 0 (Security Hardening) |
| `zod` | Schema validation for env vars, API request bodies, query params, and webhooks | Phase 0 / Phase 2 |
| `dompurify` (+ `@types/dompurify`) & `sanitize-html` | Replace bypassable regex HTML sanitizer in blogs & CMS (`SEC-11`) | Phase 0 (Security Hardening) |
| `cookie-parser` (+ `@types/cookie-parser`) | Parse `HttpOnly` secure refresh-token & CSRF cookies (`SEC-12`) | Phase 0 / Phase 1 |
| `nodemailer` (+ `@types/nodemailer`) | Fulfill documented SMTP transactional mail fallback alongside Resend | Phase 0 (Auth & Password Reset) |
| `@google-cloud/storage` (or `@aws-sdk/client-s3`) | Durable object storage with signed URLs for property photos, KYC & legal vault | Phase 2 / Phase 3 |
| `file-type` | Magic-byte binary inspection on uploaded files (`SEC-13`) | Phase 2 |
| `pino` + `pino-http` | Structured JSON logging with request correlation IDs and PII redaction | Phase 2 |
| `supertest` (devDependency) | Automated HTTP integration testing for Express routes & RBAC isolation | Phase 1 |

---

## 3. DevDependencies & Tooling Summary

- **Build & Typecheck**: `vite 7.1.2`, `typescript ~5.8.3`, `@vitejs/plugin-react 5.0.0`, `drizzle-kit 0.31.11`
- **Linting**: `eslint 9.33.0`, `@eslint/js`, `typescript-eslint 8.39.1`, `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh`
- **Note**: `npm audit` cannot run without a `package-lock.json` (`bun.lock` is used). Add CI dependency vulnerability scanning (`bun audit` or Dependabot/OSV-Scanner) in Phase 0.
