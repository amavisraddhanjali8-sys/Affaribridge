import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import type { Server } from "node:http";
import partnerMarketplaceRoutes from "./partnerMarketplaceRoutes.ts";
import maintenanceLifecycleRoutes from "./maintenanceLifecycleRoutes.ts";
import {
  PartnerMarketplaceStore,
  type PartnerActorContext,
} from "../db/partnerMarketplaceStore.ts";
import {
  MaintenanceLifecycleStore,
  type MaintenanceActorContext,
} from "../db/maintenanceLifecycleStore.ts";
import { getAffariState } from "../db/affariStore.ts";
import { issueSignedToken } from "../utils/securityHelpers.ts";

const CUSTOMER_ACTOR: PartnerActorContext & MaintenanceActorContext = {
  authenticated: true,
  userId: 501,
  email: "kasun.perera@example.lk",
  name: "Kasun Perera",
  approvedRoles: ["buyer"],
  isAdmin: false,
};

const CONTRACTOR_ACTOR: PartnerActorContext = {
  authenticated: true,
  userId: 601,
  email: "dinesh@colomboprecision.lk",
  name: "Dinesh Senanayake",
  approvedRoles: ["contractor"],
  isAdmin: false,
};

const ENGINEER_ACTOR: PartnerActorContext = {
  authenticated: true,
  userId: 602,
  email: "harsha@lankastructural.lk",
  name: "Eng. Harsha Wijesinghe",
  approvedRoles: ["engineer"],
  isAdmin: false,
};

const ADMIN_ACTOR: PartnerActorContext & MaintenanceActorContext = {
  authenticated: true,
  userId: 1,
  email: "admin@affari.lk",
  name: "Platform Admin",
  approvedRoles: ["admin", "super_admin"],
  isAdmin: true,
};

function startTestServer() {
  const app = express();
  app.use(express.json());
  app.use("/api/v1", partnerMarketplaceRoutes);
  app.use("/api/v1", maintenanceLifecycleRoutes);
  const server = app.listen(0);
  const address = server.address();
  const port = typeof address === "object" && address ? address.port : 0;
  return { server, baseUrl: `http://127.0.0.1:${port}` };
}

async function stopTestServer(server: Server) {
  await new Promise<void>((resolve) => server.close(() => resolve()));
}

test("Step 16: Partner Marketplace supports 13 categories, credential gating, multi-quotes, immutable versions, transparency safeguards, and settlements", async () => {
  PartnerMarketplaceStore.reset();

  const categories = PartnerMarketplaceStore.listCategories();
  assert.equal(categories.length, 13);

  // Partner onboarding requires admin verification before listing services
  const applied = PartnerMarketplaceStore.applyPartner(CUSTOMER_ACTOR, {
    businessName: "Kandy Heritage Electricians",
    contactName: "Kasun Perera",
    email: "electric@kandyheritage.lk",
    phone: "+94 77 999 1122",
    categoryCode: "ELECTRICIAN",
    registrationNumber: "CEB-EL-991",
    district: "Kandy",
    credential: {
      credentialType: "CEB Master Wireman",
      licenseNumber: "CEB-EL-991",
      issuingAuthority: "CEB",
      issuedAt: "2026-01-01",
    },
  });
  assert.equal(applied.partner.status, "PENDING_REVIEW");

  assert.throws(
    () =>
      PartnerMarketplaceStore.createPartnerService(
        { ...CUSTOMER_ACTOR, email: "electric@kandyheritage.lk" },
        {
          partnerId: applied.partner.id,
          title: "3-Phase Earthing Upgrade",
          description: "Complete copper earthing pit & surge arrester.",
          basePriceLkr: 45_000,
        }
      ),
    /credential verification/i
  );

  // Admin approves partner -> service creation succeeds
  PartnerMarketplaceStore.updatePartnerStatus(ADMIN_ACTOR, applied.partner.id, {
    status: "VERIFIED",
  });
  const createdService = PartnerMarketplaceStore.createPartnerService(
    { ...CUSTOMER_ACTOR, email: "electric@kandyheritage.lk" },
    {
      partnerId: applied.partner.id,
      title: "3-Phase Earthing Upgrade",
      description: "Complete copper earthing pit & surge arrester.",
      basePriceLkr: 45_000,
    }
  );
  assert.equal(createdService.categoryCode, "ELECTRICIAN");

  // Multi-quotation customer request
  const req = PartnerMarketplaceStore.createServiceRequest(CUSTOMER_ACTOR, {
    propertyId: "pass-001",
    transactionId: "TXN-2026-88",
    categoryCode: "CONTRACTOR",
    title: "Boundary Wall Waterproofing & Gate Automation Prep",
    description: "Soliciting competing quotes for boundary wall sealant and conduit ducting.",
    district: "Colombo",
    budgetCeilingLkr: 300_000,
    allowMultipleQuotations: true,
  });

  // Safeguard 1: Reject undisclosed / hidden referral charge
  assert.throws(
    () =>
      PartnerMarketplaceStore.submitQuotation(CONTRACTOR_ACTOR, {
        requestId: req.id,
        partnerId: "pt-cont-01",
        scopeSummary: "Boundary wall works",
        partnerServiceFeeLkr: 150_000,
        hiddenReferralFeeLkr: 15_000,
        deliveryDays: 5,
      }),
    /strictly prohibited/i
  );

  // Safeguard 2: Reject undisclosed conflict of interest
  assert.throws(
    () =>
      PartnerMarketplaceStore.submitQuotation(CONTRACTOR_ACTOR, {
        requestId: req.id,
        partnerId: "pt-cont-01",
        scopeSummary: "Boundary wall works",
        partnerServiceFeeLkr: 150_000,
        hasRelatedPartyConflict: true,
        conflictOfInterestDeclared: false,
        deliveryDays: 5,
      }),
    /conflict of interest/i
  );

  // Multiple partners submit transparent quotations + immutable version bump
  const q1 = PartnerMarketplaceStore.submitQuotation(CONTRACTOR_ACTOR, {
    requestId: req.id,
    partnerId: "pt-cont-01",
    scopeSummary: "Sealant coat & SS ducting v1",
    partnerServiceFeeLkr: 140_000,
    materialsAndThirdPartyLkr: 40_000,
    disclosedReferralFeePct: 7,
    commissionDisclosedToCustomer: true,
    deliveryDays: 6,
  });
  const q1v2 = PartnerMarketplaceStore.reviseQuotation(CONTRACTOR_ACTOR, q1.id, {
    scopeSummary: "Sealant coat & SS ducting v2 with primer",
    partnerServiceFeeLkr: 130_000,
    materialsAndThirdPartyLkr: 40_000,
  });
  assert.equal(q1v2.currentVersion, 2);
  assert.equal(q1v2.versions.length, 2);
  assert.equal(q1v2.versions[0].versionNumber, 1);
  assert.equal(q1v2.versions[1].versionNumber, 2);

  const q2 = PartnerMarketplaceStore.submitQuotation(ENGINEER_ACTOR, {
    requestId: req.id,
    partnerId: "pt-eng-01",
    scopeSummary: "Engineered dampness barrier + inspection",
    partnerServiceFeeLkr: 120_000,
    materialsAndThirdPartyLkr: 35_000,
    disclosedReferralFeePct: 6,
    commissionDisclosedToCustomer: true,
    deliveryDays: 4,
  });
  assert.ok(q2.disclosedReferralFeeLkr > 0);

  const comparison = PartnerMarketplaceStore.listQuotationsForRequest(CUSTOMER_ACTOR, req.id);
  assert.equal(comparison.comparisonMatrix.length, 2);

  // Accept Q2 -> competing Q1 rejected, ServiceOrder + Commission created
  const accepted = PartnerMarketplaceStore.acceptQuotation(CUSTOMER_ACTOR, q2.id);
  assert.equal(accepted.order.partnerId, "pt-eng-01");
  assert.equal(accepted.commission.disclosedCommissionPct, 6);

  // Complete order -> automatically syncs to Digital Property Passport
  const completedOrder = await PartnerMarketplaceStore.confirmOrderCompletion(
    CUSTOMER_ACTOR,
    accepted.order.id,
    "Completed with zero defects."
  );
  assert.equal(completedOrder.status, "COMPLETED");
  assert.ok(completedOrder.passportSyncedRecordId);

  // Customer submits review & admin settles accrued commissions
  const review = PartnerMarketplaceStore.submitReview(CUSTOMER_ACTOR, completedOrder.id, {
    rating: 5,
    comment: "Transparent pricing and rapid delivery.",
  });
  assert.equal(review.rating, 5);

  const settlement = PartnerMarketplaceStore.createSettlementBatch(
    ADMIN_ACTOR,
    "pt-eng-01",
    "Dec 2026 Cycle"
  );
  assert.equal(settlement.status, "PAID");
  assert.ok(settlement.netPayoutLkr > 0);
});

test("Step 17: Maintenance SLAs, photo/video validation, preventive schedules, assets, renovations, warranties, and Digital Property Passport sync", async () => {
  MaintenanceLifecycleStore.reset();

  // Reject unsafe media URL
  assert.throws(
    () =>
      MaintenanceLifecycleStore.reportMaintenanceIssue(CUSTOMER_ACTOR, {
        propertyId: "pass-001",
        propertyTitle: "Courtyard Residence",
        serviceType: "EMERGENCY_REPAIR",
        title: "Unsafe URL test",
        description: "Test",
        photoUrls: ["javascript:alert(1)"],
      }),
    /unsafe or invalid photo url/i
  );

  // Create EMERGENCY repair with valid photo + video -> verify 2h response SLA
  const emergencyReq = MaintenanceLifecycleStore.reportMaintenanceIssue(CUSTOMER_ACTOR, {
    propertyId: "pass-001",
    propertyTitle: "Courtyard Residence — No. 18, Temple Lane, Nawala",
    serviceType: "EMERGENCY_REPAIR",
    priorityCode: "EMERGENCY",
    title: "Main DB Breaker Tripping Under Solar Export",
    description: "RCD trips every 20 minutes during peak solar export.",
    locationInProperty: "Utility Room",
    photoUrls: ["/assets/reference/reference_villa_main.jpg"],
    videoUrls: ["https://cdn.affari.lk/evidence/rcd-trip.mp4"],
  });
  const slaHours =
    (Date.parse(emergencyReq.responseDueAt) - Date.parse(emergencyReq.createdAt)) / 3600_000;
  assert.equal(Math.round(slaHours), 2);

  // Assign -> Quote -> Approve -> Confirm completion -> Assert Digital Property Passport record
  MaintenanceLifecycleStore.assignPartner(ADMIN_ACTOR, emergencyReq.id, {
    partnerId: "pt-eng-01",
    partnerName: "Lanka Structural & MEP Diagnostics",
    technicianName: "Ruwan Silva",
  });
  const quoted = MaintenanceLifecycleStore.submitMaintenanceQuote(ADMIN_ACTOR, emergencyReq.id, {
    partnerId: "pt-eng-01",
    partnerName: "Lanka Structural & MEP Diagnostics",
    laborLkr: 15_000,
    materialsLkr: 12_500,
    disclosedPlatformFeeLkr: 1_500,
    scopeNotes: "Replace Type-B solar RCBO & test earthing loop.",
  });
  MaintenanceLifecycleStore.approveMaintenanceQuote(CUSTOMER_ACTOR, quoted.quote.id);
  const completedMaint = await MaintenanceLifecycleStore.confirmMaintenanceCompletion(
    CUSTOMER_ACTOR,
    emergencyReq.id,
    { rating: 5, feedbackNote: "RCBO replaced and verified stable.", assetId: "ast-solar-01" }
  );
  assert.ok(completedMaint.passportSyncedRecordId);

  // Preventive schedule execution creates ticket & advances nextDueDate
  const schedRun = MaintenanceLifecycleStore.executeScheduledMaintenance(ADMIN_ACTOR, "msch-101");
  assert.equal(schedRun.generatedRequest.serviceType, "SCHEDULED_MAINTENANCE");
  assert.notEqual(schedRun.schedule.nextDueDate, "2026-12-01");

  // Renovation expense rollup + completion -> Passport sync
  const expAdded = MaintenanceLifecycleStore.addRenovationExpense(CUSTOMER_ACTOR, "ren-201", {
    category: "FIXTURES",
    vendorName: "Innovista Glazing",
    description: "Stainless multi-point sliding handle hardware",
    amountLkr: 120_000,
  });
  assert.equal(expAdded.financialSummary.spentTotalLkr, 1_100_000);

  const completedRen = await MaintenanceLifecycleStore.updateRenovationStatusAndMilestone(
    CUSTOMER_ACTOR,
    "ren-201",
    { status: "COMPLETED" }
  );
  assert.ok(completedRen.passportSyncedRecordId);

  // Warranty claim validation + approval -> Passport sync
  assert.throws(
    () =>
      MaintenanceLifecycleStore.submitWarrantyClaim(CUSTOMER_ACTOR, {
        warrantyId: "war-101",
        incidentDate: "2040-01-01",
        claimAmountLkr: 50_000,
        issueDescription: "Expired date claim",
      }),
    /expired prior/i
  );

  const validClaim = MaintenanceLifecycleStore.submitWarrantyClaim(CUSTOMER_ACTOR, {
    warrantyId: "war-101",
    incidentDate: "2026-11-22",
    claimAmountLkr: 48_000,
    issueDescription: "EPDM track gasket shrinkage on patio slider.",
  });
  const approvedClaim = await MaintenanceLifecycleStore.processWarrantyClaim(
    ADMIN_ACTOR,
    validClaim.id,
    {
      status: "REPAIRED",
      approvedSettlementLkr: 48_000,
      resolutionNotes: "Replaced EPDM gasket under 10-year Innovista profile warranty.",
    }
  );
  assert.ok(approvedClaim.passportSyncedRecordId);

  // Verify Digital Property Passport contains all 3 synced lifecycle records
  const affariState = await getAffariState();
  const passport = affariState.passports.find((p) => p.id === "pass-001");
  assert.ok(passport);
  const syncedIds = new Set(passport.records.map((r) => r.id));
  assert.ok(syncedIds.has(completedMaint.passportSyncedRecordId!));
  assert.ok(syncedIds.has(completedRen.passportSyncedRecordId!));
  assert.ok(syncedIds.has(approvedClaim.passportSyncedRecordId!));
});

test("Step 16 & 17 Express HTTP authorization & route validation", async () => {
  PartnerMarketplaceStore.reset();
  MaintenanceLifecycleStore.reset();
  const { server, baseUrl } = startTestServer();
  try {
    // Public catalog endpoints succeed
    const catRes = await fetch(`${baseUrl}/api/v1/partners/categories`);
    assert.equal(catRes.status, 200);
    const catJson = (await catRes.json()) as { categories: unknown[] };
    assert.equal(catJson.categories.length, 13);

    const maintCfgRes = await fetch(`${baseUrl}/api/v1/maintenance/config`);
    assert.equal(maintCfgRes.status, 200);

    // Unauthenticated mutations blocked with 401
    const unauthReq = await fetch(`${baseUrl}/api/v1/service-requests`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "Unauth test", categoryCode: "ARCHITECT", district: "Colombo" }),
    });
    assert.equal(unauthReq.status, 401);

    // Customer role blocked from admin-only endpoints with 403
    const customerToken = issueSignedToken(
      { sub: 501, uid: "cust-501", email: "kasun.perera@example.lk", role: "customer", tokenType: "access", mfaVerified: true },
      3600
    );
    const forbiddenAdmin = await fetch(`${baseUrl}/api/v1/partners/admin-config`, {
      headers: { Authorization: `Bearer ${customerToken}` },
    });
    assert.equal(forbiddenAdmin.status, 403);

    // Admin token succeeds on admin config
    const adminToken = issueSignedToken(
      { sub: 1, uid: "adm-1", email: "admin@affari.lk", role: "admin", tokenType: "access", mfaVerified: true },
      3600
    );
    const okAdmin = await fetch(`${baseUrl}/api/v1/partners/admin-config`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(okAdmin.status, 200);
  } finally {
    await stopTestServer(server);
  }
});
