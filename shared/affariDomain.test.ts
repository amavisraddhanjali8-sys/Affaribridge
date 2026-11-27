import test from "node:test";
import assert from "node:assert/strict";
import {
  AFFARI_ROLE_CATALOG,
  CUSTOMER_INTENTIONS,
  DEFAULT_SERVICE_CATALOG,
  PROPERTY_TYPES,
  calculateAffordability,
  calculateMortgage,
  calculateRenovationEstimate,
  calculateRentalYield,
  calculateRentVsBuy,
  canAccessTenantData,
  computeFirst20Metrics,
  computeOpportunityScore,
  evaluateMatchCandidates,
  redactRequirementForPublicFeed,
  sanitizeMatchForCustomer,
  validateCaseStageTransition,
} from "./affariDomain.ts";

test("catalogs cover all requested intentions, property types, service categories, and roles", () => {
  assert.equal(CUSTOMER_INTENTIONS.length, 15);
  assert.equal(PROPERTY_TYPES.length, 24);
  assert.equal(DEFAULT_SERVICE_CATALOG.length, 9);
  assert.ok(AFFARI_ROLE_CATALOG.length >= 37);

  // Legal services must disallow platform commissions and carry compliance notice
  const legalCat = DEFAULT_SERVICE_CATALOG.find((c) => c.id === "legal_services");
  assert.ok(legalCat);
  assert.equal(legalCat.allowPlatformCommission, false);
  assert.ok(legalCat.complianceNotice && legalCat.complianceNotice.includes("zero legal referral commissions"));
});

test("tenant isolation blocks cross-org access and isolates privileged legal documents from admins", () => {
  assert.equal(
    canAccessTenantData({ roles: ["org_admin"], organizationId: "node-a" }, "node-b"),
    false
  );
  assert.equal(
    canAccessTenantData({ roles: ["org_admin"], organizationId: "node-a" }, "node-a"),
    true
  );
  // Super admin must NOT access privileged attorney-client legal documents
  assert.equal(
    canAccessTenantData(
      { roles: ["super_admin"], organizationId: null },
      "node-legal-1",
      { isPrivilegedLegalDocument: true }
    ),
    false
  );
  assert.equal(
    canAccessTenantData(
      { roles: ["attorney_at_law"], organizationId: "node-legal-1" },
      "node-legal-1",
      { isPrivilegedLegalDocument: true }
    ),
    true
  );
});

test("case lifecycle forbids partner self-closure and enforces QA + customer acceptance gates", () => {
  const partnerAttempt = validateCaseStageTransition({
    currentStage: "SERVICE_EXECUTION",
    nextStage: "CASE_CLOSURE",
    actorRole: "partner",
    qaVerified: true,
    customerAccepted: true,
  });
  assert.equal(partnerAttempt.allowed, false);

  const missingQa = validateCaseStageTransition({
    currentStage: "QUALITY_VERIFICATION",
    nextStage: "CASE_CLOSURE",
    actorRole: "admin",
    qaVerified: false,
    customerAccepted: true,
  });
  assert.equal(missingQa.allowed, false);

  const validClose = validateCaseStageTransition({
    currentStage: "FINANCIAL_RECONCILIATION",
    nextStage: "CASE_CLOSURE",
    actorRole: "coordinator",
    qaVerified: true,
    customerAccepted: true,
  });
  assert.equal(validClose.allowed, true);
});

test("matching engine enforces eligibility checks before scoring and strips internal weights for customers", () => {
  const matches = evaluateMatchCandidates(
    [
      {
        id: "node-unverified",
        name: "Unverified Co",
        category: "professional_property",
        districts: ["Colombo"],
        verified: false,
        complianceCleared: true,
        activeCaseCount: 0,
        maxCapacity: 5,
        avgResponseHours: 1,
        completionRatePct: 100,
        satisfactionScore: 5,
        priceCompetitivenessScore: 95,
      },
      {
        id: "node-good",
        name: "Colombo Chartered Valuers",
        category: "professional_property",
        districts: ["Colombo", "Gampaha"],
        verified: true,
        complianceCleared: true,
        activeCaseCount: 2,
        maxCapacity: 8,
        avgResponseHours: 3,
        completionRatePct: 98,
        satisfactionScore: 4.9,
        priceCompetitivenessScore: 84,
      },
    ],
    { category: "professional_property", district: "Colombo" }
  );

  assert.equal(matches[0].nodeId, "node-good");
  assert.equal(matches[0].eligible, true);
  assert.equal(matches[1].eligible, false);
  const sanitized = sanitizeMatchForCustomer(matches[0]);
  assert.equal("internalScore" in sanitized, false);
  assert.ok(sanitized.customerExplanation.length >= 2);
});

test("financial calculators produce accurate deterministic LKR results", () => {
  const mortgage = calculateMortgage({
    propertyPriceLkr: 40_000_000,
    downPaymentLkr: 8_000_000,
    annualInterestRatePct: 12,
    tenureYears: 20,
  });
  assert.equal(mortgage.loanAmountLkr, 32_000_000);
  assert.equal(mortgage.ltvPercent, 80);
  assert.ok(mortgage.monthlyPaymentLkr > 350_000 && mortgage.monthlyPaymentLkr < 360_000);

  const afford = calculateAffordability({
    monthlyNetIncomeLkr: 800_000,
    existingMonthlyDebtsLkr: 50_000,
    availableDepositLkr: 10_000_000,
    annualInterestRatePct: 12,
    tenureYears: 20,
  });
  assert.equal(afford.maxMonthlyInstalmentLkr, 270_000);
  assert.ok(afford.recommendedMaxPropertyPriceLkr > 30_000_000);

  const yieldRes = calculateRentalYield({
    propertyPriceLkr: 30_000_000,
    monthlyRentLkr: 200_000,
    annualMaintenanceLkr: 180_000,
    annualRatesAndInsuranceLkr: 60_000,
    vacancyRatePct: 5,
  });
  assert.equal(yieldRes.grossYieldPct, 8);
  assert.ok(yieldRes.netYieldPct > 6 && yieldRes.netYieldPct < 8);

  const reno = calculateRenovationEstimate({
    areaSqFt: 1500,
    finishTier: "architectural",
    includeAluminiumGlazing: true,
    includeMepUpgrade: true,
  });
  assert.ok(reno.totalEstimatedLkr > 25_000_000);

  const rvb = calculateRentVsBuy({
    propertyPriceLkr: 35_000_000,
    downPaymentLkr: 7_000_000,
    monthlyRentLkr: 180_000,
    annualRentEscalationPct: 5,
    annualInterestRatePct: 11.5,
    annualAppreciationPct: 7,
  });
  assert.ok(rvb.fiveYearRentCostLkr > 10_000_000);
});

test("First 20 metrics report honest counts including non-respondents and opportunity scores clamp cleanly", () => {
  const metrics = computeFirst20Metrics([
    {
      id: "1",
      customerCode: "AB-001",
      customerName: "K. Perera",
      acquisitionSource: "Mortgage Tool",
      enquiryDate: "2026-10-01",
      objective: "Buy residential house",
      qualificationStatus: "CLOSED_WON",
      assignedCoordinator: "Amaya",
      estimatedValueLkr: 350000,
      revenueLkr: 350000,
      directCostsLkr: 90000,
      assignedNodes: ["Colombo Legal"],
      stage: "CASE_CLOSURE",
      targetCompletionDate: "2026-11-10",
      actualCompletionDate: "2026-11-08",
      csatScore: 4.9,
      hasUnresolvedComplaint: false,
      referralPotential: "HIGH",
      afterSalesFollowUpDone: true,
    },
    {
      id: "2",
      customerCode: "AB-002",
      customerName: "S. Fernando",
      acquisitionSource: "Reverse Marketplace",
      enquiryDate: "2026-10-12",
      objective: "Commercial lease",
      qualificationStatus: "CLOSED_WON",
      assignedCoordinator: "Amaya",
      estimatedValueLkr: 200000,
      revenueLkr: 200000,
      directCostsLkr: 50000,
      assignedNodes: ["Metro Commercial"],
      stage: "CASE_CLOSURE",
      targetCompletionDate: "2026-11-15",
      csatScore: null, // did not respond
      hasUnresolvedComplaint: true,
      referralPotential: "MEDIUM",
      afterSalesFollowUpDone: false,
    },
  ]);

  assert.equal(metrics.payingCustomers, 2);
  assert.equal(metrics.closedCases, 2);
  assert.equal(metrics.surveyRespondents, 1);
  assert.equal(metrics.surveyNonRespondents, 1);
  assert.equal(metrics.averageCsat, 4.9);
  assert.equal(metrics.unresolvedMaterialComplaints, 1);
  assert.equal(metrics.totalContributionMarginLkr, 410000);

  const oppScore = computeOpportunityScore({
    demandScore: 9,
    feasibilityScore: 8,
    marginScore: 8,
    customerValueScore: 9,
    complexityPenalty: 4,
    riskPenalty: 3,
  });
  assert.ok(oppScore >= 7 && oppScore <= 10);

  const redacted = redactRequirementForPublicFeed({
    id: "req-1",
    customerName: "Private Buyer",
    customerEmail: "secret@example.com",
    customerPhone: "+94770001111",
    identityDisclosed: false,
  });
  assert.equal("customerEmail" in redacted, false);
  assert.equal("customerPhone" in redacted, false);
  assert.equal(redacted.customerDisplayAlias, "Verified Anonymous Client");
});
