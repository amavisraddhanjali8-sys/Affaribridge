export type MaintenanceServiceType =
  | "EMERGENCY_REPAIR"
  | "SCHEDULED_MAINTENANCE"
  | "RENOVATION"
  | "UTILITY_CONNECTION"
  | "MOVING_SERVICE"
  | "CLEANING"
  | "INSURANCE_REFERRAL"
  | "FURNITURE_PROCUREMENT"
  | "PROPERTY_IMPROVEMENT";

export type MaintenancePriorityCode = "EMERGENCY" | "HIGH" | "MEDIUM" | "LOW";

export type MaintenanceRequestStatus =
  | "REPORTED"
  | "TRIAGED"
  | "PARTNER_ASSIGNED"
  | "QUOTE_SUBMITTED"
  | "QUOTE_APPROVED"
  | "IN_PROGRESS"
  | "AWAITING_CONFIRMATION"
  | "COMPLETED"
  | "ESCALATED"
  | "CANCELLED";

export type MaintenanceScheduleFrequency =
  | "WEEKLY"
  | "MONTHLY"
  | "QUARTERLY"
  | "SEMI_ANNUAL"
  | "ANNUAL";

export type RenovationStatus =
  | "PLANNING"
  | "APPROVED"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "ON_HOLD";

export type WarrantyClaimStatus =
  | "SUBMITTED"
  | "INSPECTING"
  | "APPROVED"
  | "REPAIRED"
  | "DENIED"
  | "CLOSED";

export type AfterSalesCaseStatus =
  | "OPEN"
  | "INVESTIGATING"
  | "ACTION_PENDING"
  | "RESOLVED"
  | "CLOSED";

export interface MaintenanceCategory {
  id: string;
  code: MaintenanceServiceType;
  name: string;
  description: string;
  defaultPriority: MaintenancePriorityCode;
  baseInspectionFeeLkr: number;
  requiresPartnerQuote: boolean;
  syncToPropertyPassport: boolean;
  active: boolean;
}

export interface MaintenancePriorityRule {
  id: string;
  code: MaintenancePriorityCode;
  label: string;
  responseTargetHours: number;
  resolutionTargetHours: number;
  escalationAfterHours: number;
  escalateToRole: string;
  active: boolean;
}

export interface MaintenanceRequest {
  id: string;
  ticketCode: string;
  propertyId: string;
  propertyTitle: string;
  reportedByUserId?: number | null;
  reportedByName: string;
  reportedByEmail: string;
  serviceType: MaintenanceServiceType;
  priorityCode: MaintenancePriorityCode;
  title: string;
  description: string;
  locationInProperty: string;
  photoUrls: string[];
  videoUrls: string[];
  status: MaintenanceRequestStatus;
  responseDueAt: string;
  resolutionDueAt: string;
  escalated: boolean;
  escalationReason?: string;
  assignedPartnerId?: string;
  assignedPartnerName?: string;
  approvedQuoteId?: string;
  estimatedCostLkr: number;
  actualCostLkr: number;
  customerConfirmed: boolean;
  customerFeedbackRating?: number;
  customerFeedbackNote?: string;
  passportSyncedRecordId?: string;
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface MaintenanceAssignment {
  id: string;
  requestId: string;
  partnerId: string;
  partnerName: string;
  technicianName: string;
  technicianPhone: string;
  assignedByEmail: string;
  scheduledVisitAt: string;
  status: "ASSIGNED" | "EN_ROUTE" | "ON_SITE" | "COMPLETED" | "REASSIGNED";
  createdAt: string;
}

export interface MaintenanceQuote {
  id: string;
  quoteCode: string;
  requestId: string;
  partnerId: string;
  partnerName: string;
  laborLkr: number;
  materialsLkr: number;
  disclosedPlatformFeeLkr: number;
  totalLkr: number;
  estimatedDays: number;
  warrantyMonths: number;
  scopeNotes: string;
  status: "SUBMITTED" | "APPROVED" | "REJECTED";
  approvedByEmail?: string;
  approvedAt?: string;
  createdAt: string;
}

export interface MaintenanceSchedule {
  id: string;
  scheduleCode: string;
  propertyId: string;
  propertyTitle: string;
  assetId?: string;
  serviceType: MaintenanceServiceType;
  title: string;
  frequency: MaintenanceScheduleFrequency;
  assignedPartnerId?: string;
  assignedPartnerName?: string;
  nextDueDate: string;
  lastExecutedAt?: string;
  estimatedCostLkr: number;
  autoGenerateTicket: boolean;
  active: boolean;
  createdAt: string;
}

export interface MaintenanceAsset {
  id: string;
  assetCode: string;
  propertyId: string;
  propertyTitle: string;
  name: string;
  category: string;
  manufacturer: string;
  modelNumber: string;
  serialNumber: string;
  installedDate: string;
  warrantyExpiresAt?: string;
  conditionStatus: "OPTIMAL" | "NEEDS_SERVICE" | "CRITICAL" | "RETIRED";
  lastServicedAt?: string;
  notes: string;
  createdAt: string;
}

export interface AssetServiceHistoryEntry {
  id: string;
  assetId: string;
  requestId?: string;
  serviceDate: string;
  serviceType: MaintenanceServiceType;
  performedBy: string;
  summary: string;
  costLkr: number;
  nextRecommendedDate?: string;
  passportSyncedRecordId?: string;
  createdAt: string;
}

export interface RenovationMilestone {
  id: string;
  projectId: string;
  sequence: number;
  title: string;
  targetDate: string;
  budgetAllocationLkr: number;
  status: "PENDING" | "IN_PROGRESS" | "COMPLETED" | "VERIFIED";
  completedAt?: string;
}

export interface RenovationExpense {
  id: string;
  projectId: string;
  milestoneId?: string;
  category: "MATERIALS" | "LABOR" | "PERMITS" | "DESIGN" | "FIXTURES";
  vendorName: string;
  description: string;
  amountLkr: number;
  incurredDate: string;
  receiptUrl?: string;
  approved: boolean;
}

export interface RenovationProject {
  id: string;
  projectCode: string;
  propertyId: string;
  propertyTitle: string;
  ownerName: string;
  ownerEmail: string;
  leadPartnerId?: string;
  leadPartnerName?: string;
  title: string;
  scopeSummary: string;
  approvedBudgetLkr: number;
  spentTotalLkr: number;
  startDate: string;
  targetCompletionDate: string;
  actualCompletionDate?: string;
  status: RenovationStatus;
  passportSyncedRecordId?: string;
  milestones: RenovationMilestone[];
  expenses: RenovationExpense[];
  createdAt: string;
  updatedAt: string;
}

export interface PropertyWarranty {
  id: string;
  warrantyCode: string;
  propertyId: string;
  propertyTitle: string;
  assetId?: string;
  title: string;
  providerName: string;
  coverageScope: string;
  startDate: string;
  expiryDate: string;
  maxCoverageLkr: number;
  status: "ACTIVE" | "EXPIRED" | "VOIDED";
  certificateUrl?: string;
  createdAt: string;
}

export interface WarrantyClaim {
  id: string;
  claimCode: string;
  warrantyId: string;
  propertyId: string;
  claimantName: string;
  claimantEmail: string;
  incidentDate: string;
  issueDescription: string;
  evidenceUrls: string[];
  claimAmountLkr: number;
  approvedSettlementLkr: number;
  status: WarrantyClaimStatus;
  resolutionNotes: string;
  passportSyncedRecordId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AfterSalesCase {
  id: string;
  caseCode: string;
  propertyId: string;
  propertyTitle: string;
  transactionId?: string;
  customerName: string;
  customerEmail: string;
  caseType: MaintenanceServiceType;
  subject: string;
  description: string;
  status: AfterSalesCaseStatus;
  assignedCoordinator: string;
  satisfactionRating?: number;
  resolutionSummary?: string;
  createdAt: string;
  updatedAt: string;
}

export interface MaintenanceLifecycleAdminConfig {
  defaultEscalationCheckMinutes: number;
  requireCustomerConfirmationBeforeClose: boolean;
  autoSyncCompletedToPassport: boolean;
  preventiveReminderLeadDays: number;
  defaultInspectionPricingLkr: number;
  updatedAt: string;
  updatedByEmail: string;
}

export const DEFAULT_MAINTENANCE_CATEGORIES: MaintenanceCategory[] = [
  {
    id: "mcat-emergency",
    code: "EMERGENCY_REPAIR",
    name: "Emergency Repairs",
    description: "Urgent water leaks, electrical faults, structural damage & lock failures.",
    defaultPriority: "EMERGENCY",
    baseInspectionFeeLkr: 4500,
    requiresPartnerQuote: true,
    syncToPropertyPassport: true,
    active: true,
  },
  {
    id: "mcat-scheduled",
    code: "SCHEDULED_MAINTENANCE",
    name: "Scheduled Preventive Maintenance",
    description: "Periodic HVAC servicing, generator checks, waterproofing & pest control.",
    defaultPriority: "MEDIUM",
    baseInspectionFeeLkr: 3500,
    requiresPartnerQuote: false,
    syncToPropertyPassport: true,
    active: true,
  },
  {
    id: "mcat-renovation",
    code: "RENOVATION",
    name: "Renovations & Structural Upgrades",
    description: "Kitchen/bath remodels, facade thermal glazing & room extensions.",
    defaultPriority: "LOW",
    baseInspectionFeeLkr: 15000,
    requiresPartnerQuote: true,
    syncToPropertyPassport: true,
    active: true,
  },
  {
    id: "mcat-utility",
    code: "UTILITY_CONNECTION",
    name: "Utility Connections & Transfers",
    description: "CEB 3-phase connections, NWSDB water meters & SLT Fibre activations.",
    defaultPriority: "MEDIUM",
    baseInspectionFeeLkr: 3000,
    requiresPartnerQuote: false,
    syncToPropertyPassport: true,
    active: true,
  },
  {
    id: "mcat-moving",
    code: "MOVING_SERVICE",
    name: "Moving & Relocation Services",
    description: "End-to-end packing, insured move-in logistics & unpacking.",
    defaultPriority: "LOW",
    baseInspectionFeeLkr: 0,
    requiresPartnerQuote: true,
    syncToPropertyPassport: false,
    active: true,
  },
  {
    id: "mcat-cleaning",
    code: "CLEANING",
    name: "Deep Cleaning & Sanitization",
    description: "Pre-occupancy deep clean, high-glass façade & post-renovation cleanup.",
    defaultPriority: "LOW",
    baseInspectionFeeLkr: 0,
    requiresPartnerQuote: true,
    syncToPropertyPassport: false,
    active: true,
  },
  {
    id: "mcat-insurance",
    code: "INSURANCE_REFERRAL",
    name: "Property Insurance Referrals",
    description: "Homeowners fire/flood, landlord rent-default & mortgage protection referrals.",
    defaultPriority: "MEDIUM",
    baseInspectionFeeLkr: 0,
    requiresPartnerQuote: false,
    syncToPropertyPassport: true,
    active: true,
  },
  {
    id: "mcat-furniture",
    code: "FURNITURE_PROCUREMENT",
    name: "Furniture & Fixture Procurement",
    description: "Turnkey apartment furnishing, cabinetry & window treatments.",
    defaultPriority: "LOW",
    baseInspectionFeeLkr: 0,
    requiresPartnerQuote: true,
    syncToPropertyPassport: true,
    active: true,
  },
  {
    id: "mcat-improvement",
    code: "PROPERTY_IMPROVEMENT",
    name: "Property Energy & Value Improvements",
    description: "Rooftop solar, battery storage, rainwater harvesting & acoustic glazing.",
    defaultPriority: "LOW",
    baseInspectionFeeLkr: 7500,
    requiresPartnerQuote: true,
    syncToPropertyPassport: true,
    active: true,
  },
];

export const DEFAULT_PRIORITY_RULES: MaintenancePriorityRule[] = [
  {
    id: "mpri-emergency",
    code: "EMERGENCY",
    label: "P1 — Emergency Safety / Habitation",
    responseTargetHours: 2,
    resolutionTargetHours: 8,
    escalationAfterHours: 2,
    escalateToRole: "operations_lead",
    active: true,
  },
  {
    id: "mpri-high",
    code: "HIGH",
    label: "P2 — High Priority Functional Issue",
    responseTargetHours: 8,
    resolutionTargetHours: 24,
    escalationAfterHours: 8,
    escalateToRole: "customer_service_officer",
    active: true,
  },
  {
    id: "mpri-medium",
    code: "MEDIUM",
    label: "P3 — Standard Scheduled Work",
    responseTargetHours: 24,
    resolutionTargetHours: 72,
    escalationAfterHours: 48,
    escalateToRole: "customer_service_officer",
    active: true,
  },
  {
    id: "mpri-low",
    code: "LOW",
    label: "P4 — Planned Enhancement / Inquiry",
    responseTargetHours: 72,
    resolutionTargetHours: 168,
    escalationAfterHours: 120,
    escalateToRole: "admin",
    active: true,
  },
];

export function isSafeMediaUrl(url: string): boolean {
  const trimmed = String(url || "").trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/uploads/") || trimmed.startsWith("/assets/")) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function validateMediaAttachments(photoUrls: string[], videoUrls: string[]) {
  for (const url of photoUrls) {
    if (!isSafeMediaUrl(url)) {
      return { ok: false as const, message: `Unsafe or invalid photo URL: ${url}` };
    }
  }
  for (const url of videoUrls) {
    if (!isSafeMediaUrl(url)) {
      return { ok: false as const, message: `Unsafe or invalid video URL: ${url}` };
    }
  }
  return { ok: true as const };
}

export function computeSlaDeadlines(
  priorityCode: MaintenancePriorityCode,
  createdAtIso: string,
  rules: MaintenancePriorityRule[] = DEFAULT_PRIORITY_RULES
) {
  const rule = rules.find((r) => r.code === priorityCode) || rules[2];
  const baseMs = Date.parse(createdAtIso) || Date.now();
  const responseDueAt = new Date(baseMs + rule.responseTargetHours * 3600_000).toISOString();
  const resolutionDueAt = new Date(baseMs + rule.resolutionTargetHours * 3600_000).toISOString();
  return {
    rule,
    responseDueAt,
    resolutionDueAt,
  };
}

export function computeNextScheduledDate(
  currentIso: string,
  frequency: MaintenanceScheduleFrequency
): string {
  const d = new Date(currentIso.length === 10 ? `${currentIso}T00:00:00Z` : currentIso);
  if (Number.isNaN(d.getTime())) {
    return new Date(Date.now() + 30 * 86400_000).toISOString().slice(0, 10);
  }
  switch (frequency) {
    case "WEEKLY":
      d.setUTCDate(d.getUTCDate() + 7);
      break;
    case "MONTHLY":
      d.setUTCMonth(d.getUTCMonth() + 1);
      break;
    case "QUARTERLY":
      d.setUTCMonth(d.getUTCMonth() + 3);
      break;
    case "SEMI_ANNUAL":
      d.setUTCMonth(d.getUTCMonth() + 6);
      break;
    case "ANNUAL":
      d.setUTCFullYear(d.getUTCFullYear() + 1);
      break;
  }
  return d.toISOString().slice(0, 10);
}

export function summarizeRenovationFinancials(
  approvedBudgetLkr: number,
  milestones: RenovationMilestone[],
  expenses: RenovationExpense[]
) {
  const spentTotalLkr = expenses.reduce((sum, e) => sum + (Number(e.amountLkr) || 0), 0);
  const completedMilestones = milestones.filter(
    (m) => m.status === "COMPLETED" || m.status === "VERIFIED"
  ).length;
  const remainingBudgetLkr = approvedBudgetLkr - spentTotalLkr;
  const budgetUtilizationPct =
    approvedBudgetLkr > 0 ? Math.round((spentTotalLkr / approvedBudgetLkr) * 100) : 0;
  return {
    approvedBudgetLkr,
    spentTotalLkr,
    remainingBudgetLkr,
    budgetUtilizationPct,
    isOverBudget: spentTotalLkr > approvedBudgetLkr,
    completedMilestones,
    totalMilestones: milestones.length,
  };
}

export function isWarrantyActiveForClaim(warranty: PropertyWarranty, incidentDateIso: string) {
  if (warranty.status !== "ACTIVE") {
    return { eligible: false, reason: `Warranty status is ${warranty.status}.` };
  }
  if (incidentDateIso < warranty.startDate) {
    return { eligible: false, reason: "Incident occurred prior to warranty start date." };
  }
  if (incidentDateIso > warranty.expiryDate) {
    return { eligible: false, reason: "Warranty expired prior to the reported incident date." };
  }
  return { eligible: true, reason: "Eligible under active warranty window." };
}

export function buildPassportLifecycleRecord(params: {
  id?: string;
  recordType: "MAINTENANCE" | "RENOVATION" | "WARRANTY";
  title: string;
  date: string;
  expiryDate?: string;
  provider?: string;
  amountLkr?: number;
  notes: string;
}) {
  return {
    id: params.id || `rec-lc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    recordType: params.recordType,
    title: params.title,
    date: params.date.slice(0, 10),
    expiryDate: params.expiryDate ? params.expiryDate.slice(0, 10) : undefined,
    provider: params.provider || "Affari Verified Partner",
    amountLkr: typeof params.amountLkr === "number" ? params.amountLkr : undefined,
    verifiedSource: "Independent Professional" as const,
    notes: params.notes,
  };
}
