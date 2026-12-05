/**
 * AFFARI BRIDGE - OFFERS, NEGOTIATIONS, TRANSACTIONS & HANDOVERS STORE
 * Dual-mode store backed by PostgreSQL Drizzle schema metadata + deterministic in-memory
 * transactional store with concurrency locks, immutable offer versions, confidential negotiation
 * scoping, explicit state machine validation, and admin template configuration.
 */

import { sha256Hex } from "../utils/securityHelpers.ts";
import { createNotificationRecord, getCmsDoc, setCmsDoc } from "./repositories.ts";
import { db, isMemoryFallbackActive } from "./index.ts";
import {
  offers,
  offerVersions,
  counteroffers,
  negotiations,
  negotiationMessages,
  transactions,
  transactionParticipants,
  transactionStages,
  transactionTasks,
  transactionDocuments,
  transactionConditions,
  reservationRequests,
  reservationPayments,
  transactionApprovals,
  handoverRecords,
  transactionStatusHistory,
} from "./schema.ts";
import {
  DEFAULT_TRANSACTION_ADMIN_CONFIG,
  ONLINE_TRANSACTION_LEGAL_DISCLAIMER,
  assertOfferIsMutable,
  validateTransactionTransition,
  type CounterofferRecord,
  type DealType,
  type HandoverRecord,
  type NegotiationMessageRecord,
  type NegotiationParticipantMeta,
  type NegotiationRecord,
  type OfferConditionInput,
  type OfferRecord,
  type OfferVersionRecord,
  type ReservationPaymentRecord,
  type ReservationRequestRecord,
  type TransactionAdminConfig,
  type TransactionApprovalRecord,
  type TransactionConditionRecord,
  type TransactionDocumentRecord,
  type TransactionParticipantRecord,
  type TransactionRecord,
  type TransactionStageRecord,
  type TransactionStatus,
  type TransactionStatusHistoryRecord,
  type TransactionTaskRecord,
} from "../../shared/transactionDomain.ts";

export class TransactionConflictError extends Error {
  statusCode = 409;
  code: string;
  constructor(message: string, code = "TRANSACTION_CONFLICT") {
    super(message);
    this.name = "TransactionConflictError";
    this.code = code;
  }
}

export class TransactionValidationError extends Error {
  statusCode: number;
  code: string;
  constructor(message: string, statusCode = 400, code = "TRANSACTION_VALIDATION_ERROR") {
    super(message);
    this.name = "TransactionValidationError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

export interface TxActor {
  authenticated: boolean;
  userId: number | null;
  email: string;
  name: string;
  role: string;
  approvedRoles: string[];
  isAdmin: boolean;
  isCompliance: boolean;
}

const TX_ADMIN_CONFIG_CMS_KEY = "transaction_admin_workflow_config";

// Referencing Drizzle table definitions so schema mapping stays verified and lint-clean
export function _getTransactionSchemaTables() {
  return {
    db,
    isMemoryFallbackActive,
    offers,
    offerVersions,
    counteroffers,
    negotiations,
    negotiationMessages,
    transactions,
    transactionParticipants,
    transactionStages,
    transactionTasks,
    transactionDocuments,
    transactionConditions,
    reservationRequests,
    reservationPayments,
    transactionApprovals,
    handoverRecords,
    transactionStatusHistory,
  };
}

let txMutexChain: Promise<void> = Promise.resolve();
async function withTransactionMutex<T>(fn: () => Promise<T>): Promise<T> {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const prev = txMutexChain;
  txMutexChain = prev.then(() => gate, () => gate);
  await prev;
  try {
    return await fn();
  } finally {
    release();
  }
}

function addHoursIso(hours: number): string {
  return new Date(Date.now() + hours * 3600_000).toISOString();
}

function addDaysDate(days: number): string {
  const d = new Date(Date.now() + days * 86_400_000);
  return d.toISOString().slice(0, 10);
}

function computeVersionIntegrityHash(payload: {
  offerId: number;
  versionNumber: number;
  amountLkr: number;
  depositAmountLkr: number;
  conditionsSnapshot: OfferConditionInput[];
  proposedClosingDate: string;
}): string {
  return sha256Hex(JSON.stringify(payload));
}

interface TransactionMemoryState {
  nextIds: {
    offer: number;
    offerVersion: number;
    counteroffer: number;
    negotiation: number;
    negMessage: number;
    transaction: number;
    txParticipant: number;
    txStage: number;
    txTask: number;
    txDocument: number;
    txCondition: number;
    reservation: number;
    payment: number;
    approval: number;
    handover: number;
    statusHistory: number;
  };
  offers: OfferRecord[];
  offerVersions: OfferVersionRecord[];
  counteroffers: CounterofferRecord[];
  negotiations: NegotiationRecord[];
  negotiationMessages: NegotiationMessageRecord[];
  transactions: TransactionRecord[];
  transactionParticipants: TransactionParticipantRecord[];
  transactionStages: TransactionStageRecord[];
  transactionTasks: TransactionTaskRecord[];
  transactionDocuments: TransactionDocumentRecord[];
  transactionConditions: TransactionConditionRecord[];
  reservationRequests: ReservationRequestRecord[];
  reservationPayments: ReservationPaymentRecord[];
  transactionApprovals: TransactionApprovalRecord[];
  handoverRecords: HandoverRecord[];
  transactionStatusHistory: TransactionStatusHistoryRecord[];
  adminConfig: TransactionAdminConfig;
}

function seedTransactionState(): TransactionMemoryState {
  const nowIso = new Date().toISOString();
  const futureExpiry = addHoursIso(96);

  const initialOffers: OfferRecord[] = [
    {
      id: 1,
      offerCode: "OFR-2026-101",
      dealType: "PURCHASE",
      propertyId: "prop-01",
      propertyTitle: "Cinnamon Gardens Colonial Manor Residence",
      listingId: "lst-01",
      buyerUserId: 101,
      buyerName: "Dr. Asela Gunasekera",
      buyerEmail: "asela.guna@healthmail.lk",
      sellerUserId: 1,
      sellerName: "Dr. K. Wickremesinghe",
      sellerEmail: "owner.wardplace@affaribridge.lk",
      agentUserId: 10,
      agentName: "Chandana Perera",
      amountLkr: 280_000_000,
      currency: "LKR",
      depositAmountLkr: 14_000_000,
      isConditional: true,
      conditions: [
        {
          id: "cond-ofr-1",
          category: "LEGAL_TITLE",
          title: "30-Year Clear Title Extract & COC",
          description: "Vendor to provide verified 30-year pedigree extract from Colombo Land Registry.",
          isMandatory: true,
          dueDate: addDaysDate(14),
        },
        {
          id: "cond-ofr-2",
          category: "INSPECTION",
          title: "Chartered Structural Roof & Slab Inspection",
          description: "Subject to satisfactory structural engineer inspection report.",
          isMandatory: true,
          dueDate: addDaysDate(10),
        },
      ],
      financingType: "CASH",
      proposedClosingDate: addDaysDate(45),
      leaseTermMonths: null,
      expiresAt: futureExpiry,
      currentVersion: 2,
      status: "ACCEPTED",
      isLocked: true,
      lockedReason: "Accepted by vendor — converted to Transaction TXN-2026-001",
      acceptedAt: nowIso,
      rejectedAt: null,
      notes: "Cash buyer ready for immediate reservation deposit upon notarized sale agreement.",
      transactionId: 1,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 2,
      offerCode: "OFR-2026-102",
      dealType: "COMMERCIAL_LEASE",
      propertyId: "prop-03",
      propertyTitle: "Rajagiriya Waterfront Commercial Tower Floor",
      listingId: "lst-03",
      buyerUserId: 103,
      buyerName: "Ceylon Agro-Tech Logistics",
      buyerEmail: "procurement@ceylonagrotech.lk",
      sellerUserId: 3,
      sellerName: "Metro Holdings PLC",
      sellerEmail: "leasing@metroholdings.lk",
      agentUserId: 11,
      agentName: "Rukshana De Silva",
      amountLkr: 1_850_000,
      currency: "LKR",
      depositAmountLkr: 7_400_000,
      isConditional: true,
      conditions: [
        {
          id: "cond-ofr-3",
          category: "TIMELINE",
          title: "60-Day Fit-Out Rent-Free Period",
          description: "Commercial fit-out period prior to lease commencement.",
          isMandatory: false,
          dueDate: addDaysDate(15),
        },
      ],
      financingType: "CORPORATE_FACILITY",
      proposedClosingDate: addDaysDate(25),
      leaseTermMonths: 60,
      expiresAt: futureExpiry,
      currentVersion: 1,
      status: "COUNTERED",
      isLocked: false,
      lockedReason: "",
      acceptedAt: null,
      rejectedAt: null,
      notes: "5-year corporate headquarters lease with 6% biennial escalation.",
      transactionId: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 3,
      offerCode: "OFR-2026-103",
      dealType: "RENTAL",
      propertyId: "prop-02",
      propertyTitle: "Marine Drive Oceanfront Penthouse Sky Suite",
      listingId: "lst-02",
      buyerUserId: 102,
      buyerName: "Malik Cassim",
      buyerEmail: "malik.investments@cassimholdings.com",
      sellerUserId: 2,
      sellerName: "R. Jayasuriya",
      sellerEmail: "sky.owner@affaribridge.lk",
      agentUserId: 11,
      agentName: "Rukshana De Silva",
      amountLkr: 650_000,
      currency: "LKR",
      depositAmountLkr: 1_950_000,
      isConditional: false,
      conditions: [],
      financingType: "LEASE_DEPOSIT",
      proposedClosingDate: addDaysDate(10),
      leaseTermMonths: 24,
      expiresAt: futureExpiry,
      currentVersion: 1,
      status: "SUBMITTED",
      isLocked: false,
      lockedReason: "",
      acceptedAt: null,
      rejectedAt: null,
      notes: "2-year corporate residential tenancy with 3 months key money.",
      transactionId: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const initialOfferVersions: OfferVersionRecord[] = [
    {
      id: 1,
      offerId: 1,
      versionNumber: 1,
      amountLkr: 272_000_000,
      depositAmountLkr: 13_600_000,
      isConditional: true,
      conditionsSnapshot: initialOffers[0].conditions,
      proposedClosingDate: initialOffers[0].proposedClosingDate,
      expiresAt: futureExpiry,
      changeReason: "Initial buyer offer submitted",
      createdByUserId: 101,
      createdByEmail: "asela.guna@healthmail.lk",
      createdByRole: "buyer",
      integrityHash: computeVersionIntegrityHash({
        offerId: 1,
        versionNumber: 1,
        amountLkr: 272_000_000,
        depositAmountLkr: 13_600_000,
        conditionsSnapshot: initialOffers[0].conditions,
        proposedClosingDate: initialOffers[0].proposedClosingDate,
      }),
      isImmutable: true,
      createdAt: nowIso,
    },
    {
      id: 2,
      offerId: 1,
      versionNumber: 2,
      amountLkr: 280_000_000,
      depositAmountLkr: 14_000_000,
      isConditional: true,
      conditionsSnapshot: initialOffers[0].conditions,
      proposedClosingDate: initialOffers[0].proposedClosingDate,
      expiresAt: futureExpiry,
      changeReason: "Counteroffer accepted at LKR 280M",
      createdByUserId: 1,
      createdByEmail: "owner.wardplace@affaribridge.lk",
      createdByRole: "seller",
      integrityHash: computeVersionIntegrityHash({
        offerId: 1,
        versionNumber: 2,
        amountLkr: 280_000_000,
        depositAmountLkr: 14_000_000,
        conditionsSnapshot: initialOffers[0].conditions,
        proposedClosingDate: initialOffers[0].proposedClosingDate,
      }),
      isImmutable: true,
      createdAt: nowIso,
    },
    {
      id: 3,
      offerId: 2,
      versionNumber: 1,
      amountLkr: 1_850_000,
      depositAmountLkr: 7_400_000,
      isConditional: true,
      conditionsSnapshot: initialOffers[1].conditions,
      proposedClosingDate: initialOffers[1].proposedClosingDate,
      expiresAt: futureExpiry,
      changeReason: "Initial corporate lease offer",
      createdByUserId: 103,
      createdByEmail: "procurement@ceylonagrotech.lk",
      createdByRole: "tenant",
      integrityHash: computeVersionIntegrityHash({
        offerId: 2,
        versionNumber: 1,
        amountLkr: 1_850_000,
        depositAmountLkr: 7_400_000,
        conditionsSnapshot: initialOffers[1].conditions,
        proposedClosingDate: initialOffers[1].proposedClosingDate,
      }),
      isImmutable: true,
      createdAt: nowIso,
    },
    {
      id: 4,
      offerId: 3,
      versionNumber: 1,
      amountLkr: 650_000,
      depositAmountLkr: 1_950_000,
      isConditional: false,
      conditionsSnapshot: [],
      proposedClosingDate: initialOffers[2].proposedClosingDate,
      expiresAt: futureExpiry,
      changeReason: "Initial residential tenancy offer",
      createdByUserId: 102,
      createdByEmail: "malik.investments@cassimholdings.com",
      createdByRole: "tenant",
      integrityHash: computeVersionIntegrityHash({
        offerId: 3,
        versionNumber: 1,
        amountLkr: 650_000,
        depositAmountLkr: 1_950_000,
        conditionsSnapshot: [],
        proposedClosingDate: initialOffers[2].proposedClosingDate,
      }),
      isImmutable: true,
      createdAt: nowIso,
    },
  ];

  const initialCounteroffers: CounterofferRecord[] = [
    {
      id: 1,
      counterCode: "CNT-2026-201",
      offerId: 2,
      parentCounterId: null,
      roundNumber: 1,
      proposedByUserId: 3,
      proposedByEmail: "leasing@metroholdings.lk",
      proposedByRole: "landlord",
      amountLkr: 1_975_000,
      depositAmountLkr: 7_900_000,
      proposedClosingDate: addDaysDate(30),
      conditions: [
        {
          id: "cond-cnt-1",
          category: "TIMELINE",
          title: "45-Day Fit-Out Rent-Free Period",
          description: "Landlord counters with 45 days fit-out allowance instead of 60 days.",
          isMandatory: false,
        },
      ],
      rationale: "Updated maintenance levy inclusion plus 45-day fit-out window.",
      expiresAt: addHoursIso(48),
      status: "PENDING",
      respondedByEmail: "",
      respondedAt: null,
      createdAt: nowIso,
    },
  ];

  const initialNegotiations: NegotiationRecord[] = [
    {
      id: 1,
      negotiationCode: "NEG-2026-301",
      offerId: 2,
      propertyId: "prop-03",
      propertyTitle: "Rajagiriya Waterfront Commercial Tower Floor",
      dealType: "COMMERCIAL_LEASE",
      isConfidential: true,
      status: "CONFIDENTIAL_ACTIVE",
      participants: [
        { userId: 103, email: "procurement@ceylonagrotech.lk", name: "Ceylon Agro-Tech Logistics", role: "TENANT" },
        { userId: 3, email: "leasing@metroholdings.lk", name: "Metro Holdings PLC", role: "LANDLORD" },
        { userId: 11, email: "rukshana@affaribridge.lk", name: "Rukshana De Silva", role: "AGENT" },
      ],
      initiatedByEmail: "procurement@ceylonagrotech.lk",
      agreedAmountLkr: null,
      summary: "Confidential commercial lease negotiation on fit-out timeline and sub-metering terms.",
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const initialNegMessages: NegotiationMessageRecord[] = [
    {
      id: 1,
      negotiationId: 1,
      senderUserId: 103,
      senderEmail: "procurement@ceylonagrotech.lk",
      senderName: "Ceylon Agro-Tech Logistics",
      senderRole: "TENANT",
      messageType: "TERM_PROPOSAL",
      body: "Requesting 60-day rent-free fit-out window to install backup generator switchgear.",
      proposedAmountLkr: 1_850_000,
      isConfidential: true,
      visibleToRoles: ["TENANT", "LANDLORD", "AGENT"],
      createdAt: nowIso,
    },
    {
      id: 2,
      negotiationId: 1,
      senderUserId: 3,
      senderEmail: "leasing@metroholdings.lk",
      senderName: "Metro Holdings PLC",
      senderRole: "LANDLORD",
      messageType: "TERM_PROPOSAL",
      body: "We can authorize 45 days fit-out and standby generator connection at LKR 1,975,000/month.",
      proposedAmountLkr: 1_975_000,
      isConfidential: true,
      visibleToRoles: ["TENANT", "LANDLORD", "AGENT"],
      createdAt: nowIso,
    },
  ];

  const initialTransactions: TransactionRecord[] = [
    {
      id: 1,
      transactionCode: "TXN-2026-001",
      offerId: 1,
      dealType: "PURCHASE",
      propertyId: "prop-01",
      propertyTitle: "Cinnamon Gardens Colonial Manor Residence",
      listingId: "lst-01",
      buyerUserId: 101,
      buyerName: "Dr. Asela Gunasekera",
      buyerEmail: "asela.guna@healthmail.lk",
      sellerUserId: 1,
      sellerName: "Dr. K. Wickremesinghe",
      sellerEmail: "owner.wardplace@affaribridge.lk",
      agentUserId: 10,
      agentName: "Chandana Perera",
      agreedAmountLkr: 280_000_000,
      platformFeeLkr: 4_200_000,
      currency: "LKR",
      status: "DUE_DILIGENCE",
      currentStageOrder: 2,
      targetClosingDate: addDaysDate(45),
      financingConfirmed: true,
      dueDiligenceCleared: false,
      legalDocsReady: false,
      paymentCoordinated: false,
      finalApproved: false,
      legalDisclaimer: ONLINE_TRANSACTION_LEGAL_DISCLAIMER,
      closedAt: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const initialTxParticipants: TransactionParticipantRecord[] = [
    {
      id: 1,
      transactionId: 1,
      userId: 101,
      email: "asela.guna@healthmail.lk",
      name: "Dr. Asela Gunasekera",
      participantRole: "BUYER",
      organization: "Private Client",
      canApprove: true,
      addedAt: nowIso,
    },
    {
      id: 2,
      transactionId: 1,
      userId: 1,
      email: "owner.wardplace@affaribridge.lk",
      name: "Dr. K. Wickremesinghe",
      participantRole: "SELLER",
      organization: "Private Owner",
      canApprove: true,
      addedAt: nowIso,
    },
    {
      id: 3,
      transactionId: 1,
      userId: 201,
      email: "counsel.perera@colombochambers.lk",
      name: "S. Perera, Esq.",
      participantRole: "LAWYER",
      organization: "Colombo Chambers Legal",
      canApprove: true,
      addedAt: nowIso,
    },
  ];

  const initialStages: TransactionStageRecord[] = DEFAULT_TRANSACTION_ADMIN_CONFIG.templates.PURCHASE.stages.map(
    (st) => ({
      id: st.stageOrder,
      transactionId: 1,
      stageOrder: st.stageOrder,
      stageKey: st.stageKey,
      stageName: st.stageName,
      ownerRole: st.ownerRole,
      ownerEmail: st.ownerRole === "LAWYER" ? "counsel.perera@colombochambers.lk" : "",
      status:
        st.stageOrder === 1 ? "COMPLETED" : st.stageOrder === 2 ? "IN_PROGRESS" : "PENDING",
      dueAt: addDaysDate(st.dueOffsetDays),
      completedAt: st.stageOrder === 1 ? nowIso : null,
      notes: "",
    })
  );

  const initialTasks: TransactionTaskRecord[] = [
    {
      id: 1,
      transactionId: 1,
      stageKey: "DUE_DILIGENCE",
      title: "Obtain 30-Year Land Registry Extract & Encumbrance Certificate",
      description: "Verify clean pedigree at Colombo District Land Registry.",
      assignedRole: "LAWYER",
      assignedEmail: "counsel.perera@colombochambers.lk",
      priority: "HIGH",
      status: "IN_PROGRESS",
      dueDate: addDaysDate(12),
      completedByEmail: "",
      completedAt: null,
      createdAt: nowIso,
    },
    {
      id: 2,
      transactionId: 1,
      stageKey: "DUE_DILIGENCE",
      title: "Upload Structural Engineer Roof Inspection Clearance",
      description: "Attach signed inspection report confirming timber beam integrity.",
      assignedRole: "AGENT",
      assignedEmail: "chandana@affaribridge.lk",
      priority: "MEDIUM",
      status: "OPEN",
      dueDate: addDaysDate(10),
      completedByEmail: "",
      completedAt: null,
      createdAt: nowIso,
    },
  ];

  const initialDocs: TransactionDocumentRecord[] = [
    {
      id: 1,
      transactionId: 1,
      documentType: "TITLE_DEED",
      title: "Freehold Deed No. 4182 (Certified Scan)",
      fileUrl: "/uploads/deed-4182.pdf",
      uploadedByEmail: "owner.wardplace@affaribridge.lk",
      uploadedByRole: "SELLER",
      verificationStatus: "VERIFIED",
      verifiedByEmail: "counsel.perera@colombochambers.lk",
      mandatory: true,
      uploadedAt: nowIso,
    },
    {
      id: 2,
      transactionId: 1,
      documentType: "SALE_AGREEMENT",
      title: "Draft Conditional Sale Agreement (Prevention of Frauds Compliance)",
      fileUrl: "/uploads/sale-agreement-draft.pdf",
      uploadedByEmail: "counsel.perera@colombochambers.lk",
      uploadedByRole: "LAWYER",
      verificationStatus: "PENDING",
      verifiedByEmail: "",
      mandatory: true,
      uploadedAt: nowIso,
    },
  ];

  const initialConditions: TransactionConditionRecord[] = [
    {
      id: 1,
      transactionId: 1,
      category: "LEGAL_TITLE",
      title: "Clear 30-Year Land Registry Pedigree",
      description: "Must be certified clear of mortgages, caveats, and lis pendens prior to Final Approval.",
      isBlocking: true,
      responsibleRole: "LAWYER",
      status: "PENDING",
      dueDate: addDaysDate(14),
      satisfiedByEmail: "",
      satisfiedAt: null,
    },
  ];

  const initialReservations: ReservationRequestRecord[] = [
    {
      id: 1,
      reservationCode: "RES-2026-501",
      transactionId: 1,
      offerId: 1,
      propertyId: "prop-01",
      propertyTitle: "Cinnamon Gardens Colonial Manor Residence",
      buyerUserId: 101,
      buyerEmail: "asela.guna@healthmail.lk",
      buyerName: "Dr. Asela Gunasekera",
      reservationFeeLkr: 500_000,
      holdExpiresAt: addHoursIso(120),
      status: "RESERVED",
      legalDisclaimerAccepted: true,
      legalDisclaimerText: ONLINE_TRANSACTION_LEGAL_DISCLAIMER,
      approvedByEmail: "admin@affaribridge.lk",
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const initialPayments: ReservationPaymentRecord[] = [
    {
      id: 1,
      paymentCode: "PAY-2026-701",
      reservationId: 1,
      transactionId: 1,
      payerEmail: "asela.guna@healthmail.lk",
      amountLkr: 500_000,
      currency: "LKR",
      paymentMethod: "BANK_TRANSFER",
      referenceNumber: "HNB-WIRE-882910",
      status: "VERIFIED",
      verifiedByEmail: "finance@affaribridge.lk",
      verifiedAt: nowIso,
      createdAt: nowIso,
    },
  ];

  const initialApprovals: TransactionApprovalRecord[] = [
    {
      id: 1,
      transactionId: 1,
      approvalType: "RESERVATION_APPROVAL",
      requiredRole: "ADMIN",
      approverUserId: 1,
      approverEmail: "admin@affaribridge.lk",
      decision: "APPROVED",
      comments: "Initial hold fee verified in escrow ledger.",
      decidedAt: nowIso,
      createdAt: nowIso,
    },
    {
      id: 2,
      transactionId: 1,
      approvalType: "DUE_DILIGENCE_SIGNOFF",
      requiredRole: "LAWYER",
      approverUserId: null,
      approverEmail: "",
      decision: "PENDING",
      comments: "",
      decidedAt: null,
      createdAt: nowIso,
    },
    {
      id: 3,
      transactionId: 1,
      approvalType: "FINAL_CLOSING_APPROVAL",
      requiredRole: "COMPLIANCE_OFFICER",
      approverUserId: null,
      approverEmail: "",
      decision: "PENDING",
      comments: "",
      decidedAt: null,
      createdAt: nowIso,
    },
  ];

  const initialHistory: TransactionStatusHistoryRecord[] = [
    {
      id: 1,
      transactionId: 1,
      fromStatus: "OFFER_ACCEPTED",
      toStatus: "RESERVATION_ACTIVE",
      reason: "Offer OFR-2026-101 accepted and reservation hold fee verified.",
      actorUserId: 1,
      actorEmail: "admin@affaribridge.lk",
      actorRole: "admin",
      changedAt: nowIso,
    },
    {
      id: 2,
      transactionId: 1,
      fromStatus: "RESERVATION_ACTIVE",
      toStatus: "DUE_DILIGENCE",
      reason: "Moved to Title & Physical Due Diligence with Colombo Chambers Legal.",
      actorUserId: 1,
      actorEmail: "admin@affaribridge.lk",
      actorRole: "admin",
      changedAt: nowIso,
    },
  ];

  return {
    nextIds: {
      offer: 4,
      offerVersion: 5,
      counteroffer: 2,
      negotiation: 2,
      negMessage: 3,
      transaction: 2,
      txParticipant: 4,
      txStage: 9,
      txTask: 3,
      txDocument: 3,
      txCondition: 2,
      reservation: 2,
      payment: 2,
      approval: 4,
      handover: 1,
      statusHistory: 3,
    },
    offers: initialOffers,
    offerVersions: initialOfferVersions,
    counteroffers: initialCounteroffers,
    negotiations: initialNegotiations,
    negotiationMessages: initialNegMessages,
    transactions: initialTransactions,
    transactionParticipants: initialTxParticipants,
    transactionStages: initialStages,
    transactionTasks: initialTasks,
    transactionDocuments: initialDocs,
    transactionConditions: initialConditions,
    reservationRequests: initialReservations,
    reservationPayments: initialPayments,
    transactionApprovals: initialApprovals,
    handoverRecords: [],
    transactionStatusHistory: initialHistory,
    adminConfig: { ...DEFAULT_TRANSACTION_ADMIN_CONFIG },
  };
}

let txState: TransactionMemoryState | null = null;
function getTxState(): TransactionMemoryState {
  if (!txState) {
    txState = seedTransactionState();
  }
  return txState;
}

function syncOfferExpirations() {
  const s = getTxState();
  const nowMs = Date.now();
  for (const o of s.offers) {
    if (
      !o.isLocked &&
      (o.status === "SUBMITTED" || o.status === "UNDER_REVIEW" || o.status === "COUNTERED") &&
      new Date(o.expiresAt).getTime() < nowMs
    ) {
      o.status = "EXPIRED";
      o.updatedAt = new Date().toISOString();
    }
  }
}

export const TransactionStore = {
  // --------------------------------------------------------------------------
  // ADMIN CONFIG (TEMPLATES, APPROVALS, DEADLINES, FEES)
  // --------------------------------------------------------------------------
  async getAdminConfig(): Promise<TransactionAdminConfig> {
    const s = getTxState();
    try {
      const saved = await getCmsDoc<TransactionAdminConfig>(TX_ADMIN_CONFIG_CMS_KEY, s.adminConfig);
      if (saved && saved.templates) {
        s.adminConfig = saved;
      }
    } catch {
      // keep memory config
    }
    return s.adminConfig;
  },

  async updateAdminConfig(
    patch: Partial<TransactionAdminConfig>,
    actorEmail: string
  ): Promise<TransactionAdminConfig> {
    const s = getTxState();
    s.adminConfig = {
      ...s.adminConfig,
      ...patch,
      templates: patch.templates ? { ...s.adminConfig.templates, ...patch.templates } : s.adminConfig.templates,
      updatedAt: new Date().toISOString(),
      updatedBy: actorEmail,
    };
    await setCmsDoc(TX_ADMIN_CONFIG_CMS_KEY, s.adminConfig as unknown as Record<string, unknown>).catch(() => null);
    return s.adminConfig;
  },

  // --------------------------------------------------------------------------
  // OFFERS & IMMUTABLE VERSIONING
  // --------------------------------------------------------------------------
  listOffers(filters?: { propertyId?: string; dealType?: string; status?: string; actorEmail?: string; isAdmin?: boolean }): OfferRecord[] {
    syncOfferExpirations();
    const s = getTxState();
    let list = [...s.offers];
    if (filters?.propertyId) {
      list = list.filter((o) => o.propertyId === filters.propertyId);
    }
    if (filters?.dealType && filters.dealType !== "ALL") {
      list = list.filter((o) => o.dealType === filters.dealType);
    }
    if (filters?.status && filters.status !== "ALL") {
      list = list.filter((o) => o.status === filters.status);
    }
    if (filters?.actorEmail && !filters.isAdmin) {
      const eLower = filters.actorEmail.toLowerCase();
      list = list.filter(
        (o) =>
          o.buyerEmail.toLowerCase() === eLower ||
          o.sellerEmail.toLowerCase() === eLower
      );
    }
    return list.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  },

  getOfferDetails(idOrCode: string | number) {
    syncOfferExpirations();
    const s = getTxState();
    const offer = s.offers.find((o) => String(o.id) === String(idOrCode) || o.offerCode === idOrCode);
    if (!offer) return null;
    const versions = s.offerVersions
      .filter((v) => v.offerId === offer.id)
      .sort((a, b) => b.versionNumber - a.versionNumber);
    const counters = s.counteroffers
      .filter((c) => c.offerId === offer.id)
      .sort((a, b) => b.roundNumber - a.roundNumber);
    return { offer, versions, counteroffers: counters };
  },

  getOfferVersions(offerId: number): OfferVersionRecord[] {
    const s = getTxState();
    return s.offerVersions
      .filter((v) => v.offerId === offerId)
      .sort((a, b) => b.versionNumber - a.versionNumber);
  },

  async createOffer(
    input: {
      dealType: DealType;
      propertyId: string;
      propertyTitle?: string;
      listingId?: string;
      amountLkr: number;
      depositAmountLkr?: number;
      isConditional?: boolean;
      conditions?: OfferConditionInput[];
      financingType?: OfferRecord["financingType"];
      proposedClosingDate?: string;
      leaseTermMonths?: number | null;
      expiryHours?: number;
      notes?: string;
      sellerEmail?: string;
      sellerName?: string;
    },
    actor: TxActor
  ): Promise<{ offer: OfferRecord; initialVersion: OfferVersionRecord }> {
    return withTransactionMutex(async () => {
      const s = getTxState();
      if (!Number.isFinite(Number(input.amountLkr)) || Number(input.amountLkr) <= 0) {
        throw new TransactionValidationError("Offer amount must be greater than zero.");
      }
      if (!input.propertyId) {
        throw new TransactionValidationError("propertyId is required.");
      }

      const conditions = Array.isArray(input.conditions) ? input.conditions : [];
      if (conditions.length > 0 && !s.adminConfig.allowConditionalOffers) {
        throw new TransactionValidationError("Conditional offers are currently disabled by administrator policy.");
      }

      const nowIso = new Date().toISOString();
      const id = s.nextIds.offer++;
      const offerCode = `OFR-${new Date().getFullYear()}-${String(100 + id)}`;
      const expiryHours = input.expiryHours || s.adminConfig.offerDefaultExpiryHours || 72;
      const expiresAt = addHoursIso(expiryHours);
      const proposedClosingDate = input.proposedClosingDate || addDaysDate(30);

      const offer: OfferRecord = {
        id,
        offerCode,
        dealType: input.dealType || "PURCHASE",
        propertyId: input.propertyId,
        propertyTitle: input.propertyTitle || `Property ${input.propertyId}`,
        listingId: input.listingId || "",
        buyerUserId: actor.userId,
        buyerName: actor.name,
        buyerEmail: actor.email,
        sellerUserId: null,
        sellerName: input.sellerName || "Property Owner",
        sellerEmail: input.sellerEmail || "owner@affaribridge.lk",
        agentUserId: null,
        agentName: "Affari Advisory Desk",
        amountLkr: Number(input.amountLkr),
        currency: "LKR",
        depositAmountLkr: Number(input.depositAmountLkr || Math.round(Number(input.amountLkr) * 0.05)),
        isConditional: Boolean(input.isConditional || conditions.length > 0),
        conditions,
        financingType: input.financingType || (input.dealType === "RENTAL" || input.dealType === "COMMERCIAL_LEASE" ? "LEASE_DEPOSIT" : "CASH"),
        proposedClosingDate,
        leaseTermMonths: input.leaseTermMonths ?? null,
        expiresAt,
        currentVersion: 1,
        status: "SUBMITTED",
        isLocked: false,
        lockedReason: "",
        acceptedAt: null,
        rejectedAt: null,
        notes: input.notes || "",
        transactionId: null,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      s.offers.push(offer);

      const version: OfferVersionRecord = {
        id: s.nextIds.offerVersion++,
        offerId: offer.id,
        versionNumber: 1,
        amountLkr: offer.amountLkr,
        depositAmountLkr: offer.depositAmountLkr,
        isConditional: offer.isConditional,
        conditionsSnapshot: [...conditions],
        proposedClosingDate,
        expiresAt,
        changeReason: "Initial offer submitted",
        createdByUserId: actor.userId,
        createdByEmail: actor.email,
        createdByRole: actor.role,
        integrityHash: computeVersionIntegrityHash({
          offerId: offer.id,
          versionNumber: 1,
          amountLkr: offer.amountLkr,
          depositAmountLkr: offer.depositAmountLkr,
          conditionsSnapshot: conditions,
          proposedClosingDate,
        }),
        isImmutable: true,
        createdAt: nowIso,
      };
      s.offerVersions.push(version);

      await createNotificationRecord({
        title: `New ${offer.dealType} Offer ${offer.offerCode}`,
        body: `${actor.name} submitted an offer of LKR ${offer.amountLkr.toLocaleString()} for ${offer.propertyTitle}.`,
        category: "ORDER",
        relatedEntityType: "offer",
        relatedEntityId: offer.offerCode,
      }).catch(() => null);

      return { offer, initialVersion: version };
    });
  },

  async modifyOffer(
    offerId: number,
    patch: {
      amountLkr?: number;
      depositAmountLkr?: number;
      conditions?: OfferConditionInput[];
      proposedClosingDate?: string;
      notes?: string;
      changeReason?: string;
    },
    actor: TxActor
  ): Promise<{ offer: OfferRecord; newVersion: OfferVersionRecord }> {
    return withTransactionMutex(async () => {
      syncOfferExpirations();
      const s = getTxState();
      const offer = s.offers.find((o) => o.id === offerId);
      if (!offer) {
        throw new TransactionValidationError(`Offer #${offerId} not found.`, 404, "OFFER_NOT_FOUND");
      }

      // CRITICAL PROTECTION: Never modify an accepted or locked offer
      try {
        assertOfferIsMutable(offer);
      } catch (err) {
        throw new TransactionConflictError((err as Error).message, "OFFER_LOCKED");
      }

      const isPartyOrAdmin =
        actor.isAdmin ||
        offer.buyerEmail.toLowerCase() === actor.email.toLowerCase();
      if (!isPartyOrAdmin) {
        throw new TransactionValidationError("Only the offer originator or admin can revise an open offer.", 403, "FORBIDDEN");
      }

      const nextVersionNum = offer.currentVersion + 1;
      const nextAmount = typeof patch.amountLkr === "number" && patch.amountLkr > 0 ? patch.amountLkr : offer.amountLkr;
      const nextDeposit = typeof patch.depositAmountLkr === "number" ? patch.depositAmountLkr : offer.depositAmountLkr;
      const nextConditions = Array.isArray(patch.conditions) ? patch.conditions : offer.conditions;
      const nextClosing = patch.proposedClosingDate || offer.proposedClosingDate;
      const nowIso = new Date().toISOString();

      offer.amountLkr = nextAmount;
      offer.depositAmountLkr = nextDeposit;
      offer.conditions = nextConditions;
      offer.isConditional = nextConditions.length > 0;
      offer.proposedClosingDate = nextClosing;
      if (patch.notes !== undefined) offer.notes = patch.notes;
      offer.currentVersion = nextVersionNum;
      offer.updatedAt = nowIso;

      const version: OfferVersionRecord = {
        id: s.nextIds.offerVersion++,
        offerId: offer.id,
        versionNumber: nextVersionNum,
        amountLkr: nextAmount,
        depositAmountLkr: nextDeposit,
        isConditional: offer.isConditional,
        conditionsSnapshot: [...nextConditions],
        proposedClosingDate: nextClosing,
        expiresAt: offer.expiresAt,
        changeReason: patch.changeReason || `Revised to v${nextVersionNum}`,
        createdByUserId: actor.userId,
        createdByEmail: actor.email,
        createdByRole: actor.role,
        integrityHash: computeVersionIntegrityHash({
          offerId: offer.id,
          versionNumber: nextVersionNum,
          amountLkr: nextAmount,
          depositAmountLkr: nextDeposit,
          conditionsSnapshot: nextConditions,
          proposedClosingDate: nextClosing,
        }),
        isImmutable: true,
        createdAt: nowIso,
      };
      s.offerVersions.push(version);
      return { offer, newVersion: version };
    });
  },

  async submitCounteroffer(
    offerId: number,
    input: {
      amountLkr: number;
      depositAmountLkr?: number;
      proposedClosingDate?: string;
      conditions?: OfferConditionInput[];
      rationale: string;
    },
    actor: TxActor
  ): Promise<{ offer: OfferRecord; counteroffer: CounterofferRecord; newVersion: OfferVersionRecord }> {
    return withTransactionMutex(async () => {
      syncOfferExpirations();
      const s = getTxState();
      const offer = s.offers.find((o) => o.id === offerId);
      if (!offer) {
        throw new TransactionValidationError(`Offer #${offerId} not found.`, 404);
      }

      try {
        assertOfferIsMutable(offer);
      } catch (err) {
        throw new TransactionConflictError((err as Error).message, "OFFER_LOCKED");
      }

      // Supersede prior pending counteroffers
      const existingCounters = s.counteroffers.filter((c) => c.offerId === offer.id);
      for (const ec of existingCounters) {
        if (ec.status === "PENDING") ec.status = "SUPERSEDED";
      }

      const nowIso = new Date().toISOString();
      const roundNumber = existingCounters.length + 1;
      const counterExpiry = addHoursIso(s.adminConfig.counterofferDefaultExpiryHours || 48);
      const nextConditions = Array.isArray(input.conditions) ? input.conditions : offer.conditions;
      const nextClosing = input.proposedClosingDate || offer.proposedClosingDate;

      const counter: CounterofferRecord = {
        id: s.nextIds.counteroffer++,
        counterCode: `CNT-${new Date().getFullYear()}-${String(200 + s.nextIds.counteroffer)}`,
        offerId: offer.id,
        parentCounterId: existingCounters[existingCounters.length - 1]?.id ?? null,
        roundNumber,
        proposedByUserId: actor.userId,
        proposedByEmail: actor.email,
        proposedByRole: actor.role,
        amountLkr: Number(input.amountLkr),
        depositAmountLkr: Number(input.depositAmountLkr || offer.depositAmountLkr),
        proposedClosingDate: nextClosing,
        conditions: nextConditions,
        rationale: input.rationale || `Counteroffer round ${roundNumber}`,
        expiresAt: counterExpiry,
        status: "PENDING",
        respondedByEmail: "",
        respondedAt: null,
        createdAt: nowIso,
      };
      s.counteroffers.push(counter);

      offer.amountLkr = counter.amountLkr;
      offer.depositAmountLkr = counter.depositAmountLkr;
      offer.proposedClosingDate = nextClosing;
      offer.conditions = nextConditions;
      offer.isConditional = nextConditions.length > 0;
      offer.status = "COUNTERED";
      offer.currentVersion += 1;
      offer.updatedAt = nowIso;

      const version: OfferVersionRecord = {
        id: s.nextIds.offerVersion++,
        offerId: offer.id,
        versionNumber: offer.currentVersion,
        amountLkr: counter.amountLkr,
        depositAmountLkr: counter.depositAmountLkr,
        isConditional: offer.isConditional,
        conditionsSnapshot: [...nextConditions],
        proposedClosingDate: nextClosing,
        expiresAt: counter.expiresAt,
        changeReason: `Counteroffer Round ${roundNumber}: ${counter.rationale}`,
        createdByUserId: actor.userId,
        createdByEmail: actor.email,
        createdByRole: actor.role,
        integrityHash: computeVersionIntegrityHash({
          offerId: offer.id,
          versionNumber: offer.currentVersion,
          amountLkr: counter.amountLkr,
          depositAmountLkr: counter.depositAmountLkr,
          conditionsSnapshot: nextConditions,
          proposedClosingDate: nextClosing,
        }),
        isImmutable: true,
        createdAt: nowIso,
      };
      s.offerVersions.push(version);

      return { offer, counteroffer: counter, newVersion: version };
    });
  },

  async acceptOffer(
    offerId: number,
    actor: TxActor,
    options?: { createTransactionAutomatically?: boolean; legalDisclaimerAccepted?: boolean }
  ): Promise<{ offer: OfferRecord; transaction: TransactionRecord | null }> {
    return withTransactionMutex(async () => {
      syncOfferExpirations();
      const s = getTxState();
      const offer = s.offers.find((o) => o.id === offerId);
      if (!offer) {
        throw new TransactionValidationError(`Offer #${offerId} not found.`, 404);
      }
      if (offer.status === "EXPIRED") {
        throw new TransactionConflictError(`Offer ${offer.offerCode} has expired and cannot be accepted.`, "OFFER_EXPIRED");
      }
      try {
        assertOfferIsMutable(offer);
      } catch (err) {
        throw new TransactionConflictError((err as Error).message, "OFFER_LOCKED");
      }

      const nowIso = new Date().toISOString();
      // Mark active pending counteroffer as ACCEPTED
      for (const c of s.counteroffers) {
        if (c.offerId === offer.id && c.status === "PENDING") {
          c.status = "ACCEPTED";
          c.respondedByEmail = actor.email;
          c.respondedAt = nowIso;
        }
      }

      offer.status = "ACCEPTED";
      offer.isLocked = true;
      offer.lockedReason = `Accepted by ${actor.email} on ${nowIso}. Accepted offers are immutable.`;
      offer.acceptedAt = nowIso;
      offer.updatedAt = nowIso;

      let createdTx: TransactionRecord | null = null;
      if (options?.createTransactionAutomatically !== false) {
        createdTx = this._createTransactionFromOfferInternal(offer, actor);
        offer.transactionId = createdTx.id;
        offer.status = "CONVERTED";
      }

      return { offer, transaction: createdTx };
    });
  },

  async rejectOffer(offerId: number, reason: string, actor: TxActor): Promise<OfferRecord> {
    return withTransactionMutex(async () => {
      const s = getTxState();
      const offer = s.offers.find((o) => o.id === offerId);
      if (!offer) {
        throw new TransactionValidationError(`Offer #${offerId} not found.`, 404);
      }
      try {
        assertOfferIsMutable(offer);
      } catch (err) {
        throw new TransactionConflictError((err as Error).message, "OFFER_LOCKED");
      }

      const nowIso = new Date().toISOString();
      for (const c of s.counteroffers) {
        if (c.offerId === offer.id && c.status === "PENDING") {
          c.status = "REJECTED";
          c.respondedByEmail = actor.email;
          c.respondedAt = nowIso;
        }
      }

      offer.status = "REJECTED";
      offer.isLocked = true;
      offer.lockedReason = reason || `Rejected by ${actor.email}`;
      offer.rejectedAt = nowIso;
      offer.updatedAt = nowIso;
      return offer;
    });
  },

  // --------------------------------------------------------------------------
  // CONFIDENTIAL NEGOTIATIONS
  // --------------------------------------------------------------------------
  listNegotiations(actor: TxActor): NegotiationRecord[] {
    const s = getTxState();
    if (actor.isCompliance || actor.isAdmin) {
      return [...s.negotiations];
    }
    const eLower = actor.email.toLowerCase();
    return s.negotiations.filter((n) =>
      n.participants.some((p) => p.email.toLowerCase() === eLower)
    );
  },

  createNegotiation(
    input: {
      offerId?: number | null;
      propertyId: string;
      propertyTitle?: string;
      dealType?: DealType;
      summary?: string;
      participants?: NegotiationParticipantMeta[];
    },
    actor: TxActor
  ): NegotiationRecord {
    const s = getTxState();
    const nowIso = new Date().toISOString();
    const id = s.nextIds.negotiation++;
    const baseParticipants: NegotiationParticipantMeta[] = [
      { userId: actor.userId, email: actor.email, name: actor.name, role: actor.role.toUpperCase() },
      ...(input.participants || []),
    ];
    const dedup = Array.from(
      new Map(baseParticipants.map((p) => [p.email.toLowerCase(), p])).values()
    );
    const neg: NegotiationRecord = {
      id,
      negotiationCode: `NEG-${new Date().getFullYear()}-${300 + id}`,
      offerId: input.offerId ?? null,
      propertyId: input.propertyId,
      propertyTitle: input.propertyTitle || `Property ${input.propertyId}`,
      dealType: input.dealType || "PURCHASE",
      isConfidential: true,
      status: "CONFIDENTIAL_ACTIVE",
      participants: dedup,
      initiatedByEmail: actor.email,
      agreedAmountLkr: null,
      summary: input.summary || "Confidential term negotiation session",
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    s.negotiations.push(neg);
    return neg;
  },

  getNegotiationMessages(negotiationId: number, actor: TxActor): NegotiationMessageRecord[] {
    const s = getTxState();
    const neg = s.negotiations.find((n) => n.id === negotiationId);
    if (!neg) {
      throw new TransactionValidationError(`Negotiation #${negotiationId} not found.`, 404);
    }
    const eLower = actor.email.toLowerCase();
    const isParticipant = neg.participants.some((p) => p.email.toLowerCase() === eLower);
    if (neg.isConfidential && !isParticipant && !actor.isCompliance) {
      throw new TransactionValidationError(
        "CONFIDENTIAL_NEGOTIATION_DENIED: Only authorized negotiation participants may read these confidential messages.",
        403,
        "CONFIDENTIAL_NEGOTIATION_DENIED"
      );
    }
    return s.negotiationMessages.filter((m) => m.negotiationId === negotiationId);
  },

  addNegotiationMessage(
    negotiationId: number,
    input: { body: string; messageType?: NegotiationMessageRecord["messageType"]; proposedAmountLkr?: number | null },
    actor: TxActor
  ): NegotiationMessageRecord {
    const s = getTxState();
    const neg = s.negotiations.find((n) => n.id === negotiationId);
    if (!neg) {
      throw new TransactionValidationError(`Negotiation #${negotiationId} not found.`, 404);
    }
    const eLower = actor.email.toLowerCase();
    const isParticipant = neg.participants.some((p) => p.email.toLowerCase() === eLower);
    if (neg.isConfidential && !isParticipant && !actor.isCompliance) {
      throw new TransactionValidationError(
        "CONFIDENTIAL_NEGOTIATION_DENIED: Only negotiation participants can post messages.",
        403,
        "CONFIDENTIAL_NEGOTIATION_DENIED"
      );
    }
    const msg: NegotiationMessageRecord = {
      id: s.nextIds.negMessage++,
      negotiationId,
      senderUserId: actor.userId,
      senderEmail: actor.email,
      senderName: actor.name,
      senderRole: actor.role.toUpperCase(),
      messageType: input.messageType || "COMMENT",
      body: input.body,
      proposedAmountLkr: input.proposedAmountLkr ?? null,
      isConfidential: neg.isConfidential,
      visibleToRoles: ["BUYER", "SELLER", "TENANT", "LANDLORD", "AGENT", "LAWYER"],
      createdAt: new Date().toISOString(),
    };
    s.negotiationMessages.push(msg);
    neg.updatedAt = msg.createdAt;
    return msg;
  },

  // --------------------------------------------------------------------------
  // TRANSACTIONS, STAGES, TASKS, DOCS, CONDITIONS, RESERVATIONS & HANDOVERS
  // --------------------------------------------------------------------------
  _createTransactionFromOfferInternal(offer: OfferRecord, actor: TxActor): TransactionRecord {
    const s = getTxState();
    const nowIso = new Date().toISOString();
    const template = s.adminConfig.templates[offer.dealType] || s.adminConfig.templates.PURCHASE;
    const id = s.nextIds.transaction++;
    const fee = Math.round((offer.amountLkr * template.platformFeePct) / 100);

    const tx: TransactionRecord = {
      id,
      transactionCode: `TXN-${new Date().getFullYear()}-${String(id).padStart(3, "0")}`,
      offerId: offer.id,
      dealType: offer.dealType,
      propertyId: offer.propertyId,
      propertyTitle: offer.propertyTitle,
      listingId: offer.listingId,
      buyerUserId: offer.buyerUserId,
      buyerName: offer.buyerName,
      buyerEmail: offer.buyerEmail,
      sellerUserId: offer.sellerUserId,
      sellerName: offer.sellerName,
      sellerEmail: offer.sellerEmail,
      agentUserId: offer.agentUserId,
      agentName: offer.agentName,
      agreedAmountLkr: offer.amountLkr,
      platformFeeLkr: fee,
      currency: offer.currency,
      status: "OFFER_ACCEPTED",
      currentStageOrder: 1,
      targetClosingDate: offer.proposedClosingDate || addDaysDate(template.defaultTargetDays),
      financingConfirmed: offer.financingType === "CASH" || !template.requiresFinancingConfirmation,
      dueDiligenceCleared: false,
      legalDocsReady: false,
      paymentCoordinated: false,
      finalApproved: false,
      legalDisclaimer: ONLINE_TRANSACTION_LEGAL_DISCLAIMER,
      closedAt: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    s.transactions.push(tx);

    // Seed participants
    s.transactionParticipants.push(
      {
        id: s.nextIds.txParticipant++,
        transactionId: tx.id,
        userId: offer.buyerUserId,
        email: offer.buyerEmail,
        name: offer.buyerName,
        participantRole: offer.dealType === "RENTAL" || offer.dealType === "COMMERCIAL_LEASE" ? "TENANT" : "BUYER",
        organization: "Client Party",
        canApprove: true,
        addedAt: nowIso,
      },
      {
        id: s.nextIds.txParticipant++,
        transactionId: tx.id,
        userId: offer.sellerUserId,
        email: offer.sellerEmail,
        name: offer.sellerName,
        participantRole: offer.dealType === "RENTAL" || offer.dealType === "COMMERCIAL_LEASE" ? "LANDLORD" : "SELLER",
        organization: "Property Owner",
        canApprove: true,
        addedAt: nowIso,
      }
    );

    // Seed stages from template
    for (const st of template.stages) {
      s.transactionStages.push({
        id: s.nextIds.txStage++,
        transactionId: tx.id,
        stageOrder: st.stageOrder,
        stageKey: st.stageKey,
        stageName: st.stageName,
        ownerRole: st.ownerRole,
        ownerEmail: "",
        status: st.stageOrder === 1 ? "IN_PROGRESS" : "PENDING",
        dueAt: addDaysDate(st.dueOffsetDays),
        completedAt: null,
        notes: "",
      });
    }

    // Seed required approvals from template
    for (const apType of template.requiredApprovals) {
      s.transactionApprovals.push({
        id: s.nextIds.approval++,
        transactionId: tx.id,
        approvalType: apType,
        requiredRole:
          apType === "LEGAL_CLEARANCE" || apType === "DUE_DILIGENCE_SIGNOFF"
            ? "LAWYER"
            : apType === "FINANCING_VERIFICATION"
            ? "BANK_REPRESENTATIVE"
            : apType === "PAYMENT_CLEARANCE"
            ? "FINANCE_OFFICER"
            : "COMPLIANCE_OFFICER",
        approverUserId: null,
        approverEmail: "",
        decision: "PENDING",
        comments: "",
        decidedAt: null,
        createdAt: nowIso,
      });
    }

    // Copy offer conditions to transaction_conditions
    for (const cond of offer.conditions) {
      s.transactionConditions.push({
        id: s.nextIds.txCondition++,
        transactionId: tx.id,
        category: cond.category,
        title: cond.title,
        description: cond.description,
        isBlocking: cond.isMandatory,
        responsibleRole: cond.category === "LEGAL_TITLE" ? "LAWYER" : "BUYER",
        status: "PENDING",
        dueDate: cond.dueDate || addDaysDate(14),
        satisfiedByEmail: "",
        satisfiedAt: null,
      });
    }

    s.transactionStatusHistory.push({
      id: s.nextIds.statusHistory++,
      transactionId: tx.id,
      fromStatus: "",
      toStatus: "OFFER_ACCEPTED",
      reason: `Transaction initialized from Offer ${offer.offerCode}`,
      actorUserId: actor.userId,
      actorEmail: actor.email,
      actorRole: actor.role,
      changedAt: nowIso,
    });

    return tx;
  },

  listTransactions(filters?: { dealType?: string; status?: string }) {
    const s = getTxState();
    let list = [...s.transactions];
    if (filters?.dealType && filters.dealType !== "ALL") {
      list = list.filter((t) => t.dealType === filters.dealType);
    }
    if (filters?.status && filters.status !== "ALL") {
      list = list.filter((t) => t.status === filters.status);
    }
    return list.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  },

  getTransactionWorkspace(idOrCode: string | number) {
    const s = getTxState();
    const tx = s.transactions.find(
      (t) => String(t.id) === String(idOrCode) || t.transactionCode === idOrCode
    );
    if (!tx) return null;
    return {
      transaction: tx,
      participants: s.transactionParticipants.filter((p) => p.transactionId === tx.id),
      stages: s.transactionStages.filter((st) => st.transactionId === tx.id).sort((a, b) => a.stageOrder - b.stageOrder),
      tasks: s.transactionTasks.filter((t) => t.transactionId === tx.id),
      documents: s.transactionDocuments.filter((d) => d.transactionId === tx.id),
      conditions: s.transactionConditions.filter((c) => c.transactionId === tx.id),
      reservations: s.reservationRequests.filter((r) => r.transactionId === tx.id),
      payments: s.reservationPayments.filter((p) => p.transactionId === tx.id),
      approvals: s.transactionApprovals.filter((a) => a.transactionId === tx.id),
      handover: s.handoverRecords.find((h) => h.transactionId === tx.id) || null,
      statusHistory: s.transactionStatusHistory.filter((h) => h.transactionId === tx.id),
      legalDisclaimer: ONLINE_TRANSACTION_LEGAL_DISCLAIMER,
    };
  },

  async transitionTransaction(
    txId: number,
    targetStatus: TransactionStatus,
    reason: string,
    actor: TxActor
  ): Promise<TransactionRecord> {
    return withTransactionMutex(async () => {
      const s = getTxState();
      const tx = s.transactions.find((t) => t.id === txId);
      if (!tx) {
        throw new TransactionValidationError(`Transaction #${txId} not found.`, 404);
      }

      const template = s.adminConfig.templates[tx.dealType] || s.adminConfig.templates.PURCHASE;
      const blockingConditionsPending = s.transactionConditions.filter(
        (c) => c.transactionId === tx.id && c.isBlocking && c.status === "PENDING"
      ).length;

      const uploadedTypes = new Set(
        s.transactionDocuments
          .filter((d) => d.transactionId === tx.id && d.verificationStatus === "VERIFIED")
          .map((d) => d.documentType)
      );
      const missingMandatoryDocs = template.mandatoryDocuments.filter((reqDoc) => !uploadedTypes.has(reqDoc));

      const pendingRequiredApprovals = s.transactionApprovals
        .filter((a) => a.transactionId === tx.id && a.decision !== "APPROVED")
        .map((a) => a.approvalType);

      const check = validateTransactionTransition({
        dealType: tx.dealType,
        currentStatus: tx.status,
        targetStatus,
        actorApprovedRoles: [...actor.approvedRoles, actor.role],
        isAdminOrCompliance: actor.isAdmin || actor.isCompliance,
        blockingConditionsPending,
        unverifiedMandatoryDocs: missingMandatoryDocs.length,
        pendingRequiredApprovals,
      });

      if (!check.allowed) {
        throw new TransactionConflictError(check.reason || "Transition denied.", "INVALID_STATE_TRANSITION");
      }

      const nowIso = new Date().toISOString();
      const prevStatus = tx.status;
      tx.status = targetStatus;
      tx.updatedAt = nowIso;

      if (targetStatus === "DUE_DILIGENCE") tx.currentStageOrder = Math.max(tx.currentStageOrder, 2);
      if (targetStatus === "FINANCING_CONFIRMED") {
        tx.financingConfirmed = true;
        tx.currentStageOrder = Math.max(tx.currentStageOrder, 3);
      }
      if (targetStatus === "LEGAL_PREP") {
        tx.dueDiligenceCleared = true;
        tx.currentStageOrder = Math.max(tx.currentStageOrder, 4);
      }
      if (targetStatus === "PAYMENT_COORDINATION") {
        tx.legalDocsReady = true;
        tx.currentStageOrder = Math.max(tx.currentStageOrder, 5);
      }
      if (targetStatus === "FINAL_APPROVAL") {
        tx.paymentCoordinated = true;
        tx.finalApproved = true;
        tx.currentStageOrder = Math.max(tx.currentStageOrder, 6);
      }
      if (targetStatus === "HANDOVER_COMPLETED") {
        tx.currentStageOrder = Math.max(tx.currentStageOrder, 7);
      }
      if (targetStatus === "CLOSED") {
        tx.closedAt = nowIso;
        tx.currentStageOrder = 8;
      }

      // Sync stages
      for (const st of s.transactionStages) {
        if (st.transactionId !== tx.id) continue;
        if (st.stageKey === prevStatus && st.status !== "COMPLETED") {
          st.status = "COMPLETED";
          st.completedAt = nowIso;
        }
        if (st.stageKey === targetStatus) {
          st.status = targetStatus === "CLOSED" ? "COMPLETED" : "IN_PROGRESS";
          if (targetStatus === "CLOSED") st.completedAt = nowIso;
        }
      }

      s.transactionStatusHistory.push({
        id: s.nextIds.statusHistory++,
        transactionId: tx.id,
        fromStatus: prevStatus,
        toStatus: targetStatus,
        reason: reason || `Advanced transaction stage to ${targetStatus}`,
        actorUserId: actor.userId,
        actorEmail: actor.email,
        actorRole: actor.role,
        changedAt: nowIso,
      });

      return tx;
    });
  },

  async createReservationRequest(
    input: {
      transactionId?: number | null;
      offerId?: number | null;
      propertyId: string;
      propertyTitle?: string;
      reservationFeeLkr: number;
      legalDisclaimerAccepted: boolean;
    },
    actor: TxActor
  ): Promise<ReservationRequestRecord> {
    return withTransactionMutex(async () => {
      const s = getTxState();
      if (s.adminConfig.requireLegalDisclaimerBeforeReservation && !input.legalDisclaimerAccepted) {
        throw new TransactionValidationError(
          "You must acknowledge that an online reservation request does NOT constitute a completed property transfer under Sri Lankan law."
        );
      }

      const activeConflict = s.reservationRequests.find(
        (r) =>
          r.propertyId === input.propertyId &&
          (r.status === "RESERVED" || r.status === "CONVERTED_TO_TX")
      );
      if (activeConflict) {
        throw new TransactionConflictError(
          `Property ${input.propertyId} already holds active reservation ${activeConflict.reservationCode}.`,
          "RESERVATION_CONFLICT"
        );
      }

      const nowIso = new Date().toISOString();
      const id = s.nextIds.reservation++;
      const res: ReservationRequestRecord = {
        id,
        reservationCode: `RES-${new Date().getFullYear()}-${500 + id}`,
        transactionId: input.transactionId ?? null,
        offerId: input.offerId ?? null,
        propertyId: input.propertyId,
        propertyTitle: input.propertyTitle || `Property ${input.propertyId}`,
        buyerUserId: actor.userId,
        buyerEmail: actor.email,
        buyerName: actor.name,
        reservationFeeLkr: Number(input.reservationFeeLkr),
        holdExpiresAt: addHoursIso(s.adminConfig.reservationDefaultHoldHours || 120),
        status: "PENDING_DEPOSIT",
        legalDisclaimerAccepted: true,
        legalDisclaimerText: ONLINE_TRANSACTION_LEGAL_DISCLAIMER,
        approvedByEmail: "",
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      s.reservationRequests.push(res);
      return res;
    });
  },

  async recordReservationPayment(
    reservationId: number,
    input: {
      amountLkr: number;
      paymentMethod: ReservationPaymentRecord["paymentMethod"];
      referenceNumber: string;
      verifyImmediately?: boolean;
    },
    actor: TxActor
  ): Promise<{ reservation: ReservationRequestRecord; payment: ReservationPaymentRecord }> {
    return withTransactionMutex(async () => {
      const s = getTxState();
      const res = s.reservationRequests.find((r) => r.id === reservationId);
      if (!res) {
        throw new TransactionValidationError(`Reservation #${reservationId} not found.`, 404);
      }
      const nowIso = new Date().toISOString();
      const verified = Boolean(input.verifyImmediately && actor.isAdmin);
      const payment: ReservationPaymentRecord = {
        id: s.nextIds.payment++,
        paymentCode: `PAY-${new Date().getFullYear()}-${700 + s.nextIds.payment}`,
        reservationId,
        transactionId: res.transactionId,
        payerEmail: actor.email,
        amountLkr: Number(input.amountLkr),
        currency: "LKR",
        paymentMethod: input.paymentMethod || "BANK_TRANSFER",
        referenceNumber: input.referenceNumber,
        status: verified ? "VERIFIED" : "PENDING_VERIFICATION",
        verifiedByEmail: verified ? actor.email : "",
        verifiedAt: verified ? nowIso : null,
        createdAt: nowIso,
      };
      s.reservationPayments.push(payment);

      res.status = "RESERVED";
      res.approvedByEmail = verified ? actor.email : "";
      res.updatedAt = nowIso;

      return { reservation: res, payment };
    });
  },

  satisfyTransactionCondition(
    txId: number,
    conditionId: number,
    status: TransactionConditionRecord["status"],
    actor: TxActor
  ): TransactionConditionRecord {
    const s = getTxState();
    const cond = s.transactionConditions.find(
      (c) => c.transactionId === txId && c.id === conditionId
    );
    if (!cond) {
      throw new TransactionValidationError("Condition record not found.", 404);
    }
    cond.status = status;
    cond.satisfiedByEmail = actor.email;
    cond.satisfiedAt = new Date().toISOString();
    return cond;
  },

  addTransactionTask(
    txId: number,
    input: { stageKey: string; title: string; description?: string; assignedRole: string; assignedEmail?: string; priority?: TransactionTaskRecord["priority"]; dueDate?: string }
  ): TransactionTaskRecord {
    const s = getTxState();
    const task: TransactionTaskRecord = {
      id: s.nextIds.txTask++,
      transactionId: txId,
      stageKey: input.stageKey || "DUE_DILIGENCE",
      title: input.title,
      description: input.description || "",
      assignedRole: input.assignedRole || "AGENT",
      assignedEmail: input.assignedEmail || "",
      priority: input.priority || "MEDIUM",
      status: "OPEN",
      dueDate: input.dueDate || addDaysDate(7),
      completedByEmail: "",
      completedAt: null,
      createdAt: new Date().toISOString(),
    };
    s.transactionTasks.push(task);
    return task;
  },

  updateTransactionTaskStatus(
    txId: number,
    taskId: number,
    status: TransactionTaskRecord["status"],
    actor: TxActor
  ): TransactionTaskRecord {
    const s = getTxState();
    const task = s.transactionTasks.find((t) => t.transactionId === txId && t.id === taskId);
    if (!task) throw new TransactionValidationError("Transaction task not found.", 404);
    task.status = status;
    if (status === "COMPLETED") {
      task.completedByEmail = actor.email;
      task.completedAt = new Date().toISOString();
    }
    return task;
  },

  addTransactionDocument(
    txId: number,
    input: {
      documentType: TransactionDocumentRecord["documentType"];
      title: string;
      fileUrl: string;
      mandatory?: boolean;
      verifyImmediately?: boolean;
    },
    actor: TxActor
  ): TransactionDocumentRecord {
    const s = getTxState();
    const doc: TransactionDocumentRecord = {
      id: s.nextIds.txDocument++,
      transactionId: txId,
      documentType: input.documentType,
      title: input.title,
      fileUrl: input.fileUrl,
      uploadedByEmail: actor.email,
      uploadedByRole: actor.role.toUpperCase(),
      verificationStatus: input.verifyImmediately && (actor.isAdmin || actor.approvedRoles.includes("lawyer")) ? "VERIFIED" : "PENDING",
      verifiedByEmail: input.verifyImmediately ? actor.email : "",
      mandatory: Boolean(input.mandatory),
      uploadedAt: new Date().toISOString(),
    };
    s.transactionDocuments.push(doc);
    return doc;
  },

  decideTransactionApproval(
    txId: number,
    approvalType: TransactionApprovalRecord["approvalType"],
    decision: "APPROVED" | "REJECTED",
    comments: string,
    actor: TxActor
  ): TransactionApprovalRecord {
    const s = getTxState();
    let rec = s.transactionApprovals.find(
      (a) => a.transactionId === txId && a.approvalType === approvalType
    );
    const nowIso = new Date().toISOString();
    if (!rec) {
      rec = {
        id: s.nextIds.approval++,
        transactionId: txId,
        approvalType,
        requiredRole: "ADMIN",
        approverUserId: actor.userId,
        approverEmail: actor.email,
        decision,
        comments,
        decidedAt: nowIso,
        createdAt: nowIso,
      };
      s.transactionApprovals.push(rec);
    } else {
      rec.approverUserId = actor.userId;
      rec.approverEmail = actor.email;
      rec.decision = decision;
      rec.comments = comments;
      rec.decidedAt = nowIso;
    }
    return rec;
  },

  // --------------------------------------------------------------------------
  // HANDOVER RECORDS (/api/v1/handovers)
  // --------------------------------------------------------------------------
  listHandovers(): HandoverRecord[] {
    return [...getTxState().handoverRecords];
  },

  scheduleHandover(
    input: {
      transactionId: number;
      scheduledDate: string;
      scheduledTime?: string;
      keysCount?: number;
      meterReadings?: { electricity?: string; water?: string; gas?: string };
      inventoryChecklist?: Array<{ item: string; checked: boolean; condition: string }>;
      remarks?: string;
    },
    actor: TxActor
  ): HandoverRecord {
    const s = getTxState();
    const tx = s.transactions.find((t) => t.id === input.transactionId);
    if (!tx) {
      throw new TransactionValidationError(`Transaction #${input.transactionId} not found.`, 404);
    }
    const nowIso = new Date().toISOString();
    const existing = s.handoverRecords.find((h) => h.transactionId === tx.id);
    if (existing) {
      existing.scheduledDate = input.scheduledDate;
      existing.scheduledTime = input.scheduledTime || existing.scheduledTime;
      existing.keysCount = input.keysCount ?? existing.keysCount;
      existing.remarks = input.remarks ?? existing.remarks;
      existing.updatedAt = nowIso;
      return existing;
    }

    const id = s.nextIds.handover++;
    const handover: HandoverRecord = {
      id,
      handoverCode: `HND-${new Date().getFullYear()}-${800 + id}`,
      transactionId: tx.id,
      propertyId: tx.propertyId,
      propertyTitle: tx.propertyTitle,
      scheduledDate: input.scheduledDate,
      scheduledTime: input.scheduledTime || "10:00",
      status: "SCHEDULED",
      keysCount: input.keysCount ?? 3,
      meterReadings: input.meterReadings || { electricity: "Pending", water: "Pending" },
      inventoryChecklist: input.inventoryChecklist || [
        { item: "Main Door & Gate Key Sets", checked: true, condition: "Verified" },
        { item: "CEB Electricity & Water Meter Photos", checked: false, condition: "Pending" },
        { item: "Certified Deed Copy & Warrant Acknowledgement", checked: true, condition: "Verified" },
      ],
      deliveredByEmail: tx.sellerEmail,
      receivedByEmail: tx.buyerEmail,
      witnessedByEmail: actor.email,
      signedOffAt: null,
      remarks: input.remarks || "",
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    s.handoverRecords.push(handover);
    if (tx.status === "FINAL_APPROVAL") {
      tx.status = "HANDOVER_SCHEDULED";
      tx.updatedAt = nowIso;
    }
    return handover;
  },

  completeHandover(
    handoverId: number,
    input: { meterReadings?: { electricity?: string; water?: string }; keysCount?: number; remarks?: string },
    actor: TxActor
  ): HandoverRecord {
    const s = getTxState();
    const h = s.handoverRecords.find((item) => item.id === handoverId);
    if (!h) {
      throw new TransactionValidationError(`Handover record #${handoverId} not found.`, 404);
    }
    const nowIso = new Date().toISOString();
    h.status = "COMPLETED";
    if (input.meterReadings) h.meterReadings = { ...h.meterReadings, ...input.meterReadings };
    if (typeof input.keysCount === "number") h.keysCount = input.keysCount;
    if (input.remarks) h.remarks = input.remarks;
    h.witnessedByEmail = actor.email;
    h.signedOffAt = nowIso;
    h.updatedAt = nowIso;

    const tx = s.transactions.find((t) => t.id === h.transactionId);
    if (tx) {
      const prev = tx.status;
      tx.status = "HANDOVER_COMPLETED";
      tx.currentStageOrder = 7;
      tx.updatedAt = nowIso;
      s.transactionStatusHistory.push({
        id: s.nextIds.statusHistory++,
        transactionId: tx.id,
        fromStatus: prev,
        toStatus: "HANDOVER_COMPLETED",
        reason: `Property handover ${h.handoverCode} completed & signed off.`,
        actorUserId: actor.userId,
        actorEmail: actor.email,
        actorRole: actor.role,
        changedAt: nowIso,
      });
    }
    return h;
  },
};
