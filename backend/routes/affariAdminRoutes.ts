import { Router, type Request, type Response } from "express";
import { optionalAuth, type AuthRequest } from "../middleware/auth.ts";
import { AffariMasterStore } from "../db/affariMasterStore.ts";
import { ADMIN_MODULES, CRM_PIPELINE_STAGES, type MasterPropertyType } from "../../shared/affariAdminDomain.ts";
import { findUserByIdentifier } from "../db/users.ts";
import { verifyPassword } from "../utils/securityHelpers.ts";

const router = Router();

// Middleware to enforce sensitive action re-authentication if header provided
export function requireReauthIfSensitive(req: Request, res: Response, next: () => void) {
  const reauthToken = String(req.headers["x-admin-reauth-token"] || req.body?.reauthToken || "");
  if (!reauthToken) {
    return res.status(403).json({
      error: "REAUTH_REQUIRED",
      message: "This sensitive action requires recent administrator re-authentication. Please enter your credentials to proceed.",
    });
  }
  const isValid = AffariMasterStore.verifyReauthSession(reauthToken);
  if (!isValid) {
    return res.status(403).json({
      error: "REAUTH_EXPIRED",
      message: "Administrator verification session has expired. Please re-authenticate.",
    });
  }
  next();
}

// ============================================================================
// 1. ADMIN DASHBOARD & MODULE REGISTRY
// ============================================================================

router.get("/admin/dashboard-stats", optionalAuth, async (_req: Request, res: Response) => {
  try {
    const stats = await AffariMasterStore.getDashboardStats();
    return res.json(stats);
  } catch (err) {
    return res.status(500).json({ error: (err as Error).message });
  }
});

router.get("/admin/modules", (_req: Request, res: Response) => {
  return res.json({
    modules: ADMIN_MODULES,
    totalCount: ADMIN_MODULES.length,
    pipelineStages: CRM_PIPELINE_STAGES,
  });
});

router.post("/admin/reauth", async (req: Request, res: Response) => {
  try {
    const { identifier, password } = req.body || {};
    if (!identifier || !password) {
      return res.status(400).json({ error: "Identifier and password are required for re-authentication." });
    }
    const user = await findUserByIdentifier(String(identifier));
    if (!user || (user.role !== "admin" && user.role !== "staff")) {
      return res.status(403).json({ error: "Only administrators can perform privileged re-authentication." });
    }
    const isPwOk = verifyPassword(String(password), user.passwordHash);
    if (!isPwOk) {
      return res.status(401).json({ error: "Invalid password for administrator re-authentication." });
    }
    const reauthToken = AffariMasterStore.issueReauthSession(user.email, 300); // 5 minutes
    return res.json({
      success: true,
      message: "Administrator identity re-verified successfully.",
      reauthToken,
      expiresInSeconds: 300,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
    });
  } catch (err) {
    return res.status(500).json({ error: (err as Error).message });
  }
});

// ============================================================================
// 2. SYSTEM SETTINGS & VERSION ROLLBACK
// ============================================================================

router.get("/admin/settings", async (req: Request, res: Response) => {
  try {
    const category = typeof req.query.category === "string" ? req.query.category : undefined;
    const list = await AffariMasterStore.listSettings(category);
    return res.json({ data: list, count: list.length });
  } catch (err) {
    return res.status(500).json({ error: (err as Error).message });
  }
});

router.get("/admin/settings/:key/versions", async (req: Request, res: Response) => {
  try {
    const versions = await AffariMasterStore.listSettingVersions(req.params.key);
    return res.json({ versions, count: versions.length });
  } catch (err) {
    return res.status(500).json({ error: (err as Error).message });
  }
});

router.put("/admin/settings/:key", async (req: Request, res: Response) => {
  try {
    const { key } = req.params;
    const { value, reason, changedBy, reauthToken } = req.body || {};
    const setting = await AffariMasterStore.getSetting(key);
    if (!setting) {
      return res.status(404).json({ error: `Setting "${key}" not found.` });
    }
    if (setting.requiresReauth) {
      if (!reauthToken || !AffariMasterStore.verifyReauthSession(reauthToken)) {
        return res.status(403).json({
          error: "REAUTH_REQUIRED",
          message: `Editing sensitive setting "${setting.label}" requires administrator re-authentication.`,
        });
      }
    }
    const updated = await AffariMasterStore.updateSetting(
      key,
      value,
      reason || "Updated via Admin Settings Panel",
      changedBy || "admin"
    );
    return res.json({ success: true, setting: updated });
  } catch (err) {
    return res.status(400).json({ error: (err as Error).message });
  }
});

router.post("/admin/settings/:key/rollback", async (req: Request, res: Response) => {
  try {
    const { key } = req.params;
    const { targetVersion, reason, changedBy, reauthToken } = req.body || {};
    if (typeof targetVersion !== "number") {
      return res.status(400).json({ error: "targetVersion number is required." });
    }
    if (reauthToken && !AffariMasterStore.verifyReauthSession(reauthToken)) {
      return res.status(403).json({ error: "REAUTH_EXPIRED", message: "Reauth token expired." });
    }
    const updated = await AffariMasterStore.rollbackSetting(
      key,
      targetVersion,
      reason || "Rolled back to previous version",
      changedBy || "admin"
    );
    return res.json({ success: true, message: `Setting "${key}" rolled back to version ${targetVersion}.`, setting: updated });
  } catch (err) {
    return res.status(400).json({ error: (err as Error).message });
  }
});

// ============================================================================
// 3. FEATURE FLAGS
// ============================================================================

router.get("/admin/feature-flags", async (req: Request, res: Response) => {
  try {
    const category = typeof req.query.category === "string" ? req.query.category : undefined;
    const flags = await AffariMasterStore.listFeatureFlags(category);
    return res.json({ data: flags, count: flags.length });
  } catch (err) {
    return res.status(500).json({ error: (err as Error).message });
  }
});

router.post("/admin/feature-flags", async (req: Request, res: Response) => {
  try {
    const body = req.body || {};
    const created = await AffariMasterStore.createFeatureFlag(body, body.createdBy || "admin");
    return res.status(201).json({ success: true, flag: created });
  } catch (err) {
    return res.status(400).json({ error: (err as Error).message });
  }
});

router.patch("/admin/feature-flags/:key", async (req: Request, res: Response) => {
  try {
    const { key } = req.params;
    const { enabled, changedBy } = req.body || {};
    if (typeof enabled !== "boolean") {
      return res.status(400).json({ error: "enabled (boolean) is required." });
    }
    const updated = await AffariMasterStore.toggleFeatureFlag(key, enabled, changedBy || "admin");
    return res.json({ success: true, flag: updated });
  } catch (err) {
    return res.status(400).json({ error: (err as Error).message });
  }
});

// ============================================================================
// 4. APPROVAL WORKFLOWS
// ============================================================================

router.get("/admin/approval-requests", async (req: Request, res: Response) => {
  try {
    const status = typeof req.query.status === "string" ? req.query.status : undefined;
    const requests = await AffariMasterStore.listApprovalRequests(status);
    return res.json({ data: requests, count: requests.length });
  } catch (err) {
    return res.status(500).json({ error: (err as Error).message });
  }
});

router.post("/admin/approval-requests", async (req: Request, res: Response) => {
  try {
    const body = req.body || {};
    const created = await AffariMasterStore.createApprovalRequest(body);
    return res.status(201).json({ success: true, request: created });
  } catch (err) {
    return res.status(400).json({ error: (err as Error).message });
  }
});

router.post("/admin/approval-requests/:id/decision", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { decision, approverEmail, decisionNotes } = req.body || {};
    if (decision !== "APPROVED" && decision !== "REJECTED") {
      return res.status(400).json({ error: "decision must be 'APPROVED' or 'REJECTED'." });
    }
    const decided = await AffariMasterStore.decideApprovalRequest(
      id,
      decision,
      approverEmail || "admin@affaribridge.lk",
      decisionNotes
    );
    return res.json({ success: true, request: decided });
  } catch (err) {
    return res.status(400).json({ error: (err as Error).message });
  }
});

// ============================================================================
// 5. INTEGRATIONS MANAGEMENT & MASKED CREDENTIALS
// ============================================================================

router.get("/admin/integrations", async (_req: Request, res: Response) => {
  try {
    const list = await AffariMasterStore.listIntegrations();
    return res.json({ data: list, count: list.length });
  } catch (err) {
    return res.status(500).json({ error: (err as Error).message });
  }
});

router.put("/admin/integrations/:key", async (req: Request, res: Response) => {
  try {
    const { key } = req.params;
    const body = req.body || {};
    const updated = await AffariMasterStore.updateIntegration(key, body, body.updatedBy || "admin");
    return res.json({ success: true, integration: updated });
  } catch (err) {
    return res.status(400).json({ error: (err as Error).message });
  }
});

router.post("/admin/integrations/:key/ping", async (req: Request, res: Response) => {
  try {
    const result = await AffariMasterStore.testIntegrationPing(req.params.key);
    return res.json(result);
  } catch (err) {
    return res.status(400).json({ error: (err as Error).message });
  }
});

// ============================================================================
// 6. PROPERTY MASTER APIS (/api/v1/properties)
// ============================================================================

router.get("/properties", async (req: Request, res: Response) => {
  try {
    const { propertyType, district, availabilityStatus } = req.query as Record<string, string>;
    const list = await AffariMasterStore.listProperties({ propertyType, district, availabilityStatus });
    return res.json({ data: list, count: list.length });
  } catch (err) {
    return res.status(500).json({ error: (err as Error).message });
  }
});

router.get("/properties/:id", async (req: Request, res: Response) => {
  try {
    const item = await AffariMasterStore.getProperty(req.params.id);
    if (!item) return res.status(404).json({ error: "Property not found" });
    return res.json({ data: item });
  } catch (err) {
    return res.status(500).json({ error: (err as Error).message });
  }
});

router.post("/properties", async (req: Request, res: Response) => {
  try {
    const body = req.body || {};
    const created = await AffariMasterStore.createProperty(body);
    return res.status(201).json({ success: true, property: created });
  } catch (err) {
    return res.status(400).json({ error: (err as Error).message });
  }
});

router.put("/properties/:id", async (req: Request, res: Response) => {
  try {
    const updated = await AffariMasterStore.updateProperty(req.params.id, req.body || {});
    return res.json({ success: true, property: updated });
  } catch (err) {
    return res.status(400).json({ error: (err as Error).message });
  }
});

// ============================================================================
// 7. PROPERTY TYPES & DYNAMIC ATTRIBUTES (/api/v1/property-types, /api/v1/attributes)
// ============================================================================

router.get("/property-types", async (_req: Request, res: Response) => {
  try {
    const types = await AffariMasterStore.listPropertyTypes();
    return res.json({ data: types, count: types.length });
  } catch (err) {
    return res.status(500).json({ error: (err as Error).message });
  }
});

router.post("/property-types", async (req: Request, res: Response) => {
  try {
    const body = req.body || {};
    const created = await AffariMasterStore.createPropertyType(body);
    return res.status(201).json({ success: true, propertyType: created });
  } catch (err) {
    return res.status(400).json({ error: (err as Error).message });
  }
});

router.get("/attributes", async (req: Request, res: Response) => {
  try {
    const propertyType = typeof req.query.propertyType === "string" ? (req.query.propertyType as MasterPropertyType) : undefined;
    const defs = await AffariMasterStore.listAttributeDefinitions(propertyType);
    return res.json({ data: defs, count: defs.length });
  } catch (err) {
    return res.status(500).json({ error: (err as Error).message });
  }
});

router.post("/attributes", async (req: Request, res: Response) => {
  try {
    const body = req.body || {};
    const created = await AffariMasterStore.createAttributeDefinition(body);
    return res.status(201).json({ success: true, attributeDefinition: created });
  } catch (err) {
    return res.status(400).json({ error: (err as Error).message });
  }
});

// ============================================================================
// 8. LISTINGS MANAGEMENT (/api/v1/listings)
// ============================================================================

router.get("/listings", async (req: Request, res: Response) => {
  try {
    const { status, intent, visibility } = req.query as Record<string, string>;
    const list = await AffariMasterStore.listListings({ status, intent, visibility });
    return res.json({ data: list, count: list.length });
  } catch (err) {
    return res.status(500).json({ error: (err as Error).message });
  }
});

router.get("/listings/:id", async (req: Request, res: Response) => {
  try {
    const item = await AffariMasterStore.getListing(req.params.id);
    if (!item) return res.status(404).json({ error: "Listing not found" });
    const property = await AffariMasterStore.getProperty(item.propertyId);
    return res.json({ data: item, property });
  } catch (err) {
    return res.status(500).json({ error: (err as Error).message });
  }
});

router.post("/listings", async (req: Request, res: Response) => {
  try {
    const body = req.body || {};
    const created = await AffariMasterStore.createListing(body);
    return res.status(201).json({ success: true, listing: created });
  } catch (err) {
    return res.status(400).json({ error: (err as Error).message });
  }
});

router.patch("/listings/:id/status", async (req: Request, res: Response) => {
  try {
    const { status, moderationNotes } = req.body || {};
    if (!status) return res.status(400).json({ error: "status is required." });
    const updated = await AffariMasterStore.updateListingStatus(req.params.id, status, moderationNotes);
    return res.json({ success: true, listing: updated });
  } catch (err) {
    return res.status(400).json({ error: (err as Error).message });
  }
});

router.post("/listings/:id/report", async (req: Request, res: Response) => {
  try {
    const { reason, reporterEmail, details } = req.body || {};
    if (!reason || !reporterEmail) {
      return res.status(400).json({ error: "reason and reporterEmail are required." });
    }
    const updated = await AffariMasterStore.reportSuspiciousListing(req.params.id, reason, reporterEmail, details);
    return res.json({ success: true, message: "Listing flagged for administrative review.", listing: updated });
  } catch (err) {
    return res.status(400).json({ error: (err as Error).message });
  }
});

// ============================================================================
// 9. VERIFICATION & DIGITAL PROPERTY PASSPORT (/api/v1/verification, /api/v1/passports)
// ============================================================================

router.get("/verification/requirements", async (_req: Request, res: Response) => {
  try {
    const reqs = await AffariMasterStore.getVerificationRequirements();
    return res.json({ requirements: reqs });
  } catch (err) {
    return res.status(500).json({ error: (err as Error).message });
  }
});

router.get("/verification/cases", async (req: Request, res: Response) => {
  try {
    const status = typeof req.query.status === "string" ? req.query.status : undefined;
    const cases = await AffariMasterStore.listVerificationCases(status);
    return res.json({ data: cases, count: cases.length });
  } catch (err) {
    return res.status(500).json({ error: (err as Error).message });
  }
});

router.get("/verification/cases/:propertyId", async (req: Request, res: Response) => {
  try {
    const verCase = await AffariMasterStore.getVerificationCase(req.params.propertyId);
    if (!verCase) return res.status(404).json({ error: "Verification case not found for property." });
    return res.json({ data: verCase });
  } catch (err) {
    return res.status(500).json({ error: (err as Error).message });
  }
});

router.patch("/verification/cases/:propertyId/check", async (req: Request, res: Response) => {
  try {
    const { propertyId } = req.params;
    const { requirementKey, status, checkedBy, notes } = req.body || {};
    if (!requirementKey || !status) {
      return res.status(400).json({ error: "requirementKey and status are required." });
    }
    const updated = await AffariMasterStore.updateVerificationCheck(
      propertyId,
      requirementKey,
      status,
      checkedBy || "admin",
      notes
    );
    return res.json({ success: true, verificationCase: updated });
  } catch (err) {
    return res.status(400).json({ error: (err as Error).message });
  }
});

router.post("/verification/cases/:propertyId/sign-off-legal", async (req: Request, res: Response) => {
  try {
    const { propertyId } = req.params;
    const { attorneyName, barAssociationNumber, conclusionSummary } = req.body || {};
    if (!attorneyName || !barAssociationNumber || !conclusionSummary) {
      return res.status(400).json({
        error: "attorneyName, barAssociationNumber, and conclusionSummary are required for formal legal sign-off.",
      });
    }
    const updated = await AffariMasterStore.signOffLegalVerification(
      propertyId,
      attorneyName,
      barAssociationNumber,
      conclusionSummary
    );
    return res.json({ success: true, message: "Legal verification signed off and certified.", verificationCase: updated });
  } catch (err) {
    return res.status(400).json({ error: (err as Error).message });
  }
});

router.get("/passports/:propertyId", optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { propertyId } = req.params;
    const role = req.user?.role === "admin" ? "admin" : "public";
    const passport = await AffariMasterStore.generateDigitalPropertyPassport(propertyId, role);
    return res.json({ passport });
  } catch (err) {
    return res.status(404).json({ error: (err as Error).message });
  }
});

// ============================================================================
// 10. DISCOVERY ENGINE & SEARCH (/api/v1/search, /api/v1/locations, /api/v1/maps)
// ============================================================================

router.get("/search", async (req: Request, res: Response) => {
  try {
    const q = typeof req.query.q === "string" ? req.query.q : undefined;
    const intent = typeof req.query.intent === "string" ? (req.query.intent as "SALE" | "RENT" | "LEASE" | "ALL") : undefined;
    const propertyType = typeof req.query.propertyType === "string" ? req.query.propertyType : undefined;
    const district = typeof req.query.district === "string" ? req.query.district : undefined;
    const minPrice = req.query.minPrice ? Number(req.query.minPrice) : undefined;
    const maxPrice = req.query.maxPrice ? Number(req.query.maxPrice) : undefined;
    const minBedrooms = req.query.minBedrooms ? Number(req.query.minBedrooms) : undefined;
    const nearLat = req.query.nearLat ? Number(req.query.nearLat) : undefined;
    const nearLng = req.query.nearLng ? Number(req.query.nearLng) : undefined;
    const radiusKm = req.query.radiusKm ? Number(req.query.radiusKm) : undefined;
    const sortBy = typeof req.query.sortBy === "string" ? (req.query.sortBy as "PRICE_ASC" | "PRICE_DESC" | "NEWEST" | "VERIFIED_FIRST" | "FEATURED") : undefined;

    const outcome = await AffariMasterStore.searchProperties({
      q,
      intent,
      propertyType,
      district,
      minPrice,
      maxPrice,
      minBedrooms,
      nearLat,
      nearLng,
      radiusKm,
      sortBy,
    });
    return res.json(outcome);
  } catch (err) {
    return res.status(500).json({ error: (err as Error).message });
  }
});

router.get("/locations", async (_req: Request, res: Response) => {
  try {
    const locs = await AffariMasterStore.listLocations();
    return res.json({ locations: locs });
  } catch (err) {
    return res.status(500).json({ error: (err as Error).message });
  }
});

router.get("/maps", async (_req: Request, res: Response) => {
  const mapConfig = await AffariMasterStore.getIntegration("leaflet_open_maps");
  return res.json({
    provider: "OpenStreetMap / Leaflet Vector",
    endpoint: mapConfig?.endpointUrl || "https://tile.openstreetmap.org",
    center: { lat: 6.9271, lng: 79.8612 },
    zoom: 12,
  });
});

// ============================================================================
// 11. REAL ESTATE CRM (/api/v1/crm, /api/v1/leads, /api/v1/tasks)
// ============================================================================

router.get("/crm/stats", async (_req: Request, res: Response) => {
  try {
    const stats = await AffariMasterStore.getDashboardStats();
    return res.json(stats.crm);
  } catch (err) {
    return res.status(500).json({ error: (err as Error).message });
  }
});

router.get("/leads", async (req: Request, res: Response) => {
  try {
    const { stage, agentId, overdueOnly } = req.query as Record<string, string>;
    const list = await AffariMasterStore.listLeads({
      stage,
      agentId,
      overdueOnly: overdueOnly === "true",
    });
    return res.json({ data: list, count: list.length });
  } catch (err) {
    return res.status(500).json({ error: (err as Error).message });
  }
});

router.get("/leads/:id", async (req: Request, res: Response) => {
  try {
    const lead = await AffariMasterStore.getLead(req.params.id);
    if (!lead) return res.status(404).json({ error: "Lead not found" });
    const timeline = await AffariMasterStore.listLeadInteractions(lead.id);
    return res.json({ lead, timeline });
  } catch (err) {
    return res.status(500).json({ error: (err as Error).message });
  }
});

router.post("/leads", async (req: Request, res: Response) => {
  try {
    const body = req.body || {};
    const created = await AffariMasterStore.createLead(body);
    return res.status(201).json({ success: true, lead: created });
  } catch (err) {
    return res.status(400).json({ error: (err as Error).message });
  }
});

router.patch("/leads/:id/stage", async (req: Request, res: Response) => {
  try {
    const { stage, notes, changedByEmail } = req.body || {};
    if (!stage) return res.status(400).json({ error: "stage is required." });
    const updated = await AffariMasterStore.updateLeadStage(req.params.id, stage, notes, changedByEmail);
    return res.json({ success: true, lead: updated });
  } catch (err) {
    return res.status(400).json({ error: (err as Error).message });
  }
});

router.get("/leads/:id/interactions", async (req: Request, res: Response) => {
  try {
    const list = await AffariMasterStore.listLeadInteractions(req.params.id);
    return res.json({ data: list, count: list.length });
  } catch (err) {
    return res.status(500).json({ error: (err as Error).message });
  }
});

router.post("/leads/:id/interactions", async (req: Request, res: Response) => {
  try {
    const body = req.body || {};
    const created = await AffariMasterStore.addLeadInteraction({
      ...body,
      leadId: req.params.id,
    });
    return res.status(201).json({ success: true, interaction: created });
  } catch (err) {
    return res.status(400).json({ error: (err as Error).message });
  }
});

router.get("/tasks", async (req: Request, res: Response) => {
  try {
    const status = typeof req.query.status === "string" ? req.query.status : undefined;
    const tasks = await AffariMasterStore.listCrmTasks(status);
    return res.json({ data: tasks, count: tasks.length });
  } catch (err) {
    return res.status(500).json({ error: (err as Error).message });
  }
});

router.patch("/tasks/:id/complete", async (req: Request, res: Response) => {
  try {
    const task = await AffariMasterStore.completeCrmTask(req.params.id);
    return res.json({ success: true, task });
  } catch (err) {
    return res.status(400).json({ error: (err as Error).message });
  }
});

// ============================================================================
// 12. COMPLAINT RESOLUTION
// ============================================================================

router.get("/admin/complaints", async (req: Request, res: Response) => {
  try {
    const status = typeof req.query.status === "string" ? req.query.status : undefined;
    const list = await AffariMasterStore.listComplaints(status);
    return res.json({ data: list, count: list.length });
  } catch (err) {
    return res.status(500).json({ error: (err as Error).message });
  }
});

router.post("/admin/complaints/:id/resolve", async (req: Request, res: Response) => {
  try {
    const { resolutionNotes, assignedToEmail } = req.body || {};
    const item = await AffariMasterStore.resolveComplaint(
      req.params.id,
      resolutionNotes || "Resolved after customer consultation",
      assignedToEmail || "compliance@affaribridge.lk"
    );
    return res.json({ success: true, complaint: item });
  } catch (err) {
    return res.status(400).json({ error: (err as Error).message });
  }
});

export default router;
