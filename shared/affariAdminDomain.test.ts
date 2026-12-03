import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  ADMIN_MODULES,
  CRM_PIPELINE_STAGES,
  calculateHaversineDistanceKm,
  computeLeadScore,
  expandTrilingualSearchTokens,
  maskSecretValue,
} from "./affariAdminDomain.ts";

describe("Affari Admin Domain Helpers", () => {
  it("contains all 29 required administrative modules", () => {
    assert.strictEqual(ADMIN_MODULES.length, 29);
    const moduleIds = ADMIN_MODULES.map((m) => m.id);
    assert.ok(moduleIds.includes("users"));
    assert.ok(moduleIds.includes("roles"));
    assert.ok(moduleIds.includes("properties"));
    assert.ok(moduleIds.includes("listings"));
    assert.ok(moduleIds.includes("inquiries"));
    assert.ok(moduleIds.includes("crm"));
    assert.ok(moduleIds.includes("agents"));
    assert.ok(moduleIds.includes("partners"));
    assert.ok(moduleIds.includes("legal"));
    assert.ok(moduleIds.includes("financial"));
    assert.ok(moduleIds.includes("rental"));
    assert.ok(moduleIds.includes("payments"));
    assert.ok(moduleIds.includes("commissions"));
    assert.ok(moduleIds.includes("subscriptions"));
    assert.ok(moduleIds.includes("cms"));
    assert.ok(moduleIds.includes("email_templates"));
    assert.ok(moduleIds.includes("sms_templates"));
    assert.ok(moduleIds.includes("whatsapp_templates"));
    assert.ok(moduleIds.includes("chatbot"));
    assert.ok(moduleIds.includes("workflows"));
    assert.ok(moduleIds.includes("notifications"));
    assert.ok(moduleIds.includes("pricing"));
    assert.ok(moduleIds.includes("policies"));
    assert.ok(moduleIds.includes("feature_flags"));
    assert.ok(moduleIds.includes("integrations"));
    assert.ok(moduleIds.includes("reports"));
    assert.ok(moduleIds.includes("audit_logs"));
    assert.ok(moduleIds.includes("complaints"));
    assert.ok(moduleIds.includes("security"));
  });

  it("defines the standard 10-stage real estate CRM sales pipeline", () => {
    assert.strictEqual(CRM_PIPELINE_STAGES.length, 10);
    const codes = CRM_PIPELINE_STAGES.map((s) => s.code);
    assert.deepStrictEqual(codes, [
      "NEW_LEAD",
      "CONTACTED",
      "QUALIFIED",
      "MATCHED",
      "VIEWING",
      "NEGOTIATION",
      "VERIFICATION",
      "TRANSACTION",
      "COMPLETED",
      "AFTER_SALES",
    ]);
  });

  it("expands search tokens trilingually across English, Sinhala, and Tamil", () => {
    // English 'land' -> includes 'ඉඩම්' (Sinhala) and 'காணி' (Tamil)
    const expandedLand = expandTrilingualSearchTokens("land in colombo");
    assert.ok(expandedLand.includes("land"));
    assert.ok(expandedLand.includes("ඉඩම්"));
    assert.ok(expandedLand.includes("காணி"));
    assert.ok(expandedLand.includes("colombo"));
    assert.ok(expandedLand.includes("කොළඹ"));
    assert.ok(expandedLand.includes("கொழும்பு"));

    // Sinhala 'නිවස' -> includes 'house' and 'வீடு'
    const expandedHouse = expandTrilingualSearchTokens("නිවස");
    assert.ok(expandedHouse.includes("house"));
    assert.ok(expandedHouse.includes("නිවස"));
    assert.ok(expandedHouse.includes("வீடு"));
  });

  it("calculates accurate Haversine geographical distance in kilometers", () => {
    // Distance from Ward Place (6.9147, 79.8692) to Kollupitiya Marine Drive (6.9082, 79.8516)
    const dist = calculateHaversineDistanceKm(6.9147, 79.8692, 6.9082, 79.8516);
    assert.ok(dist >= 1.5 && dist <= 2.5, `Expected ~2.0km, got ${dist}`);
  });

  it("scores leads correctly based on budget, contact completeness, and urgency", () => {
    const highPriorityLead = {
      phone: "+94771234567",
      email: "buyer@wealth.lk",
      budgetMaxLkr: 250_000_000,
      urgency: "CRITICAL" as const,
      preferredDistricts: ["Colombo"],
    };
    const score = computeLeadScore(highPriorityLead);
    assert.ok(score >= 80, `Expected score >= 80, got ${score}`);

    const lowPriorityLead = {
      phone: "",
      email: "",
      urgency: "LOW" as const,
    };
    const lowScore = computeLeadScore(lowPriorityLead);
    assert.ok(lowScore <= 35, `Expected score <= 35, got ${lowScore}`);
  });

  it("masks sensitive secret keys for safe administrative presentation", () => {
    const maskedStripe = maskSecretValue("sk_live_51A9900BCCX91288ZZ");
    assert.strictEqual(maskedStripe.startsWith("sk_l"), true);
    assert.strictEqual(maskedStripe.endsWith("8ZZ"), true);
    assert.ok(maskedStripe.includes("••••••••"));

    assert.strictEqual(maskSecretValue(""), "");
    assert.strictEqual(maskSecretValue("abc"), "••••••••");
  });
});
