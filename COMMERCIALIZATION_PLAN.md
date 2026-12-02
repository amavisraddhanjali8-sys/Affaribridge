# AFFARI BRIDGE — SaaS & Ecosystem Commercialization Plan

> **Document Status**: Strategic Commercialization Blueprint (Pre-Implementation)
> **Market Focus**: Sri Lanka Residential, Commercial & Land Real Estate + Global Sri Lankan Diaspora Investors
> **Business Model**: Asset-Light Real Estate Lifecycle Orchestration & Multi-Tenant B2B/B2C SaaS Platform (with Integrated Innovista Architectural Glazing & Renovation Division)

---

## 1. Core Value Proposition & Competitive Moat

Traditional Sri Lankan property portals (classifieds) stop at unverified listings and expose buyers to title fraud, hidden broker fees, and fragmented follow-through. **AFFARI BRIDGE** monetizes the *entire property lifecycle* through four defensible pillars:

1. **Trust-First Verified Marketplace**: Strict separation between owner-provided claims and independent verification (deed pedigree, survey plan, COC, environmental risk).
2. **Anonymous Reverse Property Demand**: High-intent buyers and investors state exact budgets privately, unlocking off-market supply without spam.
3. **End-to-End 14-Stage Service Orchestration**: Single coordinated workflow across independent Attorneys-at-Law, Chartered Valuers, Licensed Surveyors, Architects, Contractors, Banks, and Property Managers—with transparent itemised quotations and mandatory QA + Customer Acceptance closure.
4. **Permanent Digital Property Passport**: Long-term retention moat storing deeds, plans, renovation warranties, and renewal schedules, driving recurring post-purchase LTV.

---

## 2. Regulatory Guardrails (Non-Negotiable Revenue Constraints)

- **Zero Legal Commissions (BASL / Supreme Court Conduct Compliance)**: AFFARI BRIDGE **never** charges referral fees, revenue shares, or coordination commissions on legal services (`affari_coordination_fee_lkr = 0`, enforced at DB level). Legal chambers may optionally pay flat, non-contingent, non-referral directory/SaaS workspace infrastructure fees only if permitted by Sri Lankan Bar counsel; legal client fees settle 100% directly with the Attorney-at-Law.
- **Non-Custody Rule**: Until licensed under CBSL/escrow frameworks, AFFARI BRIDGE never holds property purchase deposits in platform accounts. Platform payments cover only transparent coordination fees, SaaS subscriptions, verification packages, and featured listings via licensed gateways (**PayHere** for LKR, **Stripe** for diaspora FX).
- **Honest Metrics Only**: Zero fabricated reviews, inflated listings, or fake CSAT scores (`computeFirst20Metrics` enforces transparent non-respondent tracking).

---

## 3. Multi-Stream Revenue Architecture

| Stream | Target Segment | Pricing Model (Indicative Sri Lanka Benchmarks) | Margin Profile | Launch Phase |
| :--- | :--- | :--- | :--- | :--- |
| **1. Transparent Case Coordination Fees** | Property buyers, diaspora investors, commercial tenants | Flat tiered coordination fee per non-legal multi-service case (e.g., LKR 35,000 – LKR 180,000 depending on scope; always itemized & `0` on legal line items) | High (~70–80%) | Phase 3 / 5 |
| **2. Partner Node B2B SaaS Subscriptions** | Valuers, Surveyors, Contractors, Developers, Property Managers, Real Estate Agencies | Monthly/Annual workspace tiers: **Starter** (Verified Node profile + up to 5 active cases), **Pro** (LKR 15,000–35,000/mo — unlimited cases, direct quote builder, SLA analytics, reverse-demand alerts), **Enterprise Agency** (multi-branch seats + branded microsites) | Very High (~85%+) | Phase 4 / 5 |
| **3. Verified Property Listing & Inspection Packages** | Private owners, developers, agencies | Free basic verified-review listing; paid **Verified Trust Badge & Media Pack** (site visit inspection + floorplan + featured district placement: LKR 12,000 – LKR 45,000 per listing) | High (~65%) | Phase 3 / 5 |
| **4. Diaspora Property Passport & Care Plans** | Overseas Sri Lankans (UK, Australia, US, Middle East, Europe) managing local assets | Annual SaaS + Care subscription (USD 149 – USD 499/year): permanent document vault, tax/utility renewal alerts, annual physical inspection report, priority maintenance dispatch | Very High (~75–85%) | Phase 4 / 5 |
| **5. High-Value Cross-Sell: Innovista Architectural Glazing & Renovation** | Villa buyers, commercial office tenants, hotel/apartment developers | Direct fabrication/renovation contracts via verified Partner Node `node-fab-01` (doors, slimline facades, skylights, partitions, wardrobes) | Project Margin (25–40% on LKR 1M–25M+ ticket size) | Live Now (Preserved) |
| **6. Bank, Insurance & Mortgage Partner Sponsorships** | Licensed Sri Lankan commercial banks & insurers | Compliant non-adviser lead routing & calculator co-sponsorship (flat monthly placement fee; never disguised brokerage) | Very High (~90%) | Phase 6 |

---

## 4. Phased Go-To-Market (GTM) & First-20 Unit Economics

### Stage 1: First 20 Paying Customers (Proof of Execution — Colombo & Western Province)
- **Target KPIs** (tracked live in `AffariFounderAdmin.tsx`):
  - `20` paying customers with positive contribution margin.
  - `20` closed end-to-end cases passing both QA sign-off and explicit Customer Acceptance.
  - Honest average CSAT `>= 4.7 / 5.0` (non-respondents reported transparently, never imputed).
  - `0` unresolved material complaints.
- **Acquisition Engine**:
  1. **Zero-Friction Lead Magnets**: Free login-free Mortgage, Affordability, Rental Yield, Rent-vs-Buy, Renovation & Document Readiness calculators (`PropertyToolsPage.tsx`).
  2. **District SEO Landing Pages**: Clean `BrowserRouter` + SSR-meta pages for high-intent Sri Lankan precincts (`Colombo 05`, `Colombo 07`, `Nawala`, `Rajagiriya`, `Negombo`, `Galle`, `Kandy`).
  3. **Existing Innovista Customer Base**: Convert existing architectural glazing & renovation clients into Property Passport holders and verified listing/renovation referrals.

### Stage 2: Partner Network Density & Diaspora Expansion (Months 4–9)
- Onboard 50+ verified independent Partner Nodes across Western, Southern, and Central provinces (chartered valuers, licensed surveyors, legal chambers, civil contractors, property managers).
- Launch USD/GBP/AUD Stripe checkout for Diaspora Property Passport & Remote Care packages.

### Stage 3: Enterprise Agency & Developer SaaS (Months 10–18)
- Multi-branch developer launchpads (condominium inventory + off-market reverse-demand matching + integrated architectural fit-out bundles).
- Expand anonymized district demand-vs-supply intelligence reports (sourced exclusively from aggregated `reverse_requirements` and verified transaction benchmarks—zero PII).

---

## 5. Key Commercial KPIs to Instrument (Strictly Real DB Telemetry)

| Metric | Formula / Source | Target (Year 1) |
| :--- | :--- | :--- |
| **Customer Acquisition Cost (CAC)** | `SUM(marketing_campaigns.spend_lkr) / COUNT(paying_customers)` | `< 20%` of Year-1 Contribution Margin |
| **Case Completion & QA Pass Rate** | `closed_cases / total_active_cases` (with `qa_verified AND customer_accepted`) | `>= 90%` |
| **Reverse-Demand Match Rate** | `requirements with >= 1 verified off-market response / total open requirements` | `>= 65%` within 14 days |
| **Partner Node SLA Adherence** | `assignments completed before sla_due_at / total assignments` | `>= 92%` |
| **Passport Annual Renewal Rate** | `renewed_passports / eligible_passports` | `>= 80%` |
| **Net Revenue Retention (NRR — Partner SaaS)** | `(Starting MRR + Expansion - Churn) / Starting MRR` | `>= 105%` |
