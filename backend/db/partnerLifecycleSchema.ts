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

// ============================================================================
// STEP 16: PROFESSIONAL PARTNER MARKETPLACE (17 Tables)
// ============================================================================

export const partnerCategories = pgTable("partner_categories", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  licensingBody: text("licensing_body").notNull().default(""),
  requiresMandatoryCredential: boolean("requires_mandatory_credential").notNull().default(true),
  defaultCommissionRatePct: numeric("default_commission_rate_pct", { precision: 5, scale: 2 })
    .notNull()
    .default("6.00"),
  maxAllowedCommissionPct: numeric("max_allowed_commission_pct", { precision: 5, scale: 2 })
    .notNull()
    .default("12.00"),
  minQualityRating: numeric("min_quality_rating", { precision: 3, scale: 2 })
    .notNull()
    .default("4.00"),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const partners = pgTable(
  "partners",
  {
    id: serial("id").primaryKey(),
    partnerCode: text("partner_code").notNull().unique(),
    userId: integer("user_id"),
    businessName: text("business_name").notNull(),
    contactName: text("contact_name").notNull(),
    email: text("email").notNull(),
    phone: text("phone").notNull().default(""),
    categoryCode: text("category_code").notNull(),
    registrationNumber: text("registration_number").notNull().default(""),
    yearsExperience: integer("years_experience").notNull().default(0),
    bio: text("bio").notNull().default(""),
    status: text("status").notNull().default("PENDING_REVIEW"),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    verifiedByEmail: text("verified_by_email"),
    averageRating: numeric("average_rating", { precision: 3, scale: 2 }).notNull().default("0"),
    completedOrdersCount: integer("completed_orders_count").notNull().default(0),
    onTimeRatePct: numeric("on_time_rate_pct", { precision: 5, scale: 2 }).notNull().default("100"),
    qualityScore: numeric("quality_score", { precision: 5, scale: 2 }).notNull().default("0"),
    disclosedDefaultCommissionPct: numeric("disclosed_default_commission_pct", {
      precision: 5,
      scale: 2,
    })
      .notNull()
      .default("6.00"),
    isPreferredPartner: boolean("is_preferred_partner").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("idx_partners_category").on(t.categoryCode),
    index("idx_partners_status").on(t.status),
  ]
);

export const partnerCredentials = pgTable(
  "partner_credentials",
  {
    id: serial("id").primaryKey(),
    partnerId: integer("partner_id")
      .notNull()
      .references(() => partners.id, { onDelete: "cascade" }),
    credentialType: text("credential_type").notNull(),
    licenseNumber: text("license_number").notNull(),
    issuingAuthority: text("issuing_authority").notNull(),
    issuedAt: text("issued_at").notNull(),
    expiresAt: text("expires_at"),
    documentUrl: text("document_url").notNull().default(""),
    status: text("status").notNull().default("PENDING"),
    verifiedByEmail: text("verified_by_email"),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    notes: text("notes").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_partner_credentials_partner").on(t.partnerId)]
);

export const partnerServiceAreas = pgTable(
  "partner_service_areas",
  {
    id: serial("id").primaryKey(),
    partnerId: integer("partner_id")
      .notNull()
      .references(() => partners.id, { onDelete: "cascade" }),
    district: text("district").notNull(),
    cities: jsonb("cities").$type<string[]>().notNull().default([]),
    travelSurchargeLkr: numeric("travel_surcharge_lkr", { precision: 12, scale: 2 })
      .notNull()
      .default("0"),
    emergencyAvailable: boolean("emergency_available").notNull().default(false),
  },
  (t) => [index("idx_partner_areas_district").on(t.district)]
);

export const partnerServices = pgTable(
  "partner_services",
  {
    id: serial("id").primaryKey(),
    partnerId: integer("partner_id")
      .notNull()
      .references(() => partners.id, { onDelete: "cascade" }),
    categoryCode: text("category_code").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    pricingModel: text("pricing_model").notNull().default("FIXED"),
    basePriceLkr: numeric("base_price_lkr", { precision: 14, scale: 2 }).notNull().default("0"),
    unitLabel: text("unit_label").notNull().default("per job"),
    estimatedDurationDays: integer("estimated_duration_days").notNull().default(5),
    warrantyMonths: integer("warranty_months").notNull().default(12),
    disclosedReferralFeePct: numeric("disclosed_referral_fee_pct", { precision: 5, scale: 2 })
      .notNull()
      .default("6.00"),
    active: boolean("active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_partner_services_cat").on(t.categoryCode)]
);

export const servicePackages = pgTable("service_packages", {
  id: serial("id").primaryKey(),
  partnerId: integer("partner_id")
    .notNull()
    .references(() => partners.id, { onDelete: "cascade" }),
  categoryCode: text("category_code").notNull(),
  title: text("title").notNull(),
  summary: text("summary").notNull().default(""),
  includedDeliverables: jsonb("included_deliverables").$type<string[]>().notNull().default([]),
  packagePriceLkr: numeric("package_price_lkr", { precision: 14, scale: 2 }).notNull().default("0"),
  estimatedDays: integer("estimated_days").notNull().default(7),
  disclosedReferralFeePct: numeric("disclosed_referral_fee_pct", { precision: 5, scale: 2 })
    .notNull()
    .default("6.00"),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const serviceRequests = pgTable(
  "service_requests",
  {
    id: serial("id").primaryKey(),
    requestCode: text("request_code").notNull().unique(),
    customerUserId: integer("customer_user_id"),
    customerName: text("customer_name").notNull(),
    customerEmail: text("customer_email").notNull(),
    customerPhone: text("customer_phone").notNull().default(""),
    propertyId: text("property_id"),
    transactionId: text("transaction_id"),
    categoryCode: text("category_code").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    district: text("district").notNull(),
    preferredStartDate: text("preferred_start_date").notNull(),
    budgetCeilingLkr: numeric("budget_ceiling_lkr", { precision: 14, scale: 2 })
      .notNull()
      .default("0"),
    allowMultipleQuotations: boolean("allow_multiple_quotations").notNull().default(true),
    targetPartnerIds: jsonb("target_partner_ids").$type<string[]>().notNull().default([]),
    status: text("status").notNull().default("OPEN"),
    acceptedQuotationId: text("accepted_quotation_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("idx_service_requests_email").on(t.customerEmail),
    index("idx_service_requests_status").on(t.status),
  ]
);

export const serviceRequestItems = pgTable(
  "service_request_items",
  {
    id: serial("id").primaryKey(),
    requestId: integer("request_id")
      .notNull()
      .references(() => serviceRequests.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    specification: text("specification").notNull().default(""),
    quantity: numeric("quantity", { precision: 10, scale: 2 }).notNull().default("1"),
    unit: text("unit").notNull().default("unit"),
    estimatedBudgetLkr: numeric("estimated_budget_lkr", { precision: 14, scale: 2 }),
  },
  (t) => [index("idx_service_req_items_req").on(t.requestId)]
);

export const serviceQuotations = pgTable(
  "service_quotations",
  {
    id: serial("id").primaryKey(),
    quotationCode: text("quotation_code").notNull().unique(),
    requestId: integer("request_id")
      .notNull()
      .references(() => serviceRequests.id, { onDelete: "cascade" }),
    partnerId: integer("partner_id")
      .notNull()
      .references(() => partners.id, { onDelete: "cascade" }),
    partnerName: text("partner_name").notNull(),
    currentVersion: integer("current_version").notNull().default(1),
    status: text("status").notNull().default("SUBMITTED"),
    partnerServiceFeeLkr: numeric("partner_service_fee_lkr", { precision: 14, scale: 2 })
      .notNull()
      .default("0"),
    materialsAndThirdPartyLkr: numeric("materials_and_third_party_lkr", {
      precision: 14,
      scale: 2,
    })
      .notNull()
      .default("0"),
    disclosedReferralFeePct: numeric("disclosed_referral_fee_pct", { precision: 5, scale: 2 })
      .notNull()
      .default("0"),
    disclosedReferralFeeLkr: numeric("disclosed_referral_fee_lkr", { precision: 14, scale: 2 })
      .notNull()
      .default("0"),
    customerTotalLkr: numeric("customer_total_lkr", { precision: 14, scale: 2 })
      .notNull()
      .default("0"),
    deliveryDays: integer("delivery_days").notNull().default(7),
    warrantyMonths: integer("warranty_months").notNull().default(12),
    validUntil: text("valid_until").notNull(),
    commissionDisclosedToCustomer: boolean("commission_disclosed_to_customer")
      .notNull()
      .default(true),
    conflictOfInterestDeclared: boolean("conflict_of_interest_declared")
      .notNull()
      .default(false),
    conflictDetails: text("conflict_details").notNull().default(""),
    conflictWaivedByCustomer: boolean("conflict_waived_by_customer").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("idx_service_quotations_req").on(t.requestId),
    index("idx_service_quotations_partner").on(t.partnerId),
  ]
);

export const quotationVersions = pgTable(
  "quotation_versions",
  {
    id: serial("id").primaryKey(),
    quotationId: integer("quotation_id")
      .notNull()
      .references(() => serviceQuotations.id, { onDelete: "cascade" }),
    versionNumber: integer("version_number").notNull(),
    scopeSummary: text("scope_summary").notNull(),
    lineItems: jsonb("line_items")
      .$type<Array<{ label: string; quantity: number; unitPriceLkr: number; subtotalLkr: number }>>()
      .notNull()
      .default([]),
    partnerServiceFeeLkr: numeric("partner_service_fee_lkr", { precision: 14, scale: 2 })
      .notNull()
      .default("0"),
    materialsAndThirdPartyLkr: numeric("materials_and_third_party_lkr", {
      precision: 14,
      scale: 2,
    })
      .notNull()
      .default("0"),
    disclosedReferralFeePct: numeric("disclosed_referral_fee_pct", { precision: 5, scale: 2 })
      .notNull()
      .default("0"),
    disclosedReferralFeeLkr: numeric("disclosed_referral_fee_lkr", { precision: 14, scale: 2 })
      .notNull()
      .default("0"),
    customerTotalLkr: numeric("customer_total_lkr", { precision: 14, scale: 2 })
      .notNull()
      .default("0"),
    deliveryDays: integer("delivery_days").notNull().default(7),
    warrantyMonths: integer("warranty_months").notNull().default(12),
    validUntil: text("valid_until").notNull(),
    commissionDisclosedToCustomer: boolean("commission_disclosed_to_customer")
      .notNull()
      .default(true),
    conflictOfInterestDeclared: boolean("conflict_of_interest_declared")
      .notNull()
      .default(false),
    conflictDetails: text("conflict_details").notNull().default(""),
    createdByEmail: text("created_by_email").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("uniq_quotation_version_num").on(t.quotationId, t.versionNumber)]
);

export const serviceOrders = pgTable(
  "service_orders",
  {
    id: serial("id").primaryKey(),
    orderCode: text("order_code").notNull().unique(),
    requestId: integer("request_id")
      .notNull()
      .references(() => serviceRequests.id),
    quotationId: integer("quotation_id")
      .notNull()
      .references(() => serviceQuotations.id),
    quotationVersionNumber: integer("quotation_version_number").notNull(),
    partnerId: integer("partner_id")
      .notNull()
      .references(() => partners.id),
    partnerName: text("partner_name").notNull(),
    customerName: text("customer_name").notNull(),
    customerEmail: text("customer_email").notNull(),
    propertyId: text("property_id"),
    transactionId: text("transaction_id"),
    categoryCode: text("category_code").notNull(),
    title: text("title").notNull(),
    totalAgreedLkr: numeric("total_agreed_lkr", { precision: 14, scale: 2 }).notNull().default("0"),
    disclosedReferralFeeLkr: numeric("disclosed_referral_fee_lkr", { precision: 14, scale: 2 })
      .notNull()
      .default("0"),
    netPartnerPayoutLkr: numeric("net_partner_payout_lkr", { precision: 14, scale: 2 })
      .notNull()
      .default("0"),
    status: text("status").notNull().default("ASSIGNED"),
    progressPct: integer("progress_pct").notNull().default(0),
    customerConfirmedCompletion: boolean("customer_confirmed_completion").notNull().default(false),
    completionConfirmedAt: timestamp("completion_confirmed_at", { withTimezone: true }),
    passportSyncedRecordId: text("passport_synced_record_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("idx_service_orders_partner").on(t.partnerId),
    index("idx_service_orders_email").on(t.customerEmail),
  ]
);

export const serviceAssignments = pgTable("service_assignments", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id")
    .notNull()
    .references(() => serviceOrders.id, { onDelete: "cascade" }),
  partnerId: integer("partner_id")
    .notNull()
    .references(() => partners.id),
  assigneeName: text("assignee_name").notNull(),
  assigneeRole: text("assignee_role").notNull().default("Lead Specialist"),
  assignedAt: timestamp("assigned_at", { withTimezone: true }).defaultNow().notNull(),
  status: text("status").notNull().default("ACTIVE"),
});

export const serviceMilestones = pgTable("service_milestones", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id")
    .notNull()
    .references(() => serviceOrders.id, { onDelete: "cascade" }),
  sequence: integer("sequence").notNull(),
  title: text("title").notNull(),
  paymentPct: numeric("payment_pct", { precision: 5, scale: 2 }).notNull().default("100"),
  amountLkr: numeric("amount_lkr", { precision: 14, scale: 2 }).notNull().default("0"),
  dueDate: text("due_date").notNull(),
  status: text("status").notNull().default("PENDING"),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  approvedByEmail: text("approved_by_email"),
});

export const serviceDeliverables = pgTable("service_deliverables", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id")
    .notNull()
    .references(() => serviceOrders.id, { onDelete: "cascade" }),
  milestoneId: integer("milestone_id"),
  title: text("title").notNull(),
  fileUrl: text("file_url").notNull(),
  notes: text("notes").notNull().default(""),
  submittedByEmail: text("submitted_by_email").notNull(),
  submittedAt: timestamp("submitted_at", { withTimezone: true }).defaultNow().notNull(),
  verifiedByCustomer: boolean("verified_by_customer").notNull().default(false),
});

export const partnerReviews = pgTable(
  "partner_reviews",
  {
    id: serial("id").primaryKey(),
    partnerId: integer("partner_id")
      .notNull()
      .references(() => partners.id, { onDelete: "cascade" }),
    orderId: integer("order_id")
      .notNull()
      .references(() => serviceOrders.id, { onDelete: "cascade" }),
    customerName: text("customer_name").notNull(),
    customerEmail: text("customer_email").notNull(),
    rating: integer("rating").notNull(),
    punctualityScore: integer("punctuality_score").notNull().default(5),
    transparencyScore: integer("transparency_score").notNull().default(5),
    comment: text("comment").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("uniq_partner_review_order").on(t.orderId)]
);

export const partnerCommissions = pgTable("partner_commissions", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id")
    .notNull()
    .references(() => serviceOrders.id, { onDelete: "cascade" }),
  partnerId: integer("partner_id")
    .notNull()
    .references(() => partners.id),
  grossOrderLkr: numeric("gross_order_lkr", { precision: 14, scale: 2 }).notNull().default("0"),
  disclosedCommissionPct: numeric("disclosed_commission_pct", { precision: 5, scale: 2 })
    .notNull()
    .default("0"),
  commissionAmountLkr: numeric("commission_amount_lkr", { precision: 14, scale: 2 })
    .notNull()
    .default("0"),
  netPartnerPayoutLkr: numeric("net_partner_payout_lkr", { precision: 14, scale: 2 })
    .notNull()
    .default("0"),
  disclosedToCustomerAt: timestamp("disclosed_to_customer_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  status: text("status").notNull().default("ACCRUED"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const partnerSettlements = pgTable("partner_settlements", {
  id: serial("id").primaryKey(),
  settlementCode: text("settlement_code").notNull().unique(),
  partnerId: integer("partner_id")
    .notNull()
    .references(() => partners.id),
  partnerName: text("partner_name").notNull(),
  periodLabel: text("period_label").notNull(),
  orderIds: jsonb("order_ids").$type<string[]>().notNull().default([]),
  grossTotalLkr: numeric("gross_total_lkr", { precision: 14, scale: 2 }).notNull().default("0"),
  platformCommissionLkr: numeric("platform_commission_lkr", { precision: 14, scale: 2 })
    .notNull()
    .default("0"),
  netPayoutLkr: numeric("net_payout_lkr", { precision: 14, scale: 2 }).notNull().default("0"),
  status: text("status").notNull().default("PENDING"),
  bankReference: text("bank_reference"),
  settledAt: timestamp("settled_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// ============================================================================
// STEP 17: MAINTENANCE, RENOVATION & AFTER-SALES SERVICES (14 Tables)
// ============================================================================

export const maintenanceCategories = pgTable("maintenance_categories", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  defaultPriority: text("default_priority").notNull().default("MEDIUM"),
  baseInspectionFeeLkr: numeric("base_inspection_fee_lkr", { precision: 12, scale: 2 })
    .notNull()
    .default("0"),
  requiresPartnerQuote: boolean("requires_partner_quote").notNull().default(true),
  syncToPropertyPassport: boolean("sync_to_property_passport").notNull().default(true),
  active: boolean("active").notNull().default(true),
});

export const maintenancePriorities = pgTable("maintenance_priorities", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  label: text("label").notNull(),
  responseTargetHours: integer("response_target_hours").notNull().default(24),
  resolutionTargetHours: integer("resolution_target_hours").notNull().default(72),
  escalationAfterHours: integer("escalation_after_hours").notNull().default(48),
  escalateToRole: text("escalate_to_role").notNull().default("customer_service_officer"),
  active: boolean("active").notNull().default(true),
});

export const maintenanceRequests = pgTable(
  "maintenance_requests",
  {
    id: serial("id").primaryKey(),
    ticketCode: text("ticket_code").notNull().unique(),
    propertyId: text("property_id").notNull(),
    propertyTitle: text("property_title").notNull(),
    reportedByUserId: integer("reported_by_user_id"),
    reportedByName: text("reported_by_name").notNull(),
    reportedByEmail: text("reported_by_email").notNull(),
    serviceType: text("service_type").notNull(),
    priorityCode: text("priority_code").notNull().default("MEDIUM"),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    locationInProperty: text("location_in_property").notNull().default(""),
    photoUrls: jsonb("photo_urls").$type<string[]>().notNull().default([]),
    videoUrls: jsonb("video_urls").$type<string[]>().notNull().default([]),
    status: text("status").notNull().default("REPORTED"),
    responseDueAt: timestamp("response_due_at", { withTimezone: true }).notNull(),
    resolutionDueAt: timestamp("resolution_due_at", { withTimezone: true }).notNull(),
    escalated: boolean("escalated").notNull().default(false),
    escalationReason: text("escalation_reason"),
    assignedPartnerId: text("assigned_partner_id"),
    assignedPartnerName: text("assigned_partner_name"),
    approvedQuoteId: text("approved_quote_id"),
    estimatedCostLkr: numeric("estimated_cost_lkr", { precision: 14, scale: 2 })
      .notNull()
      .default("0"),
    actualCostLkr: numeric("actual_cost_lkr", { precision: 14, scale: 2 }).notNull().default("0"),
    customerConfirmed: boolean("customer_confirmed").notNull().default(false),
    customerFeedbackRating: integer("customer_feedback_rating"),
    customerFeedbackNote: text("customer_feedback_note"),
    passportSyncedRecordId: text("passport_synced_record_id"),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("idx_maint_req_property").on(t.propertyId),
    index("idx_maint_req_status").on(t.status),
  ]
);

export const maintenanceAssignments = pgTable("maintenance_assignments", {
  id: serial("id").primaryKey(),
  requestId: integer("request_id")
    .notNull()
    .references(() => maintenanceRequests.id, { onDelete: "cascade" }),
  partnerId: text("partner_id").notNull(),
  partnerName: text("partner_name").notNull(),
  technicianName: text("technician_name").notNull(),
  technicianPhone: text("technician_phone").notNull().default(""),
  assignedByEmail: text("assigned_by_email").notNull(),
  scheduledVisitAt: text("scheduled_visit_at").notNull(),
  status: text("status").notNull().default("ASSIGNED"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const maintenanceQuotes = pgTable("maintenance_quotes", {
  id: serial("id").primaryKey(),
  quoteCode: text("quote_code").notNull().unique(),
  requestId: integer("request_id")
    .notNull()
    .references(() => maintenanceRequests.id, { onDelete: "cascade" }),
  partnerId: text("partner_id").notNull(),
  partnerName: text("partner_name").notNull(),
  laborLkr: numeric("labor_lkr", { precision: 14, scale: 2 }).notNull().default("0"),
  materialsLkr: numeric("materials_lkr", { precision: 14, scale: 2 }).notNull().default("0"),
  disclosedPlatformFeeLkr: numeric("disclosed_platform_fee_lkr", { precision: 14, scale: 2 })
    .notNull()
    .default("0"),
  totalLkr: numeric("total_lkr", { precision: 14, scale: 2 }).notNull().default("0"),
  estimatedDays: integer("estimated_days").notNull().default(2),
  warrantyMonths: integer("warranty_months").notNull().default(6),
  scopeNotes: text("scope_notes").notNull().default(""),
  status: text("status").notNull().default("SUBMITTED"),
  approvedByEmail: text("approved_by_email"),
  approvedAt: timestamp("approved_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const maintenanceAssets = pgTable(
  "maintenance_assets",
  {
    id: serial("id").primaryKey(),
    assetCode: text("asset_code").notNull().unique(),
    propertyId: text("property_id").notNull(),
    propertyTitle: text("property_title").notNull(),
    name: text("name").notNull(),
    category: text("category").notNull(),
    manufacturer: text("manufacturer").notNull().default(""),
    modelNumber: text("model_number").notNull().default(""),
    serialNumber: text("serial_number").notNull().default(""),
    installedDate: text("installed_date").notNull(),
    warrantyExpiresAt: text("warranty_expires_at"),
    conditionStatus: text("condition_status").notNull().default("OPTIMAL"),
    lastServicedAt: text("last_serviced_at"),
    notes: text("notes").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_maint_assets_property").on(t.propertyId)]
);

export const maintenanceSchedules = pgTable("maintenance_schedules", {
  id: serial("id").primaryKey(),
  scheduleCode: text("schedule_code").notNull().unique(),
  propertyId: text("property_id").notNull(),
  propertyTitle: text("property_title").notNull(),
  assetId: integer("asset_id"),
  serviceType: text("service_type").notNull(),
  title: text("title").notNull(),
  frequency: text("frequency").notNull(),
  assignedPartnerId: text("assigned_partner_id"),
  assignedPartnerName: text("assigned_partner_name"),
  nextDueDate: text("next_due_date").notNull(),
  lastExecutedAt: text("last_executed_at"),
  estimatedCostLkr: numeric("estimated_cost_lkr", { precision: 14, scale: 2 })
    .notNull()
    .default("0"),
  autoGenerateTicket: boolean("auto_generate_ticket").notNull().default(true),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const assetServiceHistory = pgTable(
  "asset_service_history",
  {
    id: serial("id").primaryKey(),
    assetId: integer("asset_id")
      .notNull()
      .references(() => maintenanceAssets.id, { onDelete: "cascade" }),
    requestId: integer("request_id"),
    serviceDate: text("service_date").notNull(),
    serviceType: text("service_type").notNull(),
    performedBy: text("performed_by").notNull(),
    summary: text("summary").notNull(),
    costLkr: numeric("cost_lkr", { precision: 14, scale: 2 }).notNull().default("0"),
    nextRecommendedDate: text("next_recommended_date"),
    passportSyncedRecordId: text("passport_synced_record_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_asset_history_asset").on(t.assetId)]
);

export const renovationProjects = pgTable(
  "renovation_projects",
  {
    id: serial("id").primaryKey(),
    projectCode: text("project_code").notNull().unique(),
    propertyId: text("property_id").notNull(),
    propertyTitle: text("property_title").notNull(),
    ownerName: text("owner_name").notNull(),
    ownerEmail: text("owner_email").notNull(),
    leadPartnerId: text("lead_partner_id"),
    leadPartnerName: text("lead_partner_name"),
    title: text("title").notNull(),
    scopeSummary: text("scope_summary").notNull().default(""),
    approvedBudgetLkr: numeric("approved_budget_lkr", { precision: 14, scale: 2 })
      .notNull()
      .default("0"),
    spentTotalLkr: numeric("spent_total_lkr", { precision: 14, scale: 2 }).notNull().default("0"),
    startDate: text("start_date").notNull(),
    targetCompletionDate: text("target_completion_date").notNull(),
    actualCompletionDate: text("actual_completion_date"),
    status: text("status").notNull().default("PLANNING"),
    passportSyncedRecordId: text("passport_synced_record_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_renovation_property").on(t.propertyId)]
);

export const renovationMilestones = pgTable("renovation_milestones", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id")
    .notNull()
    .references(() => renovationProjects.id, { onDelete: "cascade" }),
  sequence: integer("sequence").notNull(),
  title: text("title").notNull(),
  targetDate: text("target_date").notNull(),
  budgetAllocationLkr: numeric("budget_allocation_lkr", { precision: 14, scale: 2 })
    .notNull()
    .default("0"),
  status: text("status").notNull().default("PENDING"),
  completedAt: timestamp("completed_at", { withTimezone: true }),
});

export const renovationExpenses = pgTable("renovation_expenses", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id")
    .notNull()
    .references(() => renovationProjects.id, { onDelete: "cascade" }),
  milestoneId: integer("milestone_id"),
  category: text("category").notNull().default("MATERIALS"),
  vendorName: text("vendor_name").notNull(),
  description: text("description").notNull(),
  amountLkr: numeric("amount_lkr", { precision: 14, scale: 2 }).notNull().default("0"),
  incurredDate: text("incurred_date").notNull(),
  receiptUrl: text("receipt_url"),
  approved: boolean("approved").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const propertyWarranties = pgTable(
  "property_warranties",
  {
    id: serial("id").primaryKey(),
    warrantyCode: text("warranty_code").notNull().unique(),
    propertyId: text("property_id").notNull(),
    propertyTitle: text("property_title").notNull(),
    assetId: integer("asset_id"),
    title: text("title").notNull(),
    providerName: text("provider_name").notNull(),
    coverageScope: text("coverage_scope").notNull(),
    startDate: text("start_date").notNull(),
    expiryDate: text("expiry_date").notNull(),
    maxCoverageLkr: numeric("max_coverage_lkr", { precision: 14, scale: 2 }).notNull().default("0"),
    status: text("status").notNull().default("ACTIVE"),
    certificateUrl: text("certificate_url"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_warranties_property").on(t.propertyId)]
);

export const warrantyClaims = pgTable(
  "warranty_claims",
  {
    id: serial("id").primaryKey(),
    claimCode: text("claim_code").notNull().unique(),
    warrantyId: integer("warranty_id")
      .notNull()
      .references(() => propertyWarranties.id, { onDelete: "cascade" }),
    propertyId: text("property_id").notNull(),
    claimantName: text("claimant_name").notNull(),
    claimantEmail: text("claimant_email").notNull(),
    incidentDate: text("incident_date").notNull(),
    issueDescription: text("issue_description").notNull(),
    evidenceUrls: jsonb("evidence_urls").$type<string[]>().notNull().default([]),
    claimAmountLkr: numeric("claim_amount_lkr", { precision: 14, scale: 2 }).notNull().default("0"),
    approvedSettlementLkr: numeric("approved_settlement_lkr", { precision: 14, scale: 2 })
      .notNull()
      .default("0"),
    status: text("status").notNull().default("SUBMITTED"),
    resolutionNotes: text("resolution_notes").notNull().default(""),
    passportSyncedRecordId: text("passport_synced_record_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_warranty_claims_warranty").on(t.warrantyId)]
);

export const afterSalesCases = pgTable(
  "after_sales_cases",
  {
    id: serial("id").primaryKey(),
    caseCode: text("case_code").notNull().unique(),
    propertyId: text("property_id").notNull(),
    propertyTitle: text("property_title").notNull(),
    transactionId: text("transaction_id"),
    customerName: text("customer_name").notNull(),
    customerEmail: text("customer_email").notNull(),
    caseType: text("case_type").notNull(),
    subject: text("subject").notNull(),
    description: text("description").notNull().default(""),
    status: text("status").notNull().default("OPEN"),
    assignedCoordinator: text("assigned_coordinator").notNull().default("Customer Care Desk"),
    satisfactionRating: integer("satisfaction_rating"),
    resolutionSummary: text("resolution_summary"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_after_sales_property").on(t.propertyId)]
);
