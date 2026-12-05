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
// STEP 13: VALUATION, PROPERTY MARKET INTELLIGENCE & INVESTMENT (11 Tables)
// ============================================================================

export const valuationMethods = pgTable("valuation_methods", {
  id: serial("id").primaryKey(),
  methodKey: text("method_key").notNull().unique(),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  applicablePropertyTypes: jsonb("applicable_property_types").$type<string[]>().notNull().default([]),
  requiresPhysicalInspection: boolean("requires_physical_inspection").notNull().default(true),
  defaultFeeLkr: numeric("default_fee_lkr", { precision: 14, scale: 2 }).notNull().default("0"),
  estimatedTurnaroundHours: integer("estimated_turnaround_hours").notNull().default(72),
  isActive: boolean("is_active").notNull().default(true),
});

export const marketDataSources = pgTable("market_data_sources", {
  id: serial("id").primaryKey(),
  sourceCode: text("source_code").notNull().unique(),
  name: text("name").notNull(),
  dataCategory: text("data_category").notNull(), // ASKING_PRICE | COMPLETED_TRANSACTION | AUTOMATED_ESTIMATE | CERTIFIED_VALUATION
  reliabilityGrade: text("reliability_grade").notNull(),
  coverageDistricts: jsonb("coverage_districts").$type<string[]>().notNull().default([]),
  lastRefreshedAt: timestamp("last_refreshed_at", { withTimezone: true }).defaultNow().notNull(),
  freshnessSlaHours: integer("freshness_sla_hours").notNull().default(720),
  limitationsNote: text("limitations_note").notNull().default(""),
  isActive: boolean("is_active").notNull().default(true),
});

export const valuationRequests = pgTable(
  "valuation_requests",
  {
    id: serial("id").primaryKey(),
    requestCode: text("request_code").notNull().unique(),
    propertyId: text("property_id").notNull(),
    propertyTitle: text("property_title").notNull(),
    district: text("district").notNull(),
    propertyType: text("property_type").notNull(),
    landExtentPerches: numeric("land_extent_perches", { precision: 12, scale: 2 }).notNull().default("0"),
    floorAreaSqft: numeric("floor_area_sqft", { precision: 12, scale: 2 }).notNull().default("0"),
    requestedByUserId: integer("requested_by_user_id"),
    requestedByEmail: text("requested_by_email").notNull(),
    requestedByName: text("requested_by_name").notNull(),
    purpose: text("purpose").notNull(),
    methodKey: text("method_key").notNull(),
    assignedValuerEmail: text("assigned_valuer_email").notNull().default(""),
    assignedValuerName: text("assigned_valuer_name").notNull().default(""),
    valuerLicenseNo: text("valuer_license_no").notNull().default(""),
    feeLkr: numeric("fee_lkr", { precision: 14, scale: 2 }).notNull().default("0"),
    status: text("status").notNull().default("REQUESTED"),
    requestedAt: timestamp("requested_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_val_req_property").on(t.propertyId), index("idx_val_req_status").on(t.status)]
);

export const valuationReports = pgTable(
  "valuation_reports",
  {
    id: serial("id").primaryKey(),
    reportCode: text("report_code").notNull().unique(),
    valuationRequestId: integer("valuation_request_id")
      .notNull()
      .references(() => valuationRequests.id, { onDelete: "cascade" }),
    propertyId: text("property_id").notNull(),
    propertyTitle: text("property_title").notNull(),
    dataCategory: text("data_category").notNull(),
    methodKey: text("method_key").notNull(),
    assessedMarketValueLkr: numeric("assessed_market_value_lkr", { precision: 16, scale: 2 }).notNull(),
    forcedSaleValueLkr: numeric("forced_sale_value_lkr", { precision: 16, scale: 2 }).notNull(),
    pricePerSqftLkr: numeric("price_per_sqft_lkr", { precision: 14, scale: 2 }).notNull().default("0"),
    pricePerPerchLkr: numeric("price_per_perch_lkr", { precision: 14, scale: 2 }).notNull().default("0"),
    confidenceLevel: text("confidence_level").notNull().default("INDICATIVE"),
    confidenceIntervalLowLkr: numeric("confidence_interval_low_lkr", { precision: 16, scale: 2 }).notNull().default("0"),
    confidenceIntervalHighLkr: numeric("confidence_interval_high_lkr", { precision: 16, scale: 2 }).notNull().default("0"),
    assumptions: jsonb("assumptions").$type<string[]>().notNull().default([]),
    confidenceLimitations: text("confidence_limitations").notNull().default(""),
    dataFreshnessAt: timestamp("data_freshness_at", { withTimezone: true }).defaultNow().notNull(),
    valuerName: text("valuer_name").notNull().default(""),
    valuerLicenseNo: text("valuer_license_no").notNull().default(""),
    isCertifiedByHumanValuer: boolean("is_certified_by_human_valuer").notNull().default(false),
    disclaimer: text("disclaimer").notNull().default(""),
    issuedAt: timestamp("issued_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_val_rep_req").on(t.valuationRequestId)]
);

export const comparableProperties = pgTable(
  "comparable_properties",
  {
    id: serial("id").primaryKey(),
    valuationReportId: integer("valuation_report_id").references(() => valuationReports.id, {
      onDelete: "set null",
    }),
    propertyTitle: text("property_title").notNull(),
    district: text("district").notNull(),
    locality: text("locality").notNull().default(""),
    propertyType: text("property_type").notNull(),
    dataCategory: text("data_category").notNull(),
    sourceName: text("source_name").notNull().default(""),
    observedDate: text("observed_date").notNull(),
    totalPriceLkr: numeric("total_price_lkr", { precision: 16, scale: 2 }).notNull(),
    floorAreaSqft: numeric("floor_area_sqft", { precision: 12, scale: 2 }).notNull().default("0"),
    landExtentPerches: numeric("land_extent_perches", { precision: 12, scale: 2 }).notNull().default("0"),
    pricePerSqftLkr: numeric("price_per_sqft_lkr", { precision: 14, scale: 2 }).notNull().default("0"),
    pricePerPerchLkr: numeric("price_per_perch_lkr", { precision: 14, scale: 2 }).notNull().default("0"),
    distanceKm: numeric("distance_km", { precision: 8, scale: 2 }).notNull().default("0"),
    similarityScore: integer("similarity_score").notNull().default(80),
    notes: text("notes").notNull().default(""),
  },
  (t) => [index("idx_comp_district").on(t.district)]
);

export const valuationAdjustments = pgTable("valuation_adjustments", {
  id: serial("id").primaryKey(),
  valuationReportId: integer("valuation_report_id")
    .notNull()
    .references(() => valuationReports.id, { onDelete: "cascade" }),
  comparableId: integer("comparable_id").references(() => comparableProperties.id, {
    onDelete: "set null",
  }),
  factorName: text("factor_name").notNull(),
  adjustmentPct: numeric("adjustment_pct", { precision: 6, scale: 2 }).notNull().default("0"),
  adjustmentAmountLkr: numeric("adjustment_amount_lkr", { precision: 16, scale: 2 }).notNull().default("0"),
  rationale: text("rationale").notNull().default(""),
  createdByEmail: text("created_by_email").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const marketObservations = pgTable(
  "market_observations",
  {
    id: serial("id").primaryKey(),
    district: text("district").notNull(),
    locality: text("locality").notNull().default(""),
    propertyType: text("property_type").notNull(),
    dataCategory: text("data_category").notNull(), // ASKING_PRICE | COMPLETED_TRANSACTION
    periodMonth: text("period_month").notNull(),
    medianPricePerSqftLkr: numeric("median_price_per_sqft_lkr", { precision: 14, scale: 2 }).notNull(),
    medianPricePerPerchLkr: numeric("median_price_per_perch_lkr", { precision: 14, scale: 2 }).notNull(),
    sampleSize: integer("sample_size").notNull().default(0),
    sourceId: integer("source_id").references(() => marketDataSources.id, { onDelete: "set null" }),
    sourceName: text("source_name").notNull().default(""),
    freshnessAt: timestamp("freshness_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_mkt_obs_district").on(t.district, t.periodMonth)]
);

export const marketPriceIndices = pgTable("market_price_indices", {
  id: serial("id").primaryKey(),
  indexCode: text("index_code").notNull(),
  district: text("district").notNull(),
  propertyType: text("property_type").notNull(),
  dataCategory: text("data_category").notNull(),
  periodQuarter: text("period_quarter").notNull(),
  indexValue: numeric("index_value", { precision: 10, scale: 2 }).notNull(),
  yoyChangePct: numeric("yoy_change_pct", { precision: 6, scale: 2 }).notNull().default("0"),
  qoqChangePct: numeric("qoq_change_pct", { precision: 6, scale: 2 }).notNull().default("0"),
  confidenceNote: text("confidence_note").notNull().default(""),
  publishedAt: timestamp("published_at", { withTimezone: true }).defaultNow().notNull(),
});

export const rentalMarketObservations = pgTable("rental_market_observations", {
  id: serial("id").primaryKey(),
  district: text("district").notNull(),
  locality: text("locality").notNull().default(""),
  propertyType: text("property_type").notNull(),
  bedrooms: integer("bedrooms").notNull().default(2),
  periodMonth: text("period_month").notNull(),
  medianMonthlyRentLkr: numeric("median_monthly_rent_lkr", { precision: 14, scale: 2 }).notNull(),
  rentPerSqftLkr: numeric("rent_per_sqft_lkr", { precision: 10, scale: 2 }).notNull().default("0"),
  estimatedGrossYieldPct: numeric("estimated_gross_yield_pct", { precision: 6, scale: 2 }).notNull().default("0"),
  averageVacancyRatePct: numeric("average_vacancy_rate_pct", { precision: 6, scale: 2 }).notNull().default("0"),
  sampleSize: integer("sample_size").notNull().default(0),
  dataCategory: text("data_category").notNull().default("ASKING_PRICE"),
  freshnessAt: timestamp("freshness_at", { withTimezone: true }).defaultNow().notNull(),
});

export const investmentScenarios = pgTable("investment_scenarios", {
  id: serial("id").primaryKey(),
  scenarioCode: text("scenario_code").notNull().unique(),
  ownerUserId: integer("owner_user_id"),
  ownerEmail: text("owner_email").notNull().default(""),
  scenarioName: text("scenario_name").notNull(),
  propertyId: text("property_id").notNull().default(""),
  propertyTitle: text("property_title").notNull(),
  purchasePriceLkr: numeric("purchase_price_lkr", { precision: 16, scale: 2 }).notNull(),
  closingCostsLkr: numeric("closing_costs_lkr", { precision: 14, scale: 2 }).notNull().default("0"),
  renovationCapexLkr: numeric("renovation_capex_lkr", { precision: 14, scale: 2 }).notNull().default("0"),
  monthlyRentLkr: numeric("monthly_rent_lkr", { precision: 14, scale: 2 }).notNull(),
  annualRentGrowthPct: numeric("annual_rent_growth_pct", { precision: 6, scale: 2 }).notNull().default("4"),
  annualAppreciationPct: numeric("annual_appreciation_pct", { precision: 6, scale: 2 }).notNull().default("5"),
  holdingYears: integer("holding_years").notNull().default(5),
  vacancyRatePct: numeric("vacancy_rate_pct", { precision: 6, scale: 2 }).notNull().default("8"),
  annualMaintenancePctOfValue: numeric("annual_maintenance_pct", { precision: 6, scale: 2 }).notNull().default("1"),
  annualPropertyTaxAndInsuranceLkr: numeric("annual_tax_ins_lkr", { precision: 14, scale: 2 }).notNull().default("0"),
  managementFeePctOfRent: numeric("management_fee_pct", { precision: 6, scale: 2 }).notNull().default("6"),
  useFinancing: boolean("use_financing").notNull().default(false),
  downPaymentPct: numeric("down_payment_pct", { precision: 6, scale: 2 }).notNull().default("30"),
  annualInterestRatePct: numeric("annual_interest_rate_pct", { precision: 6, scale: 2 }).notNull().default("11.5"),
  loanTermYears: integer("loan_term_years").notNull().default(15),
  discountRatePct: numeric("discount_rate_pct", { precision: 6, scale: 2 }).notNull().default("11.5"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const investmentCalculations = pgTable("investment_calculations", {
  id: serial("id").primaryKey(),
  scenarioId: integer("scenario_id")
    .notNull()
    .references(() => investmentScenarios.id, { onDelete: "cascade" }),
  totalCashInvestedLkr: numeric("total_cash_invested_lkr", { precision: 16, scale: 2 }).notNull(),
  loanAmountLkr: numeric("loan_amount_lkr", { precision: 16, scale: 2 }).notNull().default("0"),
  monthlyLoanInstalmentLkr: numeric("monthly_loan_instalment_lkr", { precision: 14, scale: 2 }).notNull().default("0"),
  grossRentalYieldPct: numeric("gross_rental_yield_pct", { precision: 6, scale: 2 }).notNull(),
  netRentalYieldPct: numeric("net_rental_yield_pct", { precision: 6, scale: 2 }).notNull(),
  capRatePct: numeric("cap_rate_pct", { precision: 6, scale: 2 }).notNull(),
  totalRoiPct: numeric("total_roi_pct", { precision: 8, scale: 2 }).notNull(),
  npvLkr: numeric("npv_lkr", { precision: 16, scale: 2 }).notNull(),
  irrPct: numeric("irr_pct", { precision: 8, scale: 2 }),
  yearlyCashFlows: jsonb("yearly_cash_flows").$type<Array<Record<string, unknown>>>().notNull().default([]),
  vacancySensitivity: jsonb("vacancy_sensitivity").$type<Array<Record<string, unknown>>>().notNull().default([]),
  maintenanceScenarios: jsonb("maintenance_scenarios").$type<Array<Record<string, unknown>>>().notNull().default([]),
  assumptionsUsed: jsonb("assumptions_used").$type<Record<string, unknown>>().notNull().default({}),
  confidenceLimitations: text("confidence_limitations").notNull().default(""),
  nonGuaranteeDisclaimer: text("non_guarantee_disclaimer").notNull().default(""),
  calculatedAt: timestamp("calculated_at", { withTimezone: true }).defaultNow().notNull(),
});

// ============================================================================
// STEP 14: FINANCIAL SERVICES & BANK PARTNER INTEGRATION (10 Tables)
// ============================================================================

export const financialPartners = pgTable("financial_partners", {
  id: serial("id").primaryKey(),
  partnerCode: text("partner_code").notNull().unique(),
  institutionName: text("institution_name").notNull(),
  institutionType: text("institution_type").notNull(),
  centralBankLicenseRef: text("central_bank_license_ref").notNull(),
  assignedOfficerEmail: text("assigned_officer_email").notNull(),
  assignedOfficerName: text("assigned_officer_name").notNull(),
  contactHotline: text("contact_hotline").notNull().default(""),
  districtCoverage: jsonb("district_coverage").$type<string[]>().notNull().default([]),
  avgProcessingDays: integer("avg_processing_days").notNull().default(14),
  isApprovedPartner: boolean("is_approved_partner").notNull().default(true),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const loanProducts = pgTable("loan_products", {
  id: serial("id").primaryKey(),
  productCode: text("product_code").notNull().unique(),
  partnerId: integer("partner_id")
    .notNull()
    .references(() => financialPartners.id, { onDelete: "cascade" }),
  partnerName: text("partner_name").notNull(),
  productName: text("product_name").notNull(),
  purpose: text("purpose").notNull(),
  minAmountLkr: numeric("min_amount_lkr", { precision: 16, scale: 2 }).notNull(),
  maxAmountLkr: numeric("max_amount_lkr", { precision: 16, scale: 2 }).notNull(),
  maxLtvPct: numeric("max_ltv_pct", { precision: 5, scale: 2 }).notNull().default("75"),
  minTenureYears: integer("min_tenure_years").notNull().default(3),
  maxTenureYears: integer("max_tenure_years").notNull().default(25),
  processingFeePct: numeric("processing_fee_pct", { precision: 5, scale: 2 }).notNull().default("0.5"),
  earlySettlementFeePct: numeric("early_settlement_fee_pct", { precision: 5, scale: 2 }).notNull().default("2.0"),
  validFrom: text("valid_from").notNull(),
  validTo: text("valid_to").notNull(),
  isActive: boolean("is_active").notNull().default(true),
});

export const loanInterestRates = pgTable("loan_interest_rates", {
  id: serial("id").primaryKey(),
  loanProductId: integer("loan_product_id")
    .notNull()
    .references(() => loanProducts.id, { onDelete: "cascade" }),
  rateType: text("rate_type").notNull(),
  annualRatePct: numeric("annual_rate_pct", { precision: 6, scale: 2 }).notNull(),
  marginOverAwprPct: numeric("margin_over_awpr_pct", { precision: 6, scale: 2 }).notNull().default("0"),
  effectiveFrom: text("effective_from").notNull(),
  effectiveTo: text("effective_to").notNull(),
  notes: text("notes").notNull().default(""),
});

export const loanEligibilityRules = pgTable("loan_eligibility_rules", {
  id: serial("id").primaryKey(),
  loanProductId: integer("loan_product_id")
    .notNull()
    .references(() => loanProducts.id, { onDelete: "cascade" }),
  minMonthlyIncomeLkr: numeric("min_monthly_income_lkr", { precision: 14, scale: 2 }).notNull(),
  maxDebtServiceRatioPct: numeric("max_debt_service_ratio_pct", { precision: 5, scale: 2 }).notNull().default("45"),
  minApplicantAge: integer("min_applicant_age").notNull().default(21),
  maxMaturityAge: integer("max_maturity_age").notNull().default(65),
  residencyRequirement: text("residency_requirement").notNull().default("Sri Lankan Resident or Dual Citizen"),
  mandatoryDocuments: jsonb("mandatory_documents").$type<string[]>().notNull().default([]),
  effectiveFrom: text("effective_from").notNull(),
  effectiveTo: text("effective_to").notNull(),
});

export const affordabilityCalculations = pgTable("affordability_calculations", {
  id: serial("id").primaryKey(),
  userEmail: text("user_email").notNull().default(""),
  monthlyNetIncomeLkr: numeric("monthly_net_income_lkr", { precision: 14, scale: 2 }).notNull(),
  existingMonthlyDebtLkr: numeric("existing_monthly_debt_lkr", { precision: 14, scale: 2 }).notNull().default("0"),
  targetPropertyPriceLkr: numeric("target_property_price_lkr", { precision: 16, scale: 2 }).notNull(),
  requestedTenureYears: integer("requested_tenure_years").notNull(),
  assumedRatePct: numeric("assumed_rate_pct", { precision: 6, scale: 2 }).notNull(),
  maxDebtServiceRatioPct: numeric("max_debt_service_ratio_pct", { precision: 5, scale: 2 }).notNull(),
  maxAffordableMonthlyInstalmentLkr: numeric("max_affordable_monthly_lkr", { precision: 14, scale: 2 }).notNull(),
  estimatedMaxLoanLkr: numeric("estimated_max_loan_lkr", { precision: 16, scale: 2 }).notNull(),
  estimatedRequiredDownPaymentLkr: numeric("estimated_down_payment_lkr", { precision: 16, scale: 2 }).notNull(),
  eligibilityLabel: text("eligibility_label").notNull(),
  isFormalBankApproval: boolean("is_formal_bank_approval").notNull().default(false),
  disclaimer: text("disclaimer").notNull(),
  calculatedAt: timestamp("calculated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const financingRequests = pgTable(
  "financing_requests",
  {
    id: serial("id").primaryKey(),
    requestCode: text("request_code").notNull().unique(),
    applicantUserId: integer("applicant_user_id"),
    applicantEmail: text("applicant_email").notNull(),
    applicantName: text("applicant_name").notNull(),
    propertyId: text("property_id").notNull(),
    propertyTitle: text("property_title").notNull(),
    propertyValueLkr: numeric("property_value_lkr", { precision: 16, scale: 2 }).notNull(),
    requestedLoanAmountLkr: numeric("requested_loan_amount_lkr", { precision: 16, scale: 2 }).notNull(),
    requestedTenureYears: integer("requested_tenure_years").notNull(),
    monthlyNetIncomeLkr: numeric("monthly_net_income_lkr", { precision: 14, scale: 2 }).notNull(),
    loanProductId: integer("loan_product_id")
      .notNull()
      .references(() => loanProducts.id, { onDelete: "restrict" }),
    partnerId: integer("partner_id")
      .notNull()
      .references(() => financialPartners.id, { onDelete: "restrict" }),
    partnerName: text("partner_name").notNull(),
    assignedBankOfficerEmail: text("assigned_bank_officer_email").notNull(),
    customerConsentGranted: boolean("customer_consent_granted").notNull().default(false),
    consentGrantedAt: timestamp("consent_granted_at", { withTimezone: true }),
    appointmentRequestedDate: text("appointment_requested_date"),
    appointmentRequestedTime: text("appointment_requested_time"),
    status: text("status").notNull().default("CONSENT_RECORDED"),
    approvalClassification: text("approval_classification").notNull().default("INDICATIVE_ESTIMATE_ONLY"),
    notes: text("notes").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_fin_req_officer").on(t.assignedBankOfficerEmail)]
);

export const financingConsents = pgTable("financing_consents", {
  id: serial("id").primaryKey(),
  financingRequestId: integer("financing_request_id")
    .notNull()
    .references(() => financingRequests.id, { onDelete: "cascade" }),
  applicantEmail: text("applicant_email").notNull(),
  partnerId: integer("partner_id").notNull(),
  consentScope: text("consent_scope").notNull(),
  consentGranted: boolean("consent_granted").notNull().default(true),
  consentText: text("consent_text").notNull(),
  grantedAt: timestamp("granted_at", { withTimezone: true }).defaultNow().notNull(),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
});

export const financingDocuments = pgTable("financing_documents", {
  id: serial("id").primaryKey(),
  financingRequestId: integer("financing_request_id")
    .notNull()
    .references(() => financingRequests.id, { onDelete: "cascade" }),
  documentType: text("document_type").notNull(),
  title: text("title").notNull(),
  fileUrl: text("file_url").notNull(),
  uploadedByEmail: text("uploaded_by_email").notNull(),
  verificationStatus: text("verification_status").notNull().default("PENDING"),
  uploadedAt: timestamp("uploaded_at", { withTimezone: true }).defaultNow().notNull(),
});

export const financingReferrals = pgTable("financing_referrals", {
  id: serial("id").primaryKey(),
  referralCode: text("referral_code").notNull().unique(),
  financingRequestId: integer("financing_request_id")
    .notNull()
    .references(() => financingRequests.id, { onDelete: "cascade" }),
  partnerId: integer("partner_id").notNull(),
  partnerName: text("partner_name").notNull(),
  assignedBankOfficerEmail: text("assigned_bank_officer_email").notNull(),
  consentId: integer("consent_id")
    .notNull()
    .references(() => financingConsents.id, { onDelete: "restrict" }),
  status: text("status").notNull().default("ACTIVE"),
  referredAt: timestamp("referred_at", { withTimezone: true }).defaultNow().notNull(),
});

export const financingStatusHistory = pgTable("financing_status_history", {
  id: serial("id").primaryKey(),
  financingRequestId: integer("financing_request_id")
    .notNull()
    .references(() => financingRequests.id, { onDelete: "cascade" }),
  fromStatus: text("from_status").notNull().default(""),
  toStatus: text("to_status").notNull(),
  reason: text("reason").notNull().default(""),
  actorEmail: text("actor_email").notNull(),
  actorRole: text("actor_role").notNull(),
  changedAt: timestamp("changed_at", { withTimezone: true }).defaultNow().notNull(),
});

// ============================================================================
// STEP 15: RENTAL & TENANCY MANAGEMENT (18 Tables)
// ============================================================================

export const rentalUnits = pgTable("rental_units", {
  id: serial("id").primaryKey(),
  unitCode: text("unit_code").notNull().unique(),
  propertyId: text("property_id").notNull(),
  title: text("title").notNull(),
  district: text("district").notNull(),
  unitType: text("unit_type").notNull().default("APARTMENT"),
  bedrooms: integer("bedrooms").notNull().default(2),
  floorAreaSqft: numeric("floor_area_sqft", { precision: 12, scale: 2 }).notNull().default("0"),
  monthlyRentLkr: numeric("monthly_rent_lkr", { precision: 14, scale: 2 }).notNull(),
  securityDepositLkr: numeric("security_deposit_lkr", { precision: 14, scale: 2 }).notNull(),
  landlordUserId: integer("landlord_user_id"),
  landlordEmail: text("landlord_email").notNull(),
  landlordName: text("landlord_name").notNull(),
  occupancyStatus: text("occupancy_status").notNull().default("VACANT"),
  activeTenancyId: integer("active_tenancy_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const rentalApplications = pgTable("rental_applications", {
  id: serial("id").primaryKey(),
  applicationCode: text("application_code").notNull().unique(),
  rentalUnitId: integer("rental_unit_id")
    .notNull()
    .references(() => rentalUnits.id, { onDelete: "cascade" }),
  unitTitle: text("unit_title").notNull(),
  applicantUserId: integer("applicant_user_id"),
  applicantEmail: text("applicant_email").notNull(),
  applicantName: text("applicant_name").notNull(),
  applicantPhone: text("applicant_phone").notNull().default(""),
  intendedMoveInDate: text("intended_move_in_date").notNull(),
  leaseDurationMonths: integer("lease_duration_months").notNull().default(12),
  monthlyIncomeLkr: numeric("monthly_income_lkr", { precision: 14, scale: 2 }).notNull(),
  occupantsCount: integer("occupants_count").notNull().default(1),
  screeningConsentId: integer("screening_consent_id"),
  screeningConsentGranted: boolean("screening_consent_granted").notNull().default(false),
  status: text("status").notNull().default("SUBMITTED"),
  landlordDecisionNotes: text("landlord_decision_notes").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const tenantProfiles = pgTable("tenant_profiles", {
  id: serial("id").primaryKey(),
  userId: integer("user_id"),
  email: text("email").notNull().unique(),
  fullName: text("full_name").notNull(),
  occupation: text("occupation").notNull().default(""),
  employerName: text("employer_name").notNull().default(""),
  verifiedIncomeBand: text("verified_income_band").notNull().default(""),
  previousLandlordReferenceStatus: text("previous_landlord_reference_status").notNull().default("UNCHECKED"),
  identityVerified: boolean("identity_verified").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const tenantScreeningConsents = pgTable("tenant_screening_consents", {
  id: serial("id").primaryKey(),
  applicationId: integer("application_id")
    .notNull()
    .references(() => rentalApplications.id, { onDelete: "cascade" }),
  applicantEmail: text("applicant_email").notNull(),
  consentScope: text("consent_scope").notNull(),
  consentGranted: boolean("consent_granted").notNull().default(true),
  consentText: text("consent_text").notNull(),
  grantedAt: timestamp("granted_at", { withTimezone: true }).defaultNow().notNull(),
});

export const tenancyAgreements = pgTable("tenancy_agreements", {
  id: serial("id").primaryKey(),
  tenancyCode: text("tenancy_code").notNull().unique(),
  rentalUnitId: integer("rental_unit_id")
    .notNull()
    .references(() => rentalUnits.id, { onDelete: "restrict" }),
  unitTitle: text("unit_title").notNull(),
  applicationId: integer("application_id").references(() => rentalApplications.id, {
    onDelete: "set null",
  }),
  landlordUserId: integer("landlord_user_id"),
  landlordEmail: text("landlord_email").notNull(),
  landlordName: text("landlord_name").notNull(),
  primaryTenantUserId: integer("primary_tenant_user_id"),
  primaryTenantEmail: text("primary_tenant_email").notNull(),
  primaryTenantName: text("primary_tenant_name").notNull(),
  startDate: text("start_date").notNull(),
  endDate: text("end_date").notNull(),
  monthlyRentLkr: numeric("monthly_rent_lkr", { precision: 14, scale: 2 }).notNull(),
  securityDepositLkr: numeric("security_deposit_lkr", { precision: 14, scale: 2 }).notNull(),
  billingDayOfMonth: integer("billing_day_of_month").notNull().default(1),
  gracePeriodDays: integer("grace_period_days").notNull().default(5),
  managementFeePct: numeric("management_fee_pct", { precision: 5, scale: 2 }).notNull().default("6.5"),
  status: text("status").notNull().default("ACTIVE"),
  agreementDocumentUrl: text("agreement_document_url").notNull().default(""),
  signedAt: timestamp("signed_at", { withTimezone: true }),
  closedAt: timestamp("closed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const tenancyParticipants = pgTable("tenancy_participants", {
  id: serial("id").primaryKey(),
  tenancyId: integer("tenancy_id")
    .notNull()
    .references(() => tenancyAgreements.id, { onDelete: "cascade" }),
  email: text("email").notNull(),
  name: text("name").notNull(),
  participantRole: text("participant_role").notNull(),
  addedAt: timestamp("added_at", { withTimezone: true }).defaultNow().notNull(),
});

export const rentalSchedules = pgTable("rental_schedules", {
  id: serial("id").primaryKey(),
  tenancyId: integer("tenancy_id")
    .notNull()
    .references(() => tenancyAgreements.id, { onDelete: "cascade" }),
  frequency: text("frequency").notNull().default("MONTHLY"),
  nextBillingDate: text("next_billing_date").notNull(),
  billingDayOfMonth: integer("billing_day_of_month").notNull().default(1),
  baseRentLkr: numeric("base_rent_lkr", { precision: 14, scale: 2 }).notNull(),
  maintenanceLevyLkr: numeric("maintenance_levy_lkr", { precision: 14, scale: 2 }).notNull().default("0"),
  isActive: boolean("is_active").notNull().default(true),
});

export const rentalInvoices = pgTable(
  "rental_invoices",
  {
    id: serial("id").primaryKey(),
    invoiceCode: text("invoice_code").notNull().unique(),
    tenancyId: integer("tenancy_id")
      .notNull()
      .references(() => tenancyAgreements.id, { onDelete: "cascade" }),
    billingPeriod: text("billing_period").notNull(), // YYYY-MM
    idempotencyKey: text("idempotency_key").notNull(), // `${tenancyId}:${billingPeriod}`
    dueDate: text("due_date").notNull(),
    rentAmountLkr: numeric("rent_amount_lkr", { precision: 14, scale: 2 }).notNull(),
    utilityOrMaintenanceLkr: numeric("utility_or_maintenance_lkr", { precision: 14, scale: 2 }).notNull().default("0"),
    totalDueLkr: numeric("total_due_lkr", { precision: 14, scale: 2 }).notNull(),
    amountPaidLkr: numeric("amount_paid_lkr", { precision: 14, scale: 2 }).notNull().default("0"),
    outstandingBalanceLkr: numeric("outstanding_balance_lkr", { precision: 14, scale: 2 }).notNull(),
    status: text("status").notNull().default("PENDING"),
    reminderSentAt: timestamp("reminder_sent_at", { withTimezone: true }),
    reminderCount: integer("reminder_count").notNull().default(0),
    issuedAt: timestamp("issued_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("uniq_rental_invoice_idempotency").on(t.idempotencyKey)]
);

export const rentalPayments = pgTable("rental_payments", {
  id: serial("id").primaryKey(),
  paymentCode: text("payment_code").notNull().unique(),
  invoiceId: integer("invoice_id")
    .notNull()
    .references(() => rentalInvoices.id, { onDelete: "cascade" }),
  tenancyId: integer("tenancy_id")
    .notNull()
    .references(() => tenancyAgreements.id, { onDelete: "cascade" }),
  payerEmail: text("payer_email").notNull(),
  amountLkr: numeric("amount_lkr", { precision: 14, scale: 2 }).notNull(),
  paymentMethod: text("payment_method").notNull().default("BANK_TRANSFER"),
  referenceNumber: text("reference_number").notNull(),
  paidAt: timestamp("paid_at", { withTimezone: true }).defaultNow().notNull(),
  recordedByEmail: text("recorded_by_email").notNull(),
});

export const rentalReceipts = pgTable("rental_receipts", {
  id: serial("id").primaryKey(),
  receiptCode: text("receipt_code").notNull().unique(),
  paymentId: integer("payment_id")
    .notNull()
    .references(() => rentalPayments.id, { onDelete: "cascade" }),
  invoiceId: integer("invoice_id")
    .notNull()
    .references(() => rentalInvoices.id, { onDelete: "cascade" }),
  tenancyId: integer("tenancy_id")
    .notNull()
    .references(() => tenancyAgreements.id, { onDelete: "cascade" }),
  tenantEmail: text("tenant_email").notNull(),
  landlordEmail: text("landlord_email").notNull(),
  amountLkr: numeric("amount_lkr", { precision: 14, scale: 2 }).notNull(),
  billingPeriod: text("billing_period").notNull(),
  issuedAt: timestamp("issued_at", { withTimezone: true }).defaultNow().notNull(),
});

export const rentalDeposits = pgTable("rental_deposits", {
  id: serial("id").primaryKey(),
  depositCode: text("deposit_code").notNull().unique(),
  tenancyId: integer("tenancy_id")
    .notNull()
    .references(() => tenancyAgreements.id, { onDelete: "cascade" }),
  tenantEmail: text("tenant_email").notNull(),
  landlordEmail: text("landlord_email").notNull(),
  heldAmountLkr: numeric("held_amount_lkr", { precision: 14, scale: 2 }).notNull(),
  totalDeductionsLkr: numeric("total_deductions_lkr", { precision: 14, scale: 2 }).notNull().default("0"),
  refundableBalanceLkr: numeric("refundable_balance_lkr", { precision: 14, scale: 2 }).notNull(),
  status: text("status").notNull().default("HELD_IN_CUSTODY"),
  settledAt: timestamp("settled_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const moveInInspections = pgTable("move_in_inspections", {
  id: serial("id").primaryKey(),
  tenancyId: integer("tenancy_id")
    .notNull()
    .references(() => tenancyAgreements.id, { onDelete: "cascade" }),
  inspectedDate: text("inspected_date").notNull(),
  inspectorName: text("inspector_name").notNull(),
  overallCondition: text("overall_condition").notNull().default("GOOD"),
  meterReadings: jsonb("meter_readings").$type<Record<string, unknown>>().notNull().default({}),
  checklist: jsonb("checklist").$type<Array<Record<string, unknown>>>().notNull().default([]),
  signedByLandlord: boolean("signed_by_landlord").notNull().default(false),
  signedByTenant: boolean("signed_by_tenant").notNull().default(false),
  notes: text("notes").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const moveOutInspections = pgTable("move_out_inspections", {
  id: serial("id").primaryKey(),
  tenancyId: integer("tenancy_id")
    .notNull()
    .references(() => tenancyAgreements.id, { onDelete: "cascade" }),
  inspectedDate: text("inspected_date").notNull(),
  inspectorName: text("inspector_name").notNull(),
  overallCondition: text("overall_condition").notNull().default("GOOD"),
  meterReadings: jsonb("meter_readings").$type<Record<string, unknown>>().notNull().default({}),
  checklist: jsonb("checklist").$type<Array<Record<string, unknown>>>().notNull().default([]),
  signedByLandlord: boolean("signed_by_landlord").notNull().default(false),
  signedByTenant: boolean("signed_by_tenant").notNull().default(false),
  notes: text("notes").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const depositAdjustments = pgTable("deposit_adjustments", {
  id: serial("id").primaryKey(),
  depositId: integer("deposit_id")
    .notNull()
    .references(() => rentalDeposits.id, { onDelete: "cascade" }),
  tenancyId: integer("tenancy_id")
    .notNull()
    .references(() => tenancyAgreements.id, { onDelete: "cascade" }),
  moveOutInspectionId: integer("move_out_inspection_id").references(() => moveOutInspections.id, {
    onDelete: "set null",
  }),
  category: text("category").notNull(),
  description: text("description").notNull(),
  amountLkr: numeric("amount_lkr", { precision: 14, scale: 2 }).notNull(),
  tenantDisputed: boolean("tenant_disputed").notNull().default(false),
  approvedByLandlordEmail: text("approved_by_landlord_email").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const rentReviews = pgTable("rent_reviews", {
  id: serial("id").primaryKey(),
  tenancyId: integer("tenancy_id")
    .notNull()
    .references(() => tenancyAgreements.id, { onDelete: "cascade" }),
  previousRentLkr: numeric("previous_rent_lkr", { precision: 14, scale: 2 }).notNull(),
  proposedRentLkr: numeric("proposed_rent_lkr", { precision: 14, scale: 2 }).notNull(),
  effectiveDate: text("effective_date").notNull(),
  rationale: text("rationale").notNull().default(""),
  status: text("status").notNull().default("PROPOSED"),
  decidedByEmail: text("decided_by_email").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const tenancyRenewals = pgTable("tenancy_renewals", {
  id: serial("id").primaryKey(),
  tenancyId: integer("tenancy_id")
    .notNull()
    .references(() => tenancyAgreements.id, { onDelete: "cascade" }),
  newEndDate: text("new_end_date").notNull(),
  newMonthlyRentLkr: numeric("new_monthly_rent_lkr", { precision: 14, scale: 2 }).notNull(),
  status: text("status").notNull().default("OFFERED"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const tenancyNotices = pgTable("tenancy_notices", {
  id: serial("id").primaryKey(),
  tenancyId: integer("tenancy_id")
    .notNull()
    .references(() => tenancyAgreements.id, { onDelete: "cascade" }),
  noticeType: text("notice_type").notNull(),
  title: text("title").notNull(),
  message: text("message").notNull(),
  priority: text("priority").notNull().default("MEDIUM"),
  status: text("status").notNull().default("OPEN"),
  issuedByEmail: text("issued_by_email").notNull(),
  issuedAt: timestamp("issued_at", { withTimezone: true }).defaultNow().notNull(),
});

export const tenancyStatusHistory = pgTable("tenancy_status_history", {
  id: serial("id").primaryKey(),
  tenancyId: integer("tenancy_id")
    .notNull()
    .references(() => tenancyAgreements.id, { onDelete: "cascade" }),
  fromStatus: text("from_status").notNull().default(""),
  toStatus: text("to_status").notNull(),
  reason: text("reason").notNull().default(""),
  actorEmail: text("actor_email").notNull(),
  changedAt: timestamp("changed_at", { withTimezone: true }).defaultNow().notNull(),
});
