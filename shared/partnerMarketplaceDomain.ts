export type PartnerCategoryCode =
  | "ARCHITECT"
  | "ENGINEER"
  | "SURVEYOR"
  | "VALUER"
  | "CONTRACTOR"
  | "INTERIOR_DESIGNER"
  | "ELECTRICIAN"
  | "PLUMBER"
  | "CLEANING_COMPANY"
  | "MOVING_COMPANY"
  | "INSURANCE_PROVIDER"
  | "SECURITY_PROVIDER"
  | "FURNITURE_SUPPLIER";

export type PartnerOnboardingStatus =
  | "PENDING_REVIEW"
  | "VERIFIED"
  | "SUSPENDED"
  | "REJECTED";

export type CredentialStatus = "PENDING" | "VERIFIED" | "EXPIRED" | "REJECTED";

export type ServiceRequestStatus =
  | "OPEN"
  | "QUOTING"
  | "AWARDED"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "CANCELLED"
  | "DISPUTED";

export type QuotationStatus =
  | "DRAFT"
  | "SUBMITTED"
  | "REVISED"
  | "ACCEPTED"
  | "REJECTED"
  | "WITHDRAWN"
  | "EXPIRED";

export type ServiceOrderStatus =
  | "ASSIGNED"
  | "IN_PROGRESS"
  | "AWAITING_CONFIRMATION"
  | "COMPLETED"
  | "DISPUTED"
  | "CANCELLED";

export type MilestoneStatus = "PENDING" | "IN_PROGRESS" | "SUBMITTED" | "APPROVED" | "REJECTED";

export type SettlementStatus = "PENDING" | "SCHEDULED" | "PAID" | "ON_HOLD";

export interface PartnerCategory {
  id: string;
  code: PartnerCategoryCode;
  name: string;
  description: string;
  licensingBody: string;
  requiresMandatoryCredential: boolean;
  defaultCommissionRatePct: number;
  maxAllowedCommissionPct: number;
  minQualityRating: number;
  active: boolean;
}

export interface PartnerProfile {
  id: string;
  partnerCode: string;
  userId?: number | null;
  businessName: string;
  contactName: string;
  email: string;
  phone: string;
  categoryCode: PartnerCategoryCode;
  registrationNumber: string;
  yearsExperience: number;
  bio: string;
  status: PartnerOnboardingStatus;
  verifiedAt?: string;
  verifiedByEmail?: string;
  averageRating: number;
  completedOrdersCount: number;
  onTimeRatePct: number;
  qualityScore: number;
  disclosedDefaultCommissionPct: number;
  isPreferredPartner: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PartnerCredential {
  id: string;
  partnerId: string;
  credentialType: string;
  licenseNumber: string;
  issuingAuthority: string;
  issuedAt: string;
  expiresAt?: string;
  documentUrl: string;
  status: CredentialStatus;
  verifiedByEmail?: string;
  verifiedAt?: string;
  notes?: string;
}

export interface PartnerServiceArea {
  id: string;
  partnerId: string;
  district: string;
  cities: string[];
  travelSurchargeLkr: number;
  emergencyAvailable: boolean;
}

export interface PartnerService {
  id: string;
  partnerId: string;
  categoryCode: PartnerCategoryCode;
  title: string;
  description: string;
  pricingModel: "FIXED" | "HOURLY" | "PER_SQFT" | "QUOTE_BASED";
  basePriceLkr: number;
  unitLabel: string;
  estimatedDurationDays: number;
  warrantyMonths: number;
  disclosedReferralFeePct: number;
  active: boolean;
  createdAt: string;
}

export interface ServicePackage {
  id: string;
  partnerId: string;
  categoryCode: PartnerCategoryCode;
  title: string;
  summary: string;
  includedDeliverables: string[];
  packagePriceLkr: number;
  estimatedDays: number;
  disclosedReferralFeePct: number;
  active: boolean;
}

export interface ServiceRequestItem {
  id: string;
  requestId: string;
  title: string;
  specification: string;
  quantity: number;
  unit: string;
  estimatedBudgetLkr?: number;
}

export interface ServiceRequest {
  id: string;
  requestCode: string;
  customerUserId?: number | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  propertyId?: string;
  transactionId?: string;
  categoryCode: PartnerCategoryCode;
  title: string;
  description: string;
  district: string;
  preferredStartDate: string;
  budgetCeilingLkr: number;
  allowMultipleQuotations: boolean;
  targetPartnerIds: string[];
  status: ServiceRequestStatus;
  acceptedQuotationId?: string;
  items: ServiceRequestItem[];
  createdAt: string;
  updatedAt: string;
}

export interface QuotationVersion {
  id: string;
  quotationId: string;
  versionNumber: number;
  scopeSummary: string;
  lineItems: Array<{
    label: string;
    quantity: number;
    unitPriceLkr: number;
    subtotalLkr: number;
  }>;
  partnerServiceFeeLkr: number;
  materialsAndThirdPartyLkr: number;
  disclosedReferralFeePct: number;
  disclosedReferralFeeLkr: number;
  customerTotalLkr: number;
  deliveryDays: number;
  warrantyMonths: number;
  validUntil: string;
  commissionDisclosedToCustomer: boolean;
  conflictOfInterestDeclared: boolean;
  conflictDetails: string;
  createdByEmail: string;
  createdAt: string;
}

export interface ServiceQuotation {
  id: string;
  quotationCode: string;
  requestId: string;
  partnerId: string;
  partnerName: string;
  currentVersion: number;
  status: QuotationStatus;
  partnerServiceFeeLkr: number;
  materialsAndThirdPartyLkr: number;
  disclosedReferralFeePct: number;
  disclosedReferralFeeLkr: number;
  customerTotalLkr: number;
  deliveryDays: number;
  warrantyMonths: number;
  validUntil: string;
  commissionDisclosedToCustomer: boolean;
  conflictOfInterestDeclared: boolean;
  conflictDetails: string;
  conflictWaivedByCustomer: boolean;
  versions: QuotationVersion[];
  createdAt: string;
  updatedAt: string;
}

export interface ServiceAssignment {
  id: string;
  orderId: string;
  partnerId: string;
  assigneeName: string;
  assigneeRole: string;
  assignedAt: string;
  status: "ACTIVE" | "COMPLETED" | "REASSIGNED";
}

export interface ServiceMilestone {
  id: string;
  orderId: string;
  sequence: number;
  title: string;
  paymentPct: number;
  amountLkr: number;
  dueDate: string;
  status: MilestoneStatus;
  completedAt?: string;
  approvedByEmail?: string;
}

export interface ServiceDeliverable {
  id: string;
  orderId: string;
  milestoneId?: string;
  title: string;
  fileUrl: string;
  notes: string;
  submittedByEmail: string;
  submittedAt: string;
  verifiedByCustomer: boolean;
}

export interface ServiceDisputeRecord {
  id: string;
  orderId: string;
  raisedByEmail: string;
  reasonCategory: "QUALITY" | "DELAY" | "PRICING_DISCREPANCY" | "UNDISCLOSED_FEE" | "CONFLICT_OF_INTEREST";
  description: string;
  status: "OPEN" | "UNDER_REVIEW" | "RESOLVED" | "ESCALATED";
  resolutionSummary?: string;
  createdAt: string;
  resolvedAt?: string;
}

export interface ServiceOrder {
  id: string;
  orderCode: string;
  requestId: string;
  quotationId: string;
  quotationVersionNumber: number;
  partnerId: string;
  partnerName: string;
  customerName: string;
  customerEmail: string;
  propertyId?: string;
  transactionId?: string;
  categoryCode: PartnerCategoryCode;
  title: string;
  totalAgreedLkr: number;
  disclosedReferralFeeLkr: number;
  netPartnerPayoutLkr: number;
  status: ServiceOrderStatus;
  progressPct: number;
  customerConfirmedCompletion: boolean;
  completionConfirmedAt?: string;
  passportSyncedRecordId?: string;
  assignments: ServiceAssignment[];
  milestones: ServiceMilestone[];
  deliverables: ServiceDeliverable[];
  disputes: ServiceDisputeRecord[];
  createdAt: string;
  updatedAt: string;
}

export interface PartnerReview {
  id: string;
  partnerId: string;
  orderId: string;
  customerName: string;
  customerEmail: string;
  rating: number;
  punctualityScore: number;
  transparencyScore: number;
  comment: string;
  createdAt: string;
}

export interface PartnerCommission {
  id: string;
  orderId: string;
  partnerId: string;
  grossOrderLkr: number;
  disclosedCommissionPct: number;
  commissionAmountLkr: number;
  netPartnerPayoutLkr: number;
  disclosedToCustomerAt: string;
  status: "ACCRUED" | "SETTLED" | "WAIVED_ON_DISPUTE";
  createdAt: string;
}

export interface PartnerSettlement {
  id: string;
  settlementCode: string;
  partnerId: string;
  partnerName: string;
  periodLabel: string;
  orderIds: string[];
  grossTotalLkr: number;
  platformCommissionLkr: number;
  netPayoutLkr: number;
  status: SettlementStatus;
  bankReference?: string;
  settledAt?: string;
  createdAt: string;
}

export interface PartnerMarketplaceAdminConfig {
  requireCredentialBeforeListing: boolean;
  requireDualSidedConflictDisclosure: boolean;
  prohibitUndisclosedReferralCharges: boolean;
  maxQuotesPerRequest: number;
  defaultPlatformCommissionPct: number;
  minimumPartnerQualityScore: number;
  autoSuspendBelowRating: number;
  commissionSettlementCycleDays: number;
  updatedAt: string;
  updatedByEmail: string;
}

export const PARTNER_MARKETPLACE_TRANSPARENCY_NOTICE =
  "All partner quotations must explicitly itemize any platform referral or coordination fee before customer acceptance. Undisclosed referral charges or undeclared related-party conflicts of interest are strictly prohibited.";

export const DEFAULT_PARTNER_CATEGORIES: PartnerCategory[] = [
  {
    id: "pcat-architect",
    code: "ARCHITECT",
    name: "Chartered Architects",
    description: "Concept design, UDA/municipal building plan approvals & structural coordination.",
    licensingBody: "Sri Lanka Institute of Architects (SLIA)",
    requiresMandatoryCredential: true,
    defaultCommissionRatePct: 6,
    maxAllowedCommissionPct: 10,
    minQualityRating: 4.0,
    active: true,
  },
  {
    id: "pcat-engineer",
    code: "ENGINEER",
    name: "Chartered Structural & MEP Engineers",
    description: "Structural integrity inspections, soil testing & MEP engineering sign-offs.",
    licensingBody: "Institution of Engineers Sri Lanka (IESL)",
    requiresMandatoryCredential: true,
    defaultCommissionRatePct: 6,
    maxAllowedCommissionPct: 10,
    minQualityRating: 4.0,
    active: true,
  },
  {
    id: "pcat-surveyor",
    code: "SURVEYOR",
    name: "Licensed Land Surveyors",
    description: "Boundary re-surveys, subdivision plans & cadastral verifications.",
    licensingBody: "Land Survey Council of Sri Lanka",
    requiresMandatoryCredential: true,
    defaultCommissionRatePct: 5,
    maxAllowedCommissionPct: 8,
    minQualityRating: 4.0,
    active: true,
  },
  {
    id: "pcat-valuer",
    code: "VALUER",
    name: "Chartered Property Valuers",
    description: "Market valuation, forced-sale & insurance reinstatement reports.",
    licensingBody: "Institute of Valuers of Sri Lanka (IVSL)",
    requiresMandatoryCredential: true,
    defaultCommissionRatePct: 5,
    maxAllowedCommissionPct: 8,
    minQualityRating: 4.2,
    active: true,
  },
  {
    id: "pcat-contractor",
    code: "CONTRACTOR",
    name: "CIDA Registered Building Contractors",
    description: "Turnkey construction, structural retrofits, waterproofing & civil works.",
    licensingBody: "CIDA (Construction Industry Development Authority)",
    requiresMandatoryCredential: true,
    defaultCommissionRatePct: 7,
    maxAllowedCommissionPct: 12,
    minQualityRating: 4.0,
    active: true,
  },
  {
    id: "pcat-interior",
    code: "INTERIOR_DESIGNER",
    name: "Interior Designers & Fit-Out Studios",
    description: "Residential styling, modular kitchens, lighting plans & commercial fit-outs.",
    licensingBody: "SLIID / Business Registration",
    requiresMandatoryCredential: false,
    defaultCommissionRatePct: 8,
    maxAllowedCommissionPct: 12,
    minQualityRating: 3.8,
    active: true,
  },
  {
    id: "pcat-electrician",
    code: "ELECTRICIAN",
    name: "Certified Electrical & Solar Technicians",
    description: "3-phase rewiring, DB board upgrades, earthing audits & inverter servicing.",
    licensingBody: "CEB / PUCSL Licensed Electrician",
    requiresMandatoryCredential: true,
    defaultCommissionRatePct: 8,
    maxAllowedCommissionPct: 12,
    minQualityRating: 4.0,
    active: true,
  },
  {
    id: "pcat-plumber",
    code: "PLUMBER",
    name: "Master Plumbers & Water Systems",
    description: "Leak diagnostics, pressure pumps, solar hot water & drainage systems.",
    licensingBody: "NWSDB / Trade Certification",
    requiresMandatoryCredential: false,
    defaultCommissionRatePct: 8,
    maxAllowedCommissionPct: 12,
    minQualityRating: 3.9,
    active: true,
  },
  {
    id: "pcat-cleaning",
    code: "CLEANING_COMPANY",
    name: "Deep Cleaning & Hygiene Specialists",
    description: "Post-construction cleaning, move-in sanitization & facade glass washing.",
    licensingBody: "Business Registration & Insurance",
    requiresMandatoryCredential: false,
    defaultCommissionRatePct: 10,
    maxAllowedCommissionPct: 15,
    minQualityRating: 4.0,
    active: true,
  },
  {
    id: "pcat-moving",
    code: "MOVING_COMPANY",
    name: "Relocation & Moving Companies",
    description: "Insured packing, heavy furniture transport & overseas-owner handover storage.",
    licensingBody: "Commercial Fleet & Goods-in-Transit Insurance",
    requiresMandatoryCredential: false,
    defaultCommissionRatePct: 8,
    maxAllowedCommissionPct: 12,
    minQualityRating: 4.0,
    active: true,
  },
  {
    id: "pcat-insurance",
    code: "INSURANCE_PROVIDER",
    name: "Property Insurance Brokers & Underwriters",
    description: "Homeowners fire, flood, title indemnity & landlord protection policies.",
    licensingBody: "IRCSL (Insurance Regulatory Commission of Sri Lanka)",
    requiresMandatoryCredential: true,
    defaultCommissionRatePct: 5,
    maxAllowedCommissionPct: 8,
    minQualityRating: 4.2,
    active: true,
  },
  {
    id: "pcat-security",
    code: "SECURITY_PROVIDER",
    name: "CCTV, Access Control & Guarding Providers",
    description: "Smart perimeter cameras, biometric access locks & 24/7 rapid response.",
    licensingBody: "Ministry of Defence Registration",
    requiresMandatoryCredential: true,
    defaultCommissionRatePct: 8,
    maxAllowedCommissionPct: 12,
    minQualityRating: 4.0,
    active: true,
  },
  {
    id: "pcat-furniture",
    code: "FURNITURE_SUPPLIER",
    name: "Architectural Furniture & Cabinetry Suppliers",
    description: "Custom teak/engineered furniture, acoustic partitions & turnkey packages.",
    licensingBody: "Business Registration & Warranty Guarantee",
    requiresMandatoryCredential: false,
    defaultCommissionRatePct: 7,
    maxAllowedCommissionPct: 12,
    minQualityRating: 4.0,
    active: true,
  },
];

export function calculateCommissionBreakdown(params: {
  partnerServiceFeeLkr: number;
  materialsAndThirdPartyLkr: number;
  disclosedReferralFeePct: number;
}) {
  const serviceFee = Math.max(0, Number(params.partnerServiceFeeLkr) || 0);
  const materials = Math.max(0, Number(params.materialsAndThirdPartyLkr) || 0);
  const pct = Math.max(0, Math.min(35, Number(params.disclosedReferralFeePct) || 0));
  const disclosedReferralFeeLkr = Math.round((serviceFee * pct) / 100);
  const customerTotalLkr = serviceFee + materials + disclosedReferralFeeLkr;
  const netPartnerPayoutLkr = serviceFee + materials;
  return {
    partnerServiceFeeLkr: serviceFee,
    materialsAndThirdPartyLkr: materials,
    disclosedReferralFeePct: pct,
    disclosedReferralFeeLkr,
    netPartnerPayoutLkr,
    customerTotalLkr,
  };
}

export function assertTransparentAndConflictFreeQuotation(input: {
  disclosedReferralFeePct: number;
  hiddenReferralFeeLkr?: number;
  commissionDisclosedToCustomer?: boolean;
  hasRelatedPartyConflict?: boolean;
  conflictOfInterestDeclared?: boolean;
  conflictDetails?: string;
  partnerEmail?: string;
  customerEmail?: string;
  maxAllowedCommissionPct?: number;
}): { ok: true } | { ok: false; code: string; message: string } {
  if (Number(input.hiddenReferralFeeLkr || 0) > 0) {
    return {
      ok: false,
      code: "UNDISCLOSED_FEE_PROHIBITED",
      message:
        "Undisclosed or hidden referral charges are strictly prohibited. Itemize all referral fees transparently.",
    };
  }
  if (input.disclosedReferralFeePct > 0 && input.commissionDisclosedToCustomer === false) {
    return {
      ok: false,
      code: "UNDISCLOSED_FEE_PROHIBITED",
      message:
        "Referral commission must be explicitly disclosed to the customer before submission.",
    };
  }
  if (
    typeof input.maxAllowedCommissionPct === "number" &&
    input.disclosedReferralFeePct > input.maxAllowedCommissionPct
  ) {
    return {
      ok: false,
      code: "COMMISSION_CAP_EXCEEDED",
      message: `Disclosed referral commission (${input.disclosedReferralFeePct}%) exceeds the category cap (${input.maxAllowedCommissionPct}%).`,
    };
  }
  const sameActorConflict =
    Boolean(input.partnerEmail && input.customerEmail) &&
    input.partnerEmail?.trim().toLowerCase() === input.customerEmail?.trim().toLowerCase();
  if ((input.hasRelatedPartyConflict || sameActorConflict) && !input.conflictOfInterestDeclared) {
    return {
      ok: false,
      code: "CONFLICT_OF_INTEREST_PROHIBITED",
      message:
        "Potential conflict of interest detected (self-dealing or related-party overlap). Explicit conflict disclosure is mandatory.",
    };
  }
  if (input.conflictOfInterestDeclared && !String(input.conflictDetails || "").trim()) {
    return {
      ok: false,
      code: "CONFLICT_DETAILS_REQUIRED",
      message: "Provide written details describing the declared conflict of interest.",
    };
  }
  return { ok: true };
}

export function compareQuotationsSideBySide(
  quotations: ServiceQuotation[],
  partnerRatings: Record<string, number>
) {
  return [...quotations]
    .map((q) => ({
      quotationId: q.id,
      quotationCode: q.quotationCode,
      partnerId: q.partnerId,
      partnerName: q.partnerName,
      status: q.status,
      currentVersion: q.currentVersion,
      customerTotalLkr: q.customerTotalLkr,
      disclosedReferralFeePct: q.disclosedReferralFeePct,
      disclosedReferralFeeLkr: q.disclosedReferralFeeLkr,
      deliveryDays: q.deliveryDays,
      warrantyMonths: q.warrantyMonths,
      partnerRating: partnerRatings[q.partnerId] ?? 4.5,
      conflictOfInterestDeclared: q.conflictOfInterestDeclared,
      commissionDisclosedToCustomer: q.commissionDisclosedToCustomer,
    }))
    .sort((a, b) => a.customerTotalLkr - b.customerTotalLkr || a.deliveryDays - b.deliveryDays);
}
