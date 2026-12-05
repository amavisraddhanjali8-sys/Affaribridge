import {
  DEFAULT_MAINTENANCE_CATEGORIES,
  DEFAULT_PRIORITY_RULES,
  buildPassportLifecycleRecord,
  computeNextScheduledDate,
  computeSlaDeadlines,
  isWarrantyActiveForClaim,
  summarizeRenovationFinancials,
  validateMediaAttachments,
  type AfterSalesCase,
  type AfterSalesCaseStatus,
  type AssetServiceHistoryEntry,
  type MaintenanceAsset,
  type MaintenanceAssignment,
  type MaintenanceCategory,
  type MaintenanceLifecycleAdminConfig,
  type MaintenancePriorityCode,
  type MaintenancePriorityRule,
  type MaintenanceQuote,
  type MaintenanceRequest,
  type MaintenanceRequestStatus,
  type MaintenanceSchedule,
  type MaintenanceScheduleFrequency,
  type MaintenanceServiceType,
  type PropertyWarranty,
  type RenovationExpense,
  type RenovationMilestone,
  type RenovationProject,
  type RenovationStatus,
  type WarrantyClaim,
  type WarrantyClaimStatus,
} from "../../shared/maintenanceLifecycleDomain.ts";
import { appendDigitalPropertyPassportRecord } from "./affariStore.ts";

export class MaintenanceValidationError extends Error {
  statusCode: number;
  code: string;
  constructor(message: string, code = "MAINTENANCE_VALIDATION_ERROR", statusCode = 400) {
    super(message);
    this.name = "MaintenanceValidationError";
    this.code = code;
    this.statusCode = statusCode;
  }
}

export class MaintenanceAuthorizationError extends Error {
  statusCode: number;
  code: string;
  constructor(message: string, code = "MAINTENANCE_AUTHORIZATION_ERROR", statusCode = 403) {
    super(message);
    this.name = "MaintenanceAuthorizationError";
    this.code = code;
    this.statusCode = statusCode;
  }
}

export interface MaintenanceActorContext {
  authenticated: boolean;
  userId: number | null;
  email: string;
  name: string;
  approvedRoles: string[];
  isAdmin: boolean;
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function nowIso(): string {
  return new Date().toISOString();
}

function buildSeedState() {
  const categories: MaintenanceCategory[] = DEFAULT_MAINTENANCE_CATEGORIES.map((c) => ({ ...c }));
  const priorityRules: MaintenancePriorityRule[] = DEFAULT_PRIORITY_RULES.map((p) => ({ ...p }));

  const assets: MaintenanceAsset[] = [
    {
      id: "ast-solar-01",
      assetCode: "INV-SOLAR-01",
      propertyId: "pass-001",
      propertyTitle: "Courtyard Residence — No. 18, Temple Lane, Nawala",
      name: "10kW Hybrid Solar Inverter & Battery Bank",
      category: "Energy & Solar",
      manufacturer: "Huawei FusionSolar",
      modelNumber: "SUN2000-10KTL-M1",
      serialNumber: "HW-SL-2025-88412",
      installedDate: "2025-07-15",
      warrantyExpiresAt: "2030-07-15",
      conditionStatus: "OPTIMAL",
      lastServicedAt: "2026-08-20",
      notes: "CEB Net-Plus telemetry connected.",
      createdAt: "2025-07-15T09:00:00Z",
    },
    {
      id: "ast-hvac-01",
      assetCode: "HVAC-NAW-01",
      propertyId: "pass-001",
      propertyTitle: "Courtyard Residence — No. 18, Temple Lane, Nawala",
      name: "Daikin VRV Multi-Split Living & Master AC",
      category: "HVAC & Cooling",
      manufacturer: "Daikin",
      modelNumber: "RXS60L2V1B",
      serialNumber: "DK-CMB-44109",
      installedDate: "2025-09-01",
      warrantyExpiresAt: "2028-09-01",
      conditionStatus: "NEEDS_SERVICE",
      lastServicedAt: "2026-05-10",
      notes: "Semi-annual condenser chemical wash due.",
      createdAt: "2025-09-01T09:00:00Z",
    },
  ];

  const assetServiceHistory: AssetServiceHistoryEntry[] = [
    {
      id: "ash-101",
      assetId: "ast-solar-01",
      serviceDate: "2026-08-20",
      serviceType: "SCHEDULED_MAINTENANCE",
      performedBy: "Lanka Structural & MEP Diagnostics",
      summary: "DC isolator torque check, panel thermal scan & firmware update.",
      costLkr: 14_500,
      nextRecommendedDate: "2027-02-20",
      createdAt: "2026-08-20T11:00:00Z",
    },
  ];

  const maintenanceRequests: MaintenanceRequest[] = [
    {
      id: "mreq-401",
      ticketCode: "MNT-2026-401",
      propertyId: "pass-001",
      propertyTitle: "Courtyard Residence — No. 18, Temple Lane, Nawala",
      reportedByUserId: null,
      reportedByName: "Kasun Perera",
      reportedByEmail: "kasun.perera@example.lk",
      serviceType: "EMERGENCY_REPAIR",
      priorityCode: "HIGH",
      title: "Master Bath Concealed Valve Seepage & Pressure Drop",
      description:
        "Moisture patch noticed behind master shower wall; hot-water line pressure drops overnight.",
      locationInProperty: "Upper Floor Master Bathroom",
      photoUrls: ["/assets/reference/reference_villa_main.jpg"],
      videoUrls: [],
      status: "QUOTE_SUBMITTED",
      responseDueAt: "2026-11-20T17:00:00Z",
      resolutionDueAt: "2026-11-21T09:00:00Z",
      escalated: false,
      assignedPartnerId: "pt-cont-01",
      assignedPartnerName: "Colombo Precision Builders & Renovations",
      estimatedCostLkr: 42_000,
      actualCostLkr: 0,
      customerConfirmed: false,
      createdAt: "2026-11-20T09:00:00Z",
      updatedAt: "2026-11-20T11:00:00Z",
    },
  ];

  const assignments: MaintenanceAssignment[] = [
    {
      id: "mass-401",
      requestId: "mreq-401",
      partnerId: "pt-cont-01",
      partnerName: "Colombo Precision Builders & Renovations",
      technicianName: "Saman Kumara",
      technicianPhone: "+94 77 889 1020",
      assignedByEmail: "ops@affari.lk",
      scheduledVisitAt: "2026-11-21T10:00:00Z",
      status: "ASSIGNED",
      createdAt: "2026-11-20T09:30:00Z",
    },
  ];

  const quotes: MaintenanceQuote[] = [
    {
      id: "mq-401",
      quoteCode: "MQ-2026-401",
      requestId: "mreq-401",
      partnerId: "pt-cont-01",
      partnerName: "Colombo Precision Builders & Renovations",
      laborLkr: 24_000,
      materialsLkr: 15_500,
      disclosedPlatformFeeLkr: 2_500,
      totalLkr: 42_000,
      estimatedDays: 2,
      warrantyMonths: 12,
      scopeNotes: "Pressurized line test, Grohe cartridge/joint replacement & matching tile re-grout.",
      status: "SUBMITTED",
      createdAt: "2026-11-20T11:00:00Z",
    },
  ];

  const schedules: MaintenanceSchedule[] = [
    {
      id: "msch-101",
      scheduleCode: "PM-2026-101",
      propertyId: "pass-001",
      propertyTitle: "Courtyard Residence — No. 18, Temple Lane, Nawala",
      assetId: "ast-hvac-01",
      serviceType: "SCHEDULED_MAINTENANCE",
      title: "Semi-Annual VRV AC Condenser & Drain Flush",
      frequency: "SEMI_ANNUAL",
      assignedPartnerId: "pt-eng-01",
      assignedPartnerName: "Lanka Structural & MEP Diagnostics",
      nextDueDate: "2026-12-01",
      lastExecutedAt: "2026-05-10",
      estimatedCostLkr: 18_500,
      autoGenerateTicket: true,
      active: true,
      createdAt: "2026-05-10T09:00:00Z",
    },
  ];

  const renovations: RenovationProject[] = [
    {
      id: "ren-201",
      projectCode: "REN-2026-201",
      propertyId: "pass-001",
      propertyTitle: "Courtyard Residence — No. 18, Temple Lane, Nawala",
      ownerName: "Kasun Perera",
      ownerEmail: "kasun.perera@example.lk",
      leadPartnerId: "pt-cont-01",
      leadPartnerName: "Colombo Precision Builders & Renovations",
      title: "Rear Patio Thermal Aluminium Glazing & Pergola Upgrade",
      scopeSummary:
        "Replace timber patio doors with Innovista slim-line thermal aluminium sliders & laminated acoustic glass.",
      approvedBudgetLkr: 1_850_000,
      spentTotalLkr: 980_000,
      startDate: "2026-11-01",
      targetCompletionDate: "2026-12-20",
      status: "IN_PROGRESS",
      milestones: [
        {
          id: "rmil-1",
          projectId: "ren-201",
          sequence: 1,
          title: "Structural Opening Check & Profile Fabrication",
          targetDate: "2026-11-18",
          budgetAllocationLkr: 950_000,
          status: "COMPLETED",
          completedAt: "2026-11-16T15:00:00Z",
        },
        {
          id: "rmil-2",
          projectId: "ren-201",
          sequence: 2,
          title: "Glazing Installation, Weather-Seal & Handover",
          targetDate: "2026-12-18",
          budgetAllocationLkr: 900_000,
          status: "IN_PROGRESS",
        },
      ],
      expenses: [
        {
          id: "rexp-1",
          projectId: "ren-201",
          milestoneId: "rmil-1",
          category: "MATERIALS",
          vendorName: "Innovista Fabrication Division",
          description: "Matte bronze thermal-break aluminium profiles + 10.76mm acoustic glass",
          amountLkr: 760_000,
          incurredDate: "2026-11-08",
          approved: true,
        },
        {
          id: "rexp-2",
          projectId: "ren-201",
          milestoneId: "rmil-1",
          category: "LABOR",
          vendorName: "Colombo Precision Builders",
          description: "Lintel preparation & sub-frame installation",
          amountLkr: 220_000,
          incurredDate: "2026-11-14",
          approved: true,
        },
      ],
      createdAt: "2026-11-01T09:00:00Z",
      updatedAt: "2026-11-16T15:00:00Z",
    },
  ];

  const warranties: PropertyWarranty[] = [
    {
      id: "war-101",
      warrantyCode: "WAR-2026-01",
      propertyId: "pass-001",
      propertyTitle: "Courtyard Residence — No. 18, Temple Lane, Nawala",
      assetId: "ast-solar-01",
      title: "10-Year Powder-Coated Thermal Aluminium Structural Warranty",
      providerName: "Innovista Fabrication Division",
      coverageScope: "Frame structural integrity, powder-coat adhesion & EPDM weather gaskets.",
      startDate: "2026-06-12",
      expiryDate: "2036-06-12",
      maxCoverageLkr: 1_450_000,
      status: "ACTIVE",
      certificateUrl: "/assets/documents/innovista-warranty-cert.pdf",
      createdAt: "2026-06-12T09:00:00Z",
    },
    {
      id: "war-102",
      warrantyCode: "WAR-2026-02",
      propertyId: "pass-001",
      propertyTitle: "Courtyard Residence — No. 18, Temple Lane, Nawala",
      assetId: "ast-solar-01",
      title: "5-Year Solar Inverter Replacement Warranty",
      providerName: "Huawei FusionSolar Lanka",
      coverageScope: "MPPT power stage, fan assembly & grid-sync motherboard.",
      startDate: "2025-07-15",
      expiryDate: "2030-07-15",
      maxCoverageLkr: 620_000,
      status: "ACTIVE",
      createdAt: "2025-07-15T09:00:00Z",
    },
  ];

  const warrantyClaims: WarrantyClaim[] = [];

  const afterSalesCases: AfterSalesCase[] = [
    {
      id: "asc-101",
      caseCode: "AS-2026-101",
      propertyId: "pass-001",
      propertyTitle: "Courtyard Residence — No. 18, Temple Lane, Nawala",
      transactionId: "TXN-2026-101",
      customerName: "Kasun Perera",
      customerEmail: "kasun.perera@example.lk",
      caseType: "UTILITY_CONNECTION",
      subject: "CEB 3-Phase Net-Plus Name Transfer & Tariff Confirmation",
      description:
        "Coordinate post-handover CEB billing name transfer and solar export credit continuity.",
      status: "ACTION_PENDING",
      assignedCoordinator: "Amaya Silva",
      createdAt: "2026-11-18T10:00:00Z",
      updatedAt: "2026-11-19T12:00:00Z",
    },
  ];

  const adminConfig: MaintenanceLifecycleAdminConfig = {
    defaultEscalationCheckMinutes: 30,
    requireCustomerConfirmationBeforeClose: true,
    autoSyncCompletedToPassport: true,
    preventiveReminderLeadDays: 7,
    defaultInspectionPricingLkr: 4500,
    updatedAt: "2026-11-01T08:00:00Z",
    updatedByEmail: "admin@affari.lk",
  };

  return {
    categories,
    priorityRules,
    maintenanceRequests,
    assignments,
    quotes,
    schedules,
    assets,
    assetServiceHistory,
    renovations,
    warranties,
    warrantyClaims,
    afterSalesCases,
    adminConfig,
  };
}

let state = buildSeedState();

export const MaintenanceLifecycleStore = {
  reset() {
    state = buildSeedState();
  },

  listCategories(includeInactive = false) {
    return state.categories.filter((c) => includeInactive || c.active);
  },

  updateCategory(
    actor: MaintenanceActorContext,
    code: MaintenanceServiceType,
    patch: Partial<MaintenanceCategory>
  ) {
    if (!actor.isAdmin) {
      throw new MaintenanceAuthorizationError("Administrator privileges required.");
    }
    const cat = state.categories.find((c) => c.code === code);
    if (!cat) {
      throw new MaintenanceValidationError("Maintenance category not found.", "CATEGORY_NOT_FOUND", 404);
    }
    Object.assign(cat, patch);
    return cat;
  },

  listPriorityRules() {
    return state.priorityRules;
  },

  updatePriorityRule(
    actor: MaintenanceActorContext,
    code: MaintenancePriorityCode,
    patch: Partial<MaintenancePriorityRule>
  ) {
    if (!actor.isAdmin) {
      throw new MaintenanceAuthorizationError("Administrator privileges required.");
    }
    const rule = state.priorityRules.find((r) => r.code === code);
    if (!rule) {
      throw new MaintenanceValidationError("Priority rule not found.", "PRIORITY_NOT_FOUND", 404);
    }
    Object.assign(rule, patch);
    return rule;
  },

  listRequests(
    actor: MaintenanceActorContext,
    filters?: { propertyId?: string; status?: string; priorityCode?: string; serviceType?: string }
  ) {
    return state.maintenanceRequests
      .filter((r) => {
        if (filters?.propertyId && r.propertyId !== filters.propertyId) return false;
        if (filters?.status && r.status !== filters.status) return false;
        if (filters?.priorityCode && r.priorityCode !== filters.priorityCode) return false;
        if (filters?.serviceType && r.serviceType !== filters.serviceType) return false;
        if (!actor.authenticated) return false;
        if (actor.isAdmin) return true;
        if (r.reportedByEmail.toLowerCase() === actor.email.toLowerCase()) return true;
        if (r.assignedPartnerName && actor.approvedRoles.some((role) => ["contractor", "engineer", "electrician", "plumber"].includes(role))) {
          return true;
        }
        return false;
      })
      .map((r) => ({
        ...r,
        assignments: state.assignments.filter((a) => a.requestId === r.id),
        quotes: state.quotes.filter((q) => q.requestId === r.id),
      }));
  },

  reportMaintenanceIssue(
    actor: MaintenanceActorContext,
    input: {
      propertyId: string;
      propertyTitle: string;
      serviceType: MaintenanceServiceType;
      priorityCode?: MaintenancePriorityCode;
      title: string;
      description: string;
      locationInProperty?: string;
      photoUrls?: string[];
      videoUrls?: string[];
    }
  ) {
    if (!actor.authenticated) {
      throw new MaintenanceAuthorizationError("Sign in required to submit a maintenance request.", "UNAUTHENTICATED", 401);
    }
    if (!input.propertyId?.trim() || !input.title?.trim() || !input.serviceType) {
      throw new MaintenanceValidationError("Property ID, service type, and issue title are required.");
    }
    const photos = Array.isArray(input.photoUrls) ? input.photoUrls.filter(Boolean) : [];
    const videos = Array.isArray(input.videoUrls) ? input.videoUrls.filter(Boolean) : [];
    const mediaCheck = validateMediaAttachments(photos, videos);
    if (!mediaCheck.ok) {
      throw new MaintenanceValidationError(mediaCheck.message, "INVALID_MEDIA_URL");
    }

    const cat = state.categories.find((c) => c.code === input.serviceType);
    const priorityCode = input.priorityCode || cat?.defaultPriority || "MEDIUM";
    const now = nowIso();
    const { responseDueAt, resolutionDueAt } = computeSlaDeadlines(
      priorityCode,
      now,
      state.priorityRules
    );

    const request: MaintenanceRequest = {
      id: uid("mreq"),
      ticketCode: `MNT-2026-${400 + state.maintenanceRequests.length + 1}`,
      propertyId: input.propertyId.trim(),
      propertyTitle: (input.propertyTitle || input.propertyId).trim(),
      reportedByUserId: actor.userId,
      reportedByName: actor.name,
      reportedByEmail: actor.email.toLowerCase(),
      serviceType: input.serviceType,
      priorityCode,
      title: input.title.trim(),
      description: (input.description || "").trim(),
      locationInProperty: (input.locationInProperty || "General").trim(),
      photoUrls: photos,
      videoUrls: videos,
      status: "REPORTED",
      responseDueAt,
      resolutionDueAt,
      escalated: false,
      estimatedCostLkr: cat?.baseInspectionFeeLkr || 0,
      actualCostLkr: 0,
      customerConfirmed: false,
      createdAt: now,
      updatedAt: now,
    };
    state.maintenanceRequests.unshift(request);
    return request;
  },

  assignPartner(
    actor: MaintenanceActorContext,
    requestId: string,
    input: {
      partnerId: string;
      partnerName: string;
      technicianName: string;
      technicianPhone?: string;
      scheduledVisitAt?: string;
    }
  ) {
    if (!actor.authenticated) {
      throw new MaintenanceAuthorizationError("Sign in required.", "UNAUTHENTICATED", 401);
    }
    if (!actor.isAdmin && !actor.approvedRoles.includes("customer_service_officer")) {
      throw new MaintenanceAuthorizationError("Only operations staff or administrators may assign maintenance partners.");
    }
    const req = state.maintenanceRequests.find((r) => r.id === requestId || r.ticketCode === requestId);
    if (!req) {
      throw new MaintenanceValidationError("Maintenance request not found.", "REQUEST_NOT_FOUND", 404);
    }
    const now = nowIso();
    const assignment: MaintenanceAssignment = {
      id: uid("mass"),
      requestId: req.id,
      partnerId: input.partnerId,
      partnerName: input.partnerName.trim(),
      technicianName: input.technicianName.trim(),
      technicianPhone: (input.technicianPhone || "").trim(),
      assignedByEmail: actor.email,
      scheduledVisitAt: input.scheduledVisitAt || now,
      status: "ASSIGNED",
      createdAt: now,
    };
    state.assignments.unshift(assignment);
    req.assignedPartnerId = input.partnerId;
    req.assignedPartnerName = input.partnerName.trim();
    req.status = "PARTNER_ASSIGNED";
    req.updatedAt = now;
    return { request: req, assignment };
  },

  submitMaintenanceQuote(
    actor: MaintenanceActorContext,
    requestId: string,
    input: {
      partnerId: string;
      partnerName: string;
      laborLkr: number;
      materialsLkr?: number;
      disclosedPlatformFeeLkr?: number;
      estimatedDays?: number;
      warrantyMonths?: number;
      scopeNotes: string;
    }
  ) {
    if (!actor.authenticated) {
      throw new MaintenanceAuthorizationError("Sign in required.", "UNAUTHENTICATED", 401);
    }
    const req = state.maintenanceRequests.find((r) => r.id === requestId || r.ticketCode === requestId);
    if (!req) {
      throw new MaintenanceValidationError("Maintenance request not found.", "REQUEST_NOT_FOUND", 404);
    }
    const labor = Math.max(0, Number(input.laborLkr) || 0);
    const materials = Math.max(0, Number(input.materialsLkr) || 0);
    const platformFee = Math.max(0, Number(input.disclosedPlatformFeeLkr) || 0);
    const totalLkr = labor + materials + platformFee;
    const quote: MaintenanceQuote = {
      id: uid("mq"),
      quoteCode: `MQ-2026-${400 + state.quotes.length + 1}`,
      requestId: req.id,
      partnerId: input.partnerId,
      partnerName: input.partnerName,
      laborLkr: labor,
      materialsLkr: materials,
      disclosedPlatformFeeLkr: platformFee,
      totalLkr,
      estimatedDays: Math.max(1, Number(input.estimatedDays) || 2),
      warrantyMonths: Math.max(0, Number(input.warrantyMonths) || 6),
      scopeNotes: input.scopeNotes.trim(),
      status: "SUBMITTED",
      createdAt: nowIso(),
    };
    state.quotes.unshift(quote);
    req.status = "QUOTE_SUBMITTED";
    req.estimatedCostLkr = totalLkr;
    req.updatedAt = nowIso();
    return { request: req, quote };
  },

  approveMaintenanceQuote(actor: MaintenanceActorContext, quoteId: string) {
    if (!actor.authenticated) {
      throw new MaintenanceAuthorizationError("Sign in required.", "UNAUTHENTICATED", 401);
    }
    const quote = state.quotes.find((q) => q.id === quoteId || q.quoteCode === quoteId);
    if (!quote) {
      throw new MaintenanceValidationError("Maintenance quote not found.", "QUOTE_NOT_FOUND", 404);
    }
    const req = state.maintenanceRequests.find((r) => r.id === quote.requestId)!;
    if (!actor.isAdmin && req.reportedByEmail.toLowerCase() !== actor.email.toLowerCase()) {
      throw new MaintenanceAuthorizationError("Only the reporting owner/resident or admin can approve this quote.");
    }
    const now = nowIso();
    quote.status = "APPROVED";
    quote.approvedByEmail = actor.email;
    quote.approvedAt = now;
    req.approvedQuoteId = quote.id;
    req.estimatedCostLkr = quote.totalLkr;
    req.status = "IN_PROGRESS";
    req.updatedAt = now;
    return { request: req, quote };
  },

  updateRequestStatus(
    actor: MaintenanceActorContext,
    requestId: string,
    input: { status: MaintenanceRequestStatus; escalationReason?: string; actualCostLkr?: number }
  ) {
    if (!actor.authenticated) {
      throw new MaintenanceAuthorizationError("Sign in required.", "UNAUTHENTICATED", 401);
    }
    const req = state.maintenanceRequests.find((r) => r.id === requestId || r.ticketCode === requestId);
    if (!req) {
      throw new MaintenanceValidationError("Maintenance request not found.", "REQUEST_NOT_FOUND", 404);
    }
    if (input.status === "COMPLETED" && state.adminConfig.requireCustomerConfirmationBeforeClose && !req.customerConfirmed) {
      throw new MaintenanceValidationError(
        "Customer confirmation is required before closing maintenance ticket.",
        "CONFIRMATION_REQUIRED"
      );
    }
    req.status = input.status;
    if (input.status === "ESCALATED") {
      req.escalated = true;
      req.escalationReason = input.escalationReason || "Escalated due to SLA response threshold";
    }
    if (input.actualCostLkr !== undefined) {
      req.actualCostLkr = Math.max(0, Number(input.actualCostLkr) || 0);
    }
    req.updatedAt = nowIso();
    return req;
  },

  async confirmMaintenanceCompletion(
    actor: MaintenanceActorContext,
    requestId: string,
    input: { rating?: number; feedbackNote?: string; actualCostLkr?: number; assetId?: string }
  ) {
    if (!actor.authenticated) {
      throw new MaintenanceAuthorizationError("Sign in required.", "UNAUTHENTICATED", 401);
    }
    const req = state.maintenanceRequests.find((r) => r.id === requestId || r.ticketCode === requestId);
    if (!req) {
      throw new MaintenanceValidationError("Maintenance request not found.", "REQUEST_NOT_FOUND", 404);
    }
    if (!actor.isAdmin && req.reportedByEmail.toLowerCase() !== actor.email.toLowerCase()) {
      throw new MaintenanceAuthorizationError("Only the reporting customer or admin can confirm completion.");
    }
    const now = nowIso();
    req.customerConfirmed = true;
    req.status = "COMPLETED";
    req.completedAt = now;
    req.actualCostLkr =
      input.actualCostLkr !== undefined ? Number(input.actualCostLkr) : req.estimatedCostLkr;
    if (input.rating) {
      req.customerFeedbackRating = Math.max(1, Math.min(5, Math.round(input.rating)));
    }
    if (input.feedbackNote) {
      req.customerFeedbackNote = input.feedbackNote.trim();
    }
    req.updatedAt = now;

    if (state.adminConfig.autoSyncCompletedToPassport) {
      const synced = await appendDigitalPropertyPassportRecord({
        propertyId: req.propertyId,
        propertyTitle: req.propertyTitle,
        ownerName: req.reportedByName,
        ownerEmail: req.reportedByEmail,
        record: buildPassportLifecycleRecord({
          recordType: req.serviceType === "RENOVATION" ? "RENOVATION" : "MAINTENANCE",
          title: `${req.ticketCode}: ${req.title}`,
          date: now,
          provider: req.assignedPartnerName || "Affari Maintenance Network",
          amountLkr: req.actualCostLkr,
          notes:
            req.customerFeedbackNote ||
            `${req.serviceType} completed and customer-confirmed (${req.locationInProperty}).`,
        }),
      });
      req.passportSyncedRecordId = synced.record.id;
    }

    if (input.assetId) {
      const asset = state.assets.find((a) => a.id === input.assetId || a.assetCode === input.assetId);
      if (asset) {
        asset.lastServicedAt = now.slice(0, 10);
        asset.conditionStatus = "OPTIMAL";
        state.assetServiceHistory.unshift({
          id: uid("ash"),
          assetId: asset.id,
          requestId: Number(req.id.replace(/\D/g, "")) || undefined,
          serviceDate: now.slice(0, 10),
          serviceType: req.serviceType,
          performedBy: req.assignedPartnerName || "Affari Maintenance Network",
          summary: req.title,
          costLkr: req.actualCostLkr,
          passportSyncedRecordId: req.passportSyncedRecordId,
          createdAt: now,
        });
      }
    }

    return req;
  },

  listSchedules(propertyId?: string) {
    return state.schedules.filter((s) => !propertyId || s.propertyId === propertyId);
  },

  createSchedule(
    actor: MaintenanceActorContext,
    input: {
      propertyId: string;
      propertyTitle: string;
      assetId?: string;
      serviceType: MaintenanceServiceType;
      title: string;
      frequency: MaintenanceScheduleFrequency;
      assignedPartnerId?: string;
      assignedPartnerName?: string;
      nextDueDate: string;
      estimatedCostLkr?: number;
    }
  ) {
    if (!actor.authenticated) {
      throw new MaintenanceAuthorizationError("Sign in required.", "UNAUTHENTICATED", 401);
    }
    const schedule: MaintenanceSchedule = {
      id: uid("msch"),
      scheduleCode: `PM-2026-${100 + state.schedules.length + 1}`,
      propertyId: input.propertyId.trim(),
      propertyTitle: (input.propertyTitle || input.propertyId).trim(),
      assetId: input.assetId,
      serviceType: input.serviceType,
      title: input.title.trim(),
      frequency: input.frequency,
      assignedPartnerId: input.assignedPartnerId,
      assignedPartnerName: input.assignedPartnerName,
      nextDueDate: input.nextDueDate,
      estimatedCostLkr: Math.max(0, Number(input.estimatedCostLkr) || 0),
      autoGenerateTicket: true,
      active: true,
      createdAt: nowIso(),
    };
    state.schedules.unshift(schedule);
    return schedule;
  },

  executeScheduledMaintenance(actor: MaintenanceActorContext, scheduleId: string) {
    if (!actor.authenticated) {
      throw new MaintenanceAuthorizationError("Sign in required.", "UNAUTHENTICATED", 401);
    }
    const sched = state.schedules.find((s) => s.id === scheduleId || s.scheduleCode === scheduleId);
    if (!sched) {
      throw new MaintenanceValidationError("Maintenance schedule not found.", "SCHEDULE_NOT_FOUND", 404);
    }
    const now = nowIso();
    const { responseDueAt, resolutionDueAt } = computeSlaDeadlines("MEDIUM", now, state.priorityRules);
    const ticket: MaintenanceRequest = {
      id: uid("mreq"),
      ticketCode: `MNT-2026-${400 + state.maintenanceRequests.length + 1}`,
      propertyId: sched.propertyId,
      propertyTitle: sched.propertyTitle,
      reportedByUserId: actor.userId,
      reportedByName: actor.name,
      reportedByEmail: actor.email.toLowerCase(),
      serviceType: sched.serviceType,
      priorityCode: "MEDIUM",
      title: `[Scheduled ${sched.scheduleCode}] ${sched.title}`,
      description: `Auto-generated from preventive plan ${sched.scheduleCode} (${sched.frequency}).`,
      locationInProperty: sched.assetId ? `Asset ${sched.assetId}` : "Property-wide",
      photoUrls: [],
      videoUrls: [],
      status: sched.assignedPartnerId ? "PARTNER_ASSIGNED" : "REPORTED",
      responseDueAt,
      resolutionDueAt,
      escalated: false,
      assignedPartnerId: sched.assignedPartnerId,
      assignedPartnerName: sched.assignedPartnerName,
      estimatedCostLkr: sched.estimatedCostLkr,
      actualCostLkr: 0,
      customerConfirmed: false,
      createdAt: now,
      updatedAt: now,
    };
    state.maintenanceRequests.unshift(ticket);
    sched.lastExecutedAt = now.slice(0, 10);
    sched.nextDueDate = computeNextScheduledDate(sched.nextDueDate, sched.frequency);
    return { schedule: sched, generatedRequest: ticket };
  },

  listAssets(propertyId?: string) {
    return state.assets
      .filter((a) => !propertyId || a.propertyId === propertyId)
      .map((a) => ({
        ...a,
        serviceHistory: state.assetServiceHistory.filter((h) => h.assetId === a.id),
      }));
  },

  createAsset(
    actor: MaintenanceActorContext,
    input: {
      propertyId: string;
      propertyTitle: string;
      name: string;
      category: string;
      manufacturer?: string;
      modelNumber?: string;
      serialNumber?: string;
      installedDate?: string;
      warrantyExpiresAt?: string;
      notes?: string;
    }
  ) {
    if (!actor.authenticated) {
      throw new MaintenanceAuthorizationError("Sign in required.", "UNAUTHENTICATED", 401);
    }
    const asset: MaintenanceAsset = {
      id: uid("ast"),
      assetCode: `AST-${Date.now().toString().slice(-5)}`,
      propertyId: input.propertyId.trim(),
      propertyTitle: (input.propertyTitle || input.propertyId).trim(),
      name: input.name.trim(),
      category: input.category.trim(),
      manufacturer: (input.manufacturer || "").trim(),
      modelNumber: (input.modelNumber || "").trim(),
      serialNumber: (input.serialNumber || "").trim(),
      installedDate: input.installedDate || nowIso().slice(0, 10),
      warrantyExpiresAt: input.warrantyExpiresAt,
      conditionStatus: "OPTIMAL",
      notes: (input.notes || "").trim(),
      createdAt: nowIso(),
    };
    state.assets.unshift(asset);
    return asset;
  },

  async logAssetService(
    actor: MaintenanceActorContext,
    assetId: string,
    input: {
      serviceType: MaintenanceServiceType;
      performedBy: string;
      summary: string;
      costLkr: number;
      nextRecommendedDate?: string;
    }
  ) {
    if (!actor.authenticated) {
      throw new MaintenanceAuthorizationError("Sign in required.", "UNAUTHENTICATED", 401);
    }
    const asset = state.assets.find((a) => a.id === assetId || a.assetCode === assetId);
    if (!asset) {
      throw new MaintenanceValidationError("Property asset not found.", "ASSET_NOT_FOUND", 404);
    }
    const now = nowIso();
    let passportRecordId: string | undefined;
    if (state.adminConfig.autoSyncCompletedToPassport) {
      const synced = await appendDigitalPropertyPassportRecord({
        propertyId: asset.propertyId,
        propertyTitle: asset.propertyTitle,
        record: buildPassportLifecycleRecord({
          recordType: "MAINTENANCE",
          title: `Asset Service (${asset.assetCode}): ${asset.name}`,
          date: now,
          expiryDate: input.nextRecommendedDate,
          provider: input.performedBy,
          amountLkr: Number(input.costLkr) || 0,
          notes: input.summary,
        }),
      });
      passportRecordId = synced.record.id;
    }

    const entry: AssetServiceHistoryEntry = {
      id: uid("ash"),
      assetId: asset.id,
      serviceDate: now.slice(0, 10),
      serviceType: input.serviceType,
      performedBy: input.performedBy.trim(),
      summary: input.summary.trim(),
      costLkr: Math.max(0, Number(input.costLkr) || 0),
      nextRecommendedDate: input.nextRecommendedDate,
      passportSyncedRecordId: passportRecordId,
      createdAt: now,
    };
    state.assetServiceHistory.unshift(entry);
    asset.lastServicedAt = now.slice(0, 10);
    asset.conditionStatus = "OPTIMAL";
    return { asset, historyEntry: entry };
  },

  listRenovations(actor: MaintenanceActorContext, propertyId?: string) {
    return state.renovations
      .filter((r) => {
        if (propertyId && r.propertyId !== propertyId) return false;
        if (!actor.authenticated) return false;
        if (actor.isAdmin) return true;
        return r.ownerEmail.toLowerCase() === actor.email.toLowerCase();
      })
      .map((r) => ({
        ...r,
        financialSummary: summarizeRenovationFinancials(r.approvedBudgetLkr, r.milestones, r.expenses),
      }));
  },

  createRenovationProject(
    actor: MaintenanceActorContext,
    input: {
      propertyId: string;
      propertyTitle: string;
      title: string;
      scopeSummary: string;
      approvedBudgetLkr: number;
      leadPartnerId?: string;
      leadPartnerName?: string;
      startDate?: string;
      targetCompletionDate: string;
      milestones?: Array<{ title: string; targetDate: string; budgetAllocationLkr: number }>;
    }
  ) {
    if (!actor.authenticated) {
      throw new MaintenanceAuthorizationError("Sign in required.", "UNAUTHENTICATED", 401);
    }
    const id = uid("ren");
    const now = nowIso();
    const milestones: RenovationMilestone[] = (input.milestones || []).map((m, idx) => ({
      id: uid("rmil"),
      projectId: id,
      sequence: idx + 1,
      title: m.title.trim(),
      targetDate: m.targetDate,
      budgetAllocationLkr: Math.max(0, Number(m.budgetAllocationLkr) || 0),
      status: "PENDING",
    }));
    const project: RenovationProject = {
      id,
      projectCode: `REN-2026-${200 + state.renovations.length + 1}`,
      propertyId: input.propertyId.trim(),
      propertyTitle: (input.propertyTitle || input.propertyId).trim(),
      ownerName: actor.name,
      ownerEmail: actor.email.toLowerCase(),
      leadPartnerId: input.leadPartnerId,
      leadPartnerName: input.leadPartnerName,
      title: input.title.trim(),
      scopeSummary: input.scopeSummary.trim(),
      approvedBudgetLkr: Math.max(0, Number(input.approvedBudgetLkr) || 0),
      spentTotalLkr: 0,
      startDate: input.startDate || now.slice(0, 10),
      targetCompletionDate: input.targetCompletionDate,
      status: "PLANNING",
      milestones,
      expenses: [],
      createdAt: now,
      updatedAt: now,
    };
    state.renovations.unshift(project);
    return project;
  },

  addRenovationExpense(
    actor: MaintenanceActorContext,
    projectId: string,
    input: {
      milestoneId?: string;
      category: "MATERIALS" | "LABOR" | "PERMITS" | "DESIGN" | "FIXTURES";
      vendorName: string;
      description: string;
      amountLkr: number;
      incurredDate?: string;
      receiptUrl?: string;
    }
  ) {
    if (!actor.authenticated) {
      throw new MaintenanceAuthorizationError("Sign in required.", "UNAUTHENTICATED", 401);
    }
    const project = state.renovations.find((r) => r.id === projectId || r.projectCode === projectId);
    if (!project) {
      throw new MaintenanceValidationError("Renovation project not found.", "RENOVATION_NOT_FOUND", 404);
    }
    if (!actor.isAdmin && project.ownerEmail.toLowerCase() !== actor.email.toLowerCase()) {
      throw new MaintenanceAuthorizationError("Only project owner or admin can record expenses.");
    }
    const expense: RenovationExpense = {
      id: uid("rexp"),
      projectId: project.id,
      milestoneId: input.milestoneId,
      category: input.category,
      vendorName: input.vendorName.trim(),
      description: input.description.trim(),
      amountLkr: Math.max(0, Number(input.amountLkr) || 0),
      incurredDate: input.incurredDate || nowIso().slice(0, 10),
      receiptUrl: input.receiptUrl,
      approved: true,
    };
    project.expenses.push(expense);
    project.spentTotalLkr = project.expenses.reduce((sum, e) => sum + e.amountLkr, 0);
    if (project.status === "PLANNING") project.status = "IN_PROGRESS";
    project.updatedAt = nowIso();
    return {
      project,
      expense,
      financialSummary: summarizeRenovationFinancials(
        project.approvedBudgetLkr,
        project.milestones,
        project.expenses
      ),
    };
  },

  async updateRenovationStatusAndMilestone(
    actor: MaintenanceActorContext,
    projectId: string,
    input: { status?: RenovationStatus; milestoneId?: string; milestoneStatus?: "PENDING" | "IN_PROGRESS" | "COMPLETED" | "VERIFIED" }
  ) {
    if (!actor.authenticated) {
      throw new MaintenanceAuthorizationError("Sign in required.", "UNAUTHENTICATED", 401);
    }
    const project = state.renovations.find((r) => r.id === projectId || r.projectCode === projectId);
    if (!project) {
      throw new MaintenanceValidationError("Renovation project not found.", "RENOVATION_NOT_FOUND", 404);
    }
    if (!actor.isAdmin && project.ownerEmail.toLowerCase() !== actor.email.toLowerCase()) {
      throw new MaintenanceAuthorizationError("Access denied.");
    }
    const now = nowIso();
    if (input.milestoneId && input.milestoneStatus) {
      const m = project.milestones.find((x) => x.id === input.milestoneId);
      if (!m) {
        throw new MaintenanceValidationError("Milestone not found.", "MILESTONE_NOT_FOUND", 404);
      }
      m.status = input.milestoneStatus;
      if (input.milestoneStatus === "COMPLETED" || input.milestoneStatus === "VERIFIED") {
        m.completedAt = now;
      }
    }
    if (input.status) {
      project.status = input.status;
      if (input.status === "COMPLETED") {
        project.actualCompletionDate = now.slice(0, 10);
        if (state.adminConfig.autoSyncCompletedToPassport) {
          const synced = await appendDigitalPropertyPassportRecord({
            propertyId: project.propertyId,
            propertyTitle: project.propertyTitle,
            ownerName: project.ownerName,
            ownerEmail: project.ownerEmail,
            record: buildPassportLifecycleRecord({
              recordType: "RENOVATION",
              title: `${project.projectCode}: ${project.title}`,
              date: now,
              provider: project.leadPartnerName || "Affari Renovation Partner",
              amountLkr: project.spentTotalLkr,
              notes: `${project.scopeSummary} (Total spent LKR ${project.spentTotalLkr} vs budget LKR ${project.approvedBudgetLkr}).`,
            }),
          });
          project.passportSyncedRecordId = synced.record.id;
        }
      }
    }
    project.updatedAt = now;
    return project;
  },

  listWarranties(propertyId?: string) {
    const warranties = state.warranties.filter((w) => !propertyId || w.propertyId === propertyId);
    const claims = state.warrantyClaims.filter((c) => !propertyId || c.propertyId === propertyId);
    return { warranties, claims };
  },

  createWarranty(
    actor: MaintenanceActorContext,
    input: {
      propertyId: string;
      propertyTitle: string;
      assetId?: string;
      title: string;
      providerName: string;
      coverageScope: string;
      startDate: string;
      expiryDate: string;
      maxCoverageLkr: number;
    }
  ) {
    if (!actor.authenticated) {
      throw new MaintenanceAuthorizationError("Sign in required.", "UNAUTHENTICATED", 401);
    }
    const w: PropertyWarranty = {
      id: uid("war"),
      warrantyCode: `WAR-2026-${String(state.warranties.length + 1).padStart(2, "0")}`,
      propertyId: input.propertyId.trim(),
      propertyTitle: (input.propertyTitle || input.propertyId).trim(),
      assetId: input.assetId,
      title: input.title.trim(),
      providerName: input.providerName.trim(),
      coverageScope: input.coverageScope.trim(),
      startDate: input.startDate,
      expiryDate: input.expiryDate,
      maxCoverageLkr: Math.max(0, Number(input.maxCoverageLkr) || 0),
      status: "ACTIVE",
      createdAt: nowIso(),
    };
    state.warranties.unshift(w);
    return w;
  },

  submitWarrantyClaim(
    actor: MaintenanceActorContext,
    input: {
      warrantyId: string;
      incidentDate: string;
      issueDescription: string;
      evidenceUrls?: string[];
      claimAmountLkr: number;
    }
  ) {
    if (!actor.authenticated) {
      throw new MaintenanceAuthorizationError("Sign in required.", "UNAUTHENTICATED", 401);
    }
    const warranty = state.warranties.find(
      (w) => w.id === input.warrantyId || w.warrantyCode === input.warrantyId
    );
    if (!warranty) {
      throw new MaintenanceValidationError("Property warranty not found.", "WARRANTY_NOT_FOUND", 404);
    }
    const check = isWarrantyActiveForClaim(warranty, input.incidentDate);
    if (!check.eligible) {
      throw new MaintenanceValidationError(check.reason, "WARRANTY_INELIGIBLE");
    }
    const evCheck = validateMediaAttachments(input.evidenceUrls || [], []);
    if (!evCheck.ok) {
      throw new MaintenanceValidationError(evCheck.message, "INVALID_EVIDENCE_URL");
    }

    const now = nowIso();
    const claim: WarrantyClaim = {
      id: uid("wclm"),
      claimCode: `CLM-2026-${100 + state.warrantyClaims.length + 1}`,
      warrantyId: warranty.id,
      propertyId: warranty.propertyId,
      claimantName: actor.name,
      claimantEmail: actor.email.toLowerCase(),
      incidentDate: input.incidentDate,
      issueDescription: input.issueDescription.trim(),
      evidenceUrls: input.evidenceUrls || [],
      claimAmountLkr: Math.max(0, Number(input.claimAmountLkr) || 0),
      approvedSettlementLkr: 0,
      status: "SUBMITTED",
      resolutionNotes: "",
      createdAt: now,
      updatedAt: now,
    };
    state.warrantyClaims.unshift(claim);
    return claim;
  },

  async processWarrantyClaim(
    actor: MaintenanceActorContext,
    claimId: string,
    input: { status: WarrantyClaimStatus; approvedSettlementLkr?: number; resolutionNotes: string }
  ) {
    if (!actor.isAdmin && !actor.approvedRoles.includes("customer_service_officer")) {
      throw new MaintenanceAuthorizationError("Staff or administrator privileges required to process warranty claims.");
    }
    const claim = state.warrantyClaims.find((c) => c.id === claimId || c.claimCode === claimId);
    if (!claim) {
      throw new MaintenanceValidationError("Warranty claim not found.", "CLAIM_NOT_FOUND", 404);
    }
    const warranty = state.warranties.find((w) => w.id === claim.warrantyId)!;
    const now = nowIso();
    claim.status = input.status;
    if (input.approvedSettlementLkr !== undefined) {
      claim.approvedSettlementLkr = Math.min(
        warranty.maxCoverageLkr,
        Math.max(0, Number(input.approvedSettlementLkr) || 0)
      );
    }
    claim.resolutionNotes = input.resolutionNotes.trim();
    claim.updatedAt = now;

    if (
      state.adminConfig.autoSyncCompletedToPassport &&
      (input.status === "APPROVED" || input.status === "REPAIRED" || input.status === "CLOSED")
    ) {
      const synced = await appendDigitalPropertyPassportRecord({
        propertyId: warranty.propertyId,
        propertyTitle: warranty.propertyTitle,
        ownerName: claim.claimantName,
        ownerEmail: claim.claimantEmail,
        record: buildPassportLifecycleRecord({
          recordType: "WARRANTY",
          title: `Warranty Claim ${claim.claimCode}: ${warranty.title}`,
          date: now,
          expiryDate: warranty.expiryDate,
          provider: warranty.providerName,
          amountLkr: claim.approvedSettlementLkr || claim.claimAmountLkr,
          notes: `${input.status}: ${claim.resolutionNotes}`,
        }),
      });
      claim.passportSyncedRecordId = synced.record.id;
    }

    return claim;
  },

  listAfterSalesCases(actor: MaintenanceActorContext, propertyId?: string) {
    return state.afterSalesCases.filter((c) => {
      if (propertyId && c.propertyId !== propertyId) return false;
      if (!actor.authenticated) return false;
      if (actor.isAdmin) return true;
      return c.customerEmail.toLowerCase() === actor.email.toLowerCase();
    });
  },

  createAfterSalesCase(
    actor: MaintenanceActorContext,
    input: {
      propertyId: string;
      propertyTitle: string;
      transactionId?: string;
      caseType: MaintenanceServiceType;
      subject: string;
      description: string;
    }
  ) {
    if (!actor.authenticated) {
      throw new MaintenanceAuthorizationError("Sign in required.", "UNAUTHENTICATED", 401);
    }
    const now = nowIso();
    const record: AfterSalesCase = {
      id: uid("asc"),
      caseCode: `AS-2026-${100 + state.afterSalesCases.length + 1}`,
      propertyId: input.propertyId.trim(),
      propertyTitle: (input.propertyTitle || input.propertyId).trim(),
      transactionId: input.transactionId,
      customerName: actor.name,
      customerEmail: actor.email.toLowerCase(),
      caseType: input.caseType,
      subject: input.subject.trim(),
      description: input.description.trim(),
      status: "OPEN",
      assignedCoordinator: "Customer Care Desk",
      createdAt: now,
      updatedAt: now,
    };
    state.afterSalesCases.unshift(record);
    return record;
  },

  updateAfterSalesCase(
    actor: MaintenanceActorContext,
    caseId: string,
    input: { status: AfterSalesCaseStatus; resolutionSummary?: string; satisfactionRating?: number }
  ) {
    if (!actor.authenticated) {
      throw new MaintenanceAuthorizationError("Sign in required.", "UNAUTHENTICATED", 401);
    }
    const record = state.afterSalesCases.find((c) => c.id === caseId || c.caseCode === caseId);
    if (!record) {
      throw new MaintenanceValidationError("After-sales case not found.", "CASE_NOT_FOUND", 404);
    }
    if (
      !actor.isAdmin &&
      record.customerEmail.toLowerCase() !== actor.email.toLowerCase()
    ) {
      throw new MaintenanceAuthorizationError("Access denied.");
    }
    record.status = input.status;
    if (input.resolutionSummary) record.resolutionSummary = input.resolutionSummary.trim();
    if (input.satisfactionRating) {
      record.satisfactionRating = Math.max(1, Math.min(5, Math.round(input.satisfactionRating)));
    }
    record.updatedAt = nowIso();
    return record;
  },

  getAdminConfig() {
    return { ...state.adminConfig };
  },

  updateAdminConfig(actor: MaintenanceActorContext, patch: Partial<MaintenanceLifecycleAdminConfig>) {
    if (!actor.isAdmin) {
      throw new MaintenanceAuthorizationError("Administrator privileges required.");
    }
    state.adminConfig = {
      ...state.adminConfig,
      ...patch,
      updatedAt: nowIso(),
      updatedByEmail: actor.email,
    };
    return state.adminConfig;
  },
};
