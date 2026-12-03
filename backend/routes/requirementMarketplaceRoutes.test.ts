import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { RequirementMarketplaceStore } from "../db/requirementMarketplaceStore.ts";

describe("RequirementMarketplaceStore & API Logic", () => {
  it("lists customer requirements with privacy-shielded client credentials", () => {
    const list = RequirementMarketplaceStore.listRequirements({ includePrivateDetails: false });
    assert.ok(list.length >= 3);

    const first = list[0];
    assert.ok(first.requirementCode.startsWith("REQ-"));
    // Real email/phone should be masked
    assert.equal(first.customerEmail, "contact-shielded@affaribridge.lk");
    assert.ok(first.customerMaskedAlias.includes("Verified"));
  });

  it("publishes new requirement and executes automatic matching immediately", () => {
    const newReq = RequirementMarketplaceStore.createRequirement({
      title: "Luxury Colombo 07 Penthouse Acquisition",
      purpose: "BUY",
      propertyType: "RESIDENTIAL",
      propertySubtype: "Luxury Villa",
      minBudget: 200_000_000,
      maxBudget: 320_000_000,
      minSize: 3500,
      sizeUnit: "sqft",
      bedroomsMin: 4,
      bathroomsMin: 3,
      parkingMin: 2,
      financingStatus: "CASH_BUYER",
      nonNegotiableConditions: ["Clear deed with COC"],
      locations: [{ city: "Colombo 07", priority: "PRIMARY", maxDistanceKm: 4.0 }],
      features: [
        { featureKey: "three_phase_electricity", featureLabel: "Three-Phase Electricity", isMandatory: true, importanceWeight: 5 },
        { featureKey: "swimming_pool", featureLabel: "Swimming Pool", isMandatory: false, importanceWeight: 3 },
      ],
      customerName: "Dr. Gamini",
      customerEmail: "gamini@doctors.lk",
      customerPhone: "+94 77 123 9999",
    });

    assert.ok(newReq.id);
    assert.ok(newReq.requirementCode.startsWith("REQ-"));
    assert.ok(newReq.matchCount > 0, "Expected automatic matches to be calculated");

    const matches = RequirementMarketplaceStore.listMatches({ requirementId: newReq.id });
    assert.ok(matches.length > 0);
    assert.ok(matches[0].overallScore >= 70);
    assert.ok(matches[0].explanation.summary.length > 0);
  });

  it("updates existing requirement and recalculates match results automatically", () => {
    const list = RequirementMarketplaceStore.listRequirements({ includePrivateDetails: true });
    const target = list[0];

    const updated = RequirementMarketplaceStore.updateRequirement(target.id, {
      maxBudget: 350_000_000,
    });

    assert.equal(updated.maxBudget, 350_000_000);
    const matches = RequirementMarketplaceStore.listMatches({ requirementId: target.id });
    assert.ok(matches.length > 0);
  });

  it("records match customer feedback (shortlist / dismiss)", () => {
    const matches = RequirementMarketplaceStore.listMatches();
    assert.ok(matches.length > 0);

    const firstMatch = matches[0];
    const updated = RequirementMarketplaceStore.recordMatchFeedback(
      firstMatch.id,
      101,
      "SHORTLISTED",
      "Prime location meets requirement."
    );

    assert.equal(updated.matchStatus, "SHORTLISTED");
  });

  it("allows verified agent to submit property proposal and blocks duplicate submissions", () => {
    const reqs = RequirementMarketplaceStore.listRequirements();
    assert.ok(reqs.length > 0);
    const targetReq = reqs[0];

    const offer = RequirementMarketplaceStore.createOffer({
      requirementId: targetReq.id,
      propertyId: "prop-01",
      listingId: "lst-01",
      respondentId: 99,
      respondentRole: "VERIFIED_AGENT",
      respondentName: "Sunil Weerakkody",
      respondentVerificationBadge: "CERTIFIED_AGENT",
      offeredPrice: 282_000_000,
      currency: "LKR",
      pitchMessage: "Ready for immediate inspection with clear title certificate.",
    });

    assert.ok(offer.id);
    assert.equal(offer.status, "SUBMITTED");
    assert.ok(offer.duplicateFingerprint.length > 0);

    // Attempt duplicate submission with the same requirement and property from same respondent
    assert.throws(
      () => {
        RequirementMarketplaceStore.createOffer({
          requirementId: targetReq.id,
          propertyId: "prop-01",
          listingId: "lst-01",
          respondentId: 99,
          respondentRole: "VERIFIED_AGENT",
          respondentName: "Sunil Weerakkody",
          offeredPrice: 282_000_000,
          currency: "LKR",
          pitchMessage: "Duplicate offer attempt.",
        });
      },
      /DUPLICATE_OFFER/,
      "Expected duplicate proposal submission to be blocked"
    );
  });

  it("updates offer status when customer shortlists or accepts a proposal", () => {
    const offers = RequirementMarketplaceStore.listOffers();
    assert.ok(offers.length > 0);
    const targetOffer = offers[0];

    const accepted = RequirementMarketplaceStore.updateOfferStatus(
      targetOffer.id,
      "ACCEPTED",
      "We accept your proposal terms. Please prepare deed copies."
    );

    assert.equal(accepted.status, "ACCEPTED");
    assert.ok(accepted.customerResponseNotes?.includes("deed copies"));
  });

  it("updates matching weights and triggers recalculation across marketplace", () => {
    const initialWeights = RequirementMarketplaceStore.getMatchingWeights();
    assert.ok(initialWeights.budgetWeight > 0);

    const updated = RequirementMarketplaceStore.updateMatchingWeights(
      {
        budgetWeight: 30,
        locationWeight: 25,
        minMatchThresholdPct: 55,
      },
      true
    );

    assert.equal(updated.budgetWeight, 30);
    assert.equal(updated.locationWeight, 25);
    assert.equal(updated.minMatchThresholdPct, 55);

    const jobs = RequirementMarketplaceStore.listMatchingJobs();
    assert.ok(jobs.length > 0);
    assert.equal(jobs[0].status, "COMPLETED");
  });
});
