import {
  DEFAULT_PARTNER_CATEGORIES,
  PARTNER_MARKETPLACE_TRANSPARENCY_NOTICE,
  assertTransparentAndConflictFreeQuotation,
  calculateCommissionBreakdown,
  compareQuotationsSideBySide,
  type CredentialStatus,
  type MilestoneStatus,
  type PartnerCategory,
  type PartnerCategoryCode,
  type PartnerCommission,
  type PartnerCredential,
  type PartnerMarketplaceAdminConfig,
  type PartnerOnboardingStatus,
  type PartnerProfile,
  type PartnerReview,
  type PartnerService,
  type PartnerServiceArea,
  type PartnerSettlement,
  type QuotationVersion,
  type ServiceDisputeRecord,
  type ServiceOrder,
  type ServicePackage,
  type ServiceQuotation,
  type ServiceRequest,
  type ServiceRequestItem,
} from "../../shared/partnerMarketplaceDomain.ts";
import { appendDigitalPropertyPassportRecord } from "./affariStore.ts";
import { buildPassportLifecycleRecord } from "../../shared/maintenanceLifecycleDomain.ts";

export class PartnerValidationError extends Error {
  statusCode: number;
  code: string;
  constructor(message: string, code = "PARTNER_VALIDATION_ERROR", statusCode = 400) {
    super(message);
    this.name = "PartnerValidationError";
    this.code = code;
    this.statusCode = statusCode;
  }
}

export class PartnerAuthorizationError extends Error {
  statusCode: number;
  code: string;
  constructor(message: string, code = "PARTNER_AUTHORIZATION_ERROR", statusCode = 403) {
    super(message);
    this.name = "PartnerAuthorizationError";
    this.code = code;
    this.statusCode = statusCode;
  }
}

export interface PartnerActorContext {
  authenticated: boolean;
  userId: number | null;
  email: string;
  name: string;
  approvedRoles: string[];
  isAdmin: boolean;
}

const PARTNER_ROLES = new Set([
  "architect",
  "engineer",
  "surveyor",
  "valuer",
  "contractor",
  "admin",
  "super_admin",
  "staff",
  "customer_service_officer",
]);

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function nowIso(): string {
  return new Date().toISOString();
}

function buildSeedState() {
  const categories: PartnerCategory[] = DEFAULT_PARTNER_CATEGORIES.map((c) => ({ ...c }));

  const partners: PartnerProfile[] = [
    {
      id: "pt-arch-01",
      partnerCode: "AB-PT-101",
      businessName: "Perera & Associates Chartered Architects",
      contactName: "Archt. Nuwan Perera",
      email: "nuwan@pereraarchitects.lk",
      phone: "+94 77 210 4401",
      categoryCode: "ARCHITECT",
      registrationNumber: "SLIA-A-1184",
      yearsExperience: 14,
      bio: "Tropical modern residential design, UDA approvals, and thermal glazing specifications.",
      status: "VERIFIED",
      verifiedAt: "2026-09-10T08:00:00Z",
      verifiedByEmail: "compliance@affari.lk",
      averageRating: 4.9,
      completedOrdersCount: 28,
      onTimeRatePct: 96,
      qualityScore: 95,
      disclosedDefaultCommissionPct: 6,
      isPreferredPartner: true,
      createdAt: "2026-09-01T08:00:00Z",
      updatedAt: "2026-11-12T08:00:00Z",
    },
    {
      id: "pt-eng-01",
      partnerCode: "AB-PT-102",
      businessName: "Lanka Structural & MEP Diagnostics",
      contactName: "Eng. Harsha Wijesinghe",
      email: "harsha@lankastructural.lk",
      phone: "+94 77 315 8820",
      categoryCode: "ENGINEER",
      registrationNumber: "IESL-CE-4821",
      yearsExperience: 12,
      bio: "Pre-purchase structural audits, slab load certification, and solar/MEP diagnostics.",
      status: "VERIFIED",
      verifiedAt: "2026-09-12T08:00:00Z",
      verifiedByEmail: "compliance@affari.lk",
      averageRating: 4.8,
      completedOrdersCount: 34,
      onTimeRatePct: 94,
      qualityScore: 93,
      disclosedDefaultCommissionPct: 6,
      isPreferredPartner: true,
      createdAt: "2026-09-02T08:00:00Z",
      updatedAt: "2026-11-12T08:00:00Z",
    },
    {
      id: "pt-cont-01",
      partnerCode: "AB-PT-103",
      businessName: "Colombo Precision Builders & Renovations",
      contactName: "Dinesh Senanayake",
      email: "dinesh@colomboprecision.lk",
      phone: "+94 77 509 7711",
      categoryCode: "CONTRACTOR",
      registrationNumber: "CIDA-C3-902",
      yearsExperience: 16,
      bio: "CIDA C3 building contractor specializing in waterproofing, kitchen remodels, and glazing retrofits.",
      status: "VERIFIED",
      verifiedAt: "2026-09-14T08:00:00Z",
      verifiedByEmail: "compliance@affari.lk",
      averageRating: 4.7,
      completedOrdersCount: 41,
      onTimeRatePct: 91,
      qualityScore: 90,
      disclosedDefaultCommissionPct: 7,
      isPreferredPartner: true,
      createdAt: "2026-09-04T08:00:00Z",
      updatedAt: "2026-11-12T08:00:00Z",
    },
    {
      id: "pt-surv-01",
      partnerCode: "AB-PT-104",
      businessName: "Ceylon Cadastral Surveyors",
      contactName: "K. Jayasuriya",
      email: "survey@ceyloncadastral.lk",
      phone: "+94 71 804 3319",
      categoryCode: "SURVEYOR",
      registrationNumber: "LSC-772",
      yearsExperience: 19,
      bio: "GPS-verified boundary surveys, condominium plan checks, and street line certificates.",
      status: "VERIFIED",
      verifiedAt: "2026-09-15T08:00:00Z",
      verifiedByEmail: "compliance@affari.lk",
      averageRating: 4.9,
      completedOrdersCount: 52,
      onTimeRatePct: 98,
      qualityScore: 96,
      disclosedDefaultCommissionPct: 5,
      isPreferredPartner: true,
      createdAt: "2026-09-05T08:00:00Z",
      updatedAt: "2026-11-12T08:00:00Z",
    },
    {
      id: "pt-clean-01",
      partnerCode: "AB-PT-105",
      businessName: "Serendib Hygiene & Handover Care",
      contactName: "Malini Rodrigo",
      email: "ops@serendibcare.lk",
      phone: "+94 76 442 9010",
      categoryCode: "CLEANING_COMPANY",
      registrationNumber: "BR-PV-88412",
      yearsExperience: 8,
      bio: "Post-renovation deep clean, facade glass restoration & move-in sanitization teams.",
      status: "VERIFIED",
      verifiedAt: "2026-09-20T08:00:00Z",
      verifiedByEmail: "compliance@affari.lk",
      averageRating: 4.6,
      completedOrdersCount: 64,
      onTimeRatePct: 95,
      qualityScore: 89,
      disclosedDefaultCommissionPct: 10,
      isPreferredPartner: false,
      createdAt: "2026-09-06T08:00:00Z",
      updatedAt: "2026-11-12T08:00:00Z",
    },
  ];

  const credentials: PartnerCredential[] = [
    {
      id: "cred-101",
      partnerId: "pt-arch-01",
      credentialType: "SLIA Practising Certificate 2026",
      licenseNumber: "SLIA-A-1184",
      issuingAuthority: "Sri Lanka Institute of Architects",
      issuedAt: "2026-01-10",
      expiresAt: "2026-12-31",
      documentUrl: "/assets/documents/slia-sample-license.pdf",
      status: "VERIFIED",
      verifiedByEmail: "compliance@affari.lk",
      verifiedAt: "2026-09-10T08:00:00Z",
      notes: "Verified against SLIA member directory.",
    },
    {
      id: "cred-102",
      partnerId: "pt-eng-01",
      credentialType: "IESL Chartered Structural Engineer",
      licenseNumber: "IESL-CE-4821",
      issuingAuthority: "Institution of Engineers Sri Lanka",
      issuedAt: "2026-01-15",
      expiresAt: "2026-12-31",
      documentUrl: "/assets/documents/iesl-sample-license.pdf",
      status: "VERIFIED",
      verifiedByEmail: "compliance@affari.lk",
      verifiedAt: "2026-09-12T08:00:00Z",
      notes: "Valid practising certificate confirmed.",
    },
    {
      id: "cred-103",
      partnerId: "pt-cont-01",
      credentialType: "CIDA Grade C3 Building Registration",
      licenseNumber: "CIDA-C3-902",
      issuingAuthority: "Construction Industry Development Authority",
      issuedAt: "2026-02-01",
      expiresAt: "2027-02-01",
      documentUrl: "/assets/documents/cida-sample-cert.pdf",
      status: "VERIFIED",
      verifiedByEmail: "compliance@affari.lk",
      verifiedAt: "2026-09-14T08:00:00Z",
      notes: "Active CIDA contractor registration.",
    },
    {
      id: "cred-104",
      partnerId: "pt-surv-01",
      credentialType: "Annual Practising Surveyor License",
      licenseNumber: "LSC-772",
      issuingAuthority: "Land Survey Council of Sri Lanka",
      issuedAt: "2026-01-05",
      expiresAt: "2026-12-31",
      documentUrl: "/assets/documents/lsc-sample-cert.pdf",
      status: "VERIFIED",
      verifiedByEmail: "compliance@affari.lk",
      verifiedAt: "2026-09-15T08:00:00Z",
      notes: "Active practicing license.",
    },
  ];

  const serviceAreas: PartnerServiceArea[] = [
    {
      id: "area-1",
      partnerId: "pt-arch-01",
      district: "Colombo",
      cities: ["Colombo 03", "Colombo 05", "Colombo 07", "Nawala", "Pelawatte"],
      travelSurchargeLkr: 0,
      emergencyAvailable: false,
    },
    {
      id: "area-2",
      partnerId: "pt-eng-01",
      district: "Colombo",
      cities: ["Colombo", "Dehiwala", "Battaramulla", "Nugegoda"],
      travelSurchargeLkr: 0,
      emergencyAvailable: true,
    },
    {
      id: "area-3",
      partnerId: "pt-cont-01",
      district: "Colombo",
      cities: ["Colombo", "Gampaha", "Kalutara"],
      travelSurchargeLkr: 3500,
      emergencyAvailable: true,
    },
    {
      id: "area-4",
      partnerId: "pt-surv-01",
      district: "Colombo",
      cities: ["Colombo", "Galle", "Kandy"],
      travelSurchargeLkr: 4500,
      emergencyAvailable: false,
    },
    {
      id: "area-5",
      partnerId: "pt-clean-01",
      district: "Colombo",
      cities: ["Colombo 01-15", "Rajagiriya", "Mount Lavinia"],
      travelSurchargeLkr: 0,
      emergencyAvailable: true,
    },
  ];

  const services: PartnerService[] = [
    {
      id: "psvc-101",
      partnerId: "pt-eng-01",
      categoryCode: "ENGINEER",
      title: "Pre-Purchase Structural & Dampness Diagnostic Audit",
      description:
        "Comprehensive structural frame inspection, moisture thermal imaging, roof truss check & signed IESL report.",
      pricingModel: "FIXED",
      basePriceLkr: 65_000,
      unitLabel: "per residence",
      estimatedDurationDays: 4,
      warrantyMonths: 12,
      disclosedReferralFeePct: 6,
      active: true,
      createdAt: "2026-10-01T08:00:00Z",
    },
    {
      id: "psvc-102",
      partnerId: "pt-arch-01",
      categoryCode: "ARCHITECT",
      title: "Renovation Concept & UDA Submission Package",
      description:
        "Measured drawing, architectural redesign options, glazing elevation schedule & council approval drawings.",
      pricingModel: "FIXED",
      basePriceLkr: 185_000,
      unitLabel: "per project",
      estimatedDurationDays: 14,
      warrantyMonths: 12,
      disclosedReferralFeePct: 6,
      active: true,
      createdAt: "2026-10-02T08:00:00Z",
    },
    {
      id: "psvc-103",
      partnerId: "pt-cont-01",
      categoryCode: "CONTRACTOR",
      title: "Terrace Waterproofing & Thermal Envelope Retrofit",
      description:
        "Elastomeric membrane waterproofing, expansion joint sealing & 5-year leak-free workmanship guarantee.",
      pricingModel: "PER_SQFT",
      basePriceLkr: 850,
      unitLabel: "per sq ft",
      estimatedDurationDays: 7,
      warrantyMonths: 60,
      disclosedReferralFeePct: 7,
      active: true,
      createdAt: "2026-10-03T08:00:00Z",
    },
    {
      id: "psvc-104",
      partnerId: "pt-clean-01",
      categoryCode: "CLEANING_COMPANY",
      title: "Move-In Turnkey Deep Clean & Sanitization",
      description:
        "Full steam sanitization, window track & glazing polish, kitchen degreasing and HEPA dust extraction.",
      pricingModel: "FIXED",
      basePriceLkr: 38_000,
      unitLabel: "up to 3,000 sq ft",
      estimatedDurationDays: 1,
      warrantyMonths: 1,
      disclosedReferralFeePct: 10,
      active: true,
      createdAt: "2026-10-05T08:00:00Z",
    },
  ];

  const packages: ServicePackage[] = [
    {
      id: "pkg-101",
      partnerId: "pt-eng-01",
      categoryCode: "ENGINEER",
      title: "Buyer Peace-of-Mind Dual Engineering Check",
      summary: "Structural inspection + 3-phase electrical safety megger test + plumbing pressure check.",
      includedDeliverables: [
        "IESL-signed structural integrity certificate",
        "Moisture & crack mapping PDF",
        "DB board load & earthing test sheet",
      ],
      packagePriceLkr: 88_000,
      estimatedDays: 3,
      disclosedReferralFeePct: 6,
      active: true,
    },
    {
      id: "pkg-102",
      partnerId: "pt-cont-01",
      categoryCode: "CONTRACTOR",
      title: "Pre-Handover Paint, Seal & Glazing Tune-Up",
      summary: "Complete interior repaint, silicone weather-sealing, hinge alignment & defect rectification.",
      includedDeliverables: [
        "2-coat low-VOC interior finish",
        "Silicone & gasket resealing across windows",
        "Signed completion checklist",
      ],
      packagePriceLkr: 240_000,
      estimatedDays: 6,
      disclosedReferralFeePct: 7,
      active: true,
    },
  ];

  const serviceRequests: ServiceRequest[] = [
    {
      id: "sreq-801",
      requestCode: "REQ-2026-801",
      customerUserId: null,
      customerName: "Kasun Perera",
      customerEmail: "kasun.perera@example.lk",
      customerPhone: "+94 77 123 4567",
      propertyId: "pass-001",
      transactionId: "TXN-2026-101",
      categoryCode: "CONTRACTOR",
      title: "Courtyard Drainage & Rooftop Waterproofing Before Monsoon",
      description:
        "Soliciting multiple transparent quotations for rooftop elastomeric waterproofing and courtyard storm drain upgrade.",
      district: "Colombo",
      preferredStartDate: "2026-12-12",
      budgetCeilingLkr: 350_000,
      allowMultipleQuotations: true,
      targetPartnerIds: ["pt-cont-01", "pt-eng-01"],
      status: "QUOTING",
      items: [
        {
          id: "sri-1",
          requestId: "sreq-801",
          title: "Rooftop Waterproofing Membrane (620 sq ft)",
          specification: "Two-coat PU elastomeric membrane with UV topcoat",
          quantity: 620,
          unit: "sq ft",
          estimatedBudgetLkr: 260_000,
        },
        {
          id: "sri-2",
          requestId: "sreq-801",
          title: "Courtyard Sump Grating & Drain Pitch Correction",
          specification: "304 stainless grate + slope mortar screed",
          quantity: 1,
          unit: "lot",
          estimatedBudgetLkr: 65_000,
        },
      ],
      createdAt: "2026-11-18T09:00:00Z",
      updatedAt: "2026-11-19T14:00:00Z",
    },
  ];

  const q1Calc = calculateCommissionBreakdown({
    partnerServiceFeeLkr: 210_000,
    materialsAndThirdPartyLkr: 75_000,
    disclosedReferralFeePct: 7,
  });
  const q2Calc = calculateCommissionBreakdown({
    partnerServiceFeeLkr: 195_000,
    materialsAndThirdPartyLkr: 82_000,
    disclosedReferralFeePct: 6,
  });

  const quotations: ServiceQuotation[] = [
    {
      id: "qt-mp-101",
      quotationCode: "QT-MP-101",
      requestId: "sreq-801",
      partnerId: "pt-cont-01",
      partnerName: "Colombo Precision Builders & Renovations",
      currentVersion: 1,
      status: "SUBMITTED",
      ...q1Calc,
      deliveryDays: 7,
      warrantyMonths: 60,
      validUntil: "2026-12-25",
      commissionDisclosedToCustomer: true,
      conflictOfInterestDeclared: false,
      conflictDetails: "",
      conflictWaivedByCustomer: false,
      versions: [
        {
          id: "qtv-101-1",
          quotationId: "qt-mp-101",
          versionNumber: 1,
          scopeSummary: "Full PU waterproofing membrane + courtyard SS304 drain upgrade with 5-yr warranty.",
          lineItems: [
            { label: "Surface prep & PU membrane labor", quantity: 620, unitPriceLkr: 300, subtotalLkr: 186_000 },
            { label: "Drain slope screed & SS304 grate", quantity: 1, unitPriceLkr: 24_000, subtotalLkr: 24_000 },
            { label: "Imported PU chemicals & primer", quantity: 1, unitPriceLkr: 75_000, subtotalLkr: 75_000 },
          ],
          ...q1Calc,
          deliveryDays: 7,
          warrantyMonths: 60,
          validUntil: "2026-12-25",
          commissionDisclosedToCustomer: true,
          conflictOfInterestDeclared: false,
          conflictDetails: "",
          createdByEmail: "dinesh@colomboprecision.lk",
          createdAt: "2026-11-19T10:30:00Z",
        },
      ],
      createdAt: "2026-11-19T10:30:00Z",
      updatedAt: "2026-11-19T10:30:00Z",
    },
    {
      id: "qt-mp-102",
      quotationCode: "QT-MP-102",
      requestId: "sreq-801",
      partnerId: "pt-eng-01",
      partnerName: "Lanka Structural & MEP Diagnostics",
      currentVersion: 1,
      status: "SUBMITTED",
      ...q2Calc,
      deliveryDays: 5,
      warrantyMonths: 36,
      validUntil: "2026-12-28",
      commissionDisclosedToCustomer: true,
      conflictOfInterestDeclared: false,
      conflictDetails: "",
      conflictWaivedByCustomer: false,
      versions: [
        {
          id: "qtv-102-1",
          quotationId: "qt-mp-102",
          versionNumber: 1,
          scopeSummary: "Thermal leak diagnostic + engineered crystalline waterproofing + flood test sign-off.",
          lineItems: [
            { label: "Engineering supervision & labor", quantity: 1, unitPriceLkr: 195_000, subtotalLkr: 195_000 },
            { label: "Crystalline seal & flood test kits", quantity: 1, unitPriceLkr: 82_000, subtotalLkr: 82_000 },
          ],
          ...q2Calc,
          deliveryDays: 5,
          warrantyMonths: 36,
          validUntil: "2026-12-28",
          commissionDisclosedToCustomer: true,
          conflictOfInterestDeclared: false,
          conflictDetails: "",
          createdByEmail: "harsha@lankastructural.lk",
          createdAt: "2026-11-19T14:00:00Z",
        },
      ],
      createdAt: "2026-11-19T14:00:00Z",
      updatedAt: "2026-11-19T14:00:00Z",
    },
  ];

  const serviceOrders: ServiceOrder[] = [
    {
      id: "sord-501",
      orderCode: "ORD-MP-501",
      requestId: "sreq-seed-closed",
      quotationId: "qt-seed-closed",
      quotationVersionNumber: 1,
      partnerId: "pt-eng-01",
      partnerName: "Lanka Structural & MEP Diagnostics",
      customerName: "Kasun Perera",
      customerEmail: "kasun.perera@example.lk",
      propertyId: "pass-001",
      transactionId: "TXN-2026-101",
      categoryCode: "ENGINEER",
      title: "Pre-Purchase Structural Slab & Earthing Audit",
      totalAgreedLkr: 68_900,
      disclosedReferralFeeLkr: 3_900,
      netPartnerPayoutLkr: 65_000,
      status: "IN_PROGRESS",
      progressPct: 50,
      customerConfirmedCompletion: false,
      assignments: [
        {
          id: "sass-501",
          orderId: "sord-501",
          partnerId: "pt-eng-01",
          assigneeName: "Eng. Harsha Wijesinghe",
          assigneeRole: "Chartered Structural Lead",
          assignedAt: "2026-11-12T09:00:00Z",
          status: "ACTIVE",
        },
      ],
      milestones: [
        {
          id: "smil-501-1",
          orderId: "sord-501",
          sequence: 1,
          title: "On-site Structural & Moisture Survey",
          paymentPct: 50,
          amountLkr: 34_450,
          dueDate: "2026-11-16",
          status: "APPROVED",
          completedAt: "2026-11-15T16:00:00Z",
          approvedByEmail: "kasun.perera@example.lk",
        },
        {
          id: "smil-501-2",
          orderId: "sord-501",
          sequence: 2,
          title: "Signed IESL Report & Remediation Schedule",
          paymentPct: 50,
          amountLkr: 34_450,
          dueDate: "2026-12-10",
          status: "IN_PROGRESS",
        },
      ],
      deliverables: [
        {
          id: "sdel-501-1",
          orderId: "sord-501",
          milestoneId: "smil-501-1",
          title: "Thermal Dampness & Rebar Scan Summary",
          fileUrl: "/assets/documents/thermal-scan-summary.pdf",
          notes: "Zero structural spalling detected; minor parapet hairline crack logged.",
          submittedByEmail: "harsha@lankastructural.lk",
          submittedAt: "2026-11-15T15:00:00Z",
          verifiedByCustomer: true,
        },
      ],
      disputes: [],
      createdAt: "2026-11-12T09:00:00Z",
      updatedAt: "2026-11-15T16:00:00Z",
    },
  ];

  const reviews: PartnerReview[] = [
    {
      id: "prev-1",
      partnerId: "pt-arch-01",
      orderId: "sord-hist-1",
      customerName: "R. Wickramasinghe",
      customerEmail: "r.wick@example.lk",
      rating: 5,
      punctualityScore: 5,
      transparencyScore: 5,
      comment: "Clear fee breakdown upfront and council submission drawings delivered two days early.",
      createdAt: "2026-10-25T10:00:00Z",
    },
  ];

  const commissions: PartnerCommission[] = [
    {
      id: "pcomm-501",
      orderId: "sord-501",
      partnerId: "pt-eng-01",
      grossOrderLkr: 68_900,
      disclosedCommissionPct: 6,
      commissionAmountLkr: 3_900,
      netPartnerPayoutLkr: 65_000,
      disclosedToCustomerAt: "2026-11-12T08:55:00Z",
      status: "ACCRUED",
      createdAt: "2026-11-12T09:00:00Z",
    },
  ];

  const settlements: PartnerSettlement[] = [
    {
      id: "pset-101",
      settlementCode: "SET-2026-11-01",
      partnerId: "pt-arch-01",
      partnerName: "Perera & Associates Chartered Architects",
      periodLabel: "Nov 2026 Cycle",
      orderIds: ["ORD-MP-404"],
      grossTotalLkr: 196_100,
      platformCommissionLkr: 11_100,
      netPayoutLkr: 185_000,
      status: "PAID",
      bankReference: "COMB-9941208",
      settledAt: "2026-11-18T12:00:00Z",
      createdAt: "2026-11-16T09:00:00Z",
    },
  ];

  const adminConfig: PartnerMarketplaceAdminConfig = {
    requireCredentialBeforeListing: true,
    requireDualSidedConflictDisclosure: true,
    prohibitUndisclosedReferralCharges: true,
    maxQuotesPerRequest: 6,
    defaultPlatformCommissionPct: 6,
    minimumPartnerQualityScore: 80,
    autoSuspendBelowRating: 3.2,
    commissionSettlementCycleDays: 7,
    updatedAt: "2026-11-01T08:00:00Z",
    updatedByEmail: "admin@affari.lk",
  };

  return {
    categories,
    partners,
    credentials,
    serviceAreas,
    services,
    packages,
    serviceRequests,
    quotations,
    serviceOrders,
    reviews,
    commissions,
    settlements,
    adminConfig,
  };
}

let state = buildSeedState();

export const PartnerMarketplaceStore = {
  reset() {
    state = buildSeedState();
  },

  getTransparencyNotice() {
    return PARTNER_MARKETPLACE_TRANSPARENCY_NOTICE;
  },

  listCategories(includeInactive = false) {
    return state.categories.filter((c) => includeInactive || c.active);
  },

  updateCategory(actor: PartnerActorContext, code: PartnerCategoryCode, patch: Partial<PartnerCategory>) {
    if (!actor.isAdmin) {
      throw new PartnerAuthorizationError("Administrator privileges required to configure partner categories.");
    }
    const cat = state.categories.find((c) => c.code === code);
    if (!cat) {
      throw new PartnerValidationError("Partner category not found.", "CATEGORY_NOT_FOUND", 404);
    }
    Object.assign(cat, {
      ...(patch.name !== undefined ? { name: String(patch.name).trim() } : {}),
      ...(patch.description !== undefined ? { description: String(patch.description).trim() } : {}),
      ...(patch.requiresMandatoryCredential !== undefined
        ? { requiresMandatoryCredential: Boolean(patch.requiresMandatoryCredential) }
        : {}),
      ...(patch.defaultCommissionRatePct !== undefined
        ? { defaultCommissionRatePct: Math.max(0, Math.min(25, Number(patch.defaultCommissionRatePct))) }
        : {}),
      ...(patch.maxAllowedCommissionPct !== undefined
        ? { maxAllowedCommissionPct: Math.max(0, Math.min(30, Number(patch.maxAllowedCommissionPct))) }
        : {}),
      ...(patch.minQualityRating !== undefined
        ? { minQualityRating: Math.max(1, Math.min(5, Number(patch.minQualityRating))) }
        : {}),
      ...(patch.active !== undefined ? { active: Boolean(patch.active) } : {}),
    });
    return cat;
  },

  listPartners(filters?: { categoryCode?: string; district?: string; includeUnverified?: boolean }) {
    return state.partners
      .filter((p) => {
        if (!filters?.includeUnverified && p.status !== "VERIFIED") return false;
        if (filters?.categoryCode && p.categoryCode !== filters.categoryCode) return false;
        if (filters?.district) {
          const hasDistrict = state.serviceAreas.some(
            (a) =>
              a.partnerId === p.id &&
              (a.district.toLowerCase() === filters.district!.toLowerCase() ||
                a.cities.some((c) => c.toLowerCase().includes(filters.district!.toLowerCase())))
          );
          if (!hasDistrict) return false;
        }
        return true;
      })
      .map((p) => ({
        ...p,
        credentials: state.credentials.filter((c) => c.partnerId === p.id),
        serviceAreas: state.serviceAreas.filter((a) => a.partnerId === p.id),
      }));
  },

  getPartnerById(partnerId: string) {
    const p = state.partners.find((x) => x.id === partnerId || x.partnerCode === partnerId);
    if (!p) return null;
    return {
      ...p,
      credentials: state.credentials.filter((c) => c.partnerId === p.id),
      serviceAreas: state.serviceAreas.filter((a) => a.partnerId === p.id),
      services: state.services.filter((s) => s.partnerId === p.id && s.active),
      packages: state.packages.filter((pk) => pk.partnerId === p.id && pk.active),
      reviews: state.reviews.filter((r) => r.partnerId === p.id),
    };
  },

  applyPartner(
    actor: PartnerActorContext,
    input: {
      businessName: string;
      contactName: string;
      email: string;
      phone: string;
      categoryCode: PartnerCategoryCode;
      registrationNumber: string;
      yearsExperience?: number;
      bio?: string;
      district: string;
      cities?: string[];
      credential?: {
        credentialType: string;
        licenseNumber: string;
        issuingAuthority: string;
        issuedAt: string;
        expiresAt?: string;
        documentUrl?: string;
      };
    }
  ) {
    if (!actor.authenticated) {
      throw new PartnerAuthorizationError("Sign in required to onboard as a partner.", "UNAUTHENTICATED", 401);
    }
    if (!input.businessName?.trim() || !input.categoryCode || !input.district?.trim()) {
      throw new PartnerValidationError("Business name, category, and primary service district are required.");
    }
    const cat = state.categories.find((c) => c.code === input.categoryCode && c.active);
    if (!cat) {
      throw new PartnerValidationError("Unsupported or inactive partner category.");
    }

    const id = uid("pt");
    const partnerCode = `AB-PT-${String(state.partners.length + 101)}`;
    const now = nowIso();
    const profile: PartnerProfile = {
      id,
      partnerCode,
      userId: actor.userId,
      businessName: input.businessName.trim(),
      contactName: input.contactName.trim() || actor.name,
      email: (input.email || actor.email).trim().toLowerCase(),
      phone: input.phone.trim(),
      categoryCode: input.categoryCode,
      registrationNumber: input.registrationNumber.trim(),
      yearsExperience: Math.max(0, Number(input.yearsExperience) || 1),
      bio: (input.bio || "").trim(),
      status: "PENDING_REVIEW",
      averageRating: 0,
      completedOrdersCount: 0,
      onTimeRatePct: 100,
      qualityScore: 85,
      disclosedDefaultCommissionPct: cat.defaultCommissionRatePct,
      isPreferredPartner: false,
      createdAt: now,
      updatedAt: now,
    };
    state.partners.unshift(profile);

    const area: PartnerServiceArea = {
      id: uid("area"),
      partnerId: id,
      district: input.district.trim(),
      cities: Array.isArray(input.cities) && input.cities.length > 0 ? input.cities : [input.district.trim()],
      travelSurchargeLkr: 0,
      emergencyAvailable: false,
    };
    state.serviceAreas.push(area);

    if (input.credential?.licenseNumber) {
      state.credentials.push({
        id: uid("cred"),
        partnerId: id,
        credentialType: input.credential.credentialType || `${cat.name} License`,
        licenseNumber: input.credential.licenseNumber.trim(),
        issuingAuthority: input.credential.issuingAuthority || cat.licensingBody,
        issuedAt: input.credential.issuedAt || now.slice(0, 10),
        expiresAt: input.credential.expiresAt,
        documentUrl: input.credential.documentUrl || "",
        status: "PENDING",
        notes: "Submitted during partner onboarding.",
      });
    }

    return {
      partner: profile,
      serviceArea: area,
    };
  },

  addPartnerCredential(
    actor: PartnerActorContext,
    partnerId: string,
    input: {
      credentialType: string;
      licenseNumber: string;
      issuingAuthority: string;
      issuedAt: string;
      expiresAt?: string;
      documentUrl?: string;
    }
  ) {
    if (!actor.authenticated) {
      throw new PartnerAuthorizationError("Sign in required.", "UNAUTHENTICATED", 401);
    }
    const partner = state.partners.find((p) => p.id === partnerId);
    if (!partner) {
      throw new PartnerValidationError("Partner not found.", "PARTNER_NOT_FOUND", 404);
    }
    if (!actor.isAdmin && partner.email !== actor.email.toLowerCase()) {
      throw new PartnerAuthorizationError("Only the partner owner or an administrator may upload credentials.");
    }
    const cred: PartnerCredential = {
      id: uid("cred"),
      partnerId: partner.id,
      credentialType: input.credentialType.trim(),
      licenseNumber: input.licenseNumber.trim(),
      issuingAuthority: input.issuingAuthority.trim(),
      issuedAt: input.issuedAt,
      expiresAt: input.expiresAt,
      documentUrl: input.documentUrl || "",
      status: "PENDING",
    };
    state.credentials.unshift(cred);
    return cred;
  },

  verifyPartnerCredential(
    actor: PartnerActorContext,
    credentialId: string,
    decision: { status: CredentialStatus; notes?: string; approvePartner?: boolean }
  ) {
    if (!actor.isAdmin) {
      throw new PartnerAuthorizationError("Administrator privileges required to verify partner credentials.");
    }
    const cred = state.credentials.find((c) => c.id === credentialId);
    if (!cred) {
      throw new PartnerValidationError("Credential record not found.", "CREDENTIAL_NOT_FOUND", 404);
    }
    cred.status = decision.status;
    cred.verifiedByEmail = actor.email;
    cred.verifiedAt = nowIso();
    if (decision.notes) cred.notes = decision.notes;

    const partner = state.partners.find((p) => p.id === cred.partnerId);
    if (partner && decision.status === "VERIFIED" && decision.approvePartner !== false) {
      partner.status = "VERIFIED";
      partner.verifiedAt = nowIso();
      partner.verifiedByEmail = actor.email;
      partner.updatedAt = nowIso();
    }
    return { credential: cred, partner };
  },

  updatePartnerStatus(
    actor: PartnerActorContext,
    partnerId: string,
    input: { status: PartnerOnboardingStatus; isPreferredPartner?: boolean; disclosedDefaultCommissionPct?: number }
  ) {
    if (!actor.isAdmin) {
      throw new PartnerAuthorizationError("Administrator privileges required.");
    }
    const partner = state.partners.find((p) => p.id === partnerId);
    if (!partner) {
      throw new PartnerValidationError("Partner not found.", "PARTNER_NOT_FOUND", 404);
    }
    partner.status = input.status;
    if (input.status === "VERIFIED" && !partner.verifiedAt) {
      partner.verifiedAt = nowIso();
      partner.verifiedByEmail = actor.email;
    }
    if (input.isPreferredPartner !== undefined) {
      partner.isPreferredPartner = Boolean(input.isPreferredPartner);
    }
    if (input.disclosedDefaultCommissionPct !== undefined) {
      const cat = state.categories.find((c) => c.code === partner.categoryCode);
      const cap = cat?.maxAllowedCommissionPct ?? 15;
      partner.disclosedDefaultCommissionPct = Math.max(
        0,
        Math.min(cap, Number(input.disclosedDefaultCommissionPct))
      );
    }
    partner.updatedAt = nowIso();
    return partner;
  },

  listServices(filters?: { categoryCode?: string; partnerId?: string }) {
    const services = state.services.filter((s) => {
      if (!s.active) return false;
      if (filters?.categoryCode && s.categoryCode !== filters.categoryCode) return false;
      if (filters?.partnerId && s.partnerId !== filters.partnerId) return false;
      return true;
    });
    const packages = state.packages.filter((pk) => {
      if (!pk.active) return false;
      if (filters?.categoryCode && pk.categoryCode !== filters.categoryCode) return false;
      if (filters?.partnerId && pk.partnerId !== filters.partnerId) return false;
      return true;
    });
    return { services, packages, transparencyNotice: PARTNER_MARKETPLACE_TRANSPARENCY_NOTICE };
  },

  createPartnerService(
    actor: PartnerActorContext,
    input: {
      partnerId: string;
      title: string;
      description: string;
      pricingModel?: "FIXED" | "HOURLY" | "PER_SQFT" | "QUOTE_BASED";
      basePriceLkr: number;
      unitLabel?: string;
      estimatedDurationDays?: number;
      warrantyMonths?: number;
      disclosedReferralFeePct?: number;
    }
  ) {
    if (!actor.authenticated) {
      throw new PartnerAuthorizationError("Sign in required.", "UNAUTHENTICATED", 401);
    }
    const partner = state.partners.find((p) => p.id === input.partnerId);
    if (!partner) {
      throw new PartnerValidationError("Partner not found.", "PARTNER_NOT_FOUND", 404);
    }
    if (!actor.isAdmin && partner.email !== actor.email.toLowerCase()) {
      throw new PartnerAuthorizationError("Cannot list services for another partner account.");
    }
    const cat = state.categories.find((c) => c.code === partner.categoryCode);
    if (state.adminConfig.requireCredentialBeforeListing && partner.status !== "VERIFIED") {
      throw new PartnerValidationError(
        "Partner onboarding & credential verification must be approved before publishing services.",
        "PARTNER_NOT_VERIFIED"
      );
    }
    const pct =
      input.disclosedReferralFeePct !== undefined
        ? Number(input.disclosedReferralFeePct)
        : partner.disclosedDefaultCommissionPct;
    if (cat && pct > cat.maxAllowedCommissionPct) {
      throw new PartnerValidationError(
        `Commission rate (${pct}%) exceeds category cap (${cat.maxAllowedCommissionPct}%).`
      );
    }

    const svc: PartnerService = {
      id: uid("psvc"),
      partnerId: partner.id,
      categoryCode: partner.categoryCode,
      title: input.title.trim(),
      description: input.description.trim(),
      pricingModel: input.pricingModel || "FIXED",
      basePriceLkr: Math.max(0, Number(input.basePriceLkr) || 0),
      unitLabel: (input.unitLabel || "per job").trim(),
      estimatedDurationDays: Math.max(1, Number(input.estimatedDurationDays) || 5),
      warrantyMonths: Math.max(0, Number(input.warrantyMonths) || 6),
      disclosedReferralFeePct: pct,
      active: true,
      createdAt: nowIso(),
    };
    state.services.unshift(svc);
    return svc;
  },

  listServiceRequests(actor: PartnerActorContext, filters?: { categoryCode?: string; status?: string }) {
    return state.serviceRequests
      .filter((r) => {
        if (filters?.categoryCode && r.categoryCode !== filters.categoryCode) return false;
        if (filters?.status && r.status !== filters.status) return false;
        if (!actor.authenticated) return r.status === "OPEN" || r.status === "QUOTING";
        if (actor.isAdmin) return true;
        if (actor.approvedRoles.some((role) => PARTNER_ROLES.has(role))) return true;
        const isPartnerOwner = state.partners.some((p) => p.email === actor.email.toLowerCase());
        if (isPartnerOwner) return true;
        return r.customerEmail.toLowerCase() === actor.email.toLowerCase();
      })
      .map((r) => ({
        ...r,
        quotationsCount: state.quotations.filter((q) => q.requestId === r.id).length,
      }));
  },

  createServiceRequest(
    actor: PartnerActorContext,
    input: {
      customerName?: string;
      customerEmail?: string;
      customerPhone?: string;
      propertyId?: string;
      transactionId?: string;
      categoryCode: PartnerCategoryCode;
      title: string;
      description: string;
      district: string;
      preferredStartDate?: string;
      budgetCeilingLkr?: number;
      allowMultipleQuotations?: boolean;
      targetPartnerIds?: string[];
      items?: Array<{
        title: string;
        specification?: string;
        quantity?: number;
        unit?: string;
        estimatedBudgetLkr?: number;
      }>;
    }
  ) {
    if (!actor.authenticated) {
      throw new PartnerAuthorizationError("Sign in required to create a service request.", "UNAUTHENTICATED", 401);
    }
    if (!input.title?.trim() || !input.categoryCode || !input.district?.trim()) {
      throw new PartnerValidationError("Title, service category, and district are required.");
    }
    const id = uid("sreq");
    const requestCode = `REQ-2026-${800 + state.serviceRequests.length + 1}`;
    const now = nowIso();
    const items: ServiceRequestItem[] = (input.items && input.items.length > 0
      ? input.items
      : [{ title: input.title.trim(), specification: input.description.trim(), quantity: 1, unit: "lot" }]
    ).map((it) => ({
      id: uid("sri"),
      requestId: id,
      title: it.title.trim(),
      specification: (it.specification || "").trim(),
      quantity: Math.max(1, Number(it.quantity) || 1),
      unit: (it.unit || "unit").trim(),
      estimatedBudgetLkr: it.estimatedBudgetLkr ? Number(it.estimatedBudgetLkr) : undefined,
    }));

    const request: ServiceRequest = {
      id,
      requestCode,
      customerUserId: actor.userId,
      customerName: (input.customerName || actor.name).trim(),
      customerEmail: (input.customerEmail || actor.email).trim().toLowerCase(),
      customerPhone: (input.customerPhone || "").trim(),
      propertyId: input.propertyId?.trim() || undefined,
      transactionId: input.transactionId?.trim() || undefined,
      categoryCode: input.categoryCode,
      title: input.title.trim(),
      description: input.description.trim(),
      district: input.district.trim(),
      preferredStartDate: input.preferredStartDate || new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10),
      budgetCeilingLkr: Math.max(0, Number(input.budgetCeilingLkr) || 0),
      allowMultipleQuotations: input.allowMultipleQuotations !== false,
      targetPartnerIds: Array.isArray(input.targetPartnerIds) ? input.targetPartnerIds : [],
      status: "OPEN",
      items,
      createdAt: now,
      updatedAt: now,
    };
    state.serviceRequests.unshift(request);
    return request;
  },

  listQuotationsForRequest(actor: PartnerActorContext, requestId: string) {
    const req = state.serviceRequests.find((r) => r.id === requestId || r.requestCode === requestId);
    if (!req) {
      throw new PartnerValidationError("Service request not found.", "REQUEST_NOT_FOUND", 404);
    }
    const quotes = state.quotations.filter((q) => q.requestId === req.id);
    const visible = !actor.authenticated
      ? []
      : actor.isAdmin || req.customerEmail.toLowerCase() === actor.email.toLowerCase()
        ? quotes
        : quotes.filter((q) => {
            const p = state.partners.find((x) => x.id === q.partnerId);
            return p && p.email.toLowerCase() === actor.email.toLowerCase();
          });
    const ratingMap: Record<string, number> = {};
    for (const p of state.partners) ratingMap[p.id] = p.averageRating;
    return {
      request: req,
      quotations: visible,
      comparisonMatrix: compareQuotationsSideBySide(visible, ratingMap),
      transparencyNotice: PARTNER_MARKETPLACE_TRANSPARENCY_NOTICE,
    };
  },

  submitQuotation(
    actor: PartnerActorContext,
    input: {
      requestId: string;
      partnerId: string;
      scopeSummary: string;
      lineItems?: Array<{ label: string; quantity: number; unitPriceLkr: number }>;
      partnerServiceFeeLkr: number;
      materialsAndThirdPartyLkr?: number;
      disclosedReferralFeePct?: number;
      hiddenReferralFeeLkr?: number;
      commissionDisclosedToCustomer?: boolean;
      hasRelatedPartyConflict?: boolean;
      conflictOfInterestDeclared?: boolean;
      conflictDetails?: string;
      deliveryDays: number;
      warrantyMonths?: number;
      validUntil?: string;
    }
  ) {
    if (!actor.authenticated) {
      throw new PartnerAuthorizationError("Sign in required to submit a quotation.", "UNAUTHENTICATED", 401);
    }
    const req = state.serviceRequests.find((r) => r.id === input.requestId || r.requestCode === input.requestId);
    if (!req) {
      throw new PartnerValidationError("Service request not found.", "REQUEST_NOT_FOUND", 404);
    }
    if (req.status === "AWARDED" || req.status === "COMPLETED" || req.status === "CANCELLED") {
      throw new PartnerValidationError(`Cannot submit quotation on request in status ${req.status}.`);
    }
    const existingQuotes = state.quotations.filter((q) => q.requestId === req.id);
    if (!req.allowMultipleQuotations && existingQuotes.length >= 1) {
      throw new PartnerValidationError("This request only permits a single quotation.");
    }
    if (existingQuotes.length >= state.adminConfig.maxQuotesPerRequest) {
      throw new PartnerValidationError(
        `Maximum of ${state.adminConfig.maxQuotesPerRequest} quotations reached for this request.`
      );
    }

    const partner = state.partners.find((p) => p.id === input.partnerId);
    if (!partner) {
      throw new PartnerValidationError("Partner profile not found.", "PARTNER_NOT_FOUND", 404);
    }
    if (!actor.isAdmin && partner.email.toLowerCase() !== actor.email.toLowerCase()) {
      throw new PartnerAuthorizationError("Only the partner owner or admin can submit a quotation for this partner.");
    }
    if (partner.status !== "VERIFIED") {
      throw new PartnerValidationError("Partner must be verified before submitting customer quotations.");
    }

    const cat = state.categories.find((c) => c.code === partner.categoryCode);
    const feePct =
      input.disclosedReferralFeePct !== undefined
        ? Number(input.disclosedReferralFeePct)
        : partner.disclosedDefaultCommissionPct;

    const guard = assertTransparentAndConflictFreeQuotation({
      disclosedReferralFeePct: feePct,
      hiddenReferralFeeLkr: input.hiddenReferralFeeLkr,
      commissionDisclosedToCustomer: input.commissionDisclosedToCustomer ?? true,
      hasRelatedPartyConflict: input.hasRelatedPartyConflict,
      conflictOfInterestDeclared: input.conflictOfInterestDeclared,
      conflictDetails: input.conflictDetails,
      partnerEmail: partner.email,
      customerEmail: req.customerEmail,
      maxAllowedCommissionPct: cat?.maxAllowedCommissionPct,
    });
    if (guard.ok === false) {
      throw new PartnerValidationError(guard.message, guard.code, 400);
    }

    const calc = calculateCommissionBreakdown({
      partnerServiceFeeLkr: input.partnerServiceFeeLkr,
      materialsAndThirdPartyLkr: input.materialsAndThirdPartyLkr || 0,
      disclosedReferralFeePct: feePct,
    });

    const lineItems = (input.lineItems && input.lineItems.length > 0
      ? input.lineItems
      : [{ label: input.scopeSummary.trim() || req.title, quantity: 1, unitPriceLkr: calc.partnerServiceFeeLkr }]
    ).map((li) => ({
      label: li.label,
      quantity: Math.max(1, Number(li.quantity) || 1),
      unitPriceLkr: Math.max(0, Number(li.unitPriceLkr) || 0),
      subtotalLkr: Math.max(1, Number(li.quantity) || 1) * Math.max(0, Number(li.unitPriceLkr) || 0),
    }));

    const id = uid("qt-mp");
    const now = nowIso();
    const validUntil = input.validUntil || new Date(Date.now() + 21 * 86400_000).toISOString().slice(0, 10);

    const version: QuotationVersion = {
      id: uid("qtv"),
      quotationId: id,
      versionNumber: 1,
      scopeSummary: input.scopeSummary.trim(),
      lineItems,
      ...calc,
      deliveryDays: Math.max(1, Number(input.deliveryDays) || 5),
      warrantyMonths: Math.max(0, Number(input.warrantyMonths) || 12),
      validUntil,
      commissionDisclosedToCustomer: input.commissionDisclosedToCustomer ?? true,
      conflictOfInterestDeclared: Boolean(input.conflictOfInterestDeclared),
      conflictDetails: (input.conflictDetails || "").trim(),
      createdByEmail: actor.email,
      createdAt: now,
    };

    const quotation: ServiceQuotation = {
      id,
      quotationCode: `QT-MP-${100 + state.quotations.length + 1}`,
      requestId: req.id,
      partnerId: partner.id,
      partnerName: partner.businessName,
      currentVersion: 1,
      status: "SUBMITTED",
      ...calc,
      deliveryDays: version.deliveryDays,
      warrantyMonths: version.warrantyMonths,
      validUntil,
      commissionDisclosedToCustomer: version.commissionDisclosedToCustomer,
      conflictOfInterestDeclared: version.conflictOfInterestDeclared,
      conflictDetails: version.conflictDetails,
      conflictWaivedByCustomer: false,
      versions: [version],
      createdAt: now,
      updatedAt: now,
    };

    state.quotations.unshift(quotation);
    if (req.status === "OPEN") {
      req.status = "QUOTING";
      req.updatedAt = now;
    }
    return quotation;
  },

  reviseQuotation(
    actor: PartnerActorContext,
    quotationId: string,
    input: {
      scopeSummary: string;
      partnerServiceFeeLkr: number;
      materialsAndThirdPartyLkr?: number;
      disclosedReferralFeePct?: number;
      hiddenReferralFeeLkr?: number;
      commissionDisclosedToCustomer?: boolean;
      conflictOfInterestDeclared?: boolean;
      conflictDetails?: string;
      deliveryDays?: number;
      warrantyMonths?: number;
    }
  ) {
    if (!actor.authenticated) {
      throw new PartnerAuthorizationError("Sign in required.", "UNAUTHENTICATED", 401);
    }
    const qt = state.quotations.find((q) => q.id === quotationId || q.quotationCode === quotationId);
    if (!qt) {
      throw new PartnerValidationError("Quotation not found.", "QUOTATION_NOT_FOUND", 404);
    }
    if (qt.status === "ACCEPTED" || qt.status === "REJECTED") {
      throw new PartnerValidationError("Cannot modify an already finalized quotation.");
    }
    const partner = state.partners.find((p) => p.id === qt.partnerId)!;
    if (!actor.isAdmin && partner.email.toLowerCase() !== actor.email.toLowerCase()) {
      throw new PartnerAuthorizationError("Only the quoting partner or admin may issue a new version.");
    }
    const req = state.serviceRequests.find((r) => r.id === qt.requestId)!;
    const cat = state.categories.find((c) => c.code === partner.categoryCode);
    const feePct =
      input.disclosedReferralFeePct !== undefined
        ? Number(input.disclosedReferralFeePct)
        : qt.disclosedReferralFeePct;

    const guard = assertTransparentAndConflictFreeQuotation({
      disclosedReferralFeePct: feePct,
      hiddenReferralFeeLkr: input.hiddenReferralFeeLkr,
      commissionDisclosedToCustomer: input.commissionDisclosedToCustomer ?? true,
      conflictOfInterestDeclared: input.conflictOfInterestDeclared ?? qt.conflictOfInterestDeclared,
      conflictDetails: input.conflictDetails ?? qt.conflictDetails,
      partnerEmail: partner.email,
      customerEmail: req.customerEmail,
      maxAllowedCommissionPct: cat?.maxAllowedCommissionPct,
    });
    if (guard.ok === false) {
      throw new PartnerValidationError(guard.message, guard.code, 400);
    }

    const calc = calculateCommissionBreakdown({
      partnerServiceFeeLkr: input.partnerServiceFeeLkr,
      materialsAndThirdPartyLkr: input.materialsAndThirdPartyLkr ?? qt.materialsAndThirdPartyLkr,
      disclosedReferralFeePct: feePct,
    });
    const nextVersion = qt.currentVersion + 1;
    const now = nowIso();
    const ver: QuotationVersion = {
      id: uid("qtv"),
      quotationId: qt.id,
      versionNumber: nextVersion,
      scopeSummary: input.scopeSummary.trim(),
      lineItems: [{ label: input.scopeSummary.trim(), quantity: 1, unitPriceLkr: calc.partnerServiceFeeLkr, subtotalLkr: calc.partnerServiceFeeLkr }],
      ...calc,
      deliveryDays: input.deliveryDays || qt.deliveryDays,
      warrantyMonths: input.warrantyMonths ?? qt.warrantyMonths,
      validUntil: qt.validUntil,
      commissionDisclosedToCustomer: input.commissionDisclosedToCustomer ?? true,
      conflictOfInterestDeclared: input.conflictOfInterestDeclared ?? qt.conflictOfInterestDeclared,
      conflictDetails: input.conflictDetails ?? qt.conflictDetails,
      createdByEmail: actor.email,
      createdAt: now,
    };

    qt.versions.push(ver);
    qt.currentVersion = nextVersion;
    qt.status = "REVISED";
    Object.assign(qt, calc);
    qt.deliveryDays = ver.deliveryDays;
    qt.warrantyMonths = ver.warrantyMonths;
    qt.updatedAt = now;
    return qt;
  },

  acceptQuotation(
    actor: PartnerActorContext,
    quotationId: string,
    opts?: { acknowledgeConflictWaiver?: boolean; assigneeName?: string }
  ) {
    if (!actor.authenticated) {
      throw new PartnerAuthorizationError("Sign in required to accept a quotation.", "UNAUTHENTICATED", 401);
    }
    const qt = state.quotations.find((q) => q.id === quotationId || q.quotationCode === quotationId);
    if (!qt) {
      throw new PartnerValidationError("Quotation not found.", "QUOTATION_NOT_FOUND", 404);
    }
    const req = state.serviceRequests.find((r) => r.id === qt.requestId);
    if (!req) {
      throw new PartnerValidationError("Linked service request not found.", "REQUEST_NOT_FOUND", 404);
    }
    if (!actor.isAdmin && req.customerEmail.toLowerCase() !== actor.email.toLowerCase()) {
      throw new PartnerAuthorizationError("Only the requesting customer or admin can accept a quotation.");
    }
    if (!qt.commissionDisclosedToCustomer) {
      throw new PartnerValidationError(
        "Cannot accept quotation without upfront platform commission disclosure.",
        "UNDISCLOSED_FEE_PROHIBITED"
      );
    }
    if (qt.conflictOfInterestDeclared && !opts?.acknowledgeConflictWaiver) {
      throw new PartnerValidationError(
        "This quotation declared a potential conflict of interest. Explicit customer conflict acknowledgment is required.",
        "CONFLICT_WAIVER_REQUIRED"
      );
    }
    if (qt.status === "ACCEPTED") {
      throw new PartnerValidationError("Quotation is already accepted.");
    }

    const now = nowIso();
    qt.status = "ACCEPTED";
    qt.conflictWaivedByCustomer = Boolean(qt.conflictOfInterestDeclared && opts?.acknowledgeConflictWaiver);
    qt.updatedAt = now;

    for (const other of state.quotations) {
      if (other.requestId === req.id && other.id !== qt.id && other.status !== "REJECTED") {
        other.status = "REJECTED";
        other.updatedAt = now;
      }
    }

    req.status = "AWARDED";
    req.acceptedQuotationId = qt.id;
    req.updatedAt = now;

    const partner = state.partners.find((p) => p.id === qt.partnerId)!;
    const orderId = uid("sord");
    const netPartnerPayoutLkr = qt.partnerServiceFeeLkr + qt.materialsAndThirdPartyLkr;

    const order: ServiceOrder = {
      id: orderId,
      orderCode: `ORD-MP-${500 + state.serviceOrders.length + 1}`,
      requestId: req.id,
      quotationId: qt.id,
      quotationVersionNumber: qt.currentVersion,
      partnerId: partner.id,
      partnerName: partner.businessName,
      customerName: req.customerName,
      customerEmail: req.customerEmail,
      propertyId: req.propertyId,
      transactionId: req.transactionId,
      categoryCode: req.categoryCode,
      title: req.title,
      totalAgreedLkr: qt.customerTotalLkr,
      disclosedReferralFeeLkr: qt.disclosedReferralFeeLkr,
      netPartnerPayoutLkr,
      status: "ASSIGNED",
      progressPct: 0,
      customerConfirmedCompletion: false,
      assignments: [
        {
          id: uid("sass"),
          orderId,
          partnerId: partner.id,
          assigneeName: opts?.assigneeName || partner.contactName,
          assigneeRole: "Lead Assigned Professional",
          assignedAt: now,
          status: "ACTIVE",
        },
      ],
      milestones: [
        {
          id: uid("smil"),
          orderId,
          sequence: 1,
          title: "Mobilization & Initial Deliverable / Site Work",
          paymentPct: 50,
          amountLkr: Math.round(qt.customerTotalLkr * 0.5),
          dueDate: new Date(Date.now() + Math.max(1, Math.floor(qt.deliveryDays / 2)) * 86400_000)
            .toISOString()
            .slice(0, 10),
          status: "IN_PROGRESS",
        },
        {
          id: uid("smil"),
          orderId,
          sequence: 2,
          title: "Final Delivery, QA Sign-Off & Customer Confirmation",
          paymentPct: 50,
          amountLkr: qt.customerTotalLkr - Math.round(qt.customerTotalLkr * 0.5),
          dueDate: new Date(Date.now() + qt.deliveryDays * 86400_000).toISOString().slice(0, 10),
          status: "PENDING",
        },
      ],
      deliverables: [],
      disputes: [],
      createdAt: now,
      updatedAt: now,
    };
    state.serviceOrders.unshift(order);

    const commission: PartnerCommission = {
      id: uid("pcomm"),
      orderId,
      partnerId: partner.id,
      grossOrderLkr: qt.customerTotalLkr,
      disclosedCommissionPct: qt.disclosedReferralFeePct,
      commissionAmountLkr: qt.disclosedReferralFeeLkr,
      netPartnerPayoutLkr,
      disclosedToCustomerAt: qt.createdAt,
      status: "ACCRUED",
      createdAt: now,
    };
    state.commissions.unshift(commission);

    return { order, commission, quotation: qt, request: req };
  },

  listServiceOrders(actor: PartnerActorContext) {
    if (!actor.authenticated) return [];
    if (actor.isAdmin) return state.serviceOrders;
    return state.serviceOrders.filter((o) => {
      if (o.customerEmail.toLowerCase() === actor.email.toLowerCase()) return true;
      const p = state.partners.find((x) => x.id === o.partnerId);
      return Boolean(p && p.email.toLowerCase() === actor.email.toLowerCase());
    });
  },

  updateMilestoneAndDeliverable(
    actor: PartnerActorContext,
    orderId: string,
    input: {
      milestoneId?: string;
      milestoneStatus?: MilestoneStatus;
      deliverableTitle?: string;
      deliverableUrl?: string;
      deliverableNotes?: string;
    }
  ) {
    if (!actor.authenticated) {
      throw new PartnerAuthorizationError("Sign in required.", "UNAUTHENTICATED", 401);
    }
    const order = state.serviceOrders.find((o) => o.id === orderId || o.orderCode === orderId);
    if (!order) {
      throw new PartnerValidationError("Service order not found.", "ORDER_NOT_FOUND", 404);
    }
    const partner = state.partners.find((p) => p.id === order.partnerId);
    const isPartner = Boolean(partner && partner.email.toLowerCase() === actor.email.toLowerCase());
    const isCustomer = order.customerEmail.toLowerCase() === actor.email.toLowerCase();
    if (!actor.isAdmin && !isPartner && !isCustomer) {
      throw new PartnerAuthorizationError("Access denied for this service order.");
    }

    const now = nowIso();
    if (input.deliverableTitle && input.deliverableUrl) {
      order.deliverables.push({
        id: uid("sdel"),
        orderId: order.id,
        milestoneId: input.milestoneId,
        title: input.deliverableTitle.trim(),
        fileUrl: input.deliverableUrl.trim(),
        notes: (input.deliverableNotes || "").trim(),
        submittedByEmail: actor.email,
        submittedAt: now,
        verifiedByCustomer: isCustomer || actor.isAdmin,
      });
      order.status = "IN_PROGRESS";
    }

    if (input.milestoneId && input.milestoneStatus) {
      const m = order.milestones.find((x) => x.id === input.milestoneId);
      if (!m) {
        throw new PartnerValidationError("Milestone not found.", "MILESTONE_NOT_FOUND", 404);
      }
      m.status = input.milestoneStatus;
      if (input.milestoneStatus === "APPROVED" || input.milestoneStatus === "SUBMITTED") {
        m.completedAt = now;
      }
      if (input.milestoneStatus === "APPROVED") {
        m.approvedByEmail = actor.email;
      }
    }

    const approvedCount = order.milestones.filter(
      (m) => m.status === "APPROVED" || m.status === "SUBMITTED"
    ).length;
    order.progressPct =
      order.milestones.length > 0 ? Math.round((approvedCount / order.milestones.length) * 100) : 0;
    if (order.progressPct >= 100 && !order.customerConfirmedCompletion) {
      order.status = "AWAITING_CONFIRMATION";
    } else if (order.progressPct > 0 && order.status === "ASSIGNED") {
      order.status = "IN_PROGRESS";
    }
    order.updatedAt = now;
    return order;
  },

  async confirmOrderCompletion(actor: PartnerActorContext, orderId: string, notes?: string) {
    if (!actor.authenticated) {
      throw new PartnerAuthorizationError("Sign in required.", "UNAUTHENTICATED", 401);
    }
    const order = state.serviceOrders.find((o) => o.id === orderId || o.orderCode === orderId);
    if (!order) {
      throw new PartnerValidationError("Service order not found.", "ORDER_NOT_FOUND", 404);
    }
    if (!actor.isAdmin && order.customerEmail.toLowerCase() !== actor.email.toLowerCase()) {
      throw new PartnerAuthorizationError("Only the customer or administrator can confirm order completion.");
    }

    const now = nowIso();
    order.customerConfirmedCompletion = true;
    order.completionConfirmedAt = now;
    order.status = "COMPLETED";
    order.progressPct = 100;
    for (const m of order.milestones) {
      m.status = "APPROVED";
      if (!m.completedAt) m.completedAt = now;
      m.approvedByEmail = actor.email;
    }

    const req = state.serviceRequests.find((r) => r.id === order.requestId);
    if (req) {
      req.status = "COMPLETED";
      req.updatedAt = now;
    }

    const partner = state.partners.find((p) => p.id === order.partnerId);
    if (partner) {
      partner.completedOrdersCount += 1;
      partner.updatedAt = now;
    }

    if (order.propertyId) {
      const passportRes = await appendDigitalPropertyPassportRecord({
        propertyId: order.propertyId,
        ownerName: order.customerName,
        ownerEmail: order.customerEmail,
        record: buildPassportLifecycleRecord({
          recordType: "MAINTENANCE",
          title: `Partner Service Completed: ${order.title}`,
          date: now,
          provider: order.partnerName,
          amountLkr: order.totalAgreedLkr,
          notes:
            notes ||
            `Service order ${order.orderCode} completed & confirmed by customer (Disclosed referral fee LKR ${order.disclosedReferralFeeLkr}).`,
        }),
      });
      order.passportSyncedRecordId = passportRes.record.id;
    }

    order.updatedAt = now;
    return order;
  },

  reportDispute(
    actor: PartnerActorContext,
    orderId: string,
    input: {
      reasonCategory: "QUALITY" | "DELAY" | "PRICING_DISCREPANCY" | "UNDISCLOSED_FEE" | "CONFLICT_OF_INTEREST";
      description: string;
    }
  ) {
    if (!actor.authenticated) {
      throw new PartnerAuthorizationError("Sign in required.", "UNAUTHENTICATED", 401);
    }
    const order = state.serviceOrders.find((o) => o.id === orderId || o.orderCode === orderId);
    if (!order) {
      throw new PartnerValidationError("Service order not found.", "ORDER_NOT_FOUND", 404);
    }
    const partner = state.partners.find((p) => p.id === order.partnerId);
    const isParty =
      actor.isAdmin ||
      order.customerEmail.toLowerCase() === actor.email.toLowerCase() ||
      (partner && partner.email.toLowerCase() === actor.email.toLowerCase());
    if (!isParty) {
      throw new PartnerAuthorizationError("Only order participants or administrators may open a dispute.");
    }
    if (!input.description?.trim()) {
      throw new PartnerValidationError("Dispute description is required.");
    }

    const dispute: ServiceDisputeRecord = {
      id: uid("disp"),
      orderId: order.id,
      raisedByEmail: actor.email,
      reasonCategory: input.reasonCategory,
      description: input.description.trim(),
      status: "OPEN",
      createdAt: nowIso(),
    };
    order.disputes.push(dispute);
    order.status = "DISPUTED";
    order.updatedAt = nowIso();
    return { order, dispute };
  },

  submitReview(
    actor: PartnerActorContext,
    orderId: string,
    input: { rating: number; punctualityScore?: number; transparencyScore?: number; comment: string }
  ) {
    if (!actor.authenticated) {
      throw new PartnerAuthorizationError("Sign in required.", "UNAUTHENTICATED", 401);
    }
    const order = state.serviceOrders.find((o) => o.id === orderId || o.orderCode === orderId);
    if (!order) {
      throw new PartnerValidationError("Service order not found.", "ORDER_NOT_FOUND", 404);
    }
    if (!actor.isAdmin && order.customerEmail.toLowerCase() !== actor.email.toLowerCase()) {
      throw new PartnerAuthorizationError("Only the order customer can review this service.");
    }
    if (state.reviews.some((r) => r.orderId === order.id)) {
      throw new PartnerValidationError("A review has already been submitted for this order.", "DUPLICATE_REVIEW", 409);
    }
    const rating = Math.max(1, Math.min(5, Math.round(Number(input.rating) || 5)));
    const review: PartnerReview = {
      id: uid("prev"),
      partnerId: order.partnerId,
      orderId: order.id,
      customerName: order.customerName,
      customerEmail: order.customerEmail,
      rating,
      punctualityScore: Math.max(1, Math.min(5, Math.round(Number(input.punctualityScore) || rating))),
      transparencyScore: Math.max(1, Math.min(5, Math.round(Number(input.transparencyScore) || rating))),
      comment: (input.comment || "").trim(),
      createdAt: nowIso(),
    };
    state.reviews.unshift(review);

    const partner = state.partners.find((p) => p.id === order.partnerId);
    if (partner) {
      const pReviews = state.reviews.filter((r) => r.partnerId === partner.id);
      const avg = pReviews.reduce((s, r) => s + r.rating, 0) / pReviews.length;
      partner.averageRating = Number(avg.toFixed(2));
      if (partner.averageRating < state.adminConfig.autoSuspendBelowRating && pReviews.length >= 3) {
        partner.status = "SUSPENDED";
      }
      partner.updatedAt = nowIso();
    }
    return review;
  },

  getPartnerDashboard(actor: PartnerActorContext, partnerId?: string) {
    if (!actor.authenticated) {
      throw new PartnerAuthorizationError("Sign in required.", "UNAUTHENTICATED", 401);
    }
    const partner = partnerId
      ? state.partners.find((p) => p.id === partnerId || p.partnerCode === partnerId)
      : state.partners.find((p) => p.email.toLowerCase() === actor.email.toLowerCase()) ||
        (actor.isAdmin ? state.partners[0] : undefined);
    if (!partner) {
      throw new PartnerValidationError("No partner profile linked to this account.", "PARTNER_NOT_FOUND", 404);
    }
    if (!actor.isAdmin && partner.email.toLowerCase() !== actor.email.toLowerCase()) {
      throw new PartnerAuthorizationError("Access denied to another partner dashboard.");
    }
    const orders = state.serviceOrders.filter((o) => o.partnerId === partner.id);
    const quotations = state.quotations.filter((q) => q.partnerId === partner.id);
    const commissions = state.commissions.filter((c) => c.partnerId === partner.id);
    const settlements = state.settlements.filter((s) => s.partnerId === partner.id);
    const openRequests = state.serviceRequests.filter(
      (r) => r.categoryCode === partner.categoryCode && (r.status === "OPEN" || r.status === "QUOTING")
    );
    return {
      partner,
      credentials: state.credentials.filter((c) => c.partnerId === partner.id),
      services: state.services.filter((s) => s.partnerId === partner.id),
      packages: state.packages.filter((pk) => pk.partnerId === partner.id),
      openRequests,
      quotations,
      orders,
      commissions,
      settlements,
    };
  },

  listCommissionsAndSettlements(actor: PartnerActorContext) {
    if (!actor.authenticated) {
      throw new PartnerAuthorizationError("Sign in required.", "UNAUTHENTICATED", 401);
    }
    if (actor.isAdmin) {
      return { commissions: state.commissions, settlements: state.settlements };
    }
    const myPartners = new Set(
      state.partners.filter((p) => p.email.toLowerCase() === actor.email.toLowerCase()).map((p) => p.id)
    );
    return {
      commissions: state.commissions.filter((c) => myPartners.has(c.partnerId)),
      settlements: state.settlements.filter((s) => myPartners.has(s.partnerId)),
    };
  },

  createSettlementBatch(actor: PartnerActorContext, partnerId: string, periodLabel: string) {
    if (!actor.isAdmin) {
      throw new PartnerAuthorizationError("Administrator privileges required to issue settlements.");
    }
    const partner = state.partners.find((p) => p.id === partnerId);
    if (!partner) {
      throw new PartnerValidationError("Partner not found.", "PARTNER_NOT_FOUND", 404);
    }
    const accrued = state.commissions.filter(
      (c) => c.partnerId === partner.id && c.status === "ACCRUED"
    );
    if (accrued.length === 0) {
      throw new PartnerValidationError("No accrued commissions/orders pending settlement for this partner.");
    }
    const grossTotalLkr = accrued.reduce((s, c) => s + c.grossOrderLkr, 0);
    const platformCommissionLkr = accrued.reduce((s, c) => s + c.commissionAmountLkr, 0);
    const netPayoutLkr = accrued.reduce((s, c) => s + c.netPartnerPayoutLkr, 0);
    const settlement: PartnerSettlement = {
      id: uid("pset"),
      settlementCode: `SET-2026-${100 + state.settlements.length + 1}`,
      partnerId: partner.id,
      partnerName: partner.businessName,
      periodLabel: periodLabel || "Current Settlement Cycle",
      orderIds: accrued.map((c) => c.orderId),
      grossTotalLkr,
      platformCommissionLkr,
      netPayoutLkr,
      status: "PAID",
      bankReference: `LANKAPAY-${Date.now().toString().slice(-6)}`,
      settledAt: nowIso(),
      createdAt: nowIso(),
    };
    for (const c of accrued) {
      c.status = "SETTLED";
    }
    state.settlements.unshift(settlement);
    return settlement;
  },

  getAdminConfig() {
    return { ...state.adminConfig };
  },

  updateAdminConfig(actor: PartnerActorContext, patch: Partial<PartnerMarketplaceAdminConfig>) {
    if (!actor.isAdmin) {
      throw new PartnerAuthorizationError("Administrator privileges required.");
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
