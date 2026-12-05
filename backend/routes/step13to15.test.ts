import { describe, it } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import http from "node:http";
import valuationInvestmentRoutes from "./valuationInvestmentRoutes.ts";
import financingRoutes from "./financingRoutes.ts";
import rentalTenancyRoutes from "./rentalTenancyRoutes.ts";
import { ValuationInvestmentStore, ValuationValidationError } from "../db/valuationInvestmentStore.ts";
import { FinancingAuthorizationError, FinancingStore, FinancingValidationError } from "../db/financingStore.ts";
import { RentalTenancyStore, RentalValidationError } from "../db/rentalTenancyStore.ts";
import { INVESTMENT_NON_GUARANTEE_DISCLAIMER } from "../../shared/valuationInvestmentDomain.ts";
import { FINANCING_REGULATORY_DISCLAIMER } from "../../shared/financingDomain.ts";
import { TENANCY_FAIR_LAWFUL_NOTICE } from "../../shared/rentalTenancyDomain.ts";
import { issueSignedToken } from "../utils/securityHelpers.ts";
import { iamStore } from "../db/iamStore.ts";

async function issueBankRepToken(email: string, name: string): Promise<string> {
  const existing = await iamStore.findUserByEmail(email);
  const user =
    existing ||
    (await iamStore.createUser({
      name,
      email,
      password: "BankUser#2026",
      status: "ACTIVE",
      approvalStatus: "APPROVED",
      emailVerified: true,
    }));
  await iamStore.assignUserRole({
    userId: user.id,
    roleKey: "bank_representative",
    status: "APPROVED",
    approvedByUserId: 1,
  });
  return issueSignedToken(
    {
      sub: user.id,
      uid: user.uid,
      email: user.email,
      role: "customer",
      tokenType: "access",
      mfaVerified: true,
    },
    3600
  );
}

async function withTestServer(fn: (baseUrl: string) => Promise<void>) {
  const app = express();
  app.use(express.json());
  app.use("/api/v1", valuationInvestmentRoutes);
  app.use("/api/v1", financingRoutes);
  app.use("/api/v1", rentalTenancyRoutes);

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
  const addr = server.address();
  const port = typeof addr === "object" && addr ? addr.port : 0;
  try {
    await fn(`http://127.0.0.1:${port}/api/v1`);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

describe("Step 13 — Valuation, Market Intelligence & Investment Analysis", () => {
  it("distinguishes AUTOMATED_ESTIMATE, rejects uncertified CERTIFIED_VALUATION, separates ASKING vs COMPLETED_TRANSACTION, and computes NPV/IRR without guaranteeing returns", async () => {
    const avm = ValuationInvestmentStore.generateAutomatedEstimate({
      propertyTitle: "Colombo 07 Townhouse",
      district: "Colombo",
      propertyType: "RESIDENTIAL",
      floorAreaSqft: 3200,
      landExtentPerches: 15,
    });
    assert.equal(avm.classification, "AUTOMATED_ESTIMATE");
    assert.equal(avm.isCertifiedValuation, false);
    assert.ok(avm.confidenceIntervalLowLkr < avm.estimatedMarketValueLkr);
    assert.ok(avm.confidenceIntervalHighLkr > avm.estimatedMarketValueLkr);
    assert.equal(avm.disclaimer, INVESTMENT_NON_GUARANTEE_DISCLAIMER);

    // Valuation request creation & uncertified report rejection
    const vReq = ValuationInvestmentStore.createValuationRequest({
      propertyId: "prop-s13-1",
      propertyTitle: "Kandy Hills Boutique Villa",
      district: "Kandy",
      propertyType: "RESIDENTIAL",
      landExtentPerches: 22,
      floorAreaSqft: 4200,
      purpose: "MORTGAGE_SECURITY",
      methodKey: "COMPARABLE_SALES",
      requestedByEmail: "owner.s13@affaritest.lk",
      requestedByName: "Saman Perera",
    });
    assert.equal(vReq.status, "REQUESTED");

    assert.throws(
      () =>
        ValuationInvestmentStore.issueValuationReport({
          valuationRequestId: vReq.id,
          dataCategory: "CERTIFIED_VALUATION",
          assessedMarketValueLkr: 95_000_000,
          assumptions: ["Test premise"],
          confidenceLimitations: "Test limitation",
          valuerName: "Automated Script",
          valuerLicenseNo: "",
          isCertifiedByHumanValuer: false,
        }),
      (err: unknown) => err instanceof ValuationValidationError && err.code === "CERTIFIED_VALUER_REQUIRED"
    );

    const certifiedReport = ValuationInvestmentStore.issueValuationReport({
      valuationRequestId: vReq.id,
      dataCategory: "CERTIFIED_VALUATION",
      assessedMarketValueLkr: 96_000_000,
      assumptions: ["Verified survey plan #554"],
      confidenceLimitations: "Valid 90 days",
      valuerName: "K. Senanayake, FRICS",
      valuerLicenseNo: "IVSL-F-0942",
      isCertifiedByHumanValuer: true,
    });
    assert.equal(certifiedReport.isCertifiedByHumanValuer, true);
    assert.equal(certifiedReport.dataCategory, "CERTIFIED_VALUATION");
    assert.ok(certifiedReport.pricePerSqftLkr > 0);
    assert.ok(certifiedReport.pricePerPerchLkr > 0);

    // Market intelligence separates asking vs verified deed trends
    const intel = ValuationInvestmentStore.getMarketIntelligence({ district: "Colombo" });
    assert.ok(intel.askingPriceTrends.every((o) => o.dataCategory === "ASKING_PRICE"));
    assert.ok(intel.verifiedTransactionTrends.every((o) => o.dataCategory === "COMPLETED_TRANSACTION"));
    assert.ok(intel.rentalComparisons.length > 0);
    assert.equal(intel.disclaimer, INVESTMENT_NON_GUARANTEE_DISCLAIMER);

    // Investment analysis calculates ROI, NPV, IRR, vacancy & maintenance scenarios
    const inv = ValuationInvestmentStore.createAndAnalyzeInvestmentScenario(
      {
        scenarioName: "NPV & IRR Verification Case",
        propertyId: "prop-s13-inv",
        propertyTitle: "Marine Drive Suite",
        purchasePriceLkr: 60_000_000,
        closingCostsLkr: 2_500_000,
        renovationCapexLkr: 1_500_000,
        monthlyRentLkr: 420_000,
        annualRentGrowthPct: 4,
        annualAppreciationPct: 5,
        holdingYears: 6,
        vacancyRatePct: 8,
        annualMaintenancePctOfValue: 0.8,
        annualPropertyTaxAndInsuranceLkr: 120_000,
        managementFeePctOfRent: 5,
        useFinancing: true,
        downPaymentPct: 40,
        annualInterestRatePct: 11,
        loanTermYears: 15,
        discountRatePct: 11,
      },
      { userId: 101, email: "investor@affaritest.lk" }
    );

    assert.equal(inv.calculation.yearlyCashFlows.length, 6);
    assert.ok(inv.calculation.grossRentalYieldPct > 5);
    assert.ok(typeof inv.calculation.npvLkr === "number");
    assert.ok(inv.calculation.irrPct !== null && Number.isFinite(inv.calculation.irrPct));
    assert.equal(inv.calculation.vacancySensitivity.length, 5);
    assert.equal(inv.calculation.maintenanceScenarios.length, 3);
    assert.equal(inv.calculation.nonGuaranteeDisclaimer, INVESTMENT_NON_GUARANTEE_DISCLAIMER);
  });
});

describe("Step 14 — Financial Services & Bank Partner Integration", () => {
  it("resolves versioned tax rules, flags affordability as non-approval, blocks banking credentials, and isolates bank referrals by consent & assignment", async () => {
    // Versioned statutory stamp duty calculation (2024 vs 2026)
    const calc2026 = FinancingStore.calculateAcquisitionCost({
      propertyPriceLkr: 50_000_000,
      dealType: "PURCHASE",
      downPaymentPct: 25,
      annualInterestRatePct: 11.25,
      loanTermYears: 15,
      asOfDate: "2026-10-01",
    });
    assert.equal(calc2026.ruleVersionCode, "SL-TAX-2026-V1");
    assert.equal(calc2026.estimatedStampDutyLkr, 1_999_000); // 100k*3% + 49.9M*4%
    assert.ok(calc2026.monthlyInstalmentLkr > 0);
    assert.equal(calc2026.interestRateScenarios.length, 4);
    assert.equal(calc2026.disclaimer, FINANCING_REGULATORY_DISCLAIMER);

    const calc2024 = FinancingStore.calculateAcquisitionCost({
      propertyPriceLkr: 50_000_000,
      dealType: "PURCHASE",
      downPaymentPct: 25,
      annualInterestRatePct: 11.25,
      loanTermYears: 15,
      asOfDate: "2024-06-01",
    });
    assert.equal(calc2024.ruleVersionCode, "SL-TAX-2024-LEGACY");

    // Affordability clearly distinguishes indicative eligibility from formal approval
    const aff = FinancingStore.calculateAffordability({
      monthlyNetIncomeLkr: 1_200_000,
      existingMonthlyDebtLkr: 100_000,
      targetPropertyPriceLkr: 65_000_000,
      requestedTenureYears: 15,
      assumedRatePct: 11.25,
    });
    assert.equal(aff.isFormalBankApproval, false);
    assert.ok(aff.estimatedMaxLoanLkr > 0);

    const applicantActor = {
      authenticated: true,
      userId: 701,
      email: "buyer.fin@affaritest.lk",
      name: "Dinesh Wijeratne",
      approvedRoles: ["buyer"],
      isAdmin: false,
    };

    // Blocks credential collection
    assert.throws(
      () =>
        FinancingStore.createFinancingRequest(
          {
            propertyId: "prop-fin-1",
            propertyTitle: "Galle Road Apartment",
            propertyValueLkr: 50_000_000,
            requestedLoanAmountLkr: 35_000_000,
            requestedTenureYears: 15,
            monthlyNetIncomeLkr: 950_000,
            loanProductId: 1, // HNB -> assigned officer mortgage.hnb@partnerbank.lk
            customerConsentGranted: true,
            bankPassword: "secret",
          },
          applicantActor
        ),
      (err: unknown) => err instanceof FinancingValidationError && err.code === "CREDENTIAL_COLLECTION_PROHIBITED"
    );

    // Blocks unconsented referral
    assert.throws(
      () =>
        FinancingStore.createFinancingRequest(
          {
            propertyId: "prop-fin-1",
            propertyTitle: "Galle Road Apartment",
            propertyValueLkr: 50_000_000,
            requestedLoanAmountLkr: 35_000_000,
            requestedTenureYears: 15,
            monthlyNetIncomeLkr: 950_000,
            loanProductId: 1,
            customerConsentGranted: false,
          },
          applicantActor
        ),
      (err: unknown) => err instanceof FinancingValidationError
    );

    // Succeeds with explicit consent
    const created = FinancingStore.createFinancingRequest(
      {
        propertyId: "prop-fin-1",
        propertyTitle: "Galle Road Apartment",
        propertyValueLkr: 50_000_000,
        requestedLoanAmountLkr: 35_000_000,
        requestedTenureYears: 15,
        monthlyNetIncomeLkr: 950_000,
        loanProductId: 1,
        customerConsentGranted: true,
      },
      applicantActor
    );
    assert.equal(created.request.approvalClassification, "INDICATIVE_ESTIMATE_ONLY");

    // Assigned HNB bank rep succeeds
    const assignedBankActor = {
      authenticated: true,
      userId: 801,
      email: "mortgage.hnb@partnerbank.lk",
      name: "Dilshan Abeyratne",
      approvedRoles: ["bank_representative"],
      isAdmin: false,
    };
    const ws = FinancingStore.getFinancingRequestWorkspace(created.request.id, assignedBankActor);
    assert.ok(ws && ws.request.id === created.request.id);

    // Unassigned ComBank rep gets 403
    const otherBankActor = {
      authenticated: true,
      userId: 802,
      email: "housing.combank@partnerbank.lk",
      name: "Nadine Fernando",
      approvedRoles: ["bank_representative"],
      isAdmin: false,
    };
    assert.throws(
      () => FinancingStore.getFinancingRequestWorkspace(created.request.id, otherBankActor),
      (err: unknown) => err instanceof FinancingAuthorizationError && err.statusCode === 403
    );

    // HTTP isolation check
    const otherBankToken = await issueBankRepToken("housing.combank@partnerbank.lk", "Nadine Fernando");
    const assignedBankToken = await issueBankRepToken("mortgage.hnb@partnerbank.lk", "Dilshan Abeyratne");

    await withTestServer(async (baseUrl) => {
      const unauth = await fetch(`${baseUrl}/financing/requests/${created.request.id}`);
      assert.equal(unauth.status, 401);

      const forbidden = await fetch(`${baseUrl}/financing/requests/${created.request.id}`, {
        headers: { Authorization: `Bearer ${otherBankToken}` },
      });
      assert.equal(forbidden.status, 403);

      const allowed = await fetch(`${baseUrl}/financing/requests/${created.request.id}`, {
        headers: { Authorization: `Bearer ${assignedBankToken}` },
      });
      assert.equal(allowed.status, 200);
    });
  });
});

describe("Step 15 — Rental & Tenancy Management", () => {
  it("enforces consent & fair-housing screening, prohibits automated evictions/penalties, guarantees idempotent recurring billing, and settles deposits only after clearing invoices", async () => {
    const landlordActor = {
      authenticated: true,
      userId: 901,
      email: "landlord.s15@affaritest.lk",
      name: "Nimali Jayawardena",
      approvedRoles: ["landlord"],
      isAdmin: false,
    };
    const tenantActor = {
      authenticated: true,
      userId: 902,
      email: "tenant.s15@affaritest.lk",
      name: "Tharindu Silva",
      approvedRoles: ["tenant"],
      isAdmin: false,
    };

    const unit = RentalTenancyStore.createUnit({
      title: "Pelawatte Garden Residence",
      district: "Colombo",
      unitType: "HOUSE",
      bedrooms: 3,
      floorAreaSqft: 2100,
      monthlyRentLkr: 240_000,
      securityDepositLkr: 720_000,
      landlordUserId: landlordActor.userId,
      landlordEmail: landlordActor.email,
      landlordName: landlordActor.name,
    });

    // Unconsented screening blocked
    const noConsentApp = RentalTenancyStore.submitApplication(
      {
        rentalUnitId: unit.id,
        intendedMoveInDate: "2027-02-01",
        leaseDurationMonths: 12,
        monthlyIncomeLkr: 750_000,
        screeningConsentGranted: false,
      },
      tenantActor
    );
    assert.throws(
      () => RentalTenancyStore.runConsentBasedScreening(noConsentApp.id, "Standard income check", landlordActor),
      (err: unknown) => err instanceof RentalValidationError && err.code === "SCREENING_CONSENT_REQUIRED"
    );

    // Discriminatory screening blocked
    assert.throws(
      () =>
        RentalTenancyStore.submitApplication(
          {
            rentalUnitId: unit.id,
            intendedMoveInDate: "2027-02-01",
            leaseDurationMonths: 12,
            monthlyIncomeLkr: 750_000,
            screeningConsentGranted: true,
            consentText: "Filter by religion and ethnicity preference",
          },
          tenantActor
        ),
      (err: unknown) => err instanceof RentalValidationError && err.code === "DISCRIMINATORY_SCREENING_PROHIBITED"
    );

    // Consented application -> screen -> approve
    const consentedApp = RentalTenancyStore.submitApplication(
      {
        rentalUnitId: unit.id,
        intendedMoveInDate: "2027-02-01",
        leaseDurationMonths: 12,
        monthlyIncomeLkr: 840_000,
        screeningConsentGranted: true,
      },
      tenantActor
    );
    const screening = RentalTenancyStore.runConsentBasedScreening(
      consentedApp.id,
      "3.5x monthly rent income verified",
      landlordActor
    );
    assert.equal(screening.incomeCoverageMultiple, 3.5);
    assert.equal(screening.fairHousingNotice, TENANCY_FAIR_LAWFUL_NOTICE);

    const approved = RentalTenancyStore.reviewApplication(
      consentedApp.id,
      "APPROVED",
      "Approved for 12-month lease",
      landlordActor
    );
    assert.ok(approved.tenancy);
    const tenancyId = approved.tenancy!.id;

    // Automated eviction and automated penalties are strictly blocked
    assert.throws(
      () =>
        RentalTenancyStore.createNoticeOrMaintenanceRequest(
          tenancyId,
          {
            noticeType: "GENERAL_NOTICE",
            title: "Immediate Lockout",
            message: "Auto evict and cut utilities",
            isAutomatedEviction: true,
          },
          landlordActor
        ),
      (err: unknown) => err instanceof RentalValidationError && err.code === "UNLAWFUL_TENANCY_ACTION_PROHIBITED"
    );

    assert.throws(
      () =>
        RentalTenancyStore.createNoticeOrMaintenanceRequest(
          tenancyId,
          {
            noticeType: "GENERAL_NOTICE",
            title: "Auto Fine",
            message: "Compounding penalty charge",
            isAutomatedPenalty: true,
          },
          landlordActor
        ),
      (err: unknown) => err instanceof RentalValidationError && err.code === "UNLAWFUL_TENANCY_ACTION_PROHIBITED"
    );

    // Strict IDEMPOTENT recurring invoice generation for billingPeriod 2027-02
    const jobRun1 = RentalTenancyStore.runRecurringInvoiceJob({
      billingPeriod: "2027-02",
      tenancyId,
    });
    assert.equal(jobRun1.createdCount, 1);
    assert.equal(jobRun1.skippedExistingCount, 0);

    const jobRun2 = RentalTenancyStore.runRecurringInvoiceJob({
      billingPeriod: "2027-02",
      tenancyId,
    });
    assert.equal(jobRun2.createdCount, 0);
    assert.equal(jobRun2.skippedExistingCount, 1);

    const inv = jobRun1.createdInvoices[0];

    // Settling deposit must fail while invoices remain unpaid
    assert.throws(
      () => RentalTenancyStore.settleDepositAndCloseTenancy(tenancyId, landlordActor),
      (err: unknown) => err instanceof RentalValidationError && err.message.includes("OUTSTANDING_INVOICES")
    );

    // Record payment -> digital receipt generated -> balance 0
    const paymentRes = RentalTenancyStore.recordPaymentAndReceipt(
      inv.id,
      {
        amountLkr: inv.totalDueLkr,
        paymentMethod: "BANK_TRANSFER",
        referenceNumber: "TXN-S15-9901",
      },
      tenantActor
    );
    assert.equal(paymentRes.invoice.status, "PAID");
    assert.equal(paymentRes.invoice.outstandingBalanceLkr, 0);
    assert.equal(paymentRes.receipt.amountLkr, inv.totalDueLkr);

    // Add deposit adjustment & settle deposit -> unit returns to VACANT & tenancy closes
    RentalTenancyStore.recordMoveInspection(
      tenancyId,
      "MOVE_OUT",
      {
        overallCondition: "GOOD",
        meterReadings: { electricity: "49000 kWh", water: "1200 m3" },
        checklist: [{ roomOrItem: "Living room wall repaint", condition: "Minor scuffing" }],
      },
      landlordActor
    );
    const adj = RentalTenancyStore.addDepositAdjustment(
      tenancyId,
      {
        category: "CLEANING",
        description: "End-of-tenancy deep clean & minor wall touchup",
        amountLkr: 20_000,
      },
      landlordActor
    );
    assert.equal(adj.deposit.refundableBalanceLkr, 700_000);

    const settled = RentalTenancyStore.settleDepositAndCloseTenancy(tenancyId, landlordActor);
    assert.equal(settled.deposit.status, "SETTLED_REFUNDED");
    assert.equal(settled.tenancy.status, "SETTLED_CLOSED");

    const updatedUnit = RentalTenancyStore.listUnits().find((u) => u.id === unit.id);
    assert.equal(updatedUnit?.occupancyStatus, "VACANT");
  });
});
