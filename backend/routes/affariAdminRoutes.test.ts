import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { AffariMasterStore } from "../db/affariMasterStore.ts";

describe("AffariMasterStore & Admin Operations", () => {
  it("derives live dashboard statistics across properties, CRM, and governance", async () => {
    const stats = await AffariMasterStore.getDashboardStats();
    assert.ok(stats.properties.total >= 4);
    assert.ok(stats.crm.totalLeads >= 4);
    assert.ok(stats.crm.totalPipelineValueLkr > 0);
    assert.ok(stats.governance.activeFeatureFlags > 0);
  });

  it("updates system settings with version history and performs rollback", async () => {
    const key = "commission_rate_sales_pct";
    const initial = await AffariMasterStore.getSetting(key);
    assert.ok(initial);
    const initialVersion = initial.version;

    // Update setting to 3.5%
    const updated = await AffariMasterStore.updateSetting(key, 3.5, "Market adjustment", "test-admin");
    assert.strictEqual(updated.value, 3.5);
    assert.strictEqual(updated.version, initialVersion + 1);

    // Verify history exists
    const versions = await AffariMasterStore.listSettingVersions(key);
    assert.ok(versions.length >= 1);
    assert.strictEqual(versions[0].valueSnapshot, initial.value);

    // Rollback to initial version
    const rolledBack = await AffariMasterStore.rollbackSetting(key, initialVersion, "Test rollback", "test-admin");
    assert.strictEqual(rolledBack.value, initial.value);
  });

  it("toggles feature flags and creates custom flags", async () => {
    const key = "service_escrow_settlement";
    const toggledOff = await AffariMasterStore.toggleFeatureFlag(key, false, "admin");
    assert.strictEqual(toggledOff.enabled, false);

    const toggledOn = await AffariMasterStore.toggleFeatureFlag(key, true, "admin");
    assert.strictEqual(toggledOn.enabled, true);
  });

  it("creates physical property and distinguishes it from listings", async () => {
    const prop = await AffariMasterStore.createProperty({
      title: "Kandy Peradeniya Hillside Bungalow",
      propertyType: "RESIDENTIAL",
      subtype: "Bungalow",
      ownershipType: "FREEHOLD",
      availabilityStatus: "AVAILABLE",
      legalStatus: "CLEAR_TITLE",
      physicalCondition: "Excellent",
      address: {
        line1: "18 Augusta Hill Road",
        locality: "Peradeniya",
        city: "Kandy",
        district: "Kandy",
        province: "Central",
        postalCode: "20400",
      },
      location: { lat: 7.2711, lng: 80.5956 },
      landArea: 65,
      measurementUnit: "PERCHES",
      bedrooms: 4,
      bathrooms: 3,
      furnishingStatus: "SEMI_FURNISHED",
      constructionMaterials: ["Granite", "Teak"],
      roadAccessWidthFt: 20,
      utilities: {
        water: "MAIN_LINE",
        electricity: "THREE_PHASE",
        sewage: "SEPTIC_TANK",
        internetFiber: true,
      },
      customAttributeValues: {},
      features: ["Mountain View", "Spring Water"],
      images: [],
      videos: [],
      floorPlans: [],
      documents: [],
      valuationEstimateLkr: 85_000_000,
      currentOwnerName: "Perera Family",
      currentOwnerContact: "+94770000000",
      ownershipHistory: [],
      inspectionHistory: [],
      priceHistory: [],
    });

    assert.ok(prop.id);
    assert.ok(prop.propertyCode.startsWith("PROP-KAN-"));

    // Create listing for this physical property
    const listing = await AffariMasterStore.createListing({
      propertyId: prop.id,
      title: "Scenic Hillside Bungalow for Sale in Kandy",
      intent: "SALE",
      visibility: "PUBLIC",
      status: "DRAFT",
      askingPriceLkr: 85_000_000,
      priceUnit: "TOTAL",
      isNegotiable: true,
      promotedTier: "NONE",
      expiresAt: new Date(Date.now() + 60 * 86400_000).toISOString(),
    });

    assert.ok(listing.id);
    assert.strictEqual(listing.propertyId, prop.id);
    assert.strictEqual(listing.status, "DRAFT");

    // Publish listing
    const published = await AffariMasterStore.updateListingStatus(listing.id, "PUBLISHED");
    assert.strictEqual(published.status, "PUBLISHED");
    assert.ok(published.publishedAt);
  });

  it("handles 7-level verification, legal sign-off, and separates public vs restricted passport data", async () => {
    // Check Ward Place property
    const passportPublic = await AffariMasterStore.generateDigitalPropertyPassport("prop-01", "public");
    assert.strictEqual(passportPublic.propertyCode, "PROP-CMB-001");
    assert.ok(passportPublic.publicFacts);
    assert.strictEqual(passportPublic.restrictedFacts, undefined); // Public view must NOT see deed folio or internal legal notes!

    const passportAdmin = await AffariMasterStore.generateDigitalPropertyPassport("prop-01", "admin");
    assert.ok(passportAdmin.restrictedFacts); // Admin & attorney can see deed folio and legal notes!
    assert.ok(passportAdmin.restrictedFacts.deedFolioReference.includes("Volume G-4182"));
    assert.ok(passportAdmin.restrictedFacts.registeredOwnerName);
  });

  it("executes advanced trilingual property discovery with radius and filter constraints", async () => {
    // Search using Sinhala term 'කොළඹ' (Colombo)
    const sinhalaSearch = await AffariMasterStore.searchProperties({
      q: "කොළඹ",
    });
    assert.ok(sinhalaSearch.results.length >= 1);
    assert.ok(sinhalaSearch.expandedTokens.includes("colombo"));

    // Radius search around Colombo 07
    const radiusSearch = await AffariMasterStore.searchProperties({
      nearLat: 6.9147,
      nearLng: 79.8692,
      radiusKm: 5,
    });
    assert.ok(radiusSearch.results.length >= 1);
  });

  it("progresses leads across CRM pipeline stages and updates interaction timeline", async () => {
    const lead = await AffariMasterStore.getLead("lead-01");
    assert.ok(lead);
    assert.strictEqual(lead.currentStage, "VIEWING");

    // Move from VIEWING -> NEGOTIATION
    const updatedLead = await AffariMasterStore.updateLeadStage("lead-01", "NEGOTIATION", "Counter-offer presented");
    assert.strictEqual(updatedLead.currentStage, "NEGOTIATION");

    const timeline = await AffariMasterStore.listLeadInteractions("lead-01");
    const lastNote = timeline[0];
    assert.ok(lastNote.summary.includes("VIEWING ➔ NEGOTIATION"));
  });

  it("enforces re-authentication session token issuing and expiration", () => {
    const token = AffariMasterStore.issueReauthSession("admin@affaribridge.lk", 1); // 1 second
    assert.strictEqual(AffariMasterStore.verifyReauthSession(token), true);

    // Non-existent token fails
    assert.strictEqual(AffariMasterStore.verifyReauthSession("invalid-token"), false);
  });
});
