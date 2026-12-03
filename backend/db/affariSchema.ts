import {
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

// ============================================================================
// 1. SYSTEM SETTINGS & GOVERNANCE TABLES
// ============================================================================

export const systemSettings = pgTable(
  "system_settings",
  {
    id: serial("id").primaryKey(),
    settingKey: text("setting_key").notNull().unique(),
    category: text("category").notNull().default("GENERAL"),
    label: text("label").notNull(),
    description: text("description").default(""),
    dataType: text("data_type").notNull().default("STRING"),
    value: jsonb("value").notNull(),
    isSensitive: boolean("is_sensitive").notNull().default(false),
    isEncrypted: boolean("is_encrypted").notNull().default(false),
    version: integer("version").notNull().default(1),
    requiresReauth: boolean("requires_reauth").notNull().default(false),
    requiresApproval: boolean("requires_approval").notNull().default(false),
    updatedBy: text("updated_by").default("system"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_system_settings_category").on(table.category),
    index("idx_system_settings_sensitive").on(table.isSensitive),
  ]
);

export const settingVersions = pgTable(
  "setting_versions",
  {
    id: serial("id").primaryKey(),
    settingKey: text("setting_key").notNull(),
    versionNumber: integer("version_number").notNull(),
    valueSnapshot: jsonb("value_snapshot").notNull(),
    changeReason: text("change_reason").default(""),
    changedBy: text("changed_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_setting_versions_key").on(table.settingKey),
    index("idx_setting_versions_num").on(table.versionNumber),
  ]
);

export const featureFlags = pgTable(
  "feature_flags",
  {
    id: serial("id").primaryKey(),
    flagKey: text("flag_key").notNull().unique(),
    name: text("name").notNull(),
    description: text("description").default(""),
    category: text("category").notNull().default("FEATURE"), // SERVICE | PAGE | ACCOUNT_TYPE | CHANNEL | FEATURE
    enabled: boolean("enabled").notNull().default(false),
    scope: text("scope").notNull().default("ALL"), // ALL | ADMIN_ONLY | STAFF_ONLY | BETA_USERS
    rolloutPercentage: integer("rollout_percentage").notNull().default(100),
    tags: jsonb("tags").$type<string[]>().notNull().default([]),
    updatedBy: text("updated_by").default("system"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_feature_flags_category").on(table.category),
    index("idx_feature_flags_enabled").on(table.enabled),
  ]
);

export const adminActions = pgTable(
  "admin_actions",
  {
    id: serial("id").primaryKey(),
    actionCode: text("action_code").notNull(),
    module: text("module").notNull(),
    actorEmail: text("actor_email").notNull(),
    targetEntity: text("target_entity").default(""),
    targetId: text("target_id").default(""),
    details: text("details").default(""),
    ipAddress: text("ip_address").default(""),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_admin_actions_module").on(table.module),
    index("idx_admin_actions_actor").on(table.actorEmail),
    index("idx_admin_actions_created").on(table.createdAt),
  ]
);

export const approvalRequests = pgTable(
  "approval_requests",
  {
    id: serial("id").primaryKey(),
    requestCode: text("request_code").notNull().unique(),
    title: text("title").notNull(),
    category: text("category").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id").notNull(),
    payloadBefore: jsonb("payload_before"),
    payloadAfter: jsonb("payload_after"),
    status: text("status").notNull().default("PENDING"), // PENDING | APPROVED | REJECTED | CANCELLED
    requesterUserId: integer("requester_user_id"),
    requesterEmail: text("requester_email").notNull(),
    approverEmail: text("approver_email"),
    decisionNotes: text("decision_notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
  },
  (table) => [
    index("idx_approval_requests_status").on(table.status),
    index("idx_approval_requests_entity").on(table.entityType, table.entityId),
  ]
);

export const approvalSteps = pgTable(
  "approval_steps",
  {
    id: serial("id").primaryKey(),
    requestId: integer("request_id").notNull(),
    stepNumber: integer("step_number").notNull().default(1),
    stepName: text("step_name").notNull(),
    requiredRole: text("required_role").notNull().default("admin"),
    assignedUserEmail: text("assigned_user_email"),
    status: text("status").notNull().default("PENDING"), // PENDING | APPROVED | REJECTED
    comments: text("comments").default(""),
    actionAt: timestamp("action_at", { withTimezone: true }),
  },
  (table) => [
    index("idx_approval_steps_req").on(table.requestId),
    index("idx_approval_steps_status").on(table.status),
  ]
);

export const configurationChanges = pgTable(
  "configuration_changes",
  {
    id: serial("id").primaryKey(),
    changeKey: text("change_key").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id").notNull(),
    beforeValue: jsonb("before_value"),
    afterValue: jsonb("after_value"),
    reason: text("reason").default(""),
    requestedBy: text("requested_by").notNull(),
    approvedBy: text("approved_by"),
    status: text("status").notNull().default("APPLIED"), // APPLIED | ROLLED_BACK | PENDING_APPROVAL
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_config_changes_key").on(table.changeKey),
    index("idx_config_changes_status").on(table.status),
  ]
);

export const maintenanceWindows = pgTable(
  "maintenance_windows",
  {
    id: serial("id").primaryKey(),
    title: text("title").notNull(),
    description: text("description").default(""),
    startTime: timestamp("start_time", { withTimezone: true }).notNull(),
    endTime: timestamp("end_time", { withTimezone: true }).notNull(),
    status: text("status").notNull().default("SCHEDULED"), // SCHEDULED | ACTIVE | COMPLETED | CANCELLED
    affectedServices: jsonb("affected_services").$type<string[]>().notNull().default([]),
    bypassSecretHash: text("bypass_secret_hash"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_maint_windows_status").on(table.status),
    index("idx_maint_windows_times").on(table.startTime, table.endTime),
  ]
);

export const integrationConfigs = pgTable(
  "integration_configs",
  {
    id: serial("id").primaryKey(),
    providerKey: text("provider_key").notNull().unique(),
    providerName: text("provider_name").notNull(),
    category: text("category").notNull(), // PAYMENT | SMS | WHATSAPP | EMAIL | MAPS | REGISTRY | KYC | AI
    enabled: boolean("enabled").notNull().default(false),
    isLiveMode: boolean("is_live_mode").notNull().default(false),
    endpointUrl: text("endpoint_url").default(""),
    encryptedSecrets: text("encrypted_secrets").default(""), // encrypted json with AES-256
    maskedSecrets: jsonb("masked_secrets").$type<Record<string, string>>().notNull().default({}),
    healthStatus: text("health_status").notNull().default("NOT_CONFIGURED"), // CONNECTED | DEGRADED | ERROR | NOT_CONFIGURED
    lastTestedAt: timestamp("last_tested_at", { withTimezone: true }),
    lastErrorMessage: text("last_error_message").default(""),
    configJson: jsonb("config_json").$type<Record<string, unknown>>().notNull().default({}),
    updatedBy: text("updated_by").default("system"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_integration_configs_cat").on(table.category),
    index("idx_integration_configs_enabled").on(table.enabled),
  ]
);

export const adminNotifications = pgTable(
  "admin_notifications",
  {
    id: serial("id").primaryKey(),
    notificationCode: text("notification_code").notNull(),
    title: text("title").notNull(),
    message: text("message").notNull(),
    module: text("module").notNull(),
    severity: text("severity").notNull().default("INFO"), // INFO | WARNING | CRITICAL
    targetRole: text("target_role").default("admin"),
    targetEmail: text("target_email"),
    read: boolean("read").notNull().default(false),
    actionUrl: text("action_url").default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_admin_notifications_read").on(table.read),
    index("idx_admin_notifications_role").on(table.targetRole),
  ]
);

// ============================================================================
// 2. PROPERTY MASTER & LISTINGS MANAGEMENT TABLES
// ============================================================================

export const properties = pgTable(
  "properties",
  {
    id: serial("id").primaryKey(),
    propertyCode: text("property_code").notNull().unique(), // PROP-CMB-0421
    title: text("title").notNull(),
    propertyTypeId: integer("property_type_id").notNull(),
    propertySubtypeId: integer("property_subtype_id"),
    ownershipType: text("ownership_type").notNull().default("FREEHOLD"), // FREEHOLD | LEASEHOLD | CONDO | GRANT
    availabilityStatus: text("availability_status").notNull().default("AVAILABLE"),
    legalStatus: text("legal_status").notNull().default("UNVERIFIED"),
    physicalCondition: text("physical_condition").notNull().default("Excellent"),
    landArea: doublePrecision("land_area").notNull().default(0),
    buildingArea: doublePrecision("building_area"),
    measurementUnit: text("measurement_unit").notNull().default("PERCHES"),
    bedrooms: integer("bedrooms"),
    bathrooms: integer("bathrooms"),
    parkingSpaces: integer("parking_spaces").default(0),
    floorsCount: integer("floors_count").default(1),
    buildingAgeYears: integer("building_age_years"),
    furnishingStatus: text("furnishing_status").default("UNFURNISHED"),
    roadAccessWidthFt: doublePrecision("road_access_width_ft").default(20),
    valuationEstimateLkr: doublePrecision("valuation_estimate_lkr").default(0),
    currentOwnerId: integer("current_owner_id"),
    currentOwnerName: text("current_owner_name").default(""),
    currentOwnerContact: text("current_owner_contact").default(""),
    isVerified: boolean("is_verified").notNull().default(false),
    lastInspectedAt: timestamp("last_inspected_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_properties_code").on(table.propertyCode),
    index("idx_properties_type").on(table.propertyTypeId),
    index("idx_properties_status").on(table.availabilityStatus),
    index("idx_properties_legal").on(table.legalStatus),
  ]
);

export const propertyTypes = pgTable(
  "property_types",
  {
    id: serial("id").primaryKey(),
    code: text("code").notNull().unique(), // RESIDENTIAL | COMMERCIAL | INDUSTRIAL | AGRICULTURAL | HOSPITALITY | WAREHOUSE | OFFICE | RETAIL | APARTMENT | CONDOMINIUM | DEVELOPMENT
    displayName: text("display_name").notNull(),
    description: text("description").default(""),
    defaultMeasurementUnit: text("default_measurement_unit").notNull().default("PERCHES"),
    supportsBedrooms: boolean("supports_bedrooms").notNull().default(true),
    supportsBathrooms: boolean("supports_bathrooms").notNull().default(true),
    supportsFloors: boolean("supports_floors").notNull().default(true),
    isActive: boolean("is_active").notNull().default(true),
    displayOrder: integer("display_order").notNull().default(0),
  },
  (table) => [
    index("idx_property_types_active").on(table.isActive),
  ]
);

export const propertySubtypes = pgTable(
  "property_subtypes",
  {
    id: serial("id").primaryKey(),
    propertyTypeId: integer("property_type_id").notNull(),
    code: text("code").notNull(),
    displayName: text("display_name").notNull(),
    description: text("description").default(""),
    isActive: boolean("is_active").notNull().default(true),
  },
  (table) => [
    index("idx_prop_subtypes_type").on(table.propertyTypeId),
  ]
);

export const propertyAddresses = pgTable(
  "property_addresses",
  {
    id: serial("id").primaryKey(),
    propertyId: integer("property_id").notNull().unique(),
    line1: text("line1").notNull(),
    line2: text("line2").default(""),
    locality: text("locality").notNull(),
    city: text("city").notNull(),
    district: text("district").notNull(),
    province: text("province").notNull().default("Western"),
    postalCode: text("postal_code").default(""),
    landmark: text("landmark").default(""),
  },
  (table) => [
    index("idx_prop_addresses_city").on(table.city),
    index("idx_prop_addresses_district").on(table.district),
  ]
);

export const propertyLocations = pgTable(
  "property_locations",
  {
    id: serial("id").primaryKey(),
    propertyId: integer("property_id").notNull().unique(),
    lat: doublePrecision("lat").notNull(),
    lng: doublePrecision("lng").notNull(),
    accuracyMeters: doublePrecision("accuracy_meters").default(10),
    geoFenceJson: jsonb("geo_fence_json"),
  },
  (table) => [
    index("idx_prop_locations_coords").on(table.lat, table.lng),
  ]
);

export const propertyAttributes = pgTable(
  "property_attributes",
  {
    id: serial("id").primaryKey(),
    propertyId: integer("property_id").notNull(),
    attributeDefinitionId: integer("attribute_definition_id").notNull(),
    value: jsonb("value").notNull(),
  },
  (table) => [
    index("idx_prop_attr_prop").on(table.propertyId),
    index("idx_prop_attr_def").on(table.attributeDefinitionId),
  ]
);

export const attributeDefinitions = pgTable(
  "attribute_definitions",
  {
    id: serial("id").primaryKey(),
    attributeKey: text("attribute_key").notNull().unique(),
    label: text("label").notNull(),
    category: text("category").notNull().default("SPECIFICATION"), // SPECIFICATION | UTILITY | LEGAL | FINANCIAL | ACCESSIBILITY
    dataType: text("data_type").notNull().default("TEXT"), // TEXT | NUMBER | BOOLEAN | SELECT | MULTI_SELECT | DATE
    applicablePropertyTypes: jsonb("applicable_types").$type<string[]>().notNull().default([]),
    unit: text("unit").default(""),
    options: jsonb("options").$type<string[]>().default([]),
    isRequired: boolean("is_required").notNull().default(false),
    isFilterable: boolean("is_filterable").notNull().default(true),
    isSearchable: boolean("is_searchable").notNull().default(true),
    displayOrder: integer("display_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_attr_defs_cat").on(table.category),
  ]
);

export const propertyAttributeValues = pgTable(
  "property_attribute_values",
  {
    id: serial("id").primaryKey(),
    propertyId: integer("property_id").notNull(),
    attributeKey: text("attribute_key").notNull(),
    stringValue: text("string_value"),
    numberValue: doublePrecision("number_value"),
    booleanValue: boolean("boolean_value"),
    jsonValue: jsonb("json_value"),
  },
  (table) => [
    index("idx_attr_vals_prop").on(table.propertyId),
    index("idx_attr_vals_key").on(table.attributeKey),
  ]
);

export const propertyFeatures = pgTable(
  "property_features",
  {
    id: serial("id").primaryKey(),
    featureCode: text("feature_code").notNull().unique(),
    label: text("label").notNull(),
    iconName: text("icon_name").default(""),
    category: text("category").notNull().default("AMENITY"),
    isActive: boolean("is_active").notNull().default(true),
  }
);

export const propertyFeatureAssignments = pgTable(
  "property_feature_assignments",
  {
    id: serial("id").primaryKey(),
    propertyId: integer("property_id").notNull(),
    featureId: integer("feature_id").notNull(),
  },
  (table) => [
    index("idx_feat_assign_prop").on(table.propertyId),
    index("idx_feat_assign_feat").on(table.featureId),
  ]
);

export const propertyOwners = pgTable(
  "property_owners",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    nicOrPassport: text("nic_or_passport").default(""),
    email: text("email").default(""),
    phone: text("phone").notNull(),
    address: text("address").default(""),
    isVerified: boolean("is_verified").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  }
);

export const propertyOwnershipHistory = pgTable(
  "property_ownership_history",
  {
    id: serial("id").primaryKey(),
    propertyId: integer("property_id").notNull(),
    ownerName: text("owner_name").notNull(),
    deedNumber: text("deed_number").notNull(),
    notaryName: text("notary_name").default(""),
    transferDate: text("transfer_date").notNull(),
    transferType: text("transfer_type").notNull().default("PURCHASE"),
    notes: text("notes").default(""),
  },
  (table) => [
    index("idx_own_hist_prop").on(table.propertyId),
  ]
);

export const propertyDocuments = pgTable(
  "property_documents",
  {
    id: serial("id").primaryKey(),
    propertyId: integer("property_id").notNull(),
    documentType: text("document_type").notNull(), // DEED | SURVEY_PLAN | COC | BUILDING_APPROVAL | TAX_RECEIPT | UTILITY_BILL
    title: text("title").notNull(),
    fileUrl: text("file_url").notNull(),
    verified: boolean("verified").notNull().default(false),
    verifiedByEmail: text("verified_by_email"),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    uploadedAt: timestamp("uploaded_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_prop_docs_prop").on(table.propertyId),
    index("idx_prop_docs_type").on(table.documentType),
  ]
);

export const propertyImages = pgTable(
  "property_images_v2",
  {
    id: serial("id").primaryKey(),
    propertyId: integer("property_id").notNull(),
    url: text("url").notNull(),
    caption: text("caption").default(""),
    isCover: boolean("is_cover").notNull().default(false),
    displayOrder: integer("display_order").notNull().default(0),
    uploadedAt: timestamp("uploaded_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_prop_imgs_prop").on(table.propertyId),
  ]
);

export const propertyVideos = pgTable(
  "property_videos",
  {
    id: serial("id").primaryKey(),
    propertyId: integer("property_id").notNull(),
    url: text("url").notNull(),
    title: text("title").default(""),
    provider: text("provider").notNull().default("DIRECT"), // DIRECT | YOUTUBE | VIMEO
  },
  (table) => [
    index("idx_prop_vids_prop").on(table.propertyId),
  ]
);

export const propertyFloorPlans = pgTable(
  "property_floor_plans",
  {
    id: serial("id").primaryKey(),
    propertyId: integer("property_id").notNull(),
    floorName: text("floor_name").notNull(),
    areaSqFt: doublePrecision("area_sq_ft"),
    url: text("url").notNull(),
  },
  (table) => [
    index("idx_prop_fp_prop").on(table.propertyId),
  ]
);

export const propertyVirtualTours = pgTable(
  "property_virtual_tours",
  {
    id: serial("id").primaryKey(),
    propertyId: integer("property_id").notNull(),
    tourUrl: text("tour_url").notNull(),
    platform: text("platform").default("Matterport"),
    isActive: boolean("is_active").notNull().default(true),
  }
);

export const propertyUtilities = pgTable(
  "property_utilities",
  {
    id: serial("id").primaryKey(),
    propertyId: integer("property_id").notNull().unique(),
    waterSupply: text("water_supply").notNull().default("MAIN_LINE"),
    electricitySupply: text("electricity_supply").notNull().default("THREE_PHASE"),
    sewageSystem: text("sewage_system").notNull().default("MUNICIPAL"),
    hasFiberInternet: boolean("has_fiber_internet").notNull().default(true),
    notes: text("notes").default(""),
  }
);

export const propertyConditions = pgTable(
  "property_conditions",
  {
    id: serial("id").primaryKey(),
    propertyId: integer("property_id").notNull().unique(),
    structuralCondition: text("structural_condition").notNull().default("Good"),
    interiorCondition: text("interior_condition").notNull().default("Good"),
    roofCondition: text("roof_condition").notNull().default("Good"),
    plumbingCondition: text("plumbing_condition").notNull().default("Good"),
    electricalCondition: text("electrical_condition").notNull().default("Good"),
    lastAssessedAt: timestamp("last_assessed_at", { withTimezone: true }),
  }
);

export const propertyInspections = pgTable(
  "property_inspections",
  {
    id: serial("id").primaryKey(),
    propertyId: integer("property_id").notNull(),
    inspectorName: text("inspector_name").notNull(),
    inspectionDate: timestamp("inspection_date", { withTimezone: true }).notNull(),
    scoreOutOf10: doublePrecision("score_out_of_10").notNull().default(8.5),
    cocStatus: text("coc_status").notNull().default("VALID_COC"),
    summary: text("summary").notNull(),
    reportUrl: text("report_url").default(""),
  },
  (table) => [
    index("idx_prop_insp_prop").on(table.propertyId),
  ]
);

export const propertyValuations = pgTable(
  "property_valuations",
  {
    id: serial("id").primaryKey(),
    propertyId: integer("property_id").notNull(),
    valuerName: text("valuer_name").notNull(),
    valuationDate: timestamp("valuation_date", { withTimezone: true }).notNull(),
    estimatedValueLkr: doublePrecision("estimated_value_lkr").notNull(),
    valuationMethod: text("valuation_method").notNull().default("COMPARABLE_SALES"),
    reportUrl: text("report_url").default(""),
  },
  (table) => [
    index("idx_prop_val_prop").on(table.propertyId),
  ]
);

export const propertyPriceHistory = pgTable(
  "property_price_history",
  {
    id: serial("id").primaryKey(),
    propertyId: integer("property_id").notNull(),
    priceLkr: doublePrecision("price_lkr").notNull(),
    action: text("action").notNull(),
    recordedBy: text("recorded_by").notNull(),
    recordedAt: timestamp("recorded_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_prop_price_hist_prop").on(table.propertyId),
  ]
);

export const listings = pgTable(
  "listings",
  {
    id: serial("id").primaryKey(),
    listingCode: text("listing_code").notNull().unique(), // LST-2026-0891
    propertyId: integer("property_id").notNull(),
    title: text("title").notNull(),
    intent: text("intent").notNull().default("SALE"), // SALE | RENT | LEASE
    visibility: text("visibility").notNull().default("PUBLIC"), // PUBLIC | PRIVATE | DRAFT | OFF_MARKET
    status: text("status").notNull().default("PENDING_APPROVAL"), // DRAFT | PENDING_APPROVAL | APPROVED | PUBLISHED | SUSPENDED | EXPIRED | ARCHIVED
    askingPriceLkr: doublePrecision("asking_price_lkr").notNull(),
    priceUnit: text("price_unit").notNull().default("TOTAL"), // TOTAL | PER_MONTH | PER_PERCH | PER_SQFT | PER_YEAR
    isNegotiable: boolean("is_negotiable").notNull().default(true),
    minimumAcceptablePriceLkr: doublePrecision("minimum_acceptable_price_lkr"),
    promotedTier: text("promoted_tier").notNull().default("NONE"), // NONE | FEATURED | SPONSORED_TOP | HOME_SHOWCASE
    assignedAgentId: text("assigned_agent_id"),
    assignedAgentName: text("assigned_agent_name"),
    assignedAgentPhone: text("assigned_agent_phone"),
    sellerUserId: integer("seller_user_id"),
    suspiciousReportsCount: integer("suspicious_reports_count").notNull().default(0),
    duplicateConfidenceScore: doublePrecision("duplicate_confidence_score").notNull().default(0),
    duplicateOfListingId: integer("duplicate_of_listing_id"),
    viewCount: integer("view_count").notNull().default(0),
    inquiryCount: integer("inquiry_count").notNull().default(0),
    favouriteCount: integer("favourite_count").notNull().default(0),
    moderationNotes: text("moderation_notes").default(""),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_listings_prop").on(table.propertyId),
    index("idx_listings_status").on(table.status),
    index("idx_listings_visibility").on(table.visibility),
    index("idx_listings_intent").on(table.intent),
    index("idx_listings_promoted").on(table.promotedTier),
  ]
);

export const listingPrices = pgTable(
  "listing_prices",
  {
    id: serial("id").primaryKey(),
    listingId: integer("listing_id").notNull(),
    priceLkr: doublePrecision("price_lkr").notNull(),
    priceUnit: text("price_unit").notNull().default("TOTAL"),
    effectiveDate: timestamp("effective_date", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_listing_prices_lst").on(table.listingId),
  ]
);

export const listingStatusHistory = pgTable(
  "listing_status_history",
  {
    id: serial("id").primaryKey(),
    listingId: integer("listing_id").notNull(),
    fromStatus: text("from_status").notNull(),
    toStatus: text("to_status").notNull(),
    reason: text("reason").default(""),
    changedBy: text("changed_by").notNull(),
    changedAt: timestamp("changed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_lst_status_hist_lst").on(table.listingId),
  ]
);

export const listingReviews = pgTable(
  "listing_reviews",
  {
    id: serial("id").primaryKey(),
    listingId: integer("listing_id").notNull(),
    reviewerUserId: integer("reviewer_user_id"),
    reviewerName: text("reviewer_name").notNull(),
    rating: integer("rating").notNull().default(5),
    comment: text("comment").notNull(),
    isApproved: boolean("is_approved").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_lst_reviews_lst").on(table.listingId),
  ]
);

export const listingReports = pgTable(
  "listing_reports",
  {
    id: serial("id").primaryKey(),
    listingId: integer("listing_id").notNull(),
    reporterEmail: text("reporter_email").notNull(),
    reason: text("reason").notNull(), // SUSPECTED_FRAUD | PRICE_MISMATCH | UNAUTHORIZED_SELLER | DUPLICATE | INACCURATE_PHOTOS
    details: text("details").default(""),
    status: text("status").notNull().default("PENDING"), // PENDING | INVESTIGATING | RESOLVED | DISMISSED
    reviewedBy: text("reviewed_by"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_lst_reports_lst").on(table.listingId),
    index("idx_lst_reports_status").on(table.status),
  ]
);

export const listingPromotions = pgTable(
  "listing_promotions",
  {
    id: serial("id").primaryKey(),
    listingId: integer("listing_id").notNull(),
    tier: text("tier").notNull(),
    startDate: timestamp("start_date", { withTimezone: true }).notNull(),
    endDate: timestamp("end_date", { withTimezone: true }).notNull(),
    feeLkr: doublePrecision("fee_lkr").notNull(),
    paymentStatus: text("payment_status").notNull().default("PAID"),
  },
  (table) => [
    index("idx_lst_promo_lst").on(table.listingId),
  ]
);

// ============================================================================
// 3. PROPERTY VERIFICATION & DIGITAL PROPERTY PASSPORT TABLES
// ============================================================================

export const verificationCases = pgTable(
  "verification_cases",
  {
    id: serial("id").primaryKey(),
    caseCode: text("case_code").notNull().unique(), // VER-2026-0042
    propertyId: integer("property_id").notNull(),
    listingId: integer("listing_id"),
    currentLevel: text("current_level").notNull().default("LEVEL_1_CONTACT_VERIFIED"),
    highestCompletedLevel: integer("highest_completed_level").notNull().default(1),
    status: text("status").notNull().default("INITIATED"), // INITIATED | EVIDENCE_SUBMITTED | LEGAL_REVIEW | PHYSICAL_INSPECTION | COMPLETED | REJECTED
    assignedLegalOfficer: text("assigned_legal_officer"),
    assignedInspector: text("assigned_inspector"),
    legalConclusionSummary: text("legal_conclusion_summary"),
    attorneyBarNumber: text("attorney_bar_number"),
    attorneySignedAt: timestamp("attorney_signed_at", { withTimezone: true }),
    engineerName: text("engineer_name"),
    engineerInspectedAt: timestamp("engineer_inspected_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_ver_cases_prop").on(table.propertyId),
    index("idx_ver_cases_status").on(table.status),
    index("idx_ver_cases_level").on(table.highestCompletedLevel),
  ]
);

export const verificationRequirements = pgTable(
  "verification_requirements",
  {
    id: serial("id").primaryKey(),
    levelCode: text("level_code").notNull(),
    orderIndex: integer("order_index").notNull(),
    title: text("title").notNull(),
    description: text("description").default(""),
    requiredDocuments: jsonb("required_documents").$type<string[]>().notNull().default([]),
    requiresProfessionalSignoff: boolean("requires_prof_signoff").notNull().default(false),
    eligibleProfessionalRoles: jsonb("eligible_roles").$type<string[]>().notNull().default([]),
    standardFeeLkr: doublePrecision("standard_fee_lkr").notNull().default(0),
    badgeValidityMonths: integer("badge_validity_months").notNull().default(12),
  },
  (table) => [
    index("idx_ver_reqs_level").on(table.levelCode),
  ]
);

export const verificationChecks = pgTable(
  "verification_checks",
  {
    id: serial("id").primaryKey(),
    caseId: integer("case_id").notNull(),
    requirementKey: text("requirement_key").notNull(),
    title: text("title").notNull(),
    status: text("status").notNull().default("PENDING"), // PASSED | FAILED | PENDING | WAIVED
    checkedBy: text("checked_by"),
    checkedAt: timestamp("checked_at", { withTimezone: true }),
    notes: text("notes").default(""),
  },
  (table) => [
    index("idx_ver_checks_case").on(table.caseId),
  ]
);

export const verificationEvidence = pgTable(
  "verification_evidence",
  {
    id: serial("id").primaryKey(),
    caseId: integer("case_id").notNull(),
    documentType: text("document_type").notNull(),
    fileName: text("file_name").notNull(),
    fileUrl: text("file_url").notNull(),
    extractedText: text("extracted_text").default(""),
    folioNumber: text("folio_number").default(""),
    volumeNumber: text("volume_number").default(""),
    verifiedBy: text("verified_by"),
    isVerified: boolean("is_verified").notNull().default(false),
    uploadedAt: timestamp("uploaded_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_ver_evidence_case").on(table.caseId),
  ]
);

export const verificationAssignments = pgTable(
  "verification_assignments",
  {
    id: serial("id").primaryKey(),
    caseId: integer("case_id").notNull(),
    professionalUserId: integer("professional_user_id"),
    professionalName: text("professional_name").notNull(),
    role: text("role").notNull(), // ATTORNEY | VALUER | STRUCTURAL_ENGINEER | SURVEYOR
    status: text("status").notNull().default("ASSIGNED"), // ASSIGNED | IN_REVIEW | SIGNED_OFF | DECLINED
    assignedAt: timestamp("assigned_at", { withTimezone: true }).notNull().defaultNow(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
  },
  (table) => [
    index("idx_ver_assign_case").on(table.caseId),
  ]
);

export const verificationResults = pgTable(
  "verification_results",
  {
    id: serial("id").primaryKey(),
    caseId: integer("case_id").notNull(),
    levelAchieved: integer("level_achieved").notNull(),
    badgeAwarded: text("badge_awarded").notNull(),
    certificateNumber: text("certificate_number").notNull(),
    trustScore: integer("trust_score").notNull().default(85),
    issuedAt: timestamp("issued_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    index("idx_ver_results_case").on(table.caseId),
  ]
);

export const ownershipClaims = pgTable(
  "ownership_claims",
  {
    id: serial("id").primaryKey(),
    propertyId: integer("property_id").notNull(),
    claimantUserId: integer("claimant_user_id"),
    claimantName: text("claimant_name").notNull(),
    claimantPhone: text("claimant_phone").notNull(),
    relationship: text("relationship").notNull(), // SOLE_OWNER | CO_OWNER | POWER_OF_ATTORNEY | HEIR
    evidenceDocumentUrl: text("evidence_document_url").default(""),
    status: text("status").notNull().default("SUBMITTED"), // SUBMITTED | REVIEWING | APPROVED | REJECTED
    reviewedBy: text("reviewed_by"),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_own_claims_prop").on(table.propertyId),
  ]
);

export const propertyRiskFlags = pgTable(
  "property_risk_flags",
  {
    id: serial("id").primaryKey(),
    propertyId: integer("property_id").notNull(),
    severity: text("severity").notNull(), // LOW | MEDIUM | HIGH | CRITICAL
    flagType: text("flag_type").notNull(), // TITLE_DEFECT | ZONING_RESTRICTION | TAX_ARREARS | BOUNDARY_DISPUTE | NBRO_LANDSLIDE | FLOOD_PLAIN
    summary: text("summary").notNull(),
    details: text("details").default(""),
    detectedAt: timestamp("detected_at", { withTimezone: true }).notNull().defaultNow(),
    resolved: boolean("resolved").notNull().default(false),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    resolvedBy: text("resolved_by"),
  },
  (table) => [
    index("idx_risk_flags_prop").on(table.propertyId),
    index("idx_risk_flags_sev").on(table.severity),
  ]
);

export const documentVersions = pgTable(
  "document_versions",
  {
    id: serial("id").primaryKey(),
    propertyDocumentId: integer("property_document_id").notNull(),
    versionNumber: integer("version_number").notNull().default(1),
    fileUrl: text("file_url").notNull(),
    uploadedBy: text("uploaded_by").notNull(),
    changeNotes: text("change_notes").default(""),
    uploadedAt: timestamp("uploaded_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_doc_versions_doc").on(table.propertyDocumentId),
  ]
);

export const verificationBadges = pgTable(
  "verification_badges",
  {
    id: serial("id").primaryKey(),
    propertyId: integer("property_id").notNull(),
    badgeCode: text("badge_code").notNull(),
    badgeTitle: text("badge_title").notNull(),
    levelNumber: integer("level_number").notNull(),
    issuerName: text("issuer_name").notNull(),
    issuedAt: timestamp("issued_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    isActive: boolean("is_active").notNull().default(true),
  },
  (table) => [
    index("idx_ver_badges_prop").on(table.propertyId),
    index("idx_ver_badges_active").on(table.isActive),
  ]
);

export const propertyPassports = pgTable(
  "property_passports",
  {
    id: serial("id").primaryKey(),
    passportNumber: text("passport_number").notNull().unique(), // AFF-PASSPORT-2026-0042
    propertyId: integer("property_id").notNull().unique(),
    verificationLevel: text("verification_level").notNull(),
    trustScore: integer("trust_score").notNull().default(90),
    qrCodeDataUrl: text("qr_code_data_url").default(""),
    publicFacts: jsonb("public_facts").notNull(),
    restrictedFacts: jsonb("restricted_facts"),
    validUntil: timestamp("valid_until", { withTimezone: true }).notNull(),
    generatedAt: timestamp("generated_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_passports_prop").on(table.propertyId),
    index("idx_passports_num").on(table.passportNumber),
  ]
);

// ============================================================================
// 4. DISCOVERY ENGINE & SEARCH TABLES
// ============================================================================

export const locations = pgTable(
  "locations",
  {
    id: serial("id").primaryKey(),
    code: text("code").notNull().unique(),
    nameEn: text("name_en").notNull(),
    nameSi: text("name_si").notNull(),
    nameTa: text("name_ta").notNull(),
    level: text("level").notNull(), // PROVINCE | DISTRICT | CITY | LOCALITY
    lat: doublePrecision("lat").notNull(),
    lng: doublePrecision("lng").notNull(),
    popularListingCount: integer("popular_listing_count").notNull().default(0),
    averagePricePerPerchLkr: doublePrecision("average_price_per_perch_lkr"),
  },
  (table) => [
    index("idx_locations_level").on(table.level),
    index("idx_locations_coords").on(table.lat, table.lng),
  ]
);

export const locationHierarchies = pgTable(
  "location_hierarchies",
  {
    id: serial("id").primaryKey(),
    ancestorId: integer("ancestor_id").notNull(),
    descendantId: integer("descendant_id").notNull(),
    depth: integer("depth").notNull().default(1),
  },
  (table) => [
    index("idx_loc_hier_anc").on(table.ancestorId),
    index("idx_loc_hier_desc").on(table.descendantId),
  ]
);

export const nearbyFacilities = pgTable(
  "nearby_facilities",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    facilityType: text("facility_type").notNull(), // HOSPITAL | SCHOOL | SUPERMARKET | EXPRESSWAY_ENTRANCE | RAILWAY_STATION | BANK
    lat: doublePrecision("lat").notNull(),
    lng: doublePrecision("lng").notNull(),
  },
  (table) => [
    index("idx_nearby_fac_type").on(table.facilityType),
  ]
);

export const propertyFacilities = pgTable(
  "property_facilities",
  {
    id: serial("id").primaryKey(),
    propertyId: integer("property_id").notNull(),
    facilityId: integer("facility_id").notNull(),
    distanceKm: doublePrecision("distance_km").notNull(),
    travelMinutesEstimate: integer("travel_minutes_estimate").notNull(),
    travelMode: text("travel_mode").notNull().default("DRIVE"), // DRIVE | WALK
  },
  (table) => [
    index("idx_prop_fac_prop").on(table.propertyId),
  ]
);

export const searchQueries = pgTable(
  "search_queries",
  {
    id: serial("id").primaryKey(),
    queryText: text("query_text").notNull(),
    expandedTokens: jsonb("expanded_tokens").$type<string[]>().default([]),
    filtersApplied: jsonb("filters_applied").default({}),
    resultsCount: integer("results_count").notNull().default(0),
    searchedByUserId: integer("searched_by_user_id"),
    ipAddress: text("ip_address").default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_search_queries_txt").on(table.queryText),
    index("idx_search_queries_created").on(table.createdAt),
  ]
);

export const savedSearches = pgTable(
  "saved_searches",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").notNull(),
    title: text("title").notNull(),
    criteria: jsonb("criteria").notNull(),
    alertFrequency: text("alert_frequency").notNull().default("DAILY"), // INSTANT | DAILY | WEEKLY | OFF
    notificationChannels: jsonb("notification_channels").$type<string[]>().default(["EMAIL"]),
    newMatchesCount: integer("new_matches_count").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_saved_searches_user").on(table.userId),
  ]
);

export const searchAlerts = pgTable(
  "search_alerts",
  {
    id: serial("id").primaryKey(),
    savedSearchId: integer("saved_search_id").notNull(),
    listingId: integer("listing_id").notNull(),
    alertType: text("alert_type").notNull().default("NEW_LISTING"), // NEW_LISTING | PRICE_REDUCED
    sentVia: text("sent_via").notNull().default("EMAIL"),
    sentAt: timestamp("sent_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_search_alerts_search").on(table.savedSearchId),
  ]
);

export const favourites = pgTable(
  "favourites",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").notNull(),
    propertyId: integer("property_id").notNull(),
    listingId: integer("listing_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_favourites_user").on(table.userId),
    index("idx_favourites_prop").on(table.propertyId),
  ]
);

export const propertyViews = pgTable(
  "property_views",
  {
    id: serial("id").primaryKey(),
    propertyId: integer("property_id").notNull(),
    listingId: integer("listing_id"),
    viewerUserId: integer("viewer_user_id"),
    sessionKey: text("session_key").default(""),
    ipAddress: text("ip_address").default(""),
    viewedAt: timestamp("viewed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_property_views_prop").on(table.propertyId),
    index("idx_property_views_time").on(table.viewedAt),
  ]
);

export const comparisonGroups = pgTable(
  "comparison_groups",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id"),
    sessionKey: text("session_key").default(""),
    title: text("title").notNull().default("Property Comparison"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  }
);

export const comparisonItems = pgTable(
  "comparison_items",
  {
    id: serial("id").primaryKey(),
    groupId: integer("group_id").notNull(),
    propertyId: integer("property_id").notNull(),
    displayOrder: integer("display_order").notNull().default(0),
  },
  (table) => [
    index("idx_comp_items_grp").on(table.groupId),
  ]
);

export const locationRiskData = pgTable(
  "location_risk_data",
  {
    id: serial("id").primaryKey(),
    locationCode: text("location_code").notNull().unique(),
    district: text("district").notNull(),
    city: text("city").notNull(),
    floodRiskLevel: text("flood_risk_level").notNull().default("LOW"), // LOW | MODERATE | HIGH
    landslideRiskLevel: text("landslide_risk_level").notNull().default("NONE"), // NONE | LOW | MODERATE | HIGH
    zoningCategory: text("zoning_category").notNull().default("RESIDENTIAL_PRIMARY"),
    dataSource: text("data_source").notNull().default("NBRO & DMC Sri Lanka"),
    lastUpdated: text("last_updated").notNull().default("2026-Q1"),
  },
  (table) => [
    index("idx_risk_data_loc").on(table.locationCode),
    index("idx_risk_data_dist").on(table.district),
  ]
);

// ============================================================================
// 5. REAL ESTATE CRM TABLES
// ============================================================================

export const leads = pgTable(
  "leads",
  {
    id: serial("id").primaryKey(),
    leadCode: text("lead_code").notNull().unique(), // LEAD-2026-104
    customerName: text("customer_name").notNull(),
    email: text("email").notNull(),
    phone: text("phone").notNull(),
    sourceId: integer("source_id"),
    sourceName: text("source_name").notNull().default("WEBSITE_REGISTRATION"),
    assignedAgentId: text("assigned_agent_id"),
    assignedAgentName: text("assigned_agent_name"),
    currentStage: text("current_stage").notNull().default("NEW_LEAD"),
    leadScore: integer("lead_score").notNull().default(30),
    urgency: text("urgency").notNull().default("MEDIUM"), // LOW | MEDIUM | HIGH | CRITICAL
    intent: text("intent").notNull().default("BUY"), // BUY | RENT | INVEST | SELL | COMMERCIAL
    preferredDistricts: jsonb("preferred_districts").$type<string[]>().default([]),
    preferredPropertyTypes: jsonb("preferred_types").$type<string[]>().default([]),
    budgetMinLkr: doublePrecision("budget_min_lkr").default(0),
    budgetMaxLkr: doublePrecision("budget_max_lkr").default(0),
    financingNeeded: boolean("financing_needed").notNull().default(false),
    interestedPropertyIds: jsonb("interested_props").$type<string[]>().default([]),
    matchedPropertyIds: jsonb("matched_props").$type<string[]>().default([]),
    lastContactedAt: timestamp("last_contacted_at", { withTimezone: true }),
    nextFollowupDate: timestamp("next_followup_date", { withTimezone: true }),
    isOverdue: boolean("is_overdue").notNull().default(false),
    tags: jsonb("tags").$type<string[]>().default([]),
    duplicateConfidenceScore: doublePrecision("dup_score").default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_leads_stage").on(table.currentStage),
    index("idx_leads_score").on(table.leadScore),
    index("idx_leads_agent").on(table.assignedAgentId),
    index("idx_leads_phone").on(table.phone),
  ]
);

export const leadSources = pgTable(
  "lead_sources",
  {
    id: serial("id").primaryKey(),
    sourceCode: text("source_code").notNull().unique(),
    name: text("name").notNull(),
    description: text("description").default(""),
    isActive: boolean("is_active").notNull().default(true),
  }
);

export const leadRequirements = pgTable(
  "lead_requirements",
  {
    id: serial("id").primaryKey(),
    leadId: integer("lead_id").notNull(),
    propertyType: text("property_type").notNull(),
    minBedrooms: integer("min_bedrooms"),
    minAreaSqFt: doublePrecision("min_area_sq_ft"),
    maxBudgetLkr: doublePrecision("max_budget_lkr"),
    targetLocations: jsonb("target_locations").$type<string[]>().default([]),
    specialRequirements: text("special_requirements").default(""),
  },
  (table) => [
    index("idx_lead_reqs_lead").on(table.leadId),
  ]
);

export const leadAssignments = pgTable(
  "lead_assignments",
  {
    id: serial("id").primaryKey(),
    leadId: integer("lead_id").notNull(),
    agentUserId: integer("agent_user_id"),
    agentName: text("agent_name").notNull(),
    assignedByEmail: text("assigned_by_email").notNull(),
    assignedAt: timestamp("assigned_at", { withTimezone: true }).notNull().defaultNow(),
    isCurrent: boolean("is_current").notNull().default(true),
  },
  (table) => [
    index("idx_lead_assign_lead").on(table.leadId),
  ]
);

export const leadStatusHistory = pgTable(
  "lead_status_history",
  {
    id: serial("id").primaryKey(),
    leadId: integer("lead_id").notNull(),
    fromStage: text("from_stage").notNull(),
    toStage: text("to_stage").notNull(),
    stageNotes: text("stage_notes").default(""),
    changedBy: text("changed_by").notNull(),
    changedAt: timestamp("changed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_lead_status_hist_lead").on(table.leadId),
  ]
);

export const contacts = pgTable(
  "contacts",
  {
    id: serial("id").primaryKey(),
    fullName: text("full_name").notNull(),
    email: text("email").default(""),
    phone: text("phone").notNull().unique(),
    company: text("company").default(""),
    designation: text("designation").default(""),
    contactType: text("contact_type").notNull().default("CLIENT"), // CLIENT | AGENT | ATTORNEY | VALUER | DEVELOPER
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_contacts_type").on(table.contactType),
  ]
);

export const contactPreferences = pgTable(
  "contact_preferences",
  {
    id: serial("id").primaryKey(),
    contactId: integer("contact_id").notNull().unique(),
    preferredChannel: text("preferred_channel").notNull().default("WHATSAPP"), // WHATSAPP | PHONE | EMAIL
    preferredTimeOfDay: text("preferred_time_of_day").default("MORNING"),
    optedOutOfMarketing: boolean("opted_out_of_marketing").notNull().default(false),
  }
);

export const customerSegments = pgTable(
  "customer_segments",
  {
    id: serial("id").primaryKey(),
    segmentName: text("segment_name").notNull().unique(),
    description: text("description").default(""),
    minBudgetLkr: doublePrecision("min_budget_lkr").default(0),
    maxBudgetLkr: doublePrecision("max_budget_lkr"),
    criteriaRules: jsonb("criteria_rules").default({}),
  }
);

export const customerTags = pgTable(
  "customer_tags",
  {
    id: serial("id").primaryKey(),
    tagName: text("tag_name").notNull().unique(),
    color: text("color").notNull().default("#3B82F6"),
  }
);

export const salesPipelines = pgTable(
  "sales_pipelines",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull().unique(),
    code: text("code").notNull().unique(),
    description: text("description").default(""),
    isDefault: boolean("is_default").notNull().default(false),
    isActive: boolean("is_active").notNull().default(true),
  }
);

export const pipelineStages = pgTable(
  "pipeline_stages",
  {
    id: serial("id").primaryKey(),
    pipelineId: integer("pipeline_id").notNull(),
    stageCode: text("stage_code").notNull(),
    stageName: text("stage_name").notNull(),
    orderIndex: integer("order_index").notNull(),
    color: text("color").notNull().default("#3B82F6"),
    maxSlaHours: integer("max_sla_hours").notNull().default(24),
    requiresNotes: boolean("requires_notes").notNull().default(false),
  },
  (table) => [
    index("idx_pipeline_stages_pipe").on(table.pipelineId),
  ]
);

export const opportunities = pgTable(
  "opportunities",
  {
    id: serial("id").primaryKey(),
    leadId: integer("lead_id").notNull(),
    propertyId: integer("property_id"),
    opportunityTitle: text("opportunity_title").notNull(),
    estimatedDealValueLkr: doublePrecision("estimated_deal_value_lkr").notNull().default(0),
    expectedCloseDate: timestamp("expected_close_date", { withTimezone: true }),
    probabilityPct: integer("probability_pct").notNull().default(40),
    stage: text("stage").notNull().default("QUALIFIED"),
    assignedAgentEmail: text("assigned_agent_email"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_opportunities_lead").on(table.leadId),
    index("idx_opportunities_stage").on(table.stage),
  ]
);

export const followups = pgTable(
  "followups",
  {
    id: serial("id").primaryKey(),
    leadId: integer("lead_id").notNull(),
    scheduledDate: timestamp("scheduled_date", { withTimezone: true }).notNull(),
    channel: text("channel").notNull().default("PHONE"),
    agenda: text("agenda").notNull(),
    completed: boolean("completed").notNull().default(false),
    outcomeNotes: text("outcome_notes").default(""),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_followups_lead").on(table.leadId),
    index("idx_followups_due").on(table.scheduledDate),
  ]
);

export const tasks = pgTable(
  "tasks",
  {
    id: serial("id").primaryKey(),
    title: text("title").notNull(),
    taskType: text("task_type").notNull().default("CALL"), // CALL | WHATSAPP | EMAIL | MEETING | VIEWING | DOC_REVIEW | CONTRACT
    dueDate: timestamp("due_date", { withTimezone: true }).notNull(),
    priority: text("priority").notNull().default("NORMAL"), // LOW | NORMAL | HIGH | URGENT
    status: text("status").notNull().default("PENDING"), // PENDING | COMPLETED | CANCELLED
    leadId: integer("lead_id"),
    propertyId: integer("property_id"),
    assignedToEmail: text("assigned_to_email").notNull(),
    notes: text("notes").default(""),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_tasks_status").on(table.status),
    index("idx_tasks_assignee").on(table.assignedToEmail),
  ]
);

export const customerNotes = pgTable(
  "customer_notes",
  {
    id: serial("id").primaryKey(),
    leadId: integer("lead_id").notNull(),
    noteText: text("note_text").notNull(),
    authorEmail: text("author_email").notNull(),
    isConfidential: boolean("is_confidential").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_cust_notes_lead").on(table.leadId),
  ]
);

export const callLogs = pgTable(
  "call_logs",
  {
    id: serial("id").primaryKey(),
    leadId: integer("lead_id").notNull(),
    callDirection: text("call_direction").notNull().default("OUTBOUND"), // INBOUND | OUTBOUND
    callDurationSeconds: integer("call_duration_seconds").notNull().default(0),
    callSummary: text("call_summary").notNull(),
    callerEmail: text("caller_email").notNull(),
    callOutcome: text("call_outcome").notNull().default("CONNECTED"), // CONNECTED | NO_ANSWER | BUSY | WRONG_NUMBER
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_call_logs_lead").on(table.leadId),
  ]
);

export const interactionHistory = pgTable(
  "interaction_history",
  {
    id: serial("id").primaryKey(),
    leadId: integer("lead_id").notNull(),
    channel: text("channel").notNull(), // PHONE | WHATSAPP | EMAIL | IN_PERSON | SYSTEM_NOTE | PORTAL_MESSAGE
    direction: text("direction").notNull().default("OUTBOUND"), // INBOUND | OUTBOUND | INTERNAL
    summary: text("summary").notNull(),
    details: text("details").default(""),
    recordedByEmail: text("recorded_by_email").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_interaction_hist_lead").on(table.leadId),
    index("idx_interaction_hist_time").on(table.createdAt),
  ]
);

export const serviceCases = pgTable(
  "service_cases",
  {
    id: serial("id").primaryKey(),
    caseNumber: text("case_number").notNull().unique(), // SC-2026-081
    serviceCategory: text("service_category").notNull(), // LEGAL | VALUATION | INSPECTION | ESCROW | MORTGAGE
    propertyId: integer("property_id"),
    leadId: integer("lead_id"),
    status: text("status").notNull().default("OPEN"), // OPEN | IN_PROGRESS | COMPLETED | CANCELLED
    assignedNodeId: text("assigned_node_id"),
    feeLkr: doublePrecision("fee_lkr").default(0),
    notes: text("notes").default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_svc_cases_status").on(table.status),
    index("idx_svc_cases_cat").on(table.serviceCategory),
  ]
);

export const complaints = pgTable(
  "complaints",
  {
    id: serial("id").primaryKey(),
    complaintCode: text("complaint_code").notNull().unique(), // CMP-2026-019
    complainantName: text("complainant_name").notNull(),
    complainantEmail: text("complainant_email").notNull(),
    complainantPhone: text("complainant_phone").notNull(),
    subject: text("subject").notNull(),
    category: text("category").notNull(), // PROPERTY_MISREPRESENTATION | AGENT_CONDUCT | ESCROW_DISPUTE | LEGAL_DELAY | SYSTEM_BUG | OTHER
    relatedEntityId: text("related_entity_id"),
    relatedEntityType: text("related_entity_type"), // LISTING | AGENT | SERVICE_CASE | PROPERTY
    severity: text("severity").notNull().default("MEDIUM"), // LOW | MEDIUM | HIGH | URGENT
    status: text("status").notNull().default("OPEN"), // OPEN | INVESTIGATING | RESOLVED | DISMISSED
    resolutionNotes: text("resolution_notes").default(""),
    assignedToEmail: text("assigned_to_email"),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_complaints_status").on(table.status),
    index("idx_complaints_sev").on(table.severity),
  ]
);

export const satisfactionSurveys = pgTable(
  "satisfaction_surveys",
  {
    id: serial("id").primaryKey(),
    leadId: integer("lead_id"),
    rating: integer("rating").notNull().default(5), // 1 to 5
    recommendScore: integer("recommend_score").default(10), // NPS 0 to 10
    feedbackText: text("feedback_text").default(""),
    submittedAt: timestamp("submitted_at", { withTimezone: true }).notNull().defaultNow(),
  }
);

// ============================================================================
// 6. INTELLIGENT PROPERTY REQUIREMENT MARKETPLACE (12 TABLES)
// ============================================================================

export const customerRequirements = pgTable(
  "customer_requirements",
  {
    id: serial("id").primaryKey(),
    requirementCode: text("requirement_code").notNull().unique(),
    customerId: integer("customer_id"),
    customerName: text("customer_name").notNull(),
    customerEmail: text("customer_email").notNull(),
    customerPhone: text("customer_phone").default(""),
    customerMaskedAlias: text("customer_masked_alias").notNull(),
    title: text("title").notNull(),
    purpose: text("purpose").notNull().default("BUY"), // BUY | RENT | LEASE | INVEST
    propertyType: text("property_type").notNull().default("RESIDENTIAL"),
    propertySubtype: text("property_subtype").default("APARTMENT"),
    minBudget: doublePrecision("min_budget").notNull().default(0),
    maxBudget: doublePrecision("max_budget").notNull().default(0),
    currency: text("currency").notNull().default("LKR"),
    minSize: doublePrecision("min_size"),
    maxSize: doublePrecision("max_size"),
    sizeUnit: text("size_unit").notNull().default("sqft"),
    bedroomsMin: integer("bedrooms_min").default(0),
    bathroomsMin: integer("bathrooms_min").default(0),
    parkingMin: integer("parking_min").default(0),
    preferredTransactionDate: text("preferred_transaction_date"),
    financingStatus: text("financing_status").notNull().default("CASH_BUYER"), // PRE_APPROVED | CASH_BUYER | LOAN_PENDING | MORTGAGE_REQUIRED | INVESTMENT_FUND
    nonNegotiableConditions: jsonb("non_negotiable_conditions").$type<string[]>().default([]),
    status: text("status").notNull().default("ACTIVE"), // ACTIVE | PAUSED | FULFILLED | EXPIRED | ARCHIVED
    visibility: text("visibility").notNull().default("PUBLIC"), // PUBLIC | VERIFIED_AGENTS_ONLY | PRIVATE
    notes: text("notes").default(""),
    matchCount: integer("match_count").default(0),
    offerCount: integer("offer_count").default(0),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_req_code").on(table.requirementCode),
    index("idx_req_purpose").on(table.purpose),
    index("idx_req_prop_type").on(table.propertyType),
    index("idx_req_status").on(table.status),
    index("idx_req_visibility").on(table.visibility),
  ]
);

export const requirementLocations = pgTable(
  "requirement_locations",
  {
    id: serial("id").primaryKey(),
    requirementId: integer("requirement_id").notNull(),
    city: text("city").notNull(),
    district: text("district").default(""),
    province: text("province").default(""),
    targetLat: doublePrecision("target_lat"),
    targetLng: doublePrecision("target_lng"),
    maxDistanceKm: doublePrecision("max_distance_km").default(5.0),
    preferredNeighbourhoods: jsonb("preferred_neighbourhoods").$type<string[]>().default([]),
    priority: text("priority").default("PRIMARY"), // PRIMARY | SECONDARY
  },
  (table) => [
    index("idx_req_loc_req_id").on(table.requirementId),
    index("idx_req_loc_city").on(table.city),
  ]
);

export const requirementFeatures = pgTable(
  "requirement_features",
  {
    id: serial("id").primaryKey(),
    requirementId: integer("requirement_id").notNull(),
    featureKey: text("feature_key").notNull(),
    featureLabel: text("feature_label").notNull(),
    isMandatory: boolean("is_mandatory").notNull().default(false),
    importanceWeight: integer("importance_weight").notNull().default(3), // 1 to 5
  },
  (table) => [
    index("idx_req_feat_req_id").on(table.requirementId),
  ]
);

export const requirementBudgets = pgTable(
  "requirement_budgets",
  {
    id: serial("id").primaryKey(),
    requirementId: integer("requirement_id").notNull(),
    minAmount: doublePrecision("min_amount").notNull(),
    maxAmount: doublePrecision("max_amount").notNull(),
    targetAmount: doublePrecision("target_amount"),
    currency: text("currency").notNull().default("LKR"),
    paymentTerms: text("payment_terms").default("FULL_UPFRONT"), // FULL_UPFRONT | STAGED_PAYMENTS | BANK_LOAN_ASSISTED
    maxFlexibilityPct: doublePrecision("max_flexibility_pct").default(10.0),
  },
  (table) => [
    index("idx_req_budg_req_id").on(table.requirementId),
  ]
);

export const requirementPreferences = pgTable(
  "requirement_preferences",
  {
    id: serial("id").primaryKey(),
    requirementId: integer("requirement_id").notNull(),
    preferenceKey: text("preference_key").notNull(),
    preferenceValue: text("preference_value").notNull(),
    weight: integer("weight").default(3),
  },
  (table) => [
    index("idx_req_pref_req_id").on(table.requirementId),
  ]
);

export const matchingRules = pgTable(
  "matching_rules",
  {
    id: serial("id").primaryKey(),
    ruleCode: text("rule_code").notNull().unique(),
    ruleName: text("rule_name").notNull(),
    ruleType: text("rule_type").notNull().default("HARD_CONSTRAINT"), // HARD_CONSTRAINT | SOFT_SCORING
    description: text("description").default(""),
    isActive: boolean("is_active").notNull().default(true),
    config: jsonb("config").default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_matching_rule_code").on(table.ruleCode),
    index("idx_matching_rule_type").on(table.ruleType),
  ]
);

export const matchingWeights = pgTable(
  "matching_weights",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull().unique(),
    isActive: boolean("is_active").notNull().default(true),
    budgetWeight: doublePrecision("budget_weight").notNull().default(25.0),
    locationWeight: doublePrecision("location_weight").notNull().default(20.0),
    propertyTypeWeight: doublePrecision("property_type_weight").notNull().default(15.0),
    sizeWeight: doublePrecision("size_weight").notNull().default(10.0),
    requiredFeaturesWeight: doublePrecision("required_features_weight").notNull().default(10.0),
    availabilityWeight: doublePrecision("availability_weight").notNull().default(5.0),
    verificationLevelWeight: doublePrecision("verification_level_weight").notNull().default(10.0),
    customerPreferencesWeight: doublePrecision("customer_preferences_weight").notNull().default(5.0),
    minMatchThresholdPct: doublePrecision("min_match_threshold_pct").notNull().default(60.0),
    notificationFrequency: text("notification_frequency").notNull().default("INSTANT"), // INSTANT | DAILY_DIGEST | WEEKLY
    defaultVisibility: text("default_visibility").notNull().default("PUBLIC"), // PUBLIC | VERIFIED_AGENTS_ONLY
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  }
);

export const propertyMatches = pgTable(
  "property_matches",
  {
    id: serial("id").primaryKey(),
    requirementId: integer("requirement_id").notNull(),
    propertyId: integer("property_id").notNull(),
    listingId: integer("listing_id").notNull(),
    overallScore: doublePrecision("overall_score").notNull(), // 0 to 100
    budgetScore: doublePrecision("budget_score").default(0),
    locationScore: doublePrecision("location_score").default(0),
    typeScore: doublePrecision("type_score").default(0),
    sizeScore: doublePrecision("size_score").default(0),
    featuresScore: doublePrecision("features_score").default(0),
    availabilityScore: doublePrecision("availability_score").default(0),
    verificationScore: doublePrecision("verification_score").default(0),
    preferenceScore: doublePrecision("preference_score").default(0),
    hardConstraintsPassed: boolean("hard_constraints_passed").notNull().default(true),
    explanation: jsonb("explanation").default({}),
    matchStatus: text("match_status").notNull().default("NEW"), // NEW | NOTIFIED | VIEWED | SHORTLISTED | DISMISSED | OFFER_SUBMITTED
    calculatedAt: timestamp("calculated_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_prop_match_req_id").on(table.requirementId),
    index("idx_prop_match_prop_id").on(table.propertyId),
    index("idx_prop_match_score").on(table.overallScore),
    index("idx_prop_match_status").on(table.matchStatus),
  ]
);

export const matchFeedback = pgTable(
  "match_feedback",
  {
    id: serial("id").primaryKey(),
    matchId: integer("match_id").notNull(),
    customerId: integer("customer_id"),
    feedbackType: text("feedback_type").notNull(), // SHORTLISTED | REJECTED | INFO_REQUESTED | ACCEPTED | NOT_RELEVANT | PRICE_HIGH
    notes: text("notes").default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_match_fb_match_id").on(table.matchId),
    index("idx_match_fb_type").on(table.feedbackType),
  ]
);

export const requirementOffers = pgTable(
  "requirement_offers",
  {
    id: serial("id").primaryKey(),
    requirementId: integer("requirement_id").notNull(),
    propertyId: integer("property_id").notNull(),
    listingId: integer("listing_id").notNull(),
    respondentId: integer("respondent_id").notNull(),
    respondentRole: text("respondent_role").notNull().default("VERIFIED_AGENT"), // PROPERTY_OWNER | VERIFIED_AGENT | BROKER
    respondentName: text("respondent_name").notNull(),
    respondentVerificationBadge: text("respondent_verification_badge").default("CERTIFIED_AGENT"),
    offeredPrice: doublePrecision("offered_price").notNull(),
    currency: text("currency").notNull().default("LKR"),
    pitchMessage: text("pitch_message").notNull(),
    proposedTransactionDate: text("proposed_transaction_date"),
    status: text("status").notNull().default("SUBMITTED"), // SUBMITTED | SHORTLISTED | ACCEPTED | REJECTED | INFO_REQUESTED | WITHDRAWN | EXPIRED
    customerResponseNotes: text("customer_response_notes").default(""),
    duplicateFingerprint: text("duplicate_fingerprint").notNull().unique(), // md5(requirementId:propertyId:respondentId)
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_req_offer_req_id").on(table.requirementId),
    index("idx_req_offer_prop_id").on(table.propertyId),
    index("idx_req_offer_status").on(table.status),
    index("idx_req_offer_fingerprint").on(table.duplicateFingerprint),
  ]
);

export const matchNotifications = pgTable(
  "match_notifications",
  {
    id: serial("id").primaryKey(),
    recipientId: integer("recipient_id"),
    recipientType: text("recipient_type").notNull().default("CUSTOMER"), // CUSTOMER | AGENT | OWNER
    notificationType: text("notification_type").notNull(), // NEW_MATCH_FOUND | NEW_OFFER_RECEIVED | OFFER_STATUS_CHANGED | MATCH_DIGEST
    requirementId: integer("requirement_id"),
    matchId: integer("match_id"),
    offerId: integer("offer_id"),
    title: text("title").notNull(),
    message: text("message").notNull(),
    channel: text("channel").notNull().default("IN_APP"), // IN_APP | EMAIL | WHATSAPP | SMS
    isRead: boolean("is_read").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_match_notif_recip").on(table.recipientId),
    index("idx_match_notif_type").on(table.notificationType),
    index("idx_match_notif_is_read").on(table.isRead),
  ]
);

export const matchingJobs = pgTable(
  "matching_jobs",
  {
    id: serial("id").primaryKey(),
    jobType: text("job_type").notNull().default("REQUIREMENT_TRIGGERED"), // FULL_RECALCULATION | REQUIREMENT_TRIGGERED | PROPERTY_TRIGGERED | SCHEDULED_BATCH
    triggeredBy: text("triggered_by").default("SYSTEM"),
    status: text("status").notNull().default("COMPLETED"), // PENDING | RUNNING | COMPLETED | FAILED
    requirementsProcessed: integer("requirements_processed").default(0),
    propertiesCompared: integer("properties_compared").default(0),
    matchesFound: integer("matches_found").default(0),
    executionDurationMs: integer("execution_duration_ms").default(0),
    errorMessage: text("error_message"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
  },
  (table) => [
    index("idx_matching_job_status").on(table.status),
    index("idx_matching_job_type").on(table.jobType),
  ]
);
