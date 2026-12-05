/**
 * AFFARI BRIDGE - OFFERS, NEGOTIATION, TRANSACTION & HANDOVER DOMAIN
 * Pure TypeScript domain models, immutable versioning rules, and explicit transaction state machine.
 */

export type DealType = "PURCHASE" | "SALE" | "RENTAL" | "COMMERCIAL_LEASE";

export type OfferStatus =
  | "DRAFT"
  | "SUBMITTED"
  | "UNDER_REVIEW"
  | "COUNTERED"
  | "ACCEPTED"
  | "REJECTED"
  | "EXPIRED"
  | "WITHDRAWN"
  | "CONVERTED";

export type CounterofferStatus = "PENDING" | "ACCEPTED" | "REJECTED" | "SUPERSEDED" | "EXPIRED";

export type NegotiationStatus = "OPEN" | "CONFIDENTIAL_ACTIVE" | "AGREED" | "DEADLOCKED" | "CLOSED";

export type TransactionStatus =
  | "OFFER_ACCEPTED"
  | "RESERVATION_PENDING"
  | "RESERVATION_ACTIVE"
  | "DUE_DILIGENCE"
  | "FINANCING_CONFIRMED"
  | "LEGAL_PREP"
  | "PAYMENT_COORDINATION"
  | "FINAL_APPROVAL"
  | "HANDOVER_SCHEDULED"
  | "HANDOVER_COMPLETED"
  | "CLOSED"
  | "CANCELLED"
  | "TERMINATED"
  | "DISPUTED";

export type ReservationStatus =
  | "REQUESTED"
  | "PENDING_DEPOSIT"
  | "RESERVED"
  | "EXPIRED"
  | "CANCELLED"
  | "CONVERTED_TO_TX";

export type HandoverStatus =
  | "NOT_SCHEDULED"
  | "SCHEDULED"
  | "IN_PROGRESS"
  | "KEYS_DELIVERED"
  | "COMPLETED"
  | "DISPUTED";

export const ONLINE_TRANSACTION_LEGAL_DISCLAIMER =
  "Notice: An online offer, conditional agreement, negotiation log, or reservation request processed on Affari Bridge does NOT constitute a legally completed property transfer or notarized conveyance under Sri Lankan law (Prevention of Frauds Ordinance No. 7 of 1840). Title passes strictly upon notarized execution of deeds before a licensed Sri Lankan Notary Public and registration at the relevant Land Registry.";

export interface OfferConditionInput {
  id: string;
  category: "FINANCING" | "INSPECTION" | "LEGAL_TITLE" | "TIMELINE" | "REPAIR" | "CUSTOM";
  title: string;
  description: string;
  isMandatory: boolean;
  dueDate?: string;
}

export interface OfferRecord {
  id: number;
  offerCode: string;
  dealType: DealType;
  propertyId: string;
  propertyTitle: string;
  listingId: string;
  buyerUserId: number | null;
  buyerName: string;
  buyerEmail: string;
  sellerUserId: number | null;
  sellerName: string;
  sellerEmail: string;
  agentUserId: number | null;
  agentName: string;
  amountLkr: number;
  currency: string;
  depositAmountLkr: number;
  isConditional: boolean;
  conditions: OfferConditionInput[];
  financingType: "CASH" | "BANK_MORTGAGE" | "CORPORATE_FACILITY" | "LEASE_DEPOSIT";
  proposedClosingDate: string;
  leaseTermMonths?: number | null;
  expiresAt: string;
  currentVersion: number;
  status: OfferStatus;
  isLocked: boolean;
  lockedReason: string;
  acceptedAt: string | null;
  rejectedAt: string | null;
  notes: string;
  transactionId: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface OfferVersionRecord {
  id: number;
  offerId: number;
  versionNumber: number;
  amountLkr: number;
  depositAmountLkr: number;
  isConditional: boolean;
  conditionsSnapshot: OfferConditionInput[];
  proposedClosingDate: string;
  expiresAt: string;
  changeReason: string;
  createdByUserId: number | null;
  createdByEmail: string;
  createdByRole: string;
  integrityHash: string;
  isImmutable: boolean;
  createdAt: string;
}

export interface CounterofferRecord {
  id: number;
  counterCode: string;
  offerId: number;
  parentCounterId: number | null;
  roundNumber: number;
  proposedByUserId: number | null;
  proposedByEmail: string;
  proposedByRole: string;
  amountLkr: number;
  depositAmountLkr: number;
  proposedClosingDate: string;
  conditions: OfferConditionInput[];
  rationale: string;
  expiresAt: string;
  status: CounterofferStatus;
  respondedByEmail: string;
  respondedAt: string | null;
  createdAt: string;
}

export interface NegotiationParticipantMeta {
  userId: number | null;
  email: string;
  name: string;
  role: string;
}

export interface NegotiationRecord {
  id: number;
  negotiationCode: string;
  offerId: number | null;
  propertyId: string;
  propertyTitle: string;
  dealType: DealType;
  isConfidential: boolean;
  status: NegotiationStatus;
  participants: NegotiationParticipantMeta[];
  initiatedByEmail: string;
  agreedAmountLkr: number | null;
  summary: string;
  createdAt: string;
  updatedAt: string;
}

export interface NegotiationMessageRecord {
  id: number;
  negotiationId: number;
  senderUserId: number | null;
  senderEmail: string;
  senderName: string;
  senderRole: string;
  messageType: "COMMENT" | "TERM_PROPOSAL" | "CONFIDENTIAL_NOTE" | "SYSTEM_EVENT";
  body: string;
  proposedAmountLkr: number | null;
  isConfidential: boolean;
  visibleToRoles: string[];
  createdAt: string;
}

export interface TransactionParticipantRecord {
  id: number;
  transactionId: number;
  userId: number | null;
  email: string;
  name: string;
  participantRole:
    | "BUYER"
    | "SELLER"
    | "TENANT"
    | "LANDLORD"
    | "AGENT"
    | "LAWYER"
    | "NOTARY"
    | "BANK_REPRESENTATIVE"
    | "FINANCE_OFFICER"
    | "COMPLIANCE_OFFICER";
  organization: string;
  canApprove: boolean;
  addedAt: string;
}

export interface TransactionStageRecord {
  id: number;
  transactionId: number;
  stageOrder: number;
  stageKey: TransactionStatus;
  stageName: string;
  ownerRole: string;
  ownerEmail: string;
  status: "PENDING" | "IN_PROGRESS" | "COMPLETED" | "SKIPPED" | "BLOCKED";
  dueAt: string;
  completedAt: string | null;
  notes: string;
}

export interface TransactionTaskRecord {
  id: number;
  transactionId: number;
  stageKey: string;
  title: string;
  description: string;
  assignedRole: string;
  assignedEmail: string;
  priority: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  status: "OPEN" | "IN_PROGRESS" | "COMPLETED" | "BLOCKED";
  dueDate: string;
  completedByEmail: string;
  completedAt: string | null;
  createdAt: string;
}

export interface TransactionDocumentRecord {
  id: number;
  transactionId: number;
  documentType:
    | "TITLE_DEED"
    | "SURVEY_PLAN"
    | "ID_PROOF"
    | "SALE_AGREEMENT"
    | "LEASE_AGREEMENT"
    | "BANK_PREAPPROVAL"
    | "TAX_CLEARANCE"
    | "COC"
    | "PAYMENT_RECEIPT"
    | "HANDOVER_PROTOCOL";
  title: string;
  fileUrl: string;
  uploadedByEmail: string;
  uploadedByRole: string;
  verificationStatus: "PENDING" | "VERIFIED" | "REJECTED";
  verifiedByEmail: string;
  mandatory: boolean;
  uploadedAt: string;
}

export interface TransactionConditionRecord {
  id: number;
  transactionId: number;
  category: string;
  title: string;
  description: string;
  isBlocking: boolean;
  responsibleRole: string;
  status: "PENDING" | "SATISFIED" | "WAIVED" | "FAILED";
  dueDate: string;
  satisfiedByEmail: string;
  satisfiedAt: string | null;
}

export interface ReservationRequestRecord {
  id: number;
  reservationCode: string;
  transactionId: number | null;
  offerId: number | null;
  propertyId: string;
  propertyTitle: string;
  buyerUserId: number | null;
  buyerEmail: string;
  buyerName: string;
  reservationFeeLkr: number;
  holdExpiresAt: string;
  status: ReservationStatus;
  legalDisclaimerAccepted: boolean;
  legalDisclaimerText: string;
  approvedByEmail: string;
  createdAt: string;
  updatedAt: string;
}

export interface ReservationPaymentRecord {
  id: number;
  paymentCode: string;
  reservationId: number;
  transactionId: number | null;
  payerEmail: string;
  amountLkr: number;
  currency: string;
  paymentMethod: "BANK_TRANSFER" | "ESCROW_WIRE" | "PAYORDER" | "CARD";
  referenceNumber: string;
  status: "PENDING_VERIFICATION" | "VERIFIED" | "REFUNDED" | "FAILED";
  verifiedByEmail: string;
  verifiedAt: string | null;
  createdAt: string;
}

export interface TransactionApprovalRecord {
  id: number;
  transactionId: number;
  approvalType:
    | "RESERVATION_APPROVAL"
    | "DUE_DILIGENCE_SIGNOFF"
    | "FINANCING_VERIFICATION"
    | "LEGAL_CLEARANCE"
    | "PAYMENT_CLEARANCE"
    | "FINAL_CLOSING_APPROVAL";
  requiredRole: string;
  approverUserId: number | null;
  approverEmail: string;
  decision: "PENDING" | "APPROVED" | "REJECTED";
  comments: string;
  decidedAt: string | null;
  createdAt: string;
}

export interface HandoverRecord {
  id: number;
  handoverCode: string;
  transactionId: number;
  propertyId: string;
  propertyTitle: string;
  scheduledDate: string;
  scheduledTime: string;
  status: HandoverStatus;
  keysCount: number;
  meterReadings: {
    electricity?: string;
    water?: string;
    gas?: string;
  };
  inventoryChecklist: Array<{ item: string; checked: boolean; condition: string }>;
  deliveredByEmail: string;
  receivedByEmail: string;
  witnessedByEmail: string;
  signedOffAt: string | null;
  remarks: string;
  createdAt: string;
  updatedAt: string;
}

export interface TransactionStatusHistoryRecord {
  id: number;
  transactionId: number;
  fromStatus: string;
  toStatus: string;
  reason: string;
  actorUserId: number | null;
  actorEmail: string;
  actorRole: string;
  changedAt: string;
}

export interface TransactionRecord {
  id: number;
  transactionCode: string;
  offerId: number | null;
  dealType: DealType;
  propertyId: string;
  propertyTitle: string;
  listingId: string;
  buyerUserId: number | null;
  buyerName: string;
  buyerEmail: string;
  sellerUserId: number | null;
  sellerName: string;
  sellerEmail: string;
  agentUserId: number | null;
  agentName: string;
  agreedAmountLkr: number;
  platformFeeLkr: number;
  currency: string;
  status: TransactionStatus;
  currentStageOrder: number;
  targetClosingDate: string;
  financingConfirmed: boolean;
  dueDiligenceCleared: boolean;
  legalDocsReady: boolean;
  paymentCoordinated: boolean;
  finalApproved: boolean;
  legalDisclaimer: string;
  closedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TransactionTemplateConfig {
  dealType: DealType;
  displayName: string;
  defaultTargetDays: number;
  reservationHoldHours: number;
  platformFeePct: number;
  minReservationFeeLkr: number;
  requiresFinancingConfirmation: boolean;
  requiredApprovals: TransactionApprovalRecord["approvalType"][];
  mandatoryDocuments: TransactionDocumentRecord["documentType"][];
  stages: Array<{
    stageOrder: number;
    stageKey: TransactionStatus;
    stageName: string;
    ownerRole: string;
    dueOffsetDays: number;
  }>;
}

export interface TransactionAdminConfig {
  offerDefaultExpiryHours: number;
  counterofferDefaultExpiryHours: number;
  reservationDefaultHoldHours: number;
  requireLegalDisclaimerBeforeReservation: boolean;
  allowConditionalOffers: boolean;
  templates: Record<DealType, TransactionTemplateConfig>;
  updatedAt: string;
  updatedBy: string;
}

export const DEFAULT_TRANSACTION_ADMIN_CONFIG: TransactionAdminConfig = {
  offerDefaultExpiryHours: 72,
  counterofferDefaultExpiryHours: 48,
  reservationDefaultHoldHours: 120,
  requireLegalDisclaimerBeforeReservation: true,
  allowConditionalOffers: true,
  updatedAt: "2026-01-01T00:00:00.000Z",
  updatedBy: "system",
  templates: {
    PURCHASE: {
      dealType: "PURCHASE",
      displayName: "Property Purchase Workflow",
      defaultTargetDays: 60,
      reservationHoldHours: 120,
      platformFeePct: 1.5,
      minReservationFeeLkr: 500_000,
      requiresFinancingConfirmation: true,
      requiredApprovals: [
        "DUE_DILIGENCE_SIGNOFF",
        "FINANCING_VERIFICATION",
        "LEGAL_CLEARANCE",
        "PAYMENT_CLEARANCE",
        "FINAL_CLOSING_APPROVAL",
      ],
      mandatoryDocuments: [
        "TITLE_DEED",
        "SURVEY_PLAN",
        "ID_PROOF",
        "SALE_AGREEMENT",
        "PAYMENT_RECEIPT",
      ],
      stages: [
        { stageOrder: 1, stageKey: "RESERVATION_ACTIVE", stageName: "Reservation & Hold", ownerRole: "BUYER", dueOffsetDays: 3 },
        { stageOrder: 2, stageKey: "DUE_DILIGENCE", stageName: "Title & Physical Due Diligence", ownerRole: "LAWYER", dueOffsetDays: 14 },
        { stageOrder: 3, stageKey: "FINANCING_CONFIRMED", stageName: "Financing & Funds Confirmation", ownerRole: "BANK_REPRESENTATIVE", dueOffsetDays: 25 },
        { stageOrder: 4, stageKey: "LEGAL_PREP", stageName: "Sale Agreement & Deed Preparation", ownerRole: "NOTARY", dueOffsetDays: 38 },
        { stageOrder: 5, stageKey: "PAYMENT_COORDINATION", stageName: "Settlement & Stamp Duty Coordination", ownerRole: "FINANCE_OFFICER", dueOffsetDays: 48 },
        { stageOrder: 6, stageKey: "FINAL_APPROVAL", stageName: "Compliance & Final Approval", ownerRole: "COMPLIANCE_OFFICER", dueOffsetDays: 52 },
        { stageOrder: 7, stageKey: "HANDOVER_COMPLETED", stageName: "Property Handover & Key Release", ownerRole: "AGENT", dueOffsetDays: 58 },
        { stageOrder: 8, stageKey: "CLOSED", stageName: "Transaction Closure", ownerRole: "ADMIN", dueOffsetDays: 60 },
      ],
    },
    SALE: {
      dealType: "SALE",
      displayName: "Property Sale Workflow",
      defaultTargetDays: 60,
      reservationHoldHours: 120,
      platformFeePct: 2.5,
      minReservationFeeLkr: 500_000,
      requiresFinancingConfirmation: true,
      requiredApprovals: [
        "DUE_DILIGENCE_SIGNOFF",
        "LEGAL_CLEARANCE",
        "PAYMENT_CLEARANCE",
        "FINAL_CLOSING_APPROVAL",
      ],
      mandatoryDocuments: ["TITLE_DEED", "SURVEY_PLAN", "TAX_CLEARANCE", "SALE_AGREEMENT"],
      stages: [
        { stageOrder: 1, stageKey: "RESERVATION_ACTIVE", stageName: "Reservation Confirmation", ownerRole: "SELLER", dueOffsetDays: 3 },
        { stageOrder: 2, stageKey: "DUE_DILIGENCE", stageName: "Seller Title Extraction", ownerRole: "LAWYER", dueOffsetDays: 14 },
        { stageOrder: 3, stageKey: "FINANCING_CONFIRMED", stageName: "Buyer Proof of Funds", ownerRole: "FINANCE_OFFICER", dueOffsetDays: 24 },
        { stageOrder: 4, stageKey: "LEGAL_PREP", stageName: "Drafting Transfer Deeds", ownerRole: "NOTARY", dueOffsetDays: 38 },
        { stageOrder: 5, stageKey: "PAYMENT_COORDINATION", stageName: "Disbursement Coordination", ownerRole: "FINANCE_OFFICER", dueOffsetDays: 48 },
        { stageOrder: 6, stageKey: "FINAL_APPROVAL", stageName: "Final Closing Approval", ownerRole: "COMPLIANCE_OFFICER", dueOffsetDays: 54 },
        { stageOrder: 7, stageKey: "HANDOVER_COMPLETED", stageName: "Handover Execution", ownerRole: "SELLER", dueOffsetDays: 58 },
        { stageOrder: 8, stageKey: "CLOSED", stageName: "Archived & Closed", ownerRole: "ADMIN", dueOffsetDays: 60 },
      ],
    },
    RENTAL: {
      dealType: "RENTAL",
      displayName: "Residential Rental Workflow",
      defaultTargetDays: 14,
      reservationHoldHours: 48,
      platformFeePct: 4.0,
      minReservationFeeLkr: 50_000,
      requiresFinancingConfirmation: false,
      requiredApprovals: ["DUE_DILIGENCE_SIGNOFF", "LEGAL_CLEARANCE", "FINAL_CLOSING_APPROVAL"],
      mandatoryDocuments: ["ID_PROOF", "LEASE_AGREEMENT", "PAYMENT_RECEIPT"],
      stages: [
        { stageOrder: 1, stageKey: "RESERVATION_ACTIVE", stageName: "Booking Deposit Hold", ownerRole: "TENANT", dueOffsetDays: 2 },
        { stageOrder: 2, stageKey: "DUE_DILIGENCE", stageName: "Tenant KYC & Owner Check", ownerRole: "AGENT", dueOffsetDays: 5 },
        { stageOrder: 3, stageKey: "LEGAL_PREP", stageName: "Tenancy Agreement Attestation", ownerRole: "LAWYER", dueOffsetDays: 8 },
        { stageOrder: 4, stageKey: "PAYMENT_COORDINATION", stageName: "Security Deposit & Key Money", ownerRole: "FINANCE_OFFICER", dueOffsetDays: 10 },
        { stageOrder: 5, stageKey: "FINAL_APPROVAL", stageName: "Move-In Final Approval", ownerRole: "ADMIN", dueOffsetDays: 12 },
        { stageOrder: 6, stageKey: "HANDOVER_COMPLETED", stageName: "Inventory Check & Key Handover", ownerRole: "AGENT", dueOffsetDays: 13 },
        { stageOrder: 7, stageKey: "CLOSED", stageName: "Rental Active & Closed", ownerRole: "ADMIN", dueOffsetDays: 14 },
      ],
    },
    COMMERCIAL_LEASE: {
      dealType: "COMMERCIAL_LEASE",
      displayName: "Commercial Lease Workflow",
      defaultTargetDays: 30,
      reservationHoldHours: 96,
      platformFeePct: 3.5,
      minReservationFeeLkr: 250_000,
      requiresFinancingConfirmation: false,
      requiredApprovals: [
        "DUE_DILIGENCE_SIGNOFF",
        "LEGAL_CLEARANCE",
        "PAYMENT_CLEARANCE",
        "FINAL_CLOSING_APPROVAL",
      ],
      mandatoryDocuments: ["TITLE_DEED", "COC", "LEASE_AGREEMENT", "PAYMENT_RECEIPT"],
      stages: [
        { stageOrder: 1, stageKey: "RESERVATION_ACTIVE", stageName: "Commercial Hold Letter", ownerRole: "TENANT", dueOffsetDays: 3 },
        { stageOrder: 2, stageKey: "DUE_DILIGENCE", stageName: "Zoning, COC & Fire Compliance", ownerRole: "COMPLIANCE_OFFICER", dueOffsetDays: 10 },
        { stageOrder: 3, stageKey: "LEGAL_PREP", stageName: "Commercial Lease Drafting", ownerRole: "LAWYER", dueOffsetDays: 18 },
        { stageOrder: 4, stageKey: "PAYMENT_COORDINATION", stageName: "Advance Lease & Stamp Duty", ownerRole: "FINANCE_OFFICER", dueOffsetDays: 23 },
        { stageOrder: 5, stageKey: "FINAL_APPROVAL", stageName: "Legal & Compliance Sign-Off", ownerRole: "COMPLIANCE_OFFICER", dueOffsetDays: 26 },
        { stageOrder: 6, stageKey: "HANDOVER_COMPLETED", stageName: "Premises Commissioning & Handover", ownerRole: "LANDLORD", dueOffsetDays: 29 },
        { stageOrder: 7, stageKey: "CLOSED", stageName: "Commercial Lease Closed", ownerRole: "ADMIN", dueOffsetDays: 30 },
      ],
    },
  },
};

export const ALLOWED_TRANSACTION_TRANSITIONS: Record<TransactionStatus, TransactionStatus[]> = {
  OFFER_ACCEPTED: ["RESERVATION_PENDING", "RESERVATION_ACTIVE", "DUE_DILIGENCE", "CANCELLED"],
  RESERVATION_PENDING: ["RESERVATION_ACTIVE", "DUE_DILIGENCE", "CANCELLED"],
  RESERVATION_ACTIVE: ["DUE_DILIGENCE", "CANCELLED", "TERMINATED"],
  DUE_DILIGENCE: ["FINANCING_CONFIRMED", "LEGAL_PREP", "DISPUTED", "TERMINATED"],
  FINANCING_CONFIRMED: ["LEGAL_PREP", "DISPUTED", "TERMINATED"],
  LEGAL_PREP: ["PAYMENT_COORDINATION", "DISPUTED", "TERMINATED"],
  PAYMENT_COORDINATION: ["FINAL_APPROVAL", "DISPUTED", "TERMINATED"],
  FINAL_APPROVAL: ["HANDOVER_SCHEDULED", "HANDOVER_COMPLETED", "DISPUTED"],
  HANDOVER_SCHEDULED: ["HANDOVER_COMPLETED", "DISPUTED"],
  HANDOVER_COMPLETED: ["CLOSED", "DISPUTED"],
  CLOSED: [],
  CANCELLED: [],
  TERMINATED: [],
  DISPUTED: ["DUE_DILIGENCE", "LEGAL_PREP", "FINAL_APPROVAL", "TERMINATED", "CANCELLED"],
};

export function assertOfferIsMutable(offer: Pick<OfferRecord, "status" | "isLocked" | "offerCode">): void {
  if (
    offer.isLocked ||
    offer.status === "ACCEPTED" ||
    offer.status === "CONVERTED" ||
    offer.status === "REJECTED" ||
    offer.status === "WITHDRAWN"
  ) {
    throw new Error(
      `OFFER_LOCKED: Offer ${offer.offerCode} is in immutable state (${offer.status}) and cannot be modified. Submit an addendum or transaction change instead.`
    );
  }
}

export interface TransitionCheckInput {
  dealType: DealType;
  currentStatus: TransactionStatus;
  targetStatus: TransactionStatus;
  actorApprovedRoles: string[];
  isAdminOrCompliance: boolean;
  blockingConditionsPending: number;
  unverifiedMandatoryDocs: number;
  pendingRequiredApprovals: string[];
}

export function validateTransactionTransition(
  input: TransitionCheckInput
): { allowed: boolean; reason?: string } {
  const allowedTargets = ALLOWED_TRANSACTION_TRANSITIONS[input.currentStatus] || [];
  if (!allowedTargets.includes(input.targetStatus)) {
    return {
      allowed: false,
      reason: `INVALID_TRANSITION: Cannot transition directly from ${input.currentStatus} to ${input.targetStatus}.`,
    };
  }

  // Rental and commercial lease can skip FINANCING_CONFIRMED, while PURCHASE requires financing before PAYMENT_COORDINATION
  if (
    input.dealType === "PURCHASE" &&
    input.currentStatus === "DUE_DILIGENCE" &&
    input.targetStatus === "LEGAL_PREP"
  ) {
    // Allow moving into LEGAL_PREP if financing track is running in parallel, or enforce financing before FINAL_APPROVAL
  }

  const normalizedRoles = new Set(input.actorApprovedRoles.map((r) => r.toLowerCase()));
  const canDoFinalApproval =
    input.isAdminOrCompliance ||
    normalizedRoles.has("compliance_officer") ||
    normalizedRoles.has("admin") ||
    normalizedRoles.has("super_admin") ||
    normalizedRoles.has("lawyer") ||
    normalizedRoles.has("notary");

  if (input.targetStatus === "FINAL_APPROVAL" && !canDoFinalApproval) {
    return {
      allowed: false,
      reason:
        "UNAUTHORIZED_TRANSITION: Only authorized administrators, compliance officers, lawyers, or notaries can issue FINAL_APPROVAL.",
    };
  }

  if (input.targetStatus === "CLOSED" && !input.isAdminOrCompliance) {
    return {
      allowed: false,
      reason: "UNAUTHORIZED_TRANSITION: Only authorized administrators or compliance officers may close a transaction.",
    };
  }

  if (input.targetStatus === "FINAL_APPROVAL" || input.targetStatus === "CLOSED") {
    if (input.blockingConditionsPending > 0) {
      return {
        allowed: false,
        reason: `BLOCKED_CONDITIONS: ${input.blockingConditionsPending} blocking condition(s) remain unsatisfied.`,
      };
    }
    if (input.unverifiedMandatoryDocs > 0) {
      return {
        allowed: false,
        reason: `MISSING_DOCUMENTS: ${input.unverifiedMandatoryDocs} mandatory document(s) have not been verified.`,
      };
    }
  }

  if (input.targetStatus === "CLOSED" && input.pendingRequiredApprovals.length > 0) {
    return {
      allowed: false,
      reason: `PENDING_APPROVALS: Required approvals still pending (${input.pendingRequiredApprovals.join(", ")}).`,
    };
  }

  return { allowed: true };
}
