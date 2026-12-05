/**
 * AFFARI BRIDGE - RENTAL & TENANCY MANAGEMENT DOMAIN
 * Pure TypeScript domain models, idempotent billing cycle rules, deposit settlement math,
 * fair-housing non-discriminatory screening guards, and lawful notice boundaries.
 */

export type TenancyStatus =
  | "DRAFT"
  | "ACTIVE"
  | "NOTICE_PERIOD"
  | "MOVE_OUT_PENDING"
  | "SETTLED_CLOSED"
  | "TERMINATED";

export type RentalPaymentStatus = "PENDING" | "PARTIAL" | "PAID" | "OVERDUE" | "WAIVED";

export const TENANCY_FAIR_LAWFUL_NOTICE =
  "Tenancy Governance Notice: Tenant screening strictly requires documented applicant consent and prohibits discriminatory criteria. Affari Bridge does NOT impose automatic punitive penalties or execute automated evictions; any dispute or possession recovery must comply with applicable Sri Lankan tenancy law and judicial due process.";

export interface RentalUnitRecord {
  id: number;
  unitCode: string;
  propertyId: string;
  title: string;
  district: string;
  unitType: "APARTMENT" | "HOUSE" | "COMMERCIAL_SUITE" | "OFFICE_FLOOR";
  bedrooms: number;
  floorAreaSqft: number;
  monthlyRentLkr: number;
  securityDepositLkr: number;
  landlordUserId: number | null;
  landlordEmail: string;
  landlordName: string;
  occupancyStatus: "VACANT" | "RESERVED" | "OCCUPIED" | "MAINTENANCE";
  activeTenancyId: number | null;
  createdAt: string;
}

export interface RentalApplicationRecord {
  id: number;
  applicationCode: string;
  rentalUnitId: number;
  unitTitle: string;
  applicantUserId: number | null;
  applicantEmail: string;
  applicantName: string;
  applicantPhone: string;
  intendedMoveInDate: string;
  leaseDurationMonths: number;
  monthlyIncomeLkr: number;
  occupantsCount: number;
  screeningConsentId: number | null;
  screeningConsentGranted: boolean;
  status: "SUBMITTED" | "UNDER_LANDLORD_REVIEW" | "SCREENING_COMPLETED" | "APPROVED" | "DECLINED";
  landlordDecisionNotes: string;
  createdAt: string;
  updatedAt: string;
}

export interface TenantProfileRecord {
  id: number;
  userId: number | null;
  email: string;
  fullName: string;
  occupation: string;
  employerName: string;
  verifiedIncomeBand: string;
  previousLandlordReferenceStatus: "UNCHECKED" | "VERIFIED_POSITIVE" | "NEUTRAL";
  identityVerified: boolean;
  createdAt: string;
}

export interface TenantScreeningConsentRecord {
  id: number;
  applicationId: number;
  applicantEmail: string;
  consentScope: "INCOME_AND_IDENTITY_VERIFICATION" | "REFERENCE_CHECK";
  consentGranted: boolean;
  consentText: string;
  grantedAt: string;
}

export interface TenancyAgreementRecord {
  id: number;
  tenancyCode: string;
  rentalUnitId: number;
  unitTitle: string;
  applicationId: number | null;
  landlordUserId: number | null;
  landlordEmail: string;
  landlordName: string;
  primaryTenantUserId: number | null;
  primaryTenantEmail: string;
  primaryTenantName: string;
  startDate: string;
  endDate: string;
  monthlyRentLkr: number;
  securityDepositLkr: number;
  billingDayOfMonth: number;
  gracePeriodDays: number;
  managementFeePct: number;
  status: TenancyStatus;
  agreementDocumentUrl: string;
  signedAt: string | null;
  closedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TenancyParticipantRecord {
  id: number;
  tenancyId: number;
  email: string;
  name: string;
  participantRole: "LANDLORD" | "PRIMARY_TENANT" | "CO_TENANT" | "GUARANTOR" | "PROPERTY_MANAGER";
  addedAt: string;
}

export interface RentalScheduleRecord {
  id: number;
  tenancyId: number;
  frequency: "MONTHLY" | "QUARTERLY";
  nextBillingDate: string;
  billingDayOfMonth: number;
  baseRentLkr: number;
  maintenanceLevyLkr: number;
  isActive: boolean;
}

export interface RentalInvoiceRecord {
  id: number;
  invoiceCode: string;
  tenancyId: number;
  billingPeriod: string; // e.g., "2026-12"
  idempotencyKey: string; // `${tenancyId}:${billingPeriod}`
  dueDate: string;
  rentAmountLkr: number;
  utilityOrMaintenanceLkr: number;
  totalDueLkr: number;
  amountPaidLkr: number;
  outstandingBalanceLkr: number;
  status: RentalPaymentStatus;
  reminderSentAt: string | null;
  reminderCount: number;
  issuedAt: string;
}

export interface RentalPaymentRecord {
  id: number;
  paymentCode: string;
  invoiceId: number;
  tenancyId: number;
  payerEmail: string;
  amountLkr: number;
  paymentMethod: "BANK_TRANSFER" | "ONLINE_SLIPS" | "CHEQUE" | "STANDING_ORDER";
  referenceNumber: string;
  paidAt: string;
  recordedByEmail: string;
}

export interface RentalReceiptRecord {
  id: number;
  receiptCode: string;
  paymentId: number;
  invoiceId: number;
  tenancyId: number;
  tenantEmail: string;
  landlordEmail: string;
  amountLkr: number;
  billingPeriod: string;
  issuedAt: string;
}

export interface RentalDepositRecord {
  id: number;
  depositCode: string;
  tenancyId: number;
  tenantEmail: string;
  landlordEmail: string;
  heldAmountLkr: number;
  totalDeductionsLkr: number;
  refundableBalanceLkr: number;
  status: "HELD_IN_CUSTODY" | "ADJUSTMENTS_PROPOSED" | "SETTLED_REFUNDED";
  settledAt: string | null;
  createdAt: string;
}

export interface DepositAdjustmentRecord {
  id: number;
  depositId: number;
  tenancyId: number;
  moveOutInspectionId: number | null;
  category: "UNPAID_UTILITY" | "PROPERTY_DAMAGE_REPAIR" | "CLEANING" | "RENT_ARREARS";
  description: string;
  amountLkr: number;
  tenantDisputed: boolean;
  approvedByLandlordEmail: string;
  createdAt: string;
}

export interface RentReviewRecord {
  id: number;
  tenancyId: number;
  previousRentLkr: number;
  proposedRentLkr: number;
  effectiveDate: string;
  rationale: string;
  status: "PROPOSED" | "ACCEPTED_BY_TENANT" | "DECLINED";
  decidedByEmail: string;
  createdAt: string;
}

export interface TenancyRenewalRecord {
  id: number;
  tenancyId: number;
  newEndDate: string;
  newMonthlyRentLkr: number;
  status: "OFFERED" | "SIGNED" | "DECLINED";
  createdAt: string;
}

export interface TenancyNoticeRecord {
  id: number;
  tenancyId: number;
  noticeType:
    | "MAINTENANCE_REQUEST"
    | "MONTHLY_RENT_REMINDER"
    | "NOTICE_TO_VACATE"
    | "ENTRY_INSPECTION_NOTICE";
  title: string;
  message: string;
  priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
  status: "OPEN" | "ACKNOWLEDGED" | "IN_PROGRESS" | "RESOLVED";
  issuedByEmail: string;
  issuedAt: string;
}

export interface MoveInspectionRecord {
  id: number;
  tenancyId: number;
  inspectionType: "MOVE_IN" | "MOVE_OUT";
  inspectedDate: string;
  inspectorName: string;
  overallCondition: "EXCELLENT" | "GOOD" | "FAIR" | "REPAIRS_NEEDED";
  meterReadings: { electricity?: string; water?: string };
  checklist: Array<{ roomOrItem: string; condition: string; estimatedRepairLkr?: number }>;
  signedByLandlord: boolean;
  signedByTenant: boolean;
  notes: string;
  createdAt: string;
}

export interface TenancyStatusHistoryRecord {
  id: number;
  tenancyId: number;
  fromStatus: string;
  toStatus: string;
  reason: string;
  actorEmail: string;
  changedAt: string;
}

export interface RentalAdminConfig {
  defaultPaymentCycle: "MONTHLY" | "QUARTERLY";
  defaultGracePeriodDays: number;
  reminderDaysBeforeDue: number[];
  defaultManagementFeePct: number;
  prohibitAutomaticPenalties: boolean;
  prohibitAutomatedEvictions: boolean;
  prohibitDiscriminatoryScreening: boolean;
  agreementTemplateTitle: string;
  fairLawfulNotice: string;
  updatedAt: string;
  updatedBy: string;
}

export const DEFAULT_RENTAL_ADMIN_CONFIG: RentalAdminConfig = {
  defaultPaymentCycle: "MONTHLY",
  defaultGracePeriodDays: 5,
  reminderDaysBeforeDue: [7, 3, 1],
  defaultManagementFeePct: 6.5,
  prohibitAutomaticPenalties: true,
  prohibitAutomatedEvictions: true,
  prohibitDiscriminatoryScreening: true,
  agreementTemplateTitle: "Sri Lanka Standard Residential & Commercial Tenancy Mandate",
  fairLawfulNotice: TENANCY_FAIR_LAWFUL_NOTICE,
  updatedAt: "2026-01-01T00:00:00.000Z",
  updatedBy: "system",
};

const DISCRIMINATORY_SCREENING_TERMS = [
  "race",
  "ethnicity",
  "religion",
  "caste",
  "gender",
  "marital",
  "pregnant",
  "disability",
  "nationality",
  "ethnic",
];

/**
 * Blocks discriminatory screening rules or decisions, unlawful automatic penalties, and automated eviction actions.
 */
export function assertLawfulTenancyAction(input: {
  actionType: "SCREENING" | "PENALTY" | "EVICTION" | "NOTICE";
  textContent?: string;
  isAutomatedExecution?: boolean;
}): void {
  const txt = (input.textContent || "").toLowerCase();
  if (input.actionType === "SCREENING") {
    const matched = DISCRIMINATORY_SCREENING_TERMS.find((term) => txt.includes(term));
    if (matched) {
      throw new Error(
        `DISCRIMINATORY_SCREENING_PROHIBITED: Fair-housing rules prohibit screening decisions referencing protected attributes ("${matched}").`
      );
    }
  }
  if (input.actionType === "PENALTY" && input.isAutomatedExecution) {
    throw new Error(
      "UNLAWFUL_PENALTY_PROHIBITED: System cannot automatically impose punitive late penalties without lawful contractual assessment."
    );
  }
  if (input.actionType === "EVICTION" || txt.includes("auto_evict") || txt.includes("lockout")) {
    throw new Error(
      "AUTOMATED_EVICTION_PROHIBITED: Automated eviction or self-help lockout actions are illegal. Any eviction must follow Sri Lankan judicial proceedings."
    );
  }
}
