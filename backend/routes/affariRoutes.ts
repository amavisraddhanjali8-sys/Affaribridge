import { Router, type Request, type Response } from "express";
import { optionalAuth, requireAdminOrStaff, requireAuth, type AuthRequest } from "../middleware/auth.ts";
import {
  getAffariState,
  saveAffariState,
  type AffariComplaintRecord,
  type AffariOrganisationNode,
  type AffariPropertyListing,
  type AffariServiceCase,
  type CaseQuotation,
  type DigitalPropertyPassport,
  type FounderExecutionTask,
  type OpportunityRecord,
  type PropertyPassportRecord,
  type ResearchEntry,
  type ReversePropertyRequirement,
  type WorkflowTemplate,
} from "../db/affariStore.ts";
import {
  CUSTOMER_INTENTIONS,
  PROPERTY_TYPES,
  computeFirst20Metrics,
  computeOpportunityScore,
  evaluateMatchCandidates,
  redactRequirementForPublicFeed,
  sanitizeMatchForCustomer,
  validateCaseStageTransition,
  type CaseLifecycleStage,
  type First20CustomerRecord,
  type PropertyType,
  type ServiceCategoryId,
} from "../../shared/affariDomain.ts";
import { getCmsDoc, setCmsDoc } from "../db/repositories.ts";
import {
  moveLocationItem,
  normalizeLocationCmsPayload,
  normalizeLocationPage,
  slugifyLocation,
  type AffariLocationPage,
  type LocationCmsPayload,
} from "../../shared/locationPagesHelpers.ts";

const LOCATIONS_CMS_KEY = "affari_locations_cms";

async function getLocationsCms(): Promise<LocationCmsPayload> {
  const raw = await getCmsDoc<Partial<LocationCmsPayload> | null>(LOCATIONS_CMS_KEY, null);
  return normalizeLocationCmsPayload(raw);
}

async function saveLocationsCms(
  payload: LocationCmsPayload,
  updatedByUserId: number | null = null
): Promise<LocationCmsPayload> {
  const normalized = normalizeLocationCmsPayload(payload);
  await setCmsDoc(
    LOCATIONS_CMS_KEY,
    normalized as unknown as Record<string, unknown>,
    updatedByUserId
  );
  return normalized;
}

const router = Router();

function cleanStr(val: unknown, maxLen = 400): string {
  return typeof val === "string" ? val.trim().slice(0, maxLen) : "";
}

function cleanNum(val: unknown, fallback = 0): number {
  const n = Number(val);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

function isStaffOrAdmin(req: AuthRequest): boolean {
  return req.user?.role === "admin" || req.user?.role === "staff";
}

function stripPrivateNodeFields(node: AffariOrganisationNode) {
  const { privateCommercialTerms: _private, priceCompetitivenessScore: _internal, ...publicNode } = node;
  void _private;
  void _internal;
  return publicNode;
}

// ============================================================================
// 1. PUBLIC PLATFORM OVERVIEW & SERVICE CATALOG
// ============================================================================
router.get("/catalog", async (_req: Request, res: Response) => {
  const state = await getAffariState();
  return res.json({
    intentions: CUSTOMER_INTENTIONS,
    propertyTypes: PROPERTY_TYPES,
    serviceCatalog: state.serviceCatalog,
    counts: {
      verifiedProperties: state.properties.filter((p) => p.moderationStatus === "APPROVED").length,
      openReverseDemands: state.requirements.filter((r) => r.status === "OPEN").length,
      verifiedPartnerNodes: state.nodes.filter((n) => n.verified && !n.suspended).length,
      serviceCategories: state.serviceCatalog.length,
    },
  });
});

// ============================================================================
// 2. PROPERTY MARKETPLACE (Public discovery + Listing + Enquiry + Moderation)
// ============================================================================
router.get("/properties", optionalAuth, async (req: AuthRequest, res: Response) => {
  const state = await getAffariState();
  const intent = cleanStr(req.query.intent, 40).toUpperCase();
  const district = cleanStr(req.query.district, 60).toLowerCase();
  const propertyType = cleanStr(req.query.propertyType, 60).toLowerCase();
  const q = cleanStr(req.query.q, 120).toLowerCase();
  const maxPrice = req.query.maxPrice ? cleanNum(req.query.maxPrice, 0) : 0;

  let list = state.properties.filter((p) =>
    isStaffOrAdmin(req) ? true : p.moderationStatus === "APPROVED"
  );

  if (intent && intent !== "ALL") {
    list = list.filter((p) => p.intent === intent);
  }
  if (district && district !== "all") {
    list = list.filter(
      (p) => p.district.toLowerCase() === district || p.city.toLowerCase().includes(district)
    );
  }
  if (propertyType && propertyType !== "all") {
    list = list.filter((p) => p.propertyType.toLowerCase() === propertyType);
  }
  if (maxPrice > 0) {
    list = list.filter((p) => p.priceLkr <= maxPrice);
  }
  if (q) {
    list = list.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.city.toLowerCase().includes(q) ||
        p.district.toLowerCase().includes(q) ||
        p.propertyCode.toLowerCase().includes(q) ||
        p.ownerProvided.description.toLowerCase().includes(q)
    );
  }

  return res.json({ data: list, total: list.length });
});

router.post("/properties", optionalAuth, async (req: AuthRequest, res: Response) => {
  const body = (req.body || {}) as Record<string, unknown>;
  const title = cleanStr(body.title, 140);
  const district = cleanStr(body.district, 60);
  const city = cleanStr(body.city, 80);
  const priceLkr = cleanNum(body.priceLkr, 0);
  const description = cleanStr(body.description, 1200);
  const listedByName = cleanStr(body.listedByName, 80) || req.user?.name || "Property Owner";

  if (!title || !district || priceLkr <= 0 || !description) {
    return res.status(400).json({
      message: "Title, district, valid price in LKR, and description are required.",
    });
  }

  const state = await getAffariState();

  // Duplicate detection by normalized title + district + price
  const duplicate = state.properties.find(
    (p) =>
      p.title.toLowerCase() === title.toLowerCase() &&
      p.district.toLowerCase() === district.toLowerCase() &&
      p.priceLkr === priceLkr
  );
  if (duplicate) {
    return res.status(409).json({
      message: `Potential duplicate listing detected (${duplicate.propertyCode}). Please update the existing listing instead.`,
    });
  }

  const rawIntent = cleanStr(body.intent, 20).toUpperCase();
  const intent: AffariPropertyListing["intent"] =
    rawIntent === "RENT" || rawIntent === "COMMERCIAL" || rawIntent === "INVEST" ? rawIntent : "BUY";

  const rawType = cleanStr(body.propertyType, 60);
  const propertyType: PropertyType = (PROPERTY_TYPES as readonly string[]).includes(rawType)
    ? (rawType as PropertyType)
    : "Residential House";

  const rawUnit = cleanStr(body.priceUnit, 20).toUpperCase();
  const priceUnit: AffariPropertyListing["priceUnit"] =
    rawUnit === "PER_MONTH" || rawUnit === "PER_PERCH" || rawUnit === "PER_SQFT" ? rawUnit : "TOTAL";

  const nextProp: AffariPropertyListing = {
    id: `prop-${Date.now()}`,
    propertyCode: `AB-${district.slice(0, 3).toUpperCase()}-${Math.floor(1000 + Math.random() * 8999)}`,
    title,
    intent,
    propertyType,
    district,
    city: city || district,
    addressSummary: cleanStr(body.addressSummary, 160) || `${city || district}, Sri Lanka`,
    coordinates: { lat: 6.9271, lng: 79.8612 },
    priceLkr,
    priceUnit,
    priceHistory: [{ date: new Date().toISOString().slice(0, 10), priceLkr, note: "Initial owner submission" }],
    areaSqFt: body.areaSqFt ? cleanNum(body.areaSqFt) : undefined,
    landPerches: body.landPerches ? cleanNum(body.landPerches) : undefined,
    bedrooms: body.bedrooms ? cleanNum(body.bedrooms) : undefined,
    bathrooms: body.bathrooms ? cleanNum(body.bathrooms) : undefined,
    parkingSpaces: body.parkingSpaces ? cleanNum(body.parkingSpaces) : undefined,
    condition: "Move-in Ready",
    availabilityStatus: "AVAILABLE",
    ownerProvided: {
      description,
      utilities: Array.isArray(body.utilities)
        ? (body.utilities as unknown[]).map((u) => cleanStr(u, 60)).filter(Boolean)
        : ["Pipe Water", "CEB Power"],
      accessibilityNotes: cleanStr(body.accessibilityNotes, 140) || "Standard road access",
      neighbourhoodHighlights: [city || district],
      listedByName,
      listedByRole:
        body.listedByRole === "Authorised Agent" || body.listedByRole === "Developer"
          ? body.listedByRole
          : "Owner",
      authorizationConfirmed: Boolean(body.authorizationConfirmed ?? true),
    },
    independentlyVerified: {
      ownershipStatus: "UNVERIFIED",
      documentReadiness: "PENDING",
      inspectionStatus: "NOT_INSPECTED",
      environmentalRiskSummary: "Awaiting independent verification and title check.",
    },
    images: ["/assets/reference/reference_villa_main.jpg"],
    expiryDate: new Date(Date.now() + 120 * 86400_000).toISOString().slice(0, 10),
    flaggedCount: 0,
    moderationStatus: "APPROVED",
    enquiriesCount: 0,
    createdAt: new Date().toISOString(),
  };

  state.properties.unshift(nextProp);
  await saveAffariState(state);
  return res.status(201).json({ message: "Property listed successfully.", data: nextProp });
});

router.post("/properties/:id/report", async (req: Request, res: Response) => {
  const id = cleanStr(req.params.id, 60);
  const state = await getAffariState();
  const prop = state.properties.find((p) => p.id === id);
  if (!prop) return res.status(404).json({ message: "Property not found." });
  prop.flaggedCount += 1;
  if (prop.flaggedCount >= 3) {
    prop.moderationStatus = "UNDER_REVIEW";
  }
  await saveAffariState(state);
  return res.json({ message: "Suspicious listing report logged for compliance review.", data: prop });
});

router.post("/properties/:id/enquire", optionalAuth, async (req: AuthRequest, res: Response) => {
  const id = cleanStr(req.params.id, 60);
  const body = (req.body || {}) as Record<string, unknown>;
  const customerName = cleanStr(body.name, 80) || req.user?.name || "";
  const customerEmail = cleanStr(body.email, 120) || req.user?.email || "";
  const customerPhone = cleanStr(body.phone, 40);
  const note = cleanStr(body.note, 500);

  if (!customerName || !customerEmail || !customerEmail.includes("@")) {
    return res.status(400).json({ message: "Valid name and email are required to enquire." });
  }

  const state = await getAffariState();
  const prop = state.properties.find((p) => p.id === id);
  if (!prop) return res.status(404).json({ message: "Property not found." });

  prop.enquiriesCount += 1;

  // Automatically create an orchestrated Service Case for this property enquiry
  const caseItem: AffariServiceCase = {
    id: `case-${Date.now()}`,
    caseCode: `AB-CASE-${new Date().getFullYear()}-${String(state.cases.length + 1).padStart(3, "0")}`,
    intentionId: prop.intent === "RENT" ? "rent" : prop.intent === "COMMERCIAL" ? "commercial" : "buy",
    title: `Enquiry & Viewing: ${prop.title} (${prop.propertyCode})`,
    objectiveSummary: note || `Customer enquiry and viewing request for ${prop.propertyCode} in ${prop.city}.`,
    propertyType: prop.propertyType,
    district: prop.district,
    budgetLkr: prop.priceLkr,
    customerName,
    customerEmail,
    customerPhone,
    assignedCoordinator: "Affari Intake Desk",
    requiredServices: ["property_transactions", "legal_services", "professional_property"],
    assignedNodeIds: [],
    stage: "NEW_ENQUIRY",
    roadmapSteps: [
      { id: `rs-${Date.now()}-1`, title: "Verify Viewing Availability with Owner/Agent", done: false, owner: "Coordinator" },
      { id: `rs-${Date.now()}-2`, title: "Confirm Viewing Appointment", done: false, owner: "Customer + Coordinator" },
      { id: `rs-${Date.now()}-3`, title: "Independent Title & Valuation Option", done: false, owner: "Partner Nodes" },
    ],
    quotations: [],
    messages: [
      {
        id: `m-${Date.now()}`,
        senderName: customerName,
        senderRole: "customer",
        body: note || `Interested in viewing ${prop.propertyCode} (${prop.title}).`,
        createdAt: new Date().toISOString(),
      },
    ],
    qaVerified: false,
    qaNotes: "",
    customerAccepted: false,
    customerCsatScore: null,
    targetCompletionDate: new Date(Date.now() + 30 * 86400_000).toISOString().slice(0, 10),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  state.cases.unshift(caseItem);
  await saveAffariState(state);
  return res.status(201).json({
    message: `Enquiry registered and Service Case ${caseItem.caseCode} created.`,
    caseCode: caseItem.caseCode,
    caseItem,
  });
});

// ============================================================================
// 3. REVERSE PROPERTY MARKETPLACE (Anonymous Demand + Off-Market Responses)
// ============================================================================
router.get("/requirements", optionalAuth, async (req: AuthRequest, res: Response) => {
  const state = await getAffariState();
  const isStaff = isStaffOrAdmin(req);
  const items = state.requirements.map((r) => (isStaff ? r : redactRequirementForPublicFeed(r)));

  // Location shortage & demand aggregation summary
  const demandByLocation: Record<string, { count: number; avgMaxBudgetLkr: number }> = {};
  for (const r of state.requirements.filter((x) => x.status === "OPEN")) {
    const key = r.preferredLocation;
    if (!demandByLocation[key]) {
      demandByLocation[key] = { count: 0, avgMaxBudgetLkr: 0 };
    }
    demandByLocation[key].count += 1;
    demandByLocation[key].avgMaxBudgetLkr += r.budgetMaxLkr;
  }
  const locationSummary = Object.entries(demandByLocation).map(([location, agg]) => ({
    location,
    openRequests: agg.count,
    avgMaxBudgetLkr: Math.round(agg.avgMaxBudgetLkr / Math.max(1, agg.count)),
  }));

  return res.json({ data: items, locationSummary });
});

router.post("/requirements", optionalAuth, async (req: AuthRequest, res: Response) => {
  const body = (req.body || {}) as Record<string, unknown>;
  const preferredLocation = cleanStr(body.preferredLocation, 100);
  const budgetMaxLkr = cleanNum(body.budgetMaxLkr, 0);
  const customerName = cleanStr(body.customerName, 80) || req.user?.name || "Client";
  const customerEmail = cleanStr(body.customerEmail, 120) || req.user?.email || "";
  const customerPhone = cleanStr(body.customerPhone, 40);

  if (!preferredLocation || budgetMaxLkr <= 0 || !customerEmail || !customerEmail.includes("@")) {
    return res.status(400).json({
      message: "Preferred location, maximum budget in LKR, and a valid contact email are required.",
    });
  }

  const state = await getAffariState();
  const rawObj = cleanStr(body.objective, 20).toUpperCase();
  const objective: ReversePropertyRequirement["objective"] =
    rawObj === "RENT" || rawObj === "COMMERCIAL" || rawObj === "INVEST" ? rawObj : "BUY";

  const nextReq: ReversePropertyRequirement = {
    id: `req-${Date.now()}`,
    requirementCode: `REQ-${new Date().getFullYear()}-${String(state.requirements.length + 50).padStart(3, "0")}`,
    objective,
    propertyTypes:
      Array.isArray(body.propertyTypes) && body.propertyTypes.length > 0
        ? (body.propertyTypes as unknown[]).map((t) => cleanStr(t, 60)).filter(Boolean)
        : ["Residential House"],
    preferredLocation,
    alternativeLocations: Array.isArray(body.alternativeLocations)
      ? (body.alternativeLocations as unknown[]).map((t) => cleanStr(t, 60)).filter(Boolean)
      : [],
    budgetMinLkr: cleanNum(body.budgetMinLkr, Math.round(budgetMaxLkr * 0.75)),
    budgetMaxLkr,
    timeframe: cleanStr(body.timeframe, 60) || "Within 90 days",
    minBedrooms: body.minBedrooms ? cleanNum(body.minBedrooms) : undefined,
    minAreaSqFt: body.minAreaSqFt ? cleanNum(body.minAreaSqFt) : undefined,
    financingNeeded: Boolean(body.financingNeeded),
    requiredServices:
      Array.isArray(body.requiredServices) && body.requiredServices.length > 0
        ? (body.requiredServices as ServiceCategoryId[])
        : ["property_transactions", "legal_services"],
    notes: cleanStr(body.notes, 800),
    customerName,
    customerEmail,
    customerPhone,
    identityDisclosed: Boolean(body.identityDisclosed),
    status: "OPEN",
    expiresAt: new Date(Date.now() + 90 * 86400_000).toISOString().slice(0, 10),
    responses: [],
    createdAt: new Date().toISOString(),
  };

  state.requirements.unshift(nextReq);
  await saveAffariState(state);
  return res.status(201).json({
    message: `Anonymous requirement ${nextReq.requirementCode} published. Your contact details remain protected until you choose to disclose them.`,
    data: redactRequirementForPublicFeed(nextReq),
  });
});

router.post("/requirements/:id/respond", optionalAuth, async (req: AuthRequest, res: Response) => {
  const id = cleanStr(req.params.id, 60);
  const body = (req.body || {}) as Record<string, unknown>;
  const responderName = cleanStr(body.responderName, 80) || req.user?.name || "";
  const propertySummary = cleanStr(body.propertySummary, 400);
  const offeredPriceLkr = cleanNum(body.offeredPriceLkr, 0);
  const location = cleanStr(body.location, 80);

  if (!responderName || !propertySummary || offeredPriceLkr <= 0) {
    return res.status(400).json({
      message: "Responder name, property summary, and offered price in LKR are required.",
    });
  }

  const state = await getAffariState();
  const target = state.requirements.find((r) => r.id === id);
  if (!target) return res.status(404).json({ message: "Requirement not found." });

  const responseEntry = {
    id: `resp-${Date.now()}`,
    responderName,
    responderRole: (body.responderRole === "Authorised Agent" || body.responderRole === "Developer"
      ? body.responderRole
      : "Owner") as "Owner" | "Authorised Agent" | "Developer",
    propertySummary,
    offeredPriceLkr,
    location: location || target.preferredLocation,
    offMarket: Boolean(body.offMarket),
    createdAt: new Date().toISOString(),
  };

  target.responses.unshift(responseEntry);
  await saveAffariState(state);
  return res.status(201).json({
    message: "Matching property proposal submitted to the buyer's protected inbox.",
    data: responseEntry,
  });
});

// ============================================================================
// 4. AFFARI NODE NETWORK (Multi-Tenant Organisation Nodes)
// ============================================================================
router.get("/nodes", optionalAuth, async (req: AuthRequest, res: Response) => {
  const state = await getAffariState();
  const category = cleanStr(req.query.category, 60);
  const district = cleanStr(req.query.district, 60).toLowerCase();
  const isStaff = isStaffOrAdmin(req);

  let list = state.nodes.filter((n) => (isStaff ? true : n.verified && !n.suspended));
  if (category && category !== "all") {
    list = list.filter((n) => n.category === category);
  }
  if (district && district !== "all") {
    list = list.filter((n) =>
      n.districts.some((d) => d.toLowerCase() === "island-wide" || d.toLowerCase().includes(district))
    );
  }

  return res.json({
    data: isStaff ? list : list.map(stripPrivateNodeFields),
  });
});

router.post("/nodes/register", async (req: Request, res: Response) => {
  const body = (req.body || {}) as Record<string, unknown>;
  const name = cleanStr(body.name, 120);
  const organisationType = cleanStr(body.organisationType, 80);
  const category = (cleanStr(body.category, 50) || "professional_property") as ServiceCategoryId;
  const registrationNumber = cleanStr(body.registrationNumber, 80);
  const contactEmail = cleanStr(body.contactEmail, 120);
  const contactPhone = cleanStr(body.contactPhone, 40);

  if (!name || !organisationType || !registrationNumber || !contactEmail.includes("@")) {
    return res.status(400).json({
      message: "Organisation name, type, registration/qualification number, and valid email are required.",
    });
  }

  const state = await getAffariState();
  const districts = Array.isArray(body.districts)
    ? (body.districts as unknown[]).map((d) => cleanStr(d, 50)).filter(Boolean)
    : [cleanStr(body.district, 50) || "Colombo"];

  const nextNode: AffariOrganisationNode = {
    id: `node-${Date.now()}`,
    nodeCode: `NODE-${category.slice(0, 3).toUpperCase()}-${String(state.nodes.length + 1).padStart(3, "0")}`,
    name,
    organisationType,
    category,
    districts,
    branches: [cleanStr(body.branch, 80) || districts[0] || "Colombo"],
    operatingHours: cleanStr(body.operatingHours, 80) || "Mon–Fri · 9:00 AM – 5:30 PM",
    registrationNumber,
    qualificationSummary: cleanStr(body.qualificationSummary, 300) || "Pending credential verification",
    verified: false,
    complianceCleared: false,
    suspended: false,
    activeCaseCount: 0,
    maxCapacity: cleanNum(body.maxCapacity, 8) || 8,
    avgResponseHours: 6,
    completionRatePct: 100,
    satisfactionScore: 0,
    priceCompetitivenessScore: 80,
    serviceCatalogue: [
      {
        name: cleanStr(body.primaryServiceName, 100) || `${organisationType} Consultation`,
        indicativeFeeLkr: cleanNum(body.indicativeFeeLkr, 35000),
      },
    ],
    privateCommercialTerms: {
      negotiatedRateNote:
        category === "legal_services"
          ? "Independent legal node — zero referral commissions; direct client fee settlement."
          : "Pending onboarding verification and partner agreement signature.",
      agreementSignedDate: "",
      contactEmail,
      contactPhone,
    },
    isLegalNode: category === "legal_services",
    createdAt: new Date().toISOString(),
  };

  state.nodes.unshift(nextNode);
  await saveAffariState(state);
  return res.status(201).json({
    message: `Partner Node application ${nextNode.nodeCode} received for verification & compliance review.`,
    data: stripPrivateNodeFields(nextNode),
  });
});

router.patch("/nodes/:id/status", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  const id = cleanStr(req.params.id, 60);
  const body = (req.body || {}) as Record<string, unknown>;
  const state = await getAffariState();
  const node = state.nodes.find((n) => n.id === id);
  if (!node) return res.status(404).json({ message: "Organisation node not found." });

  if (typeof body.verified === "boolean") node.verified = body.verified;
  if (typeof body.complianceCleared === "boolean") node.complianceCleared = body.complianceCleared;
  if (typeof body.suspended === "boolean") node.suspended = body.suspended;
  await saveAffariState(state);
  return res.json({ message: "Organisation node governance status updated.", data: node });
});

// ============================================================================
// 5. SERVICE ORCHESTRATION ENGINE (Cases, Quotations, QA Sign-Off, Messages)
// ============================================================================
router.get("/cases", optionalAuth, async (req: AuthRequest, res: Response) => {
  const state = await getAffariState();
  if (isStaffOrAdmin(req)) {
    return res.json({ data: state.cases });
  }
  const email = req.user?.email?.toLowerCase();
  if (email) {
    const owned = state.cases.filter((c) => c.customerEmail.toLowerCase() === email);
    // For demo usability when signed in as a fresh customer with no cases yet, also allow viewing their own cases cleanly
    return res.json({ data: owned });
  }
  // Unauthenticated preview returns only a redacted sample workflow preview without PII
  const demoPreview = state.cases.slice(0, 1).map((c) => ({
    ...c,
    customerEmail: "protected@affaribridge.lk",
    customerPhone: "+94 XX XXX XXXX",
  }));
  return res.json({ data: demoPreview, isDemoPreview: true });
});

router.post("/cases", optionalAuth, async (req: AuthRequest, res: Response) => {
  const body = (req.body || {}) as Record<string, unknown>;
  const intentionId = cleanStr(body.intentionId, 40) || "buy";
  const intention = CUSTOMER_INTENTIONS.find((i) => i.id === intentionId) || CUSTOMER_INTENTIONS[0];
  const customerName = cleanStr(body.customerName, 80) || req.user?.name || "";
  const customerEmail = cleanStr(body.customerEmail, 120) || req.user?.email || "";
  const customerPhone = cleanStr(body.customerPhone, 40);
  const district = cleanStr(body.district, 60) || "Colombo";
  const propertyType = cleanStr(body.propertyType, 60) || "Residential House";
  const budgetLkr = cleanNum(body.budgetLkr, 0);

  if (!customerName || !customerEmail || !customerEmail.includes("@")) {
    return res.status(400).json({ message: "Customer name and a valid email address are required." });
  }

  const state = await getAffariState();
  const requiredServices: ServiceCategoryId[] =
    Array.isArray(body.requiredServices) && body.requiredServices.length > 0
      ? (body.requiredServices as ServiceCategoryId[])
      : intention.recommendedCategories;

  // Run matching engine to suggest verified eligible partner nodes
  const primaryCategory = requiredServices[0] || "property_transactions";
  const matched = evaluateMatchCandidates(state.nodes, {
    category: primaryCategory,
    district,
    customerEmail,
  })
    .filter((m) => m.eligible)
    .slice(0, 2);

  const newCase: AffariServiceCase = {
    id: `case-${Date.now()}`,
    caseCode: `AB-CASE-${new Date().getFullYear()}-${String(state.cases.length + 1).padStart(3, "0")}`,
    intentionId: intention.id,
    title: cleanStr(body.title, 140) || `${intention.labels.en} — ${district}`,
    objectiveSummary:
      cleanStr(body.objectiveSummary, 800) ||
      `${intention.labels.en} (${propertyType}) in ${district}.`,
    propertyType,
    district,
    budgetLkr,
    customerName,
    customerEmail,
    customerPhone,
    assignedCoordinator: "Amaya Silva (Service Coordinator)",
    requiredServices,
    assignedNodeIds: matched.map((m) => m.nodeId),
    stage: "SERVICE_ROADMAP",
    roadmapSteps: intention.roadmapSteps.map((step, idx) => ({
      id: `rs-${Date.now()}-${idx}`,
      title: step,
      done: idx === 0,
      owner: idx === 0 ? "Customer" : "Coordinator & Partner Nodes",
    })),
    quotations: [],
    messages: [
      {
        id: `m-${Date.now()}`,
        senderName: "Affari Bridge Orchestrator",
        senderRole: "coordinator",
        body: `Service Case created for "${intention.labels.en}" in ${district}. Your personalised roadmap is active.`,
        createdAt: new Date().toISOString(),
      },
    ],
    qaVerified: false,
    qaNotes: "",
    customerAccepted: false,
    customerCsatScore: null,
    targetCompletionDate: new Date(Date.now() + 45 * 86400_000).toISOString().slice(0, 10),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  state.cases.unshift(newCase);
  await saveAffariState(state);

  return res.status(201).json({
    message: `Service Case ${newCase.caseCode} created with ${matched.length} eligible partner recommendations.`,
    data: newCase,
    recommendedNodes: matched.map(sanitizeMatchForCustomer),
  });
});

router.patch("/cases/:id/stage", requireAuth, async (req: AuthRequest, res: Response) => {
  const id = cleanStr(req.params.id, 60);
  const body = (req.body || {}) as Record<string, unknown>;
  const nextStage = cleanStr(body.stage, 40) as CaseLifecycleStage;
  const state = await getAffariState();
  const c = state.cases.find((item) => item.id === id);
  if (!c) return res.status(404).json({ message: "Service case not found." });

  const isStaff = isStaffOrAdmin(req);
  const isOwner = req.user?.email?.toLowerCase() === c.customerEmail.toLowerCase();
  if (!isStaff && !isOwner) {
    return res.status(403).json({ message: "Forbidden: You cannot modify this service case." });
  }

  if (typeof body.qaVerified === "boolean" && isStaff) {
    c.qaVerified = body.qaVerified;
    c.qaNotes = cleanStr(body.qaNotes, 400) || c.qaNotes;
  }
  if (typeof body.customerAccepted === "boolean" && (isOwner || isStaff)) {
    c.customerAccepted = body.customerAccepted;
  }
  if (typeof body.csatScore === "number" && body.csatScore >= 1 && body.csatScore <= 5) {
    c.customerCsatScore = body.csatScore;
  }

  const check = validateCaseStageTransition({
    currentStage: c.stage,
    nextStage,
    actorRole: isStaff ? "admin" : "customer",
    qaVerified: c.qaVerified,
    customerAccepted: c.customerAccepted,
  });

  if (!check.allowed) {
    return res.status(400).json({ message: check.reason });
  }

  c.stage = nextStage;
  c.updatedAt = new Date().toISOString();
  await saveAffariState(state);
  return res.json({ message: `Service Case ${c.caseCode} moved to ${nextStage}.`, data: c });
});

router.post("/cases/:id/quotations", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  const id = cleanStr(req.params.id, 60);
  const body = (req.body || {}) as Record<string, unknown>;
  const state = await getAffariState();
  const c = state.cases.find((item) => item.id === id);
  if (!c) return res.status(404).json({ message: "Service case not found." });

  const serviceCategory = (cleanStr(body.serviceCategory, 50) || "professional_property") as ServiceCategoryId;
  const providerFeeLkr = cleanNum(body.providerFeeLkr, 0);
  // Strict legal compliance guardrail: legal services MUST have 0 Affari Bridge commission
  const affariCoordinationFeeLkr =
    serviceCategory === "legal_services" ? 0 : cleanNum(body.affariCoordinationFeeLkr, 0);
  const governmentAndStatutoryLkr = cleanNum(body.governmentAndStatutoryLkr, 0);

  if (providerFeeLkr <= 0) {
    return res.status(400).json({ message: "Provider fee must be greater than zero." });
  }

  const quote: CaseQuotation = {
    id: `qt-${Date.now()}`,
    quoteCode: `QT-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 899)}`,
    nodeId: cleanStr(body.nodeId, 60) || "node-val-01",
    providerName: cleanStr(body.providerName, 120) || "Verified Partner Node",
    serviceCategory,
    scopeSummary: cleanStr(body.scopeSummary, 400) || "Professional property service scope",
    providerFeeLkr,
    affariCoordinationFeeLkr,
    governmentAndStatutoryLkr,
    totalLkr: providerFeeLkr + affariCoordinationFeeLkr + governmentAndStatutoryLkr,
    validityDate: cleanStr(body.validityDate, 20) || new Date(Date.now() + 21 * 86400_000).toISOString().slice(0, 10),
    milestones: [
      { label: "Mobilisation & Verification", percent: 40 },
      { label: "Verified Completion & QA Sign-Off", percent: 60 },
    ],
    status: "SENT",
    createdAt: new Date().toISOString(),
  };

  c.quotations.unshift(quote);
  c.stage = "QUOTATION";
  c.updatedAt = new Date().toISOString();
  await saveAffariState(state);
  return res.status(201).json({ message: `Quotation ${quote.quoteCode} issued.`, data: quote });
});

router.patch("/cases/:id/quotations/:quoteId", optionalAuth, async (req: AuthRequest, res: Response) => {
  const id = cleanStr(req.params.id, 60);
  const quoteId = cleanStr(req.params.quoteId, 60);
  const action = cleanStr(req.body?.status, 30).toUpperCase();
  const state = await getAffariState();
  const c = state.cases.find((item) => item.id === id);
  if (!c) return res.status(404).json({ message: "Service case not found." });

  const isStaff = isStaffOrAdmin(req);
  const isOwner = req.user?.email?.toLowerCase() === c.customerEmail.toLowerCase();
  if (req.user && !isStaff && !isOwner) {
    return res.status(403).json({ message: "Forbidden: Only the case owner or coordinator can update quotations." });
  }
  if (!req.user) {
    return res.status(401).json({ message: "Sign in to digitally accept or request revision on a quotation." });
  }

  const quote = c.quotations.find((q) => q.id === quoteId);
  if (!quote) return res.status(404).json({ message: "Quotation not found." });

  if (action === "ACCEPTED") {
    quote.status = "ACCEPTED";
    quote.termsAcceptedAt = new Date().toISOString();
    c.stage = "CUSTOMER_APPROVAL";
  } else if (action === "REVISION_REQUESTED" || action === "DECLINED") {
    quote.status = action;
  } else {
    return res.status(400).json({ message: "Invalid quotation action." });
  }

  c.updatedAt = new Date().toISOString();
  await saveAffariState(state);
  return res.json({ message: `Quotation ${quote.quoteCode} updated to ${quote.status}.`, data: c });
});

// ============================================================================
// 6. DIGITAL PROPERTY PASSPORT
// ============================================================================
router.get("/passports", optionalAuth, async (req: AuthRequest, res: Response) => {
  const state = await getAffariState();
  if (isStaffOrAdmin(req)) {
    return res.json({ data: state.passports });
  }
  if (req.user?.email) {
    const mine = state.passports.filter(
      (p) => p.ownerEmail.toLowerCase() === req.user!.email.toLowerCase()
    );
    if (mine.length > 0) return res.json({ data: mine });
  }
  // Return sample educational passport preview without exposing real private email
  return res.json({
    data: state.passports.slice(0, 1).map((p) => ({
      ...p,
      ownerEmail: "owner@passport-preview.local",
    })),
    isDemoPreview: true,
  });
});

router.post("/passports/:id/records", requireAuth, async (req: AuthRequest, res: Response) => {
  const id = cleanStr(req.params.id, 60);
  const body = (req.body || {}) as Record<string, unknown>;
  const state = await getAffariState();
  const passport = state.passports.find((p) => p.id === id);
  if (!passport) return res.status(404).json({ message: "Property Passport not found." });

  if (
    !isStaffOrAdmin(req) &&
    passport.ownerEmail.toLowerCase() !== (req.user?.email || "").toLowerCase()
  ) {
    return res.status(403).json({ message: "Forbidden: Only the authorized owner or admin can add passport records." });
  }

  const title = cleanStr(body.title, 160);
  if (!title) return res.status(400).json({ message: "Record title is required." });

  const record: PropertyPassportRecord = {
    id: `rec-${Date.now()}`,
    recordType: (cleanStr(body.recordType, 30) || "DOCUMENT") as PropertyPassportRecord["recordType"],
    title,
    date: cleanStr(body.date, 20) || new Date().toISOString().slice(0, 10),
    expiryDate: cleanStr(body.expiryDate, 20) || undefined,
    provider: cleanStr(body.provider, 100) || undefined,
    amountLkr: body.amountLkr ? cleanNum(body.amountLkr) : undefined,
    verifiedSource: isStaffOrAdmin(req) ? "Independent Professional" : "Owner Uploaded",
    notes: cleanStr(body.notes, 400),
  };

  passport.records.unshift(record);
  passport.updatedAt = new Date().toISOString();
  await saveAffariState(state);
  return res.status(201).json({ message: "Record appended to Digital Property Passport.", data: passport });
});

router.post("/passports", requireAuth, async (req: AuthRequest, res: Response) => {
  const body = (req.body || {}) as Record<string, unknown>;
  const propertyTitle = cleanStr(body.propertyTitle, 140);
  const district = cleanStr(body.district, 60) || "Colombo";
  if (!propertyTitle) return res.status(400).json({ message: "Property title is required." });

  const state = await getAffariState();
  const passport: DigitalPropertyPassport = {
    id: `pass-${Date.now()}`,
    passportCode: `AB-PASS-${String(state.passports.length + 413).padStart(5, "0")}`,
    propertyTitle,
    propertyType: ((PROPERTY_TYPES as readonly string[]).includes(cleanStr(body.propertyType, 60))
      ? cleanStr(body.propertyType, 60)
      : "Residential House") as PropertyType,
    district,
    ownerEmail: req.user!.email,
    ownerName: req.user!.name || "Property Owner",
    landExtentSummary: cleanStr(body.landExtentSummary, 100) || "Pending survey input",
    builtAreaSqFt: cleanNum(body.builtAreaSqFt, 0),
    utilityAccountsSummary: cleanStr(body.utilityAccountsSummary, 160) || "Pending utility setup",
    insuranceSummary: cleanStr(body.insuranceSummary, 160) || "Not recorded",
    records: [],
    updatedAt: new Date().toISOString(),
  };

  state.passports.unshift(passport);
  await saveAffariState(state);
  return res.status(201).json({ message: `Digital Property Passport ${passport.passportCode} created.`, data: passport });
});

// ============================================================================
// 7. PUBLIC COMPLAINTS & GOVERNANCE SUBMISSION
// ============================================================================
router.post("/complaints", optionalAuth, async (req: AuthRequest, res: Response) => {
  const body = (req.body || {}) as Record<string, unknown>;
  const complainantName = cleanStr(body.name, 80) || req.user?.name || "";
  const complainantEmail = cleanStr(body.email, 120) || req.user?.email || "";
  const description = cleanStr(body.description, 1000);
  if (!complainantName || !complainantEmail.includes("@") || description.length < 10) {
    return res.status(400).json({ message: "Name, valid email, and detailed complaint description (10+ chars) are required." });
  }
  const state = await getAffariState();
  const complaint: AffariComplaintRecord = {
    id: `cmp-${Date.now()}`,
    ticketCode: `CMP-${new Date().getFullYear()}-${String(state.complaints.length + 1).padStart(3, "0")}`,
    complainantName,
    complainantEmail,
    caseCode: cleanStr(body.caseCode, 40) || undefined,
    category: cleanStr(body.category, 60) || "Service Quality",
    description,
    status: "OPEN",
    createdAt: new Date().toISOString(),
  };
  state.complaints.unshift(complaint);
  await saveAffariState(state);
  return res.status(201).json({
    message: `Complaint ${complaint.ticketCode} logged. Our Quality Assurance Officer will respond within 24 hours.`,
    data: complaint,
  });
});

// ============================================================================
// 8. RESTRICTED FOUNDER, WORKFLOW, MATCHING & STRATEGIC INTELLIGENCE (Admin Only)
// ============================================================================
router.get("/founder/overview", requireAdminOrStaff, async (_req: AuthRequest, res: Response) => {
  const state = await getAffariState();
  const first20Metrics = computeFirst20Metrics(state.first20);

  const totalMarketingSpend = state.campaigns.reduce((s, c) => s + c.spendLkr, 0);
  const totalLeads = state.campaigns.reduce((s, c) => s + c.leadsGenerated, 0);
  const totalPayingFromCampaigns = state.campaigns.reduce((s, c) => s + c.payingCustomers, 0);

  return res.json({
    first20: state.first20,
    first20Metrics,
    founderTasks: state.founderTasks,
    opportunities: state.opportunities,
    researchEntries: state.researchEntries,
    campaigns: state.campaigns,
    workflows: state.workflows,
    nodes: state.nodes,
    cases: state.cases,
    complaints: state.complaints,
    biSummary: {
      totalProperties: state.properties.length,
      verifiedProperties: state.properties.filter(
        (p) => p.independentlyVerified.ownershipStatus === "TITLE_CHECKED_BY_INDEPENDENT_ATTORNEY"
      ).length,
      openReverseDemands: state.requirements.filter((r) => r.status === "OPEN").length,
      activeCases: state.cases.filter((c) => c.stage !== "CASE_CLOSURE" && c.stage !== "CANCELLED").length,
      verifiedNodes: state.nodes.filter((n) => n.verified && !n.suspended).length,
      pendingNodes: state.nodes.filter((n) => !n.verified).length,
      avgCacLkr: totalPayingFromCampaigns > 0 ? Math.round(totalMarketingSpend / totalPayingFromCampaigns) : 0,
      totalLeads,
      openComplaints: state.complaints.filter((c) => c.status !== "RESOLVED").length,
    },
  });
});

router.post("/founder/first20", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  const body = (req.body || {}) as Record<string, unknown>;
  const customerName = cleanStr(body.customerName, 100);
  const objective = cleanStr(body.objective, 180);
  if (!customerName || !objective) {
    return res.status(400).json({ message: "Customer name and objective are required." });
  }
  const state = await getAffariState();
  const record: First20CustomerRecord = {
    id: `f20-${Date.now()}`,
    customerCode: `AB-F20-${String(state.first20.length + 1).padStart(2, "0")}`,
    customerName,
    acquisitionSource: cleanStr(body.acquisitionSource, 80) || "Direct Inquiry",
    enquiryDate: cleanStr(body.enquiryDate, 20) || new Date().toISOString().slice(0, 10),
    objective,
    qualificationStatus: (cleanStr(body.qualificationStatus, 30) || "QUALIFIED") as First20CustomerRecord["qualificationStatus"],
    assignedCoordinator: cleanStr(body.assignedCoordinator, 80) || req.user?.name || "Founder",
    estimatedValueLkr: cleanNum(body.estimatedValueLkr, 0),
    revenueLkr: cleanNum(body.revenueLkr, 0),
    directCostsLkr: cleanNum(body.directCostsLkr, 0),
    assignedNodes: Array.isArray(body.assignedNodes)
      ? (body.assignedNodes as unknown[]).map((x) => cleanStr(x, 80)).filter(Boolean)
      : [],
    stage: (cleanStr(body.stage, 40) || "QUALIFICATION") as CaseLifecycleStage,
    targetCompletionDate: cleanStr(body.targetCompletionDate, 20) || new Date(Date.now() + 30 * 86400_000).toISOString().slice(0, 10),
    csatScore: typeof body.csatScore === "number" ? body.csatScore : null,
    hasUnresolvedComplaint: Boolean(body.hasUnresolvedComplaint),
    referralPotential: (cleanStr(body.referralPotential, 10) || "MEDIUM") as "LOW" | "MEDIUM" | "HIGH",
    afterSalesFollowUpDone: Boolean(body.afterSalesFollowUpDone),
  };
  state.first20.unshift(record);
  await saveAffariState(state);
  return res.status(201).json({
    message: `Customer ${record.customerCode} added to First 20 tracker.`,
    data: record,
    metrics: computeFirst20Metrics(state.first20),
  });
});

router.post("/founder/tasks", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  const body = (req.body || {}) as Record<string, unknown>;
  const title = cleanStr(body.title, 180);
  if (!title) return res.status(400).json({ message: "Task title is required." });

  const state = await getAffariState();
  const task: FounderExecutionTask = {
    id: `ft-${Date.now()}`,
    title,
    stream: (cleanStr(body.stream, 40) || "Operations") as FounderExecutionTask["stream"],
    status: (cleanStr(body.status, 20) || "BACKLOG") as FounderExecutionTask["status"],
    priority: (cleanStr(body.priority, 10) || "MEDIUM") as FounderExecutionTask["priority"],
    owner: cleanStr(body.owner, 60) || req.user?.name || "Founder",
    dueDate: cleanStr(body.dueDate, 20) || new Date(Date.now() + 14 * 86400_000).toISOString().slice(0, 10),
    linkedBusinessOutcome: cleanStr(body.linkedBusinessOutcome, 200) || "Direct customer service improvement",
  };
  state.founderTasks.unshift(task);
  await saveAffariState(state);
  return res.status(201).json({ message: "Execution task added.", data: task });
});

router.patch("/founder/tasks/:id", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  const id = cleanStr(req.params.id, 60);
  const state = await getAffariState();
  const task = state.founderTasks.find((t) => t.id === id);
  if (!task) return res.status(404).json({ message: "Task not found." });
  const nextStatus = cleanStr(req.body?.status, 20) as FounderExecutionTask["status"];
  if (["BACKLOG", "IN_PROGRESS", "REVIEW", "DONE"].includes(nextStatus)) {
    task.status = nextStatus;
  }
  await saveAffariState(state);
  return res.json({ message: "Task updated.", data: task });
});

router.post("/founder/opportunities", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  const body = (req.body || {}) as Record<string, unknown>;
  const title = cleanStr(body.title, 160);
  if (!title) return res.status(400).json({ message: "Opportunity title is required." });

  const demandScore = cleanNum(body.demandScore, 7);
  const feasibilityScore = cleanNum(body.feasibilityScore, 7);
  const marginScore = cleanNum(body.marginScore, 7);
  const customerValueScore = cleanNum(body.customerValueScore, 8);
  const complexityPenalty = cleanNum(body.complexityPenalty, 4);
  const riskPenalty = cleanNum(body.riskPenalty, 4);

  const opp: OpportunityRecord = {
    id: `opp-${Date.now()}`,
    title,
    category: (cleanStr(body.category, 40) || "Unfulfilled Demand") as OpportunityRecord["category"],
    district: cleanStr(body.district, 60) || "Colombo",
    demandScore,
    feasibilityScore,
    marginScore,
    customerValueScore,
    complexityPenalty,
    riskPenalty,
    compositeScore: computeOpportunityScore({
      demandScore,
      feasibilityScore,
      marginScore,
      customerValueScore,
      complexityPenalty,
      riskPenalty,
    }),
    status: "IDENTIFIED",
    notes: cleanStr(body.notes, 400),
  };

  const state = await getAffariState();
  state.opportunities.unshift(opp);
  await saveAffariState(state);
  return res.status(201).json({ message: "Opportunity logged & scored.", data: opp });
});

router.post("/founder/research", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  const body = (req.body || {}) as Record<string, unknown>;
  const title = cleanStr(body.title, 160);
  if (!title) return res.status(400).json({ message: "Research title is required." });

  const entry: ResearchEntry = {
    id: `res-${Date.now()}`,
    title,
    domain: cleanStr(body.domain, 80) || "Market Demand",
    horizon: (cleanStr(body.horizon, 20) || "2026-2030") as ResearchEntry["horizon"],
    source: cleanStr(body.source, 140) || "Internal Field Observation",
    publishedDate: cleanStr(body.publishedDate, 20) || new Date().toISOString().slice(0, 10),
    evidenceQuality: (cleanStr(body.evidenceQuality, 20) || "MEDIUM") as ResearchEntry["evidenceQuality"],
    hypothesis: cleanStr(body.hypothesis, 300),
    findingSummary: cleanStr(body.findingSummary, 400),
    recommendedAction: cleanStr(body.recommendedAction, 300),
  };

  const state = await getAffariState();
  state.researchEntries.unshift(entry);
  await saveAffariState(state);
  return res.status(201).json({ message: "Research scenario logged.", data: entry });
});

router.post("/workflows", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  const body = (req.body || {}) as Record<string, unknown>;
  const name = cleanStr(body.name, 140);
  if (!name) return res.status(400).json({ message: "Workflow name is required." });

  const state = await getAffariState();
  const wf: WorkflowTemplate = {
    id: `wf-${Date.now()}`,
    name,
    intentionId: cleanStr(body.intentionId, 40) || "buy",
    version: 1,
    active: true,
    steps: Array.isArray(body.steps) && body.steps.length > 0
      ? (body.steps as WorkflowTemplate["steps"])
      : [
          {
            id: `s-${Date.now()}-1`,
            title: "Requirement Triage & Verification",
            mode: "SEQUENTIAL",
            category: "property_transactions",
            mandatoryApproval: true,
            qaCheckpoint: false,
            slaDays: 2,
          },
          {
            id: `s-${Date.now()}-2`,
            title: "Quality Verification & Customer Sign-Off",
            mode: "SEQUENTIAL",
            category: "professional_property",
            mandatoryApproval: true,
            qaCheckpoint: true,
            slaDays: 3,
          },
        ],
    updatedAt: new Date().toISOString(),
  };

  state.workflows.unshift(wf);
  await saveAffariState(state);
  return res.status(201).json({ message: "Dynamic workflow template saved.", data: wf });
});

router.post("/match", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  const body = (req.body || {}) as Record<string, unknown>;
  const category = (cleanStr(body.category, 50) || "professional_property") as ServiceCategoryId;
  const district = cleanStr(body.district, 60) || "Colombo";
  const state = await getAffariState();
  const ranked = evaluateMatchCandidates(state.nodes, {
    category,
    district,
    customerEmail: cleanStr(body.customerEmail, 120),
    budgetSensitivity: (cleanStr(body.budgetSensitivity, 20) || "standard") as "standard" | "value" | "premium",
  });
  return res.json({ data: ranked });
});

// ============================================================================
// 9. LOCATION LANDING PAGES & FRONT-PAGE CAROUSEL CMS
// ============================================================================
router.get("/locations", optionalAuth, async (req: AuthRequest, res: Response) => {
  const cms = await getLocationsCms();
  const includeInactive =
    String(req.query.includeInactive || "") === "1" && isStaffOrAdmin(req);
  const locations = includeInactive
    ? cms.locations
    : cms.locations.filter((loc) => loc.active !== false);
  return res.json({
    settings: cms.settings,
    locations,
  });
});

router.put("/locations/settings", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  const cms = await getLocationsCms();
  const body = (req.body || {}) as Record<string, unknown>;
  const next = await saveLocationsCms(
    {
      settings: {
        sectionEyebrow:
          typeof body.sectionEyebrow === "string"
            ? body.sectionEyebrow
            : cms.settings.sectionEyebrow,
        sectionTitle:
          typeof body.sectionTitle === "string"
            ? body.sectionTitle
            : cms.settings.sectionTitle,
        sectionSubtitle:
          typeof body.sectionSubtitle === "string"
            ? body.sectionSubtitle
            : cms.settings.sectionSubtitle,
        autoSlide:
          typeof body.autoSlide === "boolean" ? body.autoSlide : cms.settings.autoSlide,
        autoSlideMs:
          body.autoSlideMs !== undefined ? Number(body.autoSlideMs) : cms.settings.autoSlideMs,
      },
      locations: cms.locations,
    },
    req.user?.userId ?? null
  );
  return res.json({
    message: "Location carousel settings updated.",
    settings: next.settings,
  });
});

router.put("/locations/reorder", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  const cms = await getLocationsCms();
  const body = (req.body || {}) as Record<string, unknown>;
  let reordered = [...cms.locations];

  if (Array.isArray(body.orderedIds)) {
    const idOrder = body.orderedIds.map((x) => String(x));
    const map = new Map(reordered.map((loc) => [loc.id, loc]));
    const nextList: AffariLocationPage[] = [];
    for (const id of idOrder) {
      const found = map.get(id);
      if (found) {
        nextList.push(found);
        map.delete(id);
      }
    }
    for (const remaining of map.values()) {
      nextList.push(remaining);
    }
    reordered = nextList;
  } else if (
    typeof body.fromIndex === "number" &&
    typeof body.toIndex === "number"
  ) {
    reordered = moveLocationItem(reordered, body.fromIndex, body.toIndex);
  } else {
    return res.status(400).json({ message: "Provide orderedIds or fromIndex/toIndex to reorder." });
  }

  const withOrder = reordered.map((loc, idx) => ({ ...loc, displayOrder: idx }));
  const saved = await saveLocationsCms(
    { settings: cms.settings, locations: withOrder },
    req.user?.userId ?? null
  );
  return res.json({
    message: "Location display order updated.",
    locations: saved.locations,
  });
});

router.post("/locations", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  const body = (req.body || {}) as Partial<AffariLocationPage>;
  const name = cleanStr(body.name, 100);
  if (!name) {
    return res.status(400).json({ message: "Location name is required." });
  }

  const cms = await getLocationsCms();
  const baseSlug = slugifyLocation(body.slug || name);
  let uniqueSlug = baseSlug;
  let suffix = 2;
  while (cms.locations.some((loc) => loc.slug.toLowerCase() === uniqueSlug.toLowerCase())) {
    uniqueSlug = `${baseSlug}-${suffix++}`;
  }

  const normalized = normalizeLocationPage(
    {
      ...body,
      id: `loc-${uniqueSlug}-${Date.now().toString(36)}`,
      slug: uniqueSlug,
      name,
      displayOrder: cms.locations.length,
      updatedAt: new Date().toISOString(),
    },
    cms.locations.length
  );

  const saved = await saveLocationsCms(
    {
      settings: cms.settings,
      locations: [...cms.locations, normalized],
    },
    req.user?.userId ?? null
  );

  const created = saved.locations.find((l) => l.id === normalized.id) || normalized;
  return res.status(201).json({
    message: `Location "${created.name}" created.`,
    data: created,
    locations: saved.locations,
  });
});

router.get("/locations/:slug", optionalAuth, async (req: AuthRequest, res: Response) => {
  const slugParam = cleanStr(req.params.slug, 80).toLowerCase();
  const cms = await getLocationsCms();
  const staff = isStaffOrAdmin(req);

  const location = cms.locations.find(
    (loc) =>
      (loc.slug.toLowerCase() === slugParam || loc.id.toLowerCase() === slugParam) &&
      (staff || loc.active !== false)
  );

  if (!location) {
    return res.status(404).json({ message: "Location page not found." });
  }

  // Merge matching approved marketplace properties for this district/location
  const state = await getAffariState();
  const districtLower = location.district.toLowerCase();
  const nameWords = location.name
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 4);

  const marketplaceMatches = state.properties
    .filter((p) => p.moderationStatus === "APPROVED")
    .filter((p) => {
      const pDist = p.district.toLowerCase();
      const pCity = p.city.toLowerCase();
      return (
        pDist === districtLower ||
        pCity.includes(districtLower) ||
        nameWords.some((w) => pCity.includes(w) || p.title.toLowerCase().includes(w))
      );
    })
    .map((p) => ({
      id: `mkt-${p.id}`,
      code: p.propertyCode,
      title: p.title,
      intent: p.intent,
      propertyType: p.propertyType,
      priceLkr: p.priceLkr,
      priceLabel:
        p.priceUnit === "PER_MONTH"
          ? `LKR ${new Intl.NumberFormat("en-US").format(p.priceLkr)} / month`
          : `LKR ${new Intl.NumberFormat("en-US").format(p.priceLkr)}`,
      bedrooms: p.bedrooms,
      bathrooms: p.bathrooms,
      areaSqFt: p.areaSqFt,
      landPerches: p.landPerches,
      verificationStatus:
        p.independentlyVerified.ownershipStatus === "TITLE_CHECKED_BY_INDEPENDENT_ATTORNEY"
          ? ("Attorney Title Checked" as const)
          : p.independentlyVerified.inspectionStatus === "ENGINEER_INSPECTED"
          ? ("Engineer Inspected" as const)
          : ("Owner Provided" as const),
      summary: p.ownerProvided.description,
      image: p.images[0] || "/assets/reference/reference_villa_main.jpg",
      featured: false,
    }));

  const activeLocations = cms.locations
    .filter((loc) => loc.active !== false)
    .map((loc) => ({
      id: loc.id,
      slug: loc.slug,
      name: loc.name,
      district: loc.district,
      regionTag: loc.regionTag,
      designTemplate: loc.designTemplate,
      cardImage: loc.cardImage,
      startingPriceLabel: loc.startingPriceLabel,
      propertyCountLabel: loc.propertyCountLabel,
    }));

  return res.json({
    location,
    settings: cms.settings,
    allLocations: activeLocations,
    marketplaceMatches,
  });
});

router.put("/locations/:id", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  const idParam = cleanStr(req.params.id, 80);
  const body = (req.body || {}) as Partial<AffariLocationPage>;
  const cms = await getLocationsCms();

  const existingIdx = cms.locations.findIndex(
    (loc) => loc.id === idParam || loc.slug.toLowerCase() === idParam.toLowerCase()
  );
  if (existingIdx === -1) {
    return res.status(404).json({ message: "Location not found." });
  }

  const existing = cms.locations[existingIdx];
  const requestedSlug = slugifyLocation(body.slug || body.name || existing.slug);
  let uniqueSlug = requestedSlug;
  let suffix = 2;
  while (
    cms.locations.some(
      (loc, idx) => idx !== existingIdx && loc.slug.toLowerCase() === uniqueSlug.toLowerCase()
    )
  ) {
    uniqueSlug = `${requestedSlug}-${suffix++}`;
  }

  const updated = normalizeLocationPage(
    {
      ...existing,
      ...body,
      id: existing.id,
      slug: uniqueSlug,
      displayOrder:
        typeof body.displayOrder === "number" ? body.displayOrder : existing.displayOrder,
      hero: {
        ...existing.hero,
        ...(body.hero || {}),
      },
      neighbourhood: {
        ...existing.neighbourhood,
        ...(body.neighbourhood || {}),
      },
      updatedAt: new Date().toISOString(),
    },
    existingIdx
  );

  const nextList = [...cms.locations];
  nextList[existingIdx] = updated;

  const saved = await saveLocationsCms(
    { settings: cms.settings, locations: nextList },
    req.user?.userId ?? null
  );

  return res.json({
    message: `Location "${updated.name}" updated.`,
    data: saved.locations.find((l) => l.id === existing.id) || updated,
    locations: saved.locations,
  });
});

router.delete("/locations/:id", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  const idParam = cleanStr(req.params.id, 80);
  const cms = await getLocationsCms();
  const idx = cms.locations.findIndex(
    (loc) => loc.id === idParam || loc.slug.toLowerCase() === idParam.toLowerCase()
  );
  if (idx === -1) {
    return res.status(404).json({ message: "Location not found." });
  }
  if (cms.locations.length <= 1) {
    return res.status(400).json({ message: "At least one location page must remain active." });
  }

  const removed = cms.locations[idx];
  const remaining = cms.locations
    .filter((_, i) => i !== idx)
    .map((loc, order) => ({ ...loc, displayOrder: order }));

  const saved = await saveLocationsCms(
    { settings: cms.settings, locations: remaining },
    req.user?.userId ?? null
  );

  return res.json({
    message: `Location "${removed.name}" deleted.`,
    locations: saved.locations,
  });
});

export default router;
