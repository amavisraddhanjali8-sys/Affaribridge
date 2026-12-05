import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  numeric,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

// ============================================================================
// PART A: OFFERS, NEGOTIATIONS, TRANSACTIONS, RESERVATIONS & HANDOVERS (16 Tables)
// ============================================================================

export const offers = pgTable(
  "offers",
  {
    id: serial("id").primaryKey(),
    offerCode: text("offer_code").notNull().unique(),
    dealType: text("deal_type").notNull().default("PURCHASE"), // 'PURCHASE' | 'SALE' | 'RENTAL' | 'COMMERCIAL_LEASE'
    propertyId: text("property_id").notNull(),
    propertyTitle: text("property_title").notNull().default(""),
    listingId: text("listing_id").notNull().default(""),
    buyerUserId: integer("buyer_user_id"),
    buyerName: text("buyer_name").notNull(),
    buyerEmail: text("buyer_email").notNull(),
    sellerUserId: integer("seller_user_id"),
    sellerName: text("seller_name").notNull().default(""),
    sellerEmail: text("seller_email").notNull().default(""),
    agentUserId: integer("agent_user_id"),
    agentName: text("agent_name").notNull().default(""),
    amountLkr: numeric("amount_lkr", { precision: 16, scale: 2 }).notNull(),
    currency: text("currency").notNull().default("LKR"),
    depositAmountLkr: numeric("deposit_amount_lkr", { precision: 16, scale: 2 }).notNull().default("0"),
    isConditional: boolean("is_conditional").notNull().default(false),
    conditions: jsonb("conditions").$type<Array<Record<string, unknown>>>().notNull().default([]),
    financingType: text("financing_type").notNull().default("CASH"),
    proposedClosingDate: text("proposed_closing_date").notNull().default(""),
    leaseTermMonths: integer("lease_term_months"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    currentVersion: integer("current_version").notNull().default(1),
    status: text("status").notNull().default("SUBMITTED"),
    isLocked: boolean("is_locked").notNull().default(false),
    lockedReason: text("locked_reason").notNull().default(""),
    acceptedAt: timestamp("accepted_at", { withTimezone: true }),
    rejectedAt: timestamp("rejected_at", { withTimezone: true }),
    notes: text("notes").notNull().default(""),
    transactionId: integer("transaction_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_offers_property").on(table.propertyId),
    index("idx_offers_status").on(table.status),
    index("idx_offers_buyer_email").on(table.buyerEmail),
  ]
);

export const offerVersions = pgTable(
  "offer_versions",
  {
    id: serial("id").primaryKey(),
    offerId: integer("offer_id")
      .notNull()
      .references(() => offers.id, { onDelete: "cascade" }),
    versionNumber: integer("version_number").notNull(),
    amountLkr: numeric("amount_lkr", { precision: 16, scale: 2 }).notNull(),
    depositAmountLkr: numeric("deposit_amount_lkr", { precision: 16, scale: 2 }).notNull().default("0"),
    isConditional: boolean("is_conditional").notNull().default(false),
    conditionsSnapshot: jsonb("conditions_snapshot").$type<Array<Record<string, unknown>>>().notNull().default([]),
    proposedClosingDate: text("proposed_closing_date").notNull().default(""),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    changeReason: text("change_reason").notNull().default(""),
    createdByUserId: integer("created_by_user_id"),
    createdByEmail: text("created_by_email").notNull(),
    createdByRole: text("created_by_role").notNull().default("buyer"),
    integrityHash: text("integrity_hash").notNull(),
    isImmutable: boolean("is_immutable").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("uniq_offer_version_num").on(table.offerId, table.versionNumber),
    index("idx_offer_versions_offer").on(table.offerId),
  ]
);

export const counteroffers = pgTable(
  "counteroffers",
  {
    id: serial("id").primaryKey(),
    counterCode: text("counter_code").notNull().unique(),
    offerId: integer("offer_id")
      .notNull()
      .references(() => offers.id, { onDelete: "cascade" }),
    parentCounterId: integer("parent_counter_id"),
    roundNumber: integer("round_number").notNull().default(1),
    proposedByUserId: integer("proposed_by_user_id"),
    proposedByEmail: text("proposed_by_email").notNull(),
    proposedByRole: text("proposed_by_role").notNull(),
    amountLkr: numeric("amount_lkr", { precision: 16, scale: 2 }).notNull(),
    depositAmountLkr: numeric("deposit_amount_lkr", { precision: 16, scale: 2 }).notNull().default("0"),
    proposedClosingDate: text("proposed_closing_date").notNull().default(""),
    conditions: jsonb("conditions").$type<Array<Record<string, unknown>>>().notNull().default([]),
    rationale: text("rationale").notNull().default(""),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    status: text("status").notNull().default("PENDING"),
    respondedByEmail: text("responded_by_email").notNull().default(""),
    respondedAt: timestamp("responded_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_counteroffers_offer").on(table.offerId),
    index("idx_counteroffers_status").on(table.status),
  ]
);

export const negotiations = pgTable(
  "negotiations",
  {
    id: serial("id").primaryKey(),
    negotiationCode: text("negotiation_code").notNull().unique(),
    offerId: integer("offer_id").references(() => offers.id, { onDelete: "set null" }),
    propertyId: text("property_id").notNull(),
    propertyTitle: text("property_title").notNull().default(""),
    dealType: text("deal_type").notNull().default("PURCHASE"),
    isConfidential: boolean("is_confidential").notNull().default(true),
    status: text("status").notNull().default("CONFIDENTIAL_ACTIVE"),
    participants: jsonb("participants").$type<Array<Record<string, unknown>>>().notNull().default([]),
    initiatedByEmail: text("initiated_by_email").notNull(),
    agreedAmountLkr: numeric("agreed_amount_lkr", { precision: 16, scale: 2 }),
    summary: text("summary").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_negotiations_offer").on(table.offerId),
    index("idx_negotiations_property").on(table.propertyId),
    index("idx_negotiations_status").on(table.status),
  ]
);

export const negotiationMessages = pgTable(
  "negotiation_messages",
  {
    id: serial("id").primaryKey(),
    negotiationId: integer("negotiation_id")
      .notNull()
      .references(() => negotiations.id, { onDelete: "cascade" }),
    senderUserId: integer("sender_user_id"),
    senderEmail: text("sender_email").notNull(),
    senderName: text("sender_name").notNull(),
    senderRole: text("sender_role").notNull(),
    messageType: text("message_type").notNull().default("COMMENT"),
    body: text("body").notNull(),
    proposedAmountLkr: numeric("proposed_amount_lkr", { precision: 16, scale: 2 }),
    isConfidential: boolean("is_confidential").notNull().default(true),
    visibleToRoles: jsonb("visible_to_roles").$type<string[]>().notNull().default([]),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("idx_neg_messages_neg").on(table.negotiationId)]
);

export const transactions = pgTable(
  "transactions",
  {
    id: serial("id").primaryKey(),
    transactionCode: text("transaction_code").notNull().unique(),
    offerId: integer("offer_id").references(() => offers.id, { onDelete: "set null" }),
    dealType: text("deal_type").notNull().default("PURCHASE"),
    propertyId: text("property_id").notNull(),
    propertyTitle: text("property_title").notNull().default(""),
    listingId: text("listing_id").notNull().default(""),
    buyerUserId: integer("buyer_user_id"),
    buyerName: text("buyer_name").notNull(),
    buyerEmail: text("buyer_email").notNull(),
    sellerUserId: integer("seller_user_id"),
    sellerName: text("seller_name").notNull().default(""),
    sellerEmail: text("seller_email").notNull().default(""),
    agentUserId: integer("agent_user_id"),
    agentName: text("agent_name").notNull().default(""),
    agreedAmountLkr: numeric("agreed_amount_lkr", { precision: 16, scale: 2 }).notNull(),
    platformFeeLkr: numeric("platform_fee_lkr", { precision: 16, scale: 2 }).notNull().default("0"),
    currency: text("currency").notNull().default("LKR"),
    status: text("status").notNull().default("OFFER_ACCEPTED"),
    currentStageOrder: integer("current_stage_order").notNull().default(1),
    targetClosingDate: text("target_closing_date").notNull().default(""),
    financingConfirmed: boolean("financing_confirmed").notNull().default(false),
    dueDiligenceCleared: boolean("due_diligence_cleared").notNull().default(false),
    legalDocsReady: boolean("legal_docs_ready").notNull().default(false),
    paymentCoordinated: boolean("payment_coordinated").notNull().default(false),
    finalApproved: boolean("final_approved").notNull().default(false),
    legalDisclaimer: text("legal_disclaimer").notNull().default(""),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_transactions_property").on(table.propertyId),
    index("idx_transactions_status").on(table.status),
    index("idx_transactions_deal_type").on(table.dealType),
  ]
);

export const transactionParticipants = pgTable(
  "transaction_participants",
  {
    id: serial("id").primaryKey(),
    transactionId: integer("transaction_id")
      .notNull()
      .references(() => transactions.id, { onDelete: "cascade" }),
    userId: integer("user_id"),
    email: text("email").notNull(),
    name: text("name").notNull(),
    participantRole: text("participant_role").notNull(),
    organization: text("organization").notNull().default(""),
    canApprove: boolean("can_approve").notNull().default(false),
    addedAt: timestamp("added_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_tx_participants_tx").on(table.transactionId),
    index("idx_tx_participants_email").on(table.email),
  ]
);

export const transactionStages = pgTable(
  "transaction_stages",
  {
    id: serial("id").primaryKey(),
    transactionId: integer("transaction_id")
      .notNull()
      .references(() => transactions.id, { onDelete: "cascade" }),
    stageOrder: integer("stage_order").notNull(),
    stageKey: text("stage_key").notNull(),
    stageName: text("stage_name").notNull(),
    ownerRole: text("owner_role").notNull().default("ADMIN"),
    ownerEmail: text("owner_email").notNull().default(""),
    status: text("status").notNull().default("PENDING"),
    dueAt: text("due_at").notNull().default(""),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    notes: text("notes").notNull().default(""),
  },
  (table) => [index("idx_tx_stages_tx").on(table.transactionId)]
);

export const transactionTasks = pgTable(
  "transaction_tasks",
  {
    id: serial("id").primaryKey(),
    transactionId: integer("transaction_id")
      .notNull()
      .references(() => transactions.id, { onDelete: "cascade" }),
    stageKey: text("stage_key").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    assignedRole: text("assigned_role").notNull(),
    assignedEmail: text("assigned_email").notNull().default(""),
    priority: text("priority").notNull().default("MEDIUM"),
    status: text("status").notNull().default("OPEN"),
    dueDate: text("due_date").notNull().default(""),
    completedByEmail: text("completed_by_email").notNull().default(""),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("idx_tx_tasks_tx").on(table.transactionId)]
);

export const transactionDocuments = pgTable(
  "transaction_documents",
  {
    id: serial("id").primaryKey(),
    transactionId: integer("transaction_id")
      .notNull()
      .references(() => transactions.id, { onDelete: "cascade" }),
    documentType: text("document_type").notNull(),
    title: text("title").notNull(),
    fileUrl: text("file_url").notNull(),
    uploadedByEmail: text("uploaded_by_email").notNull(),
    uploadedByRole: text("uploaded_by_role").notNull().default("buyer"),
    verificationStatus: text("verification_status").notNull().default("PENDING"),
    verifiedByEmail: text("verified_by_email").notNull().default(""),
    mandatory: boolean("mandatory").notNull().default(false),
    uploadedAt: timestamp("uploaded_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("idx_tx_documents_tx").on(table.transactionId)]
);

export const transactionConditions = pgTable(
  "transaction_conditions",
  {
    id: serial("id").primaryKey(),
    transactionId: integer("transaction_id")
      .notNull()
      .references(() => transactions.id, { onDelete: "cascade" }),
    category: text("category").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    isBlocking: boolean("is_blocking").notNull().default(true),
    responsibleRole: text("responsible_role").notNull().default("BUYER"),
    status: text("status").notNull().default("PENDING"),
    dueDate: text("due_date").notNull().default(""),
    satisfiedByEmail: text("satisfied_by_email").notNull().default(""),
    satisfiedAt: timestamp("satisfied_at", { withTimezone: true }),
  },
  (table) => [index("idx_tx_conditions_tx").on(table.transactionId)]
);

export const reservationRequests = pgTable(
  "reservation_requests",
  {
    id: serial("id").primaryKey(),
    reservationCode: text("reservation_code").notNull().unique(),
    transactionId: integer("transaction_id").references(() => transactions.id, { onDelete: "set null" }),
    offerId: integer("offer_id").references(() => offers.id, { onDelete: "set null" }),
    propertyId: text("property_id").notNull(),
    propertyTitle: text("property_title").notNull().default(""),
    buyerUserId: integer("buyer_user_id"),
    buyerEmail: text("buyer_email").notNull(),
    buyerName: text("buyer_name").notNull(),
    reservationFeeLkr: numeric("reservation_fee_lkr", { precision: 16, scale: 2 }).notNull(),
    holdExpiresAt: timestamp("hold_expires_at", { withTimezone: true }).notNull(),
    status: text("status").notNull().default("REQUESTED"),
    legalDisclaimerAccepted: boolean("legal_disclaimer_accepted").notNull().default(false),
    legalDisclaimerText: text("legal_disclaimer_text").notNull().default(""),
    approvedByEmail: text("approved_by_email").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_res_requests_tx").on(table.transactionId),
    index("idx_res_requests_property").on(table.propertyId),
    uniqueIndex("uniq_active_property_reservation")
      .on(table.propertyId)
      .where(sql`${table.status} IN ('RESERVED', 'CONVERTED_TO_TX')`),
  ]
);

export const reservationPayments = pgTable(
  "reservation_payments",
  {
    id: serial("id").primaryKey(),
    paymentCode: text("payment_code").notNull().unique(),
    reservationId: integer("reservation_id")
      .notNull()
      .references(() => reservationRequests.id, { onDelete: "cascade" }),
    transactionId: integer("transaction_id").references(() => transactions.id, { onDelete: "set null" }),
    payerEmail: text("payer_email").notNull(),
    amountLkr: numeric("amount_lkr", { precision: 16, scale: 2 }).notNull(),
    currency: text("currency").notNull().default("LKR"),
    paymentMethod: text("payment_method").notNull().default("BANK_TRANSFER"),
    referenceNumber: text("reference_number").notNull(),
    status: text("status").notNull().default("PENDING_VERIFICATION"),
    verifiedByEmail: text("verified_by_email").notNull().default(""),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("idx_res_payments_res").on(table.reservationId)]
);

export const transactionApprovals = pgTable(
  "transaction_approvals",
  {
    id: serial("id").primaryKey(),
    transactionId: integer("transaction_id")
      .notNull()
      .references(() => transactions.id, { onDelete: "cascade" }),
    approvalType: text("approval_type").notNull(),
    requiredRole: text("required_role").notNull(),
    approverUserId: integer("approver_user_id"),
    approverEmail: text("approver_email").notNull().default(""),
    decision: text("decision").notNull().default("PENDING"),
    comments: text("comments").notNull().default(""),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("idx_tx_approvals_tx").on(table.transactionId)]
);

export const handoverRecords = pgTable(
  "handover_records",
  {
    id: serial("id").primaryKey(),
    handoverCode: text("handover_code").notNull().unique(),
    transactionId: integer("transaction_id")
      .notNull()
      .references(() => transactions.id, { onDelete: "cascade" }),
    propertyId: text("property_id").notNull(),
    propertyTitle: text("property_title").notNull().default(""),
    scheduledDate: text("scheduled_date").notNull(),
    scheduledTime: text("scheduled_time").notNull().default("10:00"),
    status: text("status").notNull().default("SCHEDULED"),
    keysCount: integer("keys_count").notNull().default(2),
    meterReadings: jsonb("meter_readings").$type<Record<string, string>>().notNull().default({}),
    inventoryChecklist: jsonb("inventory_checklist")
      .$type<Array<{ item: string; checked: boolean; condition: string }>>()
      .notNull()
      .default([]),
    deliveredByEmail: text("delivered_by_email").notNull().default(""),
    receivedByEmail: text("received_by_email").notNull().default(""),
    witnessedByEmail: text("witnessed_by_email").notNull().default(""),
    signedOffAt: timestamp("signed_off_at", { withTimezone: true }),
    remarks: text("remarks").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("uniq_handover_transaction").on(table.transactionId),
    index("idx_handovers_property").on(table.propertyId),
  ]
);

export const transactionStatusHistory = pgTable(
  "transaction_status_history",
  {
    id: serial("id").primaryKey(),
    transactionId: integer("transaction_id")
      .notNull()
      .references(() => transactions.id, { onDelete: "cascade" }),
    fromStatus: text("from_status").notNull().default(""),
    toStatus: text("to_status").notNull(),
    reason: text("reason").notNull().default(""),
    actorUserId: integer("actor_user_id"),
    actorEmail: text("actor_email").notNull(),
    actorRole: text("actor_role").notNull(),
    changedAt: timestamp("changed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("idx_tx_status_history_tx").on(table.transactionId)]
);

// ============================================================================
// PART B: LEGAL SERVICE PROVIDER MARKETPLACE & CASE MANAGEMENT (14 Tables)
// ============================================================================

export const legalProviders = pgTable(
  "legal_providers",
  {
    id: serial("id").primaryKey(),
    providerCode: text("provider_code").notNull().unique(),
    userId: integer("user_id"),
    email: text("email").notNull().unique(),
    fullName: text("full_name").notNull(),
    firmName: text("firm_name").notNull().default(""),
    providerType: text("provider_type").notNull().default("LAWYER"),
    barEnrollmentNumber: text("bar_enrollment_number").notNull().default(""),
    notaryWarrantNumber: text("notary_warrant_number").notNull().default(""),
    languages: jsonb("languages").$type<string[]>().notNull().default(["English", "Sinhala"]),
    practiceDistricts: jsonb("practice_districts").$type<string[]>().notNull().default(["Colombo"]),
    specialties: jsonb("specialties").$type<string[]>().notNull().default([]),
    credentialStatus: text("credential_status").notNull().default("PENDING"),
    isApprovedForMarketplace: boolean("is_approved_for_marketplace").notNull().default(false),
    bio: text("bio").notNull().default(""),
    yearsExperience: integer("years_experience").notNull().default(1),
    rating: numeric("rating", { precision: 3, scale: 2 }).notNull().default("4.80"),
    activeCasesCount: integer("active_cases_count").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_legal_providers_status").on(table.credentialStatus),
    index("idx_legal_providers_type").on(table.providerType),
  ]
);

export const professionalCredentials = pgTable(
  "professional_credentials",
  {
    id: serial("id").primaryKey(),
    providerId: integer("provider_id")
      .notNull()
      .references(() => legalProviders.id, { onDelete: "cascade" }),
    credentialType: text("credential_type").notNull(),
    licenseNumber: text("license_number").notNull(),
    issuingAuthority: text("issuing_authority").notNull(),
    jurisdictionProvince: text("jurisdiction_province").notNull().default("Western"),
    issuedAt: text("issued_at").notNull(),
    expiresAt: text("expires_at").notNull(),
    documentUrl: text("document_url").notNull().default(""),
    status: text("status").notNull().default("PENDING"),
    reviewedByEmail: text("reviewed_by_email").notNull().default(""),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    reviewNotes: text("review_notes").notNull().default(""),
  },
  (table) => [index("idx_prof_credentials_provider").on(table.providerId)]
);

export const legalServices = pgTable(
  "legal_services",
  {
    id: serial("id").primaryKey(),
    serviceKey: text("service_key").notNull().unique(),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    requiredDocuments: jsonb("required_documents").$type<string[]>().notNull().default([]),
    slaTargetHours: integer("sla_target_hours").notNull().default(48),
    requiresNotaryWarrant: boolean("requires_notary_warrant").notNull().default(false),
    isActive: boolean("is_active").notNull().default(true),
    defaultFeeLkr: integer("default_fee_lkr").notNull().default(25000),
    currency: text("currency").notNull().default("LKR"),
  },
  (table) => [index("idx_legal_services_active").on(table.isActive)]
);

export const legalServicePrices = pgTable(
  "legal_service_prices",
  {
    id: serial("id").primaryKey(),
    serviceId: integer("service_id")
      .notNull()
      .references(() => legalServices.id, { onDelete: "cascade" }),
    serviceKey: text("service_key").notNull(),
    providerId: integer("provider_id").references(() => legalProviders.id, { onDelete: "cascade" }),
    tierName: text("tier_name").notNull().default("Standard Sri Lankan Conveyance Tier"),
    baseFeeLkr: integer("base_fee_lkr").notNull(),
    governmentDisbursementLkr: integer("government_disbursement_lkr").notNull().default(0),
    currency: text("currency").notNull().default("LKR"),
    estimatedDays: integer("estimated_days").notNull().default(3),
    isActive: boolean("is_active").notNull().default(true),
  },
  (table) => [index("idx_legal_prices_service").on(table.serviceId)]
);

export const legalCases = pgTable(
  "legal_cases",
  {
    id: serial("id").primaryKey(),
    caseCode: text("case_code").notNull().unique(),
    serviceKey: text("service_key").notNull(),
    transactionId: integer("transaction_id"),
    propertyId: text("property_id").notNull().default(""),
    propertyTitle: text("property_title").notNull().default(""),
    clientUserId: integer("client_user_id"),
    clientEmail: text("client_email").notNull(),
    clientName: text("client_name").notNull(),
    isIndependentOpinionRequest: boolean("is_independent_opinion_request").notNull().default(false),
    customerConsentGranted: boolean("customer_consent_granted").notNull().default(false),
    customerConsentAt: timestamp("customer_consent_at", { withTimezone: true }),
    customerConsentText: text("customer_consent_text").notNull().default(""),
    assignedProviderId: integer("assigned_provider_id").references(() => legalProviders.id, { onDelete: "set null" }),
    assignedProviderEmail: text("assigned_provider_email").notNull().default(""),
    assignedProviderName: text("assigned_provider_name").notNull().default(""),
    quotedFeeLkr: integer("quoted_fee_lkr").notNull().default(0),
    quotationAccepted: boolean("quotation_accepted").notNull().default(false),
    quotationAcceptedAt: timestamp("quotation_accepted_at", { withTimezone: true }),
    confidentialityLevel: text("confidentiality_level").notNull().default("STRICT_ATTORNEY_CLIENT"),
    status: text("status").notNull().default("CONSENT_PENDING"),
    slaTargetAt: timestamp("sla_target_at", { withTimezone: true }).notNull(),
    summaryNonConfidential: text("summary_non_confidential").notNull().default(""),
    sriLankanLawComplianceChecked: boolean("sri_lankan_law_compliance_checked").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_legal_cases_client").on(table.clientEmail),
    index("idx_legal_cases_provider").on(table.assignedProviderId),
    index("idx_legal_cases_status").on(table.status),
  ]
);

export const legalCaseAssignments = pgTable(
  "legal_case_assignments",
  {
    id: serial("id").primaryKey(),
    caseId: integer("case_id")
      .notNull()
      .references(() => legalCases.id, { onDelete: "cascade" }),
    providerId: integer("provider_id")
      .notNull()
      .references(() => legalProviders.id, { onDelete: "cascade" }),
    providerUserId: integer("provider_user_id"),
    providerEmail: text("provider_email").notNull(),
    providerName: text("provider_name").notNull(),
    assignmentType: text("assignment_type").notNull().default("PRIMARY_COUNSEL"),
    status: text("status").notNull().default("ACTIVE"),
    assignedByEmail: text("assigned_by_email").notNull(),
    assignedAt: timestamp("assigned_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("idx_legal_assignments_case").on(table.caseId)]
);

export const legalCaseParticipants = pgTable(
  "legal_case_participants",
  {
    id: serial("id").primaryKey(),
    caseId: integer("case_id")
      .notNull()
      .references(() => legalCases.id, { onDelete: "cascade" }),
    userId: integer("user_id"),
    email: text("email").notNull(),
    name: text("name").notNull(),
    roleInCase: text("role_in_case").notNull(),
    consentToShareConfidential: boolean("consent_to_share_confidential").notNull().default(false),
    addedAt: timestamp("added_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("idx_legal_participants_case").on(table.caseId)]
);

export const legalCaseDocuments = pgTable(
  "legal_case_documents",
  {
    id: serial("id").primaryKey(),
    caseId: integer("case_id")
      .notNull()
      .references(() => legalCases.id, { onDelete: "cascade" }),
    documentCode: text("document_code").notNull().unique(),
    title: text("title").notNull(),
    documentCategory: text("document_category").notNull(),
    fileUrl: text("file_url").notNull(),
    uploadedByEmail: text("uploaded_by_email").notNull(),
    uploadedByRole: text("uploaded_by_role").notNull(),
    accessScope: text("access_scope").notNull().default("CLIENT_AND_LAWYER"),
    allowedEmails: jsonb("allowed_emails").$type<string[]>().notNull().default([]),
    reviewedAgainstSriLankanLaw: boolean("reviewed_against_sri_lankan_law").notNull().default(false),
    uploadedAt: timestamp("uploaded_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("idx_legal_docs_case").on(table.caseId)]
);

export const legalChecklists = pgTable(
  "legal_checklists",
  {
    id: serial("id").primaryKey(),
    caseId: integer("case_id")
      .notNull()
      .references(() => legalCases.id, { onDelete: "cascade" }),
    statuteOrRule: text("statute_or_rule").notNull(),
    itemLabel: text("item_label").notNull(),
    isMandatory: boolean("is_mandatory").notNull().default(true),
    status: text("status").notNull().default("PENDING"),
    findings: text("findings").notNull().default(""),
    verifiedByEmail: text("verified_by_email").notNull().default(""),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
  },
  (table) => [index("idx_legal_checklists_case").on(table.caseId)]
);

export const legalReviews = pgTable(
  "legal_reviews",
  {
    id: serial("id").primaryKey(),
    caseId: integer("case_id")
      .notNull()
      .references(() => legalCases.id, { onDelete: "cascade" }),
    reviewerProviderId: integer("reviewer_provider_id")
      .notNull()
      .references(() => legalProviders.id, { onDelete: "cascade" }),
    reviewerEmail: text("reviewer_email").notNull(),
    reviewerName: text("reviewer_name").notNull(),
    reviewScope: text("review_scope").notNull(),
    riskRating: text("risk_rating").notNull().default("LOW"),
    sriLankanLawComplianceNotes: text("sri_lankan_law_compliance_notes").notNull().default(""),
    deficiencies: jsonb("deficiencies").$type<string[]>().notNull().default([]),
    status: text("status").notNull().default("FINALIZED"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("idx_legal_reviews_case").on(table.caseId)]
);

export const legalOpinions = pgTable(
  "legal_opinions",
  {
    id: serial("id").primaryKey(),
    opinionCode: text("opinion_code").notNull().unique(),
    caseId: integer("case_id")
      .notNull()
      .references(() => legalCases.id, { onDelete: "cascade" }),
    providerId: integer("provider_id")
      .notNull()
      .references(() => legalProviders.id, { onDelete: "cascade" }),
    authorUserId: integer("author_user_id"),
    authorEmail: text("author_email").notNull(),
    authorName: text("author_name").notNull(),
    authorBarLicense: text("author_bar_license").notNull(),
    isIndependentOpinion: boolean("is_independent_opinion").notNull().default(false),
    conclusion: text("conclusion").notNull().default("CLEAR_TITLE"),
    executiveSummary: text("executive_summary").notNull(),
    detailedLegalAnalysis: text("detailed_legal_analysis").notNull(),
    applicableSriLankanStatutes: jsonb("applicable_sri_lankan_statutes").$type<string[]>().notNull().default([]),
    reviewedUnderSriLankanLaw: boolean("reviewed_under_sri_lankan_law").notNull().default(true),
    authorIsLicensedHumanLawyer: boolean("author_is_licensed_human_lawyer").notNull().default(true),
    authoredByAi: boolean("authored_by_ai").notNull().default(false),
    issuedAt: timestamp("issued_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("idx_legal_opinions_case").on(table.caseId)]
);

export const legalAppointments = pgTable(
  "legal_appointments",
  {
    id: serial("id").primaryKey(),
    caseId: integer("case_id")
      .notNull()
      .references(() => legalCases.id, { onDelete: "cascade" }),
    appointmentId: integer("appointment_id"),
    providerId: integer("provider_id")
      .notNull()
      .references(() => legalProviders.id, { onDelete: "cascade" }),
    providerName: text("provider_name").notNull(),
    clientEmail: text("client_email").notNull(),
    scheduledDate: text("scheduled_date").notNull(),
    scheduledTime: text("scheduled_time").notNull(),
    meetingMode: text("meeting_mode").notNull().default("IN_PERSON"),
    purpose: text("purpose").notNull(),
    status: text("status").notNull().default("SCHEDULED"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("idx_legal_appts_case").on(table.caseId)]
);

export const legalCaseStatusHistory = pgTable(
  "legal_case_status_history",
  {
    id: serial("id").primaryKey(),
    caseId: integer("case_id")
      .notNull()
      .references(() => legalCases.id, { onDelete: "cascade" }),
    previousStatus: text("previous_status").notNull().default(""),
    newStatus: text("new_status").notNull(),
    reason: text("reason").notNull().default(""),
    changedByEmail: text("changed_by_email").notNull(),
    changedByRole: text("changed_by_role").notNull(),
    changedAt: timestamp("changed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("idx_legal_status_hist_case").on(table.caseId)]
);

export const legalInvoices = pgTable(
  "legal_invoices",
  {
    id: serial("id").primaryKey(),
    invoiceCode: text("invoice_code").notNull().unique(),
    caseId: integer("case_id")
      .notNull()
      .references(() => legalCases.id, { onDelete: "cascade" }),
    providerId: integer("provider_id")
      .notNull()
      .references(() => legalProviders.id, { onDelete: "cascade" }),
    clientEmail: text("client_email").notNull(),
    professionalFeeLkr: integer("professional_fee_lkr").notNull(),
    disbursementsLkr: integer("disbursements_lkr").notNull().default(0),
    totalAmountLkr: integer("total_amount_lkr").notNull(),
    currency: text("currency").notNull().default("LKR"),
    status: text("status").notNull().default("QUOTED"),
    acceptedAt: timestamp("accepted_at", { withTimezone: true }),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("idx_legal_invoices_case").on(table.caseId)]
);
