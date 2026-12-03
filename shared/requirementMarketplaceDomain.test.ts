import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  evaluateHardConstraints,
  calculateMatchScore,
  generateCustomerMaskedAlias,
  generateOfferFingerprint,
  DEFAULT_MATCHING_WEIGHTS,
  type CustomerRequirementRecord,
  type MatchingWeightsConfig,
} from "./requirementMarketplaceDomain.ts";
import { type PropertyMasterRecord } from "./affariAdminDomain.ts";

describe("requirementMarketplaceDomain", () => {
  const baseRequirement: CustomerRequirementRecord = {
    id: "req-test-01",
    requirementCode: "REQ-2026-999",
    customerName: "Dr. Asela Gunasekera",
    customerEmail: "asela@health.lk",
    customerPhone: "+94 77 123 4567",
    customerMaskedAlias: "Verified Buyer #REQ-2026-999 (Colombo 07)",
    title: "Executive Residence in Colombo 07",
    purpose: "BUY",
    propertyType: "RESIDENTIAL",
    propertySubtype: "Luxury Villa",
    minBudget: 220_000_000,
    maxBudget: 300_000_000,
    currency: "LKR",
    minSize: 3000,
    sizeUnit: "sqft",
    bedroomsMin: 4,
    bathroomsMin: 3,
    parkingMin: 2,
    financingStatus: "CASH_BUYER",
    nonNegotiableConditions: ["Clear deed with COC", "Min 20ft road access"],
    status: "ACTIVE",
    visibility: "PUBLIC",
    locations: [
      {
        city: "Colombo 07",
        district: "Colombo",
        targetLat: 6.9147,
        targetLng: 79.8692,
        maxDistanceKm: 3.0,
        priority: "PRIMARY",
      },
    ],
    features: [
      { featureKey: "three_phase_electricity", featureLabel: "Three-Phase Electricity", isMandatory: true, importanceWeight: 5 },
      { featureKey: "swimming_pool", featureLabel: "Swimming Pool", isMandatory: false, importanceWeight: 3 },
    ],
    budgets: {
      minAmount: 220_000_000,
      maxAmount: 300_000_000,
      targetAmount: 280_000_000,
      currency: "LKR",
      maxFlexibilityPct: 10,
    },
    preferences: [],
    matchCount: 0,
    offerCount: 0,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const baseProperty: PropertyMasterRecord = {
    id: "prop-test-01",
    propertyCode: "PROP-CMB-001",
    title: "Cinnamon Gardens Colonial Manor Residence",
    propertyType: "RESIDENTIAL",
    subtype: "Luxury Villa",
    ownershipType: "FREEHOLD",
    availabilityStatus: "AVAILABLE",
    legalStatus: "CLEAR_TITLE",
    physicalCondition: "Excellent",
    address: {
      line1: "42 Ward Place",
      locality: "Cinnamon Gardens",
      city: "Colombo 07",
      district: "Colombo",
      province: "Western",
      postalCode: "00700",
    },
    location: {
      lat: 6.9147,
      lng: 79.8692,
    },
    landArea: 25,
    buildingArea: 4800,
    measurementUnit: "PERCHES",
    bedrooms: 5,
    bathrooms: 4,
    parkingSpaces: 3,
    roadAccessWidthFt: 30,
    furnishingStatus: "SEMI_FURNISHED",
    constructionMaterials: ["Reinforced Concrete"],
    features: ["Three-Phase Electricity", "Swimming Pool", "24/7 Security"],
    images: [],
    videos: [],
    floorPlans: [],
    documents: [],
    valuationEstimateLkr: 285_000_000,
    verificationLevel: 5,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const baseListing = {
    id: "lst-test-01",
    propertyId: "prop-test-01",
    intent: "SALE",
    listingType: "SALE",
    askingPriceLkr: 285_000_000,
    price: 285_000_000,
    currency: "LKR",
    status: "PUBLISHED",
  };

  it("passes hard constraints when purpose, budget, location, and non-negotiables align", () => {
    const result = evaluateHardConstraints(baseRequirement, baseProperty, baseListing);
    assert.equal(result.passed, true);
    assert.equal(result.failedReasons.length, 0);
  });

  it("fails hard constraints when purpose is mismatched (BUY required vs RENT listed)", () => {
    const rentalListing = { ...baseListing, intent: "RENT", listingType: "RENT" };
    const result = evaluateHardConstraints(baseRequirement, baseProperty, rentalListing);
    assert.equal(result.passed, false);
    assert.ok(result.failedReasons.some((r) => r.includes("Purpose mismatch")));
  });

  it("fails hard constraints when asking price exceeds max budget + flexibility buffer", () => {
    // max budget is 300M with 10% flexibility = 330M ceiling
    const expensiveListing = { ...baseListing, price: 350_000_000, askingPriceLkr: 350_000_000 };
    const result = evaluateHardConstraints(baseRequirement, baseProperty, expensiveListing);
    assert.equal(result.passed, false);
    assert.ok(result.failedReasons.some((r) => r.includes("Budget ceiling exceeded")));
  });

  it("passes hard constraints when price is within the 10% flexibility buffer", () => {
    // 315M is within 330M ceiling
    const bufferListing = { ...baseListing, price: 315_000_000, askingPriceLkr: 315_000_000 };
    const result = evaluateHardConstraints(baseRequirement, baseProperty, bufferListing);
    assert.equal(result.passed, true);
  });

  it("fails hard constraints when mandatory requested feature is missing", () => {
    const propWithoutElectricity = {
      ...baseProperty,
      features: ["Swimming Pool", "24/7 Security"], // missing three-phase electricity
    };
    const result = evaluateHardConstraints(baseRequirement, propWithoutElectricity, baseListing);
    assert.equal(result.passed, false);
    assert.ok(result.failedReasons.some((r) => r.includes("Mandatory required feature missing")));
  });

  it("calculates high weighted match score and produces understandable human explanation", () => {
    const { overallScore, scores, explanation } = calculateMatchScore(
      baseRequirement,
      baseProperty,
      baseListing,
      DEFAULT_MATCHING_WEIGHTS
    );

    assert.ok(overallScore >= 85, `Expected score >= 85, got ${overallScore}`);
    assert.ok(scores.budgetScore >= 80);
    assert.ok(scores.locationScore >= 90);
    assert.ok(scores.typeScore >= 90);
    assert.ok(scores.verificationScore >= 90);

    // Human explanation assertions
    assert.ok(explanation.summary.length > 0);
    assert.ok(explanation.highlights.length >= 2);
    assert.ok(explanation.categoryBreakdown.budget.reason.includes("Within"));
    assert.ok(explanation.categoryBreakdown.location.reason.includes("Colombo 07"));
    assert.ok(explanation.categoryBreakdown.verification.score > 0);
  });

  it("adapts match score dynamically when matching weights are reconfigured", () => {
    const customWeights: MatchingWeightsConfig = {
      ...DEFAULT_MATCHING_WEIGHTS,
      budgetWeight: 50, // heavily prioritize budget
      locationWeight: 10,
      verificationLevelWeight: 10,
    };

    const res = calculateMatchScore(baseRequirement, baseProperty, baseListing, customWeights);
    assert.ok(res.overallScore > 0);
    assert.equal(res.explanation.categoryBreakdown.budget.maxScore, 50);
  });

  it("generates privacy-shielded client alias hiding real personal details", () => {
    const alias1 = generateCustomerMaskedAlias("Dr. Asela Gunasekera", "Colombo 07", "REQ-001");
    assert.equal(alias1, "Verified Buyer #REQ-001 (Colombo 07)");

    const alias2 = generateCustomerMaskedAlias("Malik Cassim Investment Group", "Kandy", "REQ-002");
    assert.equal(alias2, "Verified Investor #REQ-002 (Kandy)");

    const alias3 = generateCustomerMaskedAlias("Corporate Tenant", "Rajagiriya", "REQ-003");
    assert.equal(alias3, "Verified Tenant #REQ-003 (Rajagiriya)");
  });

  it("generates deterministic duplicate fingerprints for anti-spam detection", () => {
    const fp1 = generateOfferFingerprint("req-01", "prop-01", 10);
    const fp2 = generateOfferFingerprint("req-01", "prop-01", 10);
    const fpDiffProp = generateOfferFingerprint("req-01", "prop-02", 10);
    const fpDiffAgent = generateOfferFingerprint("req-01", "prop-01", 11);

    assert.equal(fp1, fp2);
    assert.notEqual(fp1, fpDiffProp);
    assert.notEqual(fp1, fpDiffAgent);
  });
});
