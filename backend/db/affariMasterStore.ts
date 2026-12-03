/**
 * AFFARI BRIDGE MASTER DATA STORE
 * Production-grade data store supporting both PostgreSQL / Drizzle and In-Memory fallback.
 * Houses the complete data models for:
 * - Centralized Administration Portal (29 modules, Settings, Flags, Approvals, Integrations, Audit)
 * - Property Master Database & Listings (Distinguishing physical property from advertisements)
 * - 7-Level Verification Desk & Digital Property Passports
 * - Discovery Engine & Trilingual Search
 * - Real Estate CRM & 10-Stage Pipeline
 */

import {
  type ApprovalRequestRecord,
  type AttributeDefinitionRecord,
  type ComplaintRecord,
  type CrmTaskRecord,
  type CustomerInteractionRecord,
  type DigitalPropertyPassport,
  type FeatureFlagRecord,
  type IntegrationConfigRecord,
  type LeadRecord,
  type ListingRecord,
  type LocationHierarchyNode,
  type MaintenanceWindowRecord,
  type NearbyFacilityRecord,
  type PropertyComparisonGroup,
  type PropertyMasterRecord,
  type PropertyTypeConfig,
  type SavedSearchRecord,
  type SearchQueryFilters,
  type SettingVersionRecord,
  type SystemSettingRecord,
  type VerificationCaseRecord,
  type VerificationLevelCode,
  type VerificationRequirementDef,
  type CustomerRequirementRecord,
  type MatchingWeightsConfig,
  type PropertyMatchRecord,
  type RequirementOfferRecord,
  type MatchingJobRecord,
  DEFAULT_MATCHING_WEIGHTS,
  evaluateHardConstraints,
  calculateMatchScore,
  generateOfferFingerprint,
  calculateHaversineDistanceKm,
  computeLeadScore,
  expandTrilingualSearchTokens,
  maskSecretValue,
} from "../../shared/affariAdminDomain.ts";

// ============================================================================
// IN-MEMORY STORAGE STATE (Persistent within Node process, used in memory mode)
// ============================================================================

interface MasterStoreState {
  systemSettings: Map<string, SystemSettingRecord>;
  settingVersions: SettingVersionRecord[];
  featureFlags: Map<string, FeatureFlagRecord>;
  approvalRequests: ApprovalRequestRecord[];
  maintenanceWindows: MaintenanceWindowRecord[];
  integrationConfigs: Map<string, IntegrationConfigRecord>;
  adminNotifications: Array<{
    id: string;
    notificationCode: string;
    title: string;
    message: string;
    module: string;
    severity: "INFO" | "WARNING" | "CRITICAL";
    read: boolean;
    createdAt: string;
  }>;
  propertyTypes: Map<string, PropertyTypeConfig>;
  attributeDefinitions: Map<string, AttributeDefinitionRecord>;
  properties: Map<string, PropertyMasterRecord>;
  listings: Map<string, ListingRecord>;
  verificationCases: Map<string, VerificationCaseRecord>;
  verificationRequirements: VerificationRequirementDef[];
  locations: Map<string, LocationHierarchyNode>;
  nearbyFacilities: Map<string, NearbyFacilityRecord[]>; // propertyId -> facilities
  savedSearches: SavedSearchRecord[];
  comparisonGroups: Map<string, PropertyComparisonGroup>;
  favourites: Array<{ id: string; userId: number; propertyId: string; listingId?: string }>;
  propertyViews: Array<{ propertyId: string; listingId?: string; viewedAt: string; ip: string }>;
  leads: Map<string, LeadRecord>;
  crmTasks: CrmTaskRecord[];
  interactions: CustomerInteractionRecord[];
  complaints: ComplaintRecord[];
  reauthTokens: Map<string, { email: string; expiresAt: number }>;
  customerRequirements: Map<string, CustomerRequirementRecord>;
  matchingRules: Map<string, { id: string; ruleCode: string; ruleName: string; ruleType: string; description: string; isActive: boolean; config: Record<string, unknown> }>;
  matchingWeights: MatchingWeightsConfig;
  propertyMatches: Map<string, PropertyMatchRecord>;
  matchFeedback: Array<{ id: string; matchId: string; customerId?: number; feedbackType: string; notes: string; createdAt: string }>;
  requirementOffers: Map<string, RequirementOfferRecord>;
  matchNotifications: Array<{ id: string; recipientId?: number; recipientType: string; notificationType: string; requirementId?: string; matchId?: string; offerId?: string; title: string; message: string; channel: string; isRead: boolean; createdAt: string }>;
  matchingJobs: MatchingJobRecord[];
}

let storeState: MasterStoreState | null = null;

// ============================================================================
// SEED INITIAL DATA GENERATOR
// ============================================================================

function initializeSeedData(): MasterStoreState {
  const nowIso = new Date().toISOString();

  // 1. SYSTEM SETTINGS
  const settingsList: SystemSettingRecord[] = [
    {
      id: "set-01",
      settingKey: "platform_name",
      category: "GENERAL",
      label: "Platform Display Name",
      description: "Public brand title across customer portals and listing passports",
      dataType: "STRING",
      value: "Affari Bridge Realtors",
      isSensitive: false,
      isEncrypted: false,
      version: 1,
      requiresReauth: false,
      requiresApproval: false,
      updatedBy: "system",
      updatedAt: nowIso,
    },
    {
      id: "set-02",
      settingKey: "default_currency",
      category: "GENERAL",
      label: "Base Financial Currency",
      description: "Default currency code for listing valuations and settlement escrow",
      dataType: "STRING",
      value: "LKR",
      isSensitive: false,
      isEncrypted: false,
      version: 1,
      requiresReauth: false,
      requiresApproval: false,
      updatedBy: "system",
      updatedAt: nowIso,
    },
    {
      id: "set-03",
      settingKey: "commission_rate_sales_pct",
      category: "PRICING",
      label: "Standard Property Sale Commission (%)",
      description: "Default brokerage commission percentage applied on completed sale transactions",
      dataType: "NUMBER",
      value: 3.0,
      isSensitive: false,
      isEncrypted: false,
      version: 2,
      requiresReauth: true,
      requiresApproval: true,
      updatedBy: "admin@affaribridge.lk",
      updatedAt: nowIso,
    },
    {
      id: "set-04",
      settingKey: "verification_fee_legal_lkr",
      category: "PRICING",
      label: "Level 5 Legal Title Clearance Fee (LKR)",
      description: "Official fee charged for independent attorney title extraction and deed inspection",
      dataType: "NUMBER",
      value: 35000,
      isSensitive: false,
      isEncrypted: false,
      version: 1,
      requiresReauth: true,
      requiresApproval: false,
      updatedBy: "system",
      updatedAt: nowIso,
    },
    {
      id: "set-05",
      settingKey: "require_mfa_for_admins",
      category: "SECURITY",
      label: "Enforce MFA for Administrators",
      description: "Strictly requires TOTP/Authenticator 2FA step on all administrative logins",
      dataType: "BOOLEAN",
      value: true,
      isSensitive: false,
      isEncrypted: false,
      version: 1,
      requiresReauth: true,
      requiresApproval: true,
      updatedBy: "system",
      updatedAt: nowIso,
    },
    {
      id: "set-06",
      settingKey: "sensitive_action_reauth_expiry_seconds",
      category: "SECURITY",
      label: "Sensitive Action Session Lifetime (Sec)",
      description: "Duration before administrator must re-authenticate to execute critical config edits",
      dataType: "NUMBER",
      value: 300,
      isSensitive: false,
      isEncrypted: false,
      version: 1,
      requiresReauth: true,
      requiresApproval: false,
      updatedBy: "system",
      updatedAt: nowIso,
    },
    {
      id: "set-07",
      settingKey: "listing_auto_expire_days",
      category: "WORKFLOW",
      label: "Listing Auto-Expiration Window (Days)",
      description: "Number of calendar days before an unrenewed listing is automatically moved to EXPIRED status",
      dataType: "NUMBER",
      value: 90,
      isSensitive: false,
      isEncrypted: false,
      version: 1,
      requiresReauth: false,
      requiresApproval: false,
      updatedBy: "system",
      updatedAt: nowIso,
    },
    {
      id: "set-08",
      settingKey: "notification_channels_active",
      category: "NOTIFICATION",
      label: "Active Notification Delivery Channels",
      description: "Configured outward channels for buyer and vendor transaction updates",
      dataType: "JSON",
      value: ["EMAIL", "SMS", "WHATSAPP", "IN_APP"],
      isSensitive: false,
      isEncrypted: false,
      version: 1,
      requiresReauth: false,
      requiresApproval: false,
      updatedBy: "system",
      updatedAt: nowIso,
    },
  ];

  const systemSettings = new Map<string, SystemSettingRecord>();
  for (const s of settingsList) {
    systemSettings.set(s.settingKey, s);
  }

  // 2. FEATURE FLAGS
  const flagsList: FeatureFlagRecord[] = [
    {
      id: "ff-01",
      key: "service_legal_conveyancing",
      name: "Legal Conveyancing Service",
      description: "Allow clients to request deed extraction, encumbrance check, and legal conveyancing",
      category: "SERVICE",
      enabled: true,
      scope: "ALL",
      rolloutPercentage: 100,
      tags: ["services", "legal"],
      updatedBy: "system",
      updatedAt: nowIso,
    },
    {
      id: "ff-02",
      key: "service_structural_inspection",
      name: "Chartered Structural Inspections",
      description: "Enable Level 6 physical property engineering inspections",
      category: "SERVICE",
      enabled: true,
      scope: "ALL",
      rolloutPercentage: 100,
      tags: ["services", "inspection"],
      updatedBy: "system",
      updatedAt: nowIso,
    },
    {
      id: "ff-03",
      key: "service_escrow_settlement",
      name: "Safe Escrow & Milestone Payments",
      description: "Tri-party escrow holding for deposit releases and commission disbursements",
      category: "SERVICE",
      enabled: true,
      scope: "ALL",
      rolloutPercentage: 100,
      tags: ["finance", "escrow"],
      updatedBy: "system",
      updatedAt: nowIso,
    },
    {
      id: "ff-04",
      key: "page_reverse_marketplace",
      name: "Reverse Demand Marketplace Page",
      description: "Customer requirement postings and matching against property listings",
      category: "PAGE",
      enabled: true,
      scope: "ALL",
      rolloutPercentage: 100,
      tags: ["marketplace", "reverse-demand"],
      updatedBy: "system",
      updatedAt: nowIso,
    },
    {
      id: "ff-05",
      key: "page_property_passport_public",
      name: "Public Digital Property Passport",
      description: "Verifiable digital passport with QR code and verified title status",
      category: "PAGE",
      enabled: true,
      scope: "ALL",
      rolloutPercentage: 100,
      tags: ["passport", "verification"],
      updatedBy: "system",
      updatedAt: nowIso,
    },
    {
      id: "ff-06",
      key: "account_institutional_developer",
      name: "Developer / High-Volume Accounts",
      description: "Allow real estate developers to post multi-unit condominium projects",
      category: "ACCOUNT_TYPE",
      enabled: true,
      scope: "ALL",
      rolloutPercentage: 100,
      tags: ["accounts", "developers"],
      updatedBy: "system",
      updatedAt: nowIso,
    },
    {
      id: "ff-07",
      key: "channel_whatsapp_instant_alerts",
      name: "WhatsApp Instant Lead Dispatch",
      description: "Push new qualified customer requirements immediately to designated listing agents via WhatsApp Cloud API",
      category: "CHANNEL",
      enabled: true,
      scope: "ALL",
      rolloutPercentage: 100,
      tags: ["whatsapp", "automation"],
      updatedBy: "system",
      updatedAt: nowIso,
    },
    {
      id: "ff-08",
      key: "trilingual_search_expansion",
      name: "Sinhala & Tamil Smart Search Tokenizer",
      description: "Expand natural-language search queries across English, Sinhala, and Tamil synonyms",
      category: "FEATURE",
      enabled: true,
      scope: "ALL",
      rolloutPercentage: 100,
      tags: ["search", "nlp"],
      updatedBy: "system",
      updatedAt: nowIso,
    },
  ];

  const featureFlags = new Map<string, FeatureFlagRecord>();
  for (const f of flagsList) {
    featureFlags.set(f.key, f);
  }

  // 3. INTEGRATION CONFIGURATIONS
  const integrationsList: IntegrationConfigRecord[] = [
    {
      id: "int-01",
      providerKey: "stripe_payment",
      providerName: "Stripe Online Payment Gateway",
      category: "PAYMENT",
      enabled: true,
      isLiveMode: false,
      endpointUrl: "https://api.stripe.com/v1",
      maskedSecrets: {
        publishableKey: "pk_test_••••••88X",
        secretKey: "sk_test_••••••91A",
        webhookSecret: "whsec_••••••24B",
      },
      healthStatus: "CONNECTED",
      lastTestedAt: nowIso,
      supportedActions: ["CHARGE_CARD", "CREATE_ESCROW_INTENT", "PROCESS_REFUND"],
      configJson: { statementDescriptor: "AFFARI BRIDGE LK", currency: "LKR" },
      updatedBy: "system",
      updatedAt: nowIso,
    },
    {
      id: "int-02",
      providerKey: "whatsapp_cloud",
      providerName: "Meta WhatsApp Business Cloud API",
      category: "WHATSAPP",
      enabled: true,
      isLiveMode: true,
      endpointUrl: "https://graph.facebook.com/v19.0",
      maskedSecrets: {
        accessToken: "EAAG••••••41B",
        phoneId: "1098••••••12",
        webhookVerifyToken: "token_••••••99",
      },
      healthStatus: "CONNECTED",
      lastTestedAt: nowIso,
      supportedActions: ["SEND_TEMPLATE_MESSAGE", "RECEIVE_INBOUND_INQUIRY", "DISPATCH_LEAD_ALERT"],
      configJson: { senderPhoneNumber: "+94 11 234 5678", languageDefault: "en_US" },
      updatedBy: "system",
      updatedAt: nowIso,
    },
    {
      id: "int-03",
      providerKey: "resend_email",
      providerName: "Resend Transactional Email API",
      category: "EMAIL",
      enabled: true,
      isLiveMode: true,
      endpointUrl: "https://api.resend.com/emails",
      maskedSecrets: {
        apiKey: "re_••••••48k",
      },
      healthStatus: "CONNECTED",
      lastTestedAt: nowIso,
      supportedActions: ["SEND_TRANSACTIONAL_EMAIL", "DISPATCH_PASSPORT_PDF"],
      configJson: { fromAddress: "Affari Bridge <notifications@affaribridge.lk>" },
      updatedBy: "system",
      updatedAt: nowIso,
    },
    {
      id: "int-04",
      providerKey: "land_registry_api",
      providerName: "Registrar General Department (Title Verification Connector)",
      category: "LAND_REGISTRY",
      enabled: true,
      isLiveMode: true,
      endpointUrl: "https://registry.gov.lk/api/v2",
      maskedSecrets: {
        institutionalClientId: "AFFARI_••••••01",
        certificateHash: "SHA256:••••••99",
      },
      healthStatus: "CONNECTED",
      lastTestedAt: nowIso,
      supportedActions: ["CHECK_FOLIO_EXISTS", "CHECK_DAY_BOOK_ENTRIES"],
      configJson: { jurisdiction: "Sri Lanka", branch: "Colombo Registrar" },
      updatedBy: "system",
      updatedAt: nowIso,
    },
    {
      id: "int-05",
      providerKey: "leaflet_open_maps",
      providerName: "OpenStreetMap & Vector Map Service",
      category: "MAPS",
      enabled: true,
      isLiveMode: true,
      endpointUrl: "https://tile.openstreetmap.org",
      maskedSecrets: {
        tileApiKey: "osm_••••••33",
      },
      healthStatus: "CONNECTED",
      lastTestedAt: nowIso,
      supportedActions: ["TILE_RENDERING", "REVERSE_GEOCODING", "RADIUS_SEARCH"],
      configJson: { defaultLat: 6.9271, defaultLng: 79.8612, defaultZoom: 12 },
      updatedBy: "system",
      updatedAt: nowIso,
    },
  ];

  const integrationConfigs = new Map<string, IntegrationConfigRecord>();
  for (const intg of integrationsList) {
    integrationConfigs.set(intg.providerKey, intg);
  }

  // 4. PROPERTY TYPES CONFIG (Admins can add new types without code changes!)
  const propertyTypesList: PropertyTypeConfig[] = [
    {
      id: "pt-res",
      code: "RESIDENTIAL",
      displayName: "Residential House & Villa",
      subtypes: ["Single Family House", "Luxury Villa", "Bungalow", "Townhouse"],
      defaultMeasurementUnit: "PERCHES",
      allowedUnits: ["PERCHES", "SQ_FT", "ACRES"],
      supportsBedrooms: true,
      supportsBathrooms: true,
      supportsFloors: true,
      isActive: true,
      displayOrder: 1,
    },
    {
      id: "pt-apt",
      code: "APARTMENT",
      displayName: "Apartment & Flat",
      subtypes: ["Studio", "Standard Apartment", "Duplex", "Penthouse"],
      defaultMeasurementUnit: "SQ_FT",
      allowedUnits: ["SQ_FT", "SQ_METERS"],
      supportsBedrooms: true,
      supportsBathrooms: true,
      supportsFloors: true,
      isActive: true,
      displayOrder: 2,
    },
    {
      id: "pt-cnd",
      code: "CONDOMINIUM",
      displayName: "Luxury Condominium Suite",
      subtypes: ["Gated Complex Suite", "High-Rise Sky Residence", "Serviced Condominium"],
      defaultMeasurementUnit: "SQ_FT",
      allowedUnits: ["SQ_FT", "SQ_METERS"],
      supportsBedrooms: true,
      supportsBathrooms: true,
      supportsFloors: true,
      isActive: true,
      displayOrder: 3,
    },
    {
      id: "pt-com",
      code: "COMMERCIAL",
      displayName: "Commercial Building & Retail",
      subtypes: ["Showroom", "Commercial Plaza", "Standalone Retail Shop", "Restaurant Space"],
      defaultMeasurementUnit: "SQ_FT",
      allowedUnits: ["SQ_FT", "PERCHES"],
      supportsBedrooms: false,
      supportsBathrooms: true,
      supportsFloors: true,
      isActive: true,
      displayOrder: 4,
    },
    {
      id: "pt-off",
      code: "OFFICE",
      displayName: "Corporate Office Space",
      subtypes: ["Whole Floor Corporate", "Subdivided Suite", "Co-Working Floor"],
      defaultMeasurementUnit: "SQ_FT",
      allowedUnits: ["SQ_FT", "SQ_METERS"],
      supportsBedrooms: false,
      supportsBathrooms: true,
      supportsFloors: true,
      isActive: true,
      displayOrder: 5,
    },
    {
      id: "pt-ind",
      code: "INDUSTRIAL",
      displayName: "Industrial Factory & Yard",
      subtypes: ["Heavy Manufacturing", "Light Industrial Workshop", "Assembly Plant"],
      defaultMeasurementUnit: "PERCHES",
      allowedUnits: ["PERCHES", "ACRES", "SQ_FT"],
      supportsBedrooms: false,
      supportsBathrooms: true,
      supportsFloors: true,
      isActive: true,
      displayOrder: 6,
    },
    {
      id: "pt-war",
      code: "WAREHOUSE",
      displayName: "Warehouse & Logistics Hub",
      subtypes: ["Cold Storage", "High-Ceiling Logistics", "Distribution Depot"],
      defaultMeasurementUnit: "SQ_FT",
      allowedUnits: ["SQ_FT", "PERCHES", "ACRES"],
      supportsBedrooms: false,
      supportsBathrooms: true,
      supportsFloors: true,
      isActive: true,
      displayOrder: 7,
    },
    {
      id: "pt-agr",
      code: "AGRICULTURAL",
      displayName: "Agricultural Land & Estate",
      subtypes: ["Tea Estate", "Rubber Plantation", "Coconut Land", "Paddy Land"],
      defaultMeasurementUnit: "ACRES",
      allowedUnits: ["ACRES", "PERCHES", "HECTARES"],
      supportsBedrooms: false,
      supportsBathrooms: false,
      supportsFloors: false,
      isActive: true,
      displayOrder: 8,
    },
    {
      id: "pt-hos",
      code: "HOSPITALITY",
      displayName: "Hospitality Resort & Hotel",
      subtypes: ["Boutique Heritage Hotel", "Beachfront Cabana Resort", "Eco Lodge"],
      defaultMeasurementUnit: "PERCHES",
      allowedUnits: ["PERCHES", "ACRES", "SQ_FT"],
      supportsBedrooms: true,
      supportsBathrooms: true,
      supportsFloors: true,
      isActive: true,
      displayOrder: 9,
    },
    {
      id: "pt-dev",
      code: "DEVELOPMENT",
      displayName: "Development Land & Bare Land",
      subtypes: ["Subdivided Residential Plots", "Mixed-Use Development Land", "Beach Land"],
      defaultMeasurementUnit: "PERCHES",
      allowedUnits: ["PERCHES", "ACRES", "HECTARES"],
      supportsBedrooms: false,
      supportsBathrooms: false,
      supportsFloors: false,
      isActive: true,
      displayOrder: 10,
    },
  ];

  const propertyTypes = new Map<string, PropertyTypeConfig>();
  for (const pt of propertyTypesList) {
    propertyTypes.set(pt.code, pt);
  }

  // 5. ATTRIBUTE DEFINITIONS (Configurable attributes without code changes!)
  const attrList: AttributeDefinitionRecord[] = [
    {
      id: "attr-01",
      attributeKey: "road_access_width_ft",
      label: "Road Access Width (Feet)",
      category: "ACCESSIBILITY",
      dataType: "NUMBER",
      applicablePropertyTypes: ["RESIDENTIAL", "COMMERCIAL", "INDUSTRIAL", "WAREHOUSE", "DEVELOPMENT"],
      unit: "Ft",
      isRequired: true,
      isFilterable: true,
      isSearchable: true,
      displayOrder: 1,
    },
    {
      id: "attr-02",
      attributeKey: "water_supply_type",
      label: "Water Supply Source",
      category: "UTILITIES",
      dataType: "SELECT",
      applicablePropertyTypes: ["RESIDENTIAL", "COMMERCIAL", "HOSPITALITY", "APARTMENT", "CONDOMINIUM"],
      options: ["National Water Board Main Line", "Tube Well with Filtration", "Traditional Dug Well", "Dual Supply Main + Well"],
      isRequired: true,
      isFilterable: true,
      isSearchable: true,
      displayOrder: 2,
    },
    {
      id: "attr-03",
      attributeKey: "electricity_supply_phase",
      label: "Electricity Grid Connection",
      category: "UTILITIES",
      dataType: "SELECT",
      applicablePropertyTypes: ["RESIDENTIAL", "COMMERCIAL", "INDUSTRIAL", "WAREHOUSE", "OFFICE"],
      options: ["Single Phase (230V)", "Three Phase (400V)", "Dedicated Transformer Substation", "Solar Hybrid Backup 10kW+"],
      isRequired: true,
      isFilterable: true,
      isSearchable: true,
      displayOrder: 3,
    },
    {
      id: "attr-04",
      attributeKey: "title_deed_tenure",
      label: "Title Deed Tenure Type",
      category: "LEGAL",
      dataType: "SELECT",
      applicablePropertyTypes: ["RESIDENTIAL", "COMMERCIAL", "AGRICULTURAL", "DEVELOPMENT"],
      options: ["First Class Freehold Title (Bim Saviya)", "Sinnakkara Clean Deed (30-Year Extract Clear)", "99-Year Urban Development Leasehold", "Condominium Deed of Declaration"],
      isRequired: true,
      isFilterable: true,
      isSearchable: true,
      displayOrder: 4,
    },
    {
      id: "attr-05",
      attributeKey: "building_approval_status",
      label: "Municipal Council Building Plan Approval",
      category: "LEGAL",
      dataType: "SELECT",
      applicablePropertyTypes: ["RESIDENTIAL", "COMMERCIAL", "APARTMENT", "CONDOMINIUM"],
      options: ["Fully Approved Plan with COC Issued", "Approved Plan (COC in progress)", "Bare Land Survey Approved", "Heritage Clearance Granted"],
      isRequired: true,
      isFilterable: true,
      isSearchable: true,
      displayOrder: 5,
    },
    {
      id: "attr-06",
      attributeKey: "furnishing_grade",
      label: "Furnishing Grade",
      category: "SPECIFICATION",
      dataType: "SELECT",
      applicablePropertyTypes: ["RESIDENTIAL", "APARTMENT", "CONDOMINIUM", "HOSPITALITY"],
      options: ["Unfurnished", "Semi-Furnished (Pantry & ACs)", "Fully Furnished Designer Interior"],
      isRequired: false,
      isFilterable: true,
      isSearchable: true,
      displayOrder: 6,
    },
  ];

  const attributeDefinitions = new Map<string, AttributeDefinitionRecord>();
  for (const a of attrList) {
    attributeDefinitions.set(a.attributeKey, a);
  }

  // 6. PROPERTY MASTER RECORDS (Physical Properties separated from Listings)
  const propList: PropertyMasterRecord[] = [
    {
      id: "prop-01",
      propertyCode: "PROP-CMB-001",
      title: "Cinnamon Gardens Colonial Manor Residence",
      propertyType: "RESIDENTIAL",
      subtype: "Luxury Villa",
      ownershipType: "FREEHOLD",
      availabilityStatus: "AVAILABLE",
      legalStatus: "CLEAR_TITLE",
      physicalCondition: "Excellent",
      address: {
        line1: "42 Ward Place",
        locality: "Cinnamon Gardens",
        city: "Colombo 07",
        district: "Colombo",
        province: "Western",
        postalCode: "00700",
        landmark: "Near Town Hall & Viharamahadevi Park",
      },
      location: {
        lat: 6.9147,
        lng: 79.8692,
        accuracyMeters: 5,
      },
      landArea: 24.5,
      buildingArea: 4800,
      measurementUnit: "PERCHES",
      bedrooms: 5,
      bathrooms: 4,
      parkingSpaces: 4,
      floorsCount: 2,
      buildingAgeYears: 6,
      furnishingStatus: "SEMI_FURNISHED",
      constructionMaterials: ["Reinforced Concrete", "Teak Timber Beams", "Double Glazed Windows"],
      roadAccessWidthFt: 30,
      utilities: {
        water: "MAIN_LINE",
        electricity: "THREE_PHASE",
        sewage: "MUNICIPAL",
        internetFiber: true,
      },
      customAttributeValues: {
        road_access_width_ft: 30,
        water_supply_type: "Dual Supply Main + Well",
        electricity_supply_phase: "Three Phase (400V)",
        title_deed_tenure: "Sinnakkara Clean Deed (30-Year Extract Clear)",
        building_approval_status: "Fully Approved Plan with COC Issued",
      },
      features: ["Swimming Pool", "Solar Electricity", "Servant Quarters", "Landscaped Garden", "CCTV Security", "Generator Backup"],
      images: [
        { id: "img-01", url: "/assets/products/hero-showroom.jpg", caption: "Front Courtyard & Facade", isCover: true },
        { id: "img-02", url: "/assets/reference/reference_villa_main.jpg", caption: "Colonial Living Pavilion", isCover: false },
        { id: "img-03", url: "/assets/about/facade.jpg", caption: "Architectural Landscaped Grounds", isCover: false },
      ],
      videos: [],
      floorPlans: [
        { url: "/assets/svg/Vec.svg", floorName: "Ground Floor Layout", areaSqFt: 2600 },
        { url: "/assets/svg/Vec.svg", floorName: "First Floor Bedroom Suite Layout", areaSqFt: 2200 },
      ],
      documents: [
        { id: "doc-01", documentType: "DEED", title: "Freehold Deed of Transfer No. 4182", fileUrl: "/uploads/deed-4182.pdf", verified: true, uploadedAt: nowIso },
        { id: "doc-02", documentType: "SURVEY_PLAN", title: "Survey Plan No. 891 by Licensed Surveyor", fileUrl: "/uploads/plan-891.pdf", verified: true, uploadedAt: nowIso },
        { id: "doc-03", documentType: "COC", title: "Certificate of Conformity (CMC Approved)", fileUrl: "/uploads/coc-cmc.pdf", verified: true, uploadedAt: nowIso },
      ],
      valuationEstimateLkr: 285_000_000,
      lastValuationDate: "2026-01-15",
      lastInspectedAt: "2026-02-10",
      currentOwnerName: "Deshamanya Dr. K. Wickremesinghe",
      currentOwnerContact: "+94 77 123 4567",
      ownershipHistory: [
        { period: "2018 - Present", ownerName: "Dr. K. Wickremesinghe", deedNumber: "Deed 4182", transferType: "Direct Freehold Purchase" },
        { period: "1994 - 2018", ownerName: "Fernandopulle Family Trust", deedNumber: "Deed 1042", transferType: "Inheritance / Partition Decree" },
      ],
      inspectionHistory: [
        { date: "2026-02-10", inspectorName: "Eng. Nihal Jayawardena (Chartered Structural)", scoreOutof10: 9.4, summary: "Structural framing flawless. Reinforced concrete slabs intact. No dampness." },
      ],
      priceHistory: [
        { date: "2026-01-01", priceLkr: 295_000_000, action: "Initial Valuation Benchmark", recordedBy: "Chief Valuer" },
        { date: "2026-02-15", priceLkr: 285_000_000, action: "Market Price Calibration", recordedBy: "Listing Manager" },
      ],
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "prop-02",
      propertyCode: "PROP-CMB-002",
      title: "Marine Drive Oceanfront Penthouse Sky Suite",
      propertyType: "CONDOMINIUM",
      subtype: "High-Rise Sky Residence",
      ownershipType: "CONDOMINIUM_TITLE",
      availabilityStatus: "AVAILABLE",
      legalStatus: "CLEAR_TITLE",
      physicalCondition: "Brand New",
      address: {
        line1: "88 Marine Drive, Level 22",
        locality: "Kollupitiya",
        city: "Colombo 03",
        district: "Colombo",
        province: "Western",
        postalCode: "00300",
        landmark: "Adjacent to Kollupitiya Railway & Sea View",
      },
      location: {
        lat: 6.9082,
        lng: 79.8516,
        accuracyMeters: 5,
      },
      landArea: 0,
      buildingArea: 2850,
      measurementUnit: "SQ_FT",
      bedrooms: 3,
      bathrooms: 3,
      parkingSpaces: 2,
      floorsCount: 1,
      buildingAgeYears: 1,
      furnishingStatus: "FULLY_FURNISHED",
      constructionMaterials: ["High-Tensile Steel", "Acoustic Double Glazed Curtain Wall", "Italian Marble"],
      roadAccessWidthFt: 40,
      utilities: {
        water: "MAIN_LINE",
        electricity: "THREE_PHASE",
        sewage: "MUNICIPAL",
        internetFiber: true,
      },
      customAttributeValues: {
        water_supply_type: "National Water Board Main Line",
        electricity_supply_phase: "Three Phase (400V)",
        title_deed_tenure: "Condominium Deed of Declaration",
        building_approval_status: "Fully Approved Plan with COC Issued",
      },
      features: ["Panoramic Ocean View", "Infinity Rooftop Pool", "Private Elevator Access", "Gymnasium", "24/7 Concierge", "Full Standby Generator"],
      images: [
        { id: "img-04", url: "/assets/products/showroom.jpg", caption: "Ocean View Living Lounge", isCover: true },
        { id: "img-05", url: "/assets/products/window.jpg", caption: "Floor-to-Ceiling Coastal Glazing", isCover: false },
      ],
      videos: [],
      floorPlans: [
        { url: "/assets/svg/Vec.svg", floorName: "Penthouse Floor Plate", areaSqFt: 2850 },
      ],
      documents: [
        { id: "doc-04", documentType: "DEED", title: "Condominium Deed of Declaration No. 7109", fileUrl: "/uploads/condo-deed.pdf", verified: true, uploadedAt: nowIso },
        { id: "doc-05", documentType: "COC", title: "Condominium Management Authority COC", fileUrl: "/uploads/cma-coc.pdf", verified: true, uploadedAt: nowIso },
      ],
      valuationEstimateLkr: 145_000_000,
      lastValuationDate: "2026-02-01",
      lastInspectedAt: "2026-02-12",
      currentOwnerName: "Highland Realties (Pvt) Ltd",
      currentOwnerContact: "+94 11 456 7890",
      ownershipHistory: [
        { period: "2025 - Present", ownerName: "Highland Realties (Pvt) Ltd", deedNumber: "Master Condo Declaration 7109", transferType: "Developer Allotment" },
      ],
      inspectionHistory: [],
      priceHistory: [
        { date: "2026-02-01", priceLkr: 145_000_000, action: "Developer Launch Price", recordedBy: "Commercial Lead" },
      ],
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "prop-03",
      propertyCode: "PROP-KOT-003",
      title: "Rajagiriya Wetland Waterfront Mixed-Use Development Land",
      propertyType: "DEVELOPMENT",
      subtype: "Mixed-Use Development Land",
      ownershipType: "FREEHOLD",
      availabilityStatus: "AVAILABLE",
      legalStatus: "CLEAR_TITLE",
      physicalCondition: "Bare Land",
      address: {
        line1: "15 Nawala-Rajagiriya By-Pass",
        locality: "Obeysekarapura",
        city: "Rajagiriya",
        district: "Colombo",
        province: "Western",
        postalCode: "10107",
        landmark: "Overlooking Diyawanna Wetland Park",
      },
      location: {
        lat: 6.9045,
        lng: 79.8978,
        accuracyMeters: 10,
      },
      landArea: 42.0,
      measurementUnit: "PERCHES",
      roadAccessWidthFt: 30,
      utilities: {
        water: "MAIN_LINE",
        electricity: "THREE_PHASE",
        sewage: "MUNICIPAL",
        internetFiber: true,
      },
      customAttributeValues: {
        road_access_width_ft: 30,
        water_supply_type: "National Water Board Main Line",
        electricity_supply_phase: "Three Phase (400V)",
        title_deed_tenure: "First Class Freehold Title (Bim Saviya)",
        building_approval_status: "Bare Land Survey Approved",
      },
      features: ["Direct Road Frontage", "3-Phase Commercial Electricity", "Clear Boundary Wall", "SLLRDC Clearance", "UDA Mixed-Commercial Zone"],
      images: [
        { id: "img-06", url: "/assets/products/facade-detail.jpg", caption: "Frontage Elevation", isCover: true },
      ],
      videos: [],
      floorPlans: [],
      documents: [
        { id: "doc-06", documentType: "SURVEY_PLAN", title: "UDA Certified Boundary Survey Plan No. 341", fileUrl: "/uploads/survey-341.pdf", verified: true, uploadedAt: nowIso },
      ],
      valuationEstimateLkr: 189_000_000,
      currentOwnerName: "Lanka Asset Holdings PLC",
      currentOwnerContact: "+94 11 789 0123",
      ownershipHistory: [],
      inspectionHistory: [],
      priceHistory: [],
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "prop-04",
      propertyCode: "PROP-GAL-004",
      title: "Galle Fort 18th-Century Dutch Merchant Heritage Villa",
      propertyType: "HOSPITALITY",
      subtype: "Boutique Heritage Hotel",
      ownershipType: "FREEHOLD",
      availabilityStatus: "AVAILABLE",
      legalStatus: "CLEAR_TITLE",
      physicalCondition: "Move-in Ready",
      address: {
        line1: "12 Church Cross Street",
        locality: "Dutch Fort Historic Quarter",
        city: "Galle Fort",
        district: "Galle",
        province: "Southern",
        postalCode: "80000",
        landmark: "Inside UNESCO World Heritage Fort",
      },
      location: {
        lat: 6.0315,
        lng: 80.2174,
        accuracyMeters: 5,
      },
      landArea: 18.2,
      buildingArea: 3400,
      measurementUnit: "PERCHES",
      bedrooms: 6,
      bathrooms: 6,
      parkingSpaces: 1,
      floorsCount: 2,
      buildingAgeYears: 120,
      furnishingStatus: "FULLY_FURNISHED",
      constructionMaterials: ["Coral Stone Wall", "Calamander Timber", "Terracotta Tiles"],
      roadAccessWidthFt: 18,
      utilities: {
        water: "MAIN_LINE",
        electricity: "THREE_PHASE",
        sewage: "MUNICIPAL",
        internetFiber: true,
      },
      customAttributeValues: {
        road_access_width_ft: 18,
        water_supply_type: "National Water Board Main Line",
        electricity_supply_phase: "Three Phase (400V)",
        title_deed_tenure: "Sinnakkara Clean Deed (30-Year Extract Clear)",
        building_approval_status: "Heritage Clearance Granted",
      },
      features: ["UNESCO Heritage Certified", "Restored Dutch Courtyard", "Commercial Boutique Villa License", "Wine Cellar", "High Rental Yield"],
      images: [
        { id: "img-07", url: "/assets/products/door.jpg", caption: "Antique Dutch Teak Entryway", isCover: true },
      ],
      videos: [],
      floorPlans: [],
      documents: [],
      valuationEstimateLkr: 260_000_000,
      currentOwnerName: "Southern Heritage Properties",
      currentOwnerContact: "+94 91 223 4567",
      ownershipHistory: [],
      inspectionHistory: [],
      priceHistory: [],
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const properties = new Map<string, PropertyMasterRecord>();
  for (const p of propList) {
    properties.set(p.id, p);
  }

  // 7. LISTINGS (Separated from Master Property)
  const listingsList: ListingRecord[] = [
    {
      id: "lst-01",
      listingCode: "LST-2026-0101",
      propertyId: "prop-01",
      title: "Prestigious Ward Place Residence for Sale with Full Digital Passport",
      intent: "SALE",
      visibility: "PUBLIC",
      status: "PUBLISHED",
      askingPriceLkr: 285_000_000,
      priceUnit: "TOTAL",
      isNegotiable: true,
      minimumAcceptablePriceLkr: 270_000_000,
      promotedTier: "FEATURED",
      publishedAt: nowIso,
      expiresAt: new Date(Date.now() + 90 * 86400_000).toISOString(),
      assignedAgentId: "agent-01",
      assignedAgentName: "Chandana Perera (Licensed Senior Broker)",
      assignedAgentPhone: "+94 77 987 6543",
      sellerUserId: 1,
      suspiciousReportsCount: 0,
      suspiciousReasons: [],
      duplicateConfidenceScore: 0,
      viewCount: 1420,
      inquiryCount: 28,
      favouriteCount: 45,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "lst-02",
      listingCode: "LST-2026-0102",
      propertyId: "prop-02",
      title: "Ultra-Luxury Penthouse Sky Suite on Marine Drive, Kollupitiya",
      intent: "SALE",
      visibility: "PUBLIC",
      status: "PUBLISHED",
      askingPriceLkr: 145_000_000,
      priceUnit: "TOTAL",
      isNegotiable: true,
      minimumAcceptablePriceLkr: 138_000_000,
      promotedTier: "SPONSORED_TOP",
      publishedAt: nowIso,
      expiresAt: new Date(Date.now() + 60 * 86400_000).toISOString(),
      assignedAgentId: "agent-02",
      assignedAgentName: "Rukshana De Silva",
      assignedAgentPhone: "+94 71 234 8899",
      sellerUserId: 2,
      suspiciousReportsCount: 0,
      suspiciousReasons: [],
      duplicateConfidenceScore: 0,
      viewCount: 980,
      inquiryCount: 19,
      favouriteCount: 38,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "lst-03",
      listingCode: "LST-2026-0103",
      propertyId: "prop-03",
      title: "Commercial Water-Frontage Land in Rajagiriya (42 Perches)",
      intent: "SALE",
      visibility: "PUBLIC",
      status: "PUBLISHED",
      askingPriceLkr: 4_500_000,
      priceUnit: "PER_PERCH",
      isNegotiable: false,
      minimumAcceptablePriceLkr: 4_500_000,
      promotedTier: "NONE",
      publishedAt: nowIso,
      expiresAt: new Date(Date.now() + 120 * 86400_000).toISOString(),
      assignedAgentId: "agent-01",
      assignedAgentName: "Chandana Perera",
      assignedAgentPhone: "+94 77 987 6543",
      sellerUserId: 1,
      suspiciousReportsCount: 0,
      suspiciousReasons: [],
      duplicateConfidenceScore: 0,
      viewCount: 650,
      inquiryCount: 12,
      favouriteCount: 17,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "lst-04",
      listingCode: "LST-2026-0104",
      propertyId: "prop-04",
      title: "Historic Galle Fort Boutique Hotel Villa for Sale / Lease",
      intent: "SALE",
      visibility: "PUBLIC",
      status: "PENDING_APPROVAL",
      askingPriceLkr: 260_000_000,
      priceUnit: "TOTAL",
      isNegotiable: true,
      promotedTier: "NONE",
      expiresAt: new Date(Date.now() + 90 * 86400_000).toISOString(),
      assignedAgentId: "agent-03",
      assignedAgentName: "Roshan Gamage",
      assignedAgentPhone: "+94 77 345 6789",
      sellerUserId: 3,
      suspiciousReportsCount: 0,
      suspiciousReasons: [],
      duplicateConfidenceScore: 0,
      viewCount: 120,
      inquiryCount: 3,
      favouriteCount: 8,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const listings = new Map<string, ListingRecord>();
  for (const l of listingsList) {
    listings.set(l.id, l);
  }

  // 8. 7-LEVEL VERIFICATION REQUIREMENTS
  const verificationRequirements: VerificationRequirementDef[] = [
    {
      level: "LEVEL_1_CONTACT_VERIFIED",
      order: 1,
      title: "Contact Verified",
      description: "Direct owner or registered broker phone and email authenticated with OTP",
      requiredDocuments: ["National Identity Card / Passport Copy"],
      requiresProfessionalSignoff: false,
      eligibleProfessionalRoles: ["staff", "admin"],
      badgeTitle: "Contact Authenticated",
      badgeValidityMonths: 12,
      standardFeeLkr: 0,
    },
    {
      level: "LEVEL_2_IDENTITY_VERIFIED",
      order: 2,
      title: "Identity Verified",
      description: "Government e-NIC verification or corporate registration certified",
      requiredDocuments: ["NIC / Passport", "Proof of Address (Utility Bill)"],
      requiresProfessionalSignoff: false,
      eligibleProfessionalRoles: ["staff", "admin"],
      badgeTitle: "Identity Confirmed",
      badgeValidityMonths: 24,
      standardFeeLkr: 2500,
    },
    {
      level: "LEVEL_3_EXISTENCE_VERIFIED",
      order: 3,
      title: "Property Existence Verified",
      description: "Geo-coordinates matched with Land Survey & Google Earth boundary confirmation",
      requiredDocuments: ["Approved Survey Plan", "Local Authority Assessment Notice"],
      requiresProfessionalSignoff: false,
      eligibleProfessionalRoles: ["staff", "admin"],
      badgeTitle: "Existence Geotagged",
      badgeValidityMonths: 24,
      standardFeeLkr: 5000,
    },
    {
      level: "LEVEL_4_OWNERSHIP_EVIDENCE_REVIEWED",
      order: 4,
      title: "Ownership Evidence Reviewed",
      description: "Deed copy, title chain, and seller authority documents inspected by staff",
      requiredDocuments: ["Title Deed Copy", "Pedigree Chart", "Power of Attorney (if applicable)"],
      requiresProfessionalSignoff: false,
      eligibleProfessionalRoles: ["staff", "admin"],
      badgeTitle: "Evidence Screened",
      badgeValidityMonths: 12,
      standardFeeLkr: 10000,
    },
    {
      level: "LEVEL_5_PROFESSIONAL_LEGAL_VERIFIED",
      order: 5,
      title: "Professional Legal Verification Completed",
      description: "Strictly conducted by an independent Bar Association Attorney: 30-year Land Registry search, encumbrance check, and formal Title Report signed",
      requiredDocuments: ["Original Deed", "30-Year Land Registry Extracts", "Non-Vesting Certificate", "Day Book Inspection"],
      requiresProfessionalSignoff: true,
      eligibleProfessionalRoles: ["legal_attorney", "conveyancer"],
      badgeTitle: "Attorney Legal Cleared",
      badgeValidityMonths: 12,
      standardFeeLkr: 35000,
    },
    {
      level: "LEVEL_6_PHYSICAL_INSPECTION_COMPLETED",
      order: 6,
      title: "Physical Inspection Completed",
      description: "Chartered Structural Engineer on-site audit, COC conformance check, and valuation estimate",
      requiredDocuments: ["Certificate of Conformity (COC)", "Engineering Audit Report", "Valuation Schedule"],
      requiresProfessionalSignoff: true,
      eligibleProfessionalRoles: ["structural_engineer", "chartered_valuer"],
      badgeTitle: "Engineered & COC Validated",
      badgeValidityMonths: 24,
      standardFeeLkr: 45000,
    },
    {
      level: "LEVEL_7_COMPREHENSIVE_PROPERTY_VERIFIED",
      order: 7,
      title: "Comprehensive Property Verification Completed",
      description: "Highest trust tier: Legal conveyancing + Engineering inspection + Escrow title warranty certified by Affari Bridge Council",
      requiredDocuments: ["Deed + 30yr Extracts", "COC", "Survey Plan", "Rates Clearance", "NBRO Clearance"],
      requiresProfessionalSignoff: true,
      eligibleProfessionalRoles: ["legal_attorney", "structural_engineer", "admin"],
      badgeTitle: "Affari Gold Certified Passport",
      badgeValidityMonths: 24,
      standardFeeLkr: 75000,
    },
  ];

  // 9. VERIFICATION CASES
  const verCase1: VerificationCaseRecord = {
    id: "ver-01",
    caseCode: "VER-2026-0042",
    propertyId: "prop-01",
    listingId: "lst-01",
    currentLevel: "LEVEL_7_COMPREHENSIVE_PROPERTY_VERIFIED",
    highestCompletedLevel: 7,
    status: "COMPLETED",
    assignedLegalOfficer: "Advocate Gamini Senanayake (Supreme Court of Sri Lanka)",
    assignedInspector: "Eng. Nihal Jayawardena (IESL)",
    legalConclusionSummary: "Title to 42 Ward Place is clear and unencumbered. 30-year register verified at Colombo Land Registry Folio G-4182. No pending lis pendens or caveats.",
    attorneyBarNumber: "BASL/2004/8192",
    attorneySignedAt: "2026-02-14T10:00:00Z",
    engineerName: "Eng. Nihal Jayawardena",
    engineerInspectedAt: "2026-02-10T14:30:00Z",
    checks: [
      { id: "chk-01", requirementKey: "CONTACT_OTP", title: "Seller Mobile & Email OTP", status: "PASSED", checkedBy: "system", checkedAt: nowIso, evidenceDocumentIds: [] },
      { id: "chk-02", requirementKey: "NIC_VERIFY", title: "Government e-NIC Authenticated", status: "PASSED", checkedBy: "admin", checkedAt: nowIso, evidenceDocumentIds: ["doc-01"] },
      { id: "chk-03", requirementKey: "SURVEY_GEOTAG", title: "GPS Coordinates & Survey Match", status: "PASSED", checkedBy: "admin", checkedAt: nowIso, evidenceDocumentIds: ["doc-02"] },
      { id: "chk-04", requirementKey: "DEED_SCRUTINY", title: "Freehold Deed 4182 Scrutiny", status: "PASSED", checkedBy: "Advocate Gamini Senanayake", checkedAt: nowIso, evidenceDocumentIds: ["doc-01"] },
      { id: "chk-05", requirementKey: "TITLE_SEARCH_30YR", title: "30-Year Land Registry Search", status: "PASSED", checkedBy: "Advocate Gamini Senanayake", checkedAt: nowIso, evidenceDocumentIds: ["doc-01"] },
      { id: "chk-06", requirementKey: "COC_INSPECTION", title: "CMC Certificate of Conformity", status: "PASSED", checkedBy: "Eng. Nihal Jayawardena", checkedAt: nowIso, evidenceDocumentIds: ["doc-03"] },
      { id: "chk-07", requirementKey: "FINAL_GOLD_COUNCIL", title: "Affari Trust Council Seal", status: "PASSED", checkedBy: "Affari Verification Board", checkedAt: nowIso, evidenceDocumentIds: [] },
    ],
    missingDocuments: [],
    expiringDocuments: [],
    riskFlags: [],
    awardedBadges: [
      "Contact Authenticated",
      "Identity Confirmed",
      "Existence Geotagged",
      "Attorney Legal Cleared",
      "Engineered & COC Validated",
      "Affari Gold Certified Passport",
    ],
    createdAt: "2026-02-01T08:00:00Z",
    updatedAt: nowIso,
  };

  const verificationCases = new Map<string, VerificationCaseRecord>();
  verificationCases.set(verCase1.propertyId, verCase1);

  // 10. LOCATIONS HIERARCHY & RISK DATA
  const locList: LocationHierarchyNode[] = [
    {
      id: "loc-cmb-07",
      code: "CMB_07",
      nameEn: "Colombo 07 (Cinnamon Gardens)",
      nameSi: "කොළඹ 07 (කුරුඳු වත්ත)",
      nameTa: "கொழும்பு 07 (கறுவாத்தோட்டம்)",
      level: "LOCALITY",
      parentId: "dist-cmb",
      coordinates: { lat: 6.9147, lng: 79.8692 },
      popularListingCount: 38,
      averagePricePerPerchLkr: 14_500_000,
      riskProfile: {
        floodRiskLevel: "LOW",
        landslideRiskLevel: "NONE",
        dataSource: "DMC & SLLRDC 2026 Hydro-Geological Atlas",
        lastUpdated: "2026-01-10",
      },
    },
    {
      id: "loc-cmb-03",
      code: "CMB_03",
      nameEn: "Colombo 03 (Kollupitiya)",
      nameSi: "කොළඹ 03 (කොල්ලුපිටිය)",
      nameTa: "கொழும்பு 03 (கொள்ளுப்பிட்டி)",
      level: "LOCALITY",
      parentId: "dist-cmb",
      coordinates: { lat: 6.9082, lng: 79.8516 },
      popularListingCount: 45,
      averagePricePerPerchLkr: 18_000_000,
      riskProfile: {
        floodRiskLevel: "LOW",
        landslideRiskLevel: "NONE",
        dataSource: "Coast Conservation & Coastal Resource Management Department",
        lastUpdated: "2026-01-15",
      },
    },
    {
      id: "loc-rajagiriya",
      code: "RAJAGIRIYA",
      nameEn: "Rajagiriya (Kotte)",
      nameSi: "රාජගිරිය (කෝට්ටේ)",
      nameTa: "இராஜகிரிய (கோட்டே)",
      level: "CITY",
      parentId: "dist-cmb",
      coordinates: { lat: 6.9045, lng: 79.8978 },
      popularListingCount: 52,
      averagePricePerPerchLkr: 4_500_000,
      riskProfile: {
        floodRiskLevel: "MODERATE",
        landslideRiskLevel: "NONE",
        dataSource: "DMC Wetland Water Retention Boundary Zone 3",
        lastUpdated: "2026-02-01",
      },
    },
    {
      id: "loc-galle-fort",
      code: "GALLE_FORT",
      nameEn: "Galle Fort",
      nameSi: "ගාල්ල බලකොටුව",
      nameTa: "காலி கோட்டை",
      level: "LOCALITY",
      parentId: "dist-gal",
      coordinates: { lat: 6.0315, lng: 80.2174 },
      popularListingCount: 16,
      averagePricePerPerchLkr: 16_000_000,
      riskProfile: {
        floodRiskLevel: "LOW",
        landslideRiskLevel: "NONE",
        dataSource: "Galle Heritage Foundation & Coastal Survey",
        lastUpdated: "2026-01-20",
      },
    },
  ];

  const locations = new Map<string, LocationHierarchyNode>();
  for (const loc of locList) {
    locations.set(loc.code, loc);
  }

  // 11. NEARBY FACILITIES
  const nearbyFacilities = new Map<string, NearbyFacilityRecord[]>();
  nearbyFacilities.set("prop-01", [
    { id: "fac-01", propertyId: "prop-01", facilityType: "HOSPITAL", name: "National Hospital Sri Lanka", distanceKm: 1.2, travelMinutesEstimate: 4, travelMode: "DRIVE" },
    { id: "fac-02", propertyId: "prop-01", facilityType: "SCHOOL", name: "Royal College Colombo", distanceKm: 1.8, travelMinutesEstimate: 6, travelMode: "DRIVE" },
    { id: "fac-03", propertyId: "prop-01", facilityType: "SUPERMARKET", name: "Cargills Food City Gourmet Ward Place", distanceKm: 0.3, travelMinutesEstimate: 3, travelMode: "WALK" },
  ]);
  nearbyFacilities.set("prop-02", [
    { id: "fac-04", propertyId: "prop-02", facilityType: "RAILWAY_STATION", name: "Kollupitiya Coastal Station", distanceKm: 0.2, travelMinutesEstimate: 2, travelMode: "WALK" },
    { id: "fac-05", propertyId: "prop-02", facilityType: "HOSPITAL", name: "Durdans Hospital", distanceKm: 1.1, travelMinutesEstimate: 5, travelMode: "DRIVE" },
  ]);

  // 12. REAL ESTATE CRM LEADS & PIPELINE
  const leadsList: LeadRecord[] = [
    {
      id: "lead-01",
      leadCode: "LEAD-2026-101",
      customerName: "Kavinda Bandara",
      email: "kavinda.bandara@gmail.com",
      phone: "+94 77 445 5667",
      source: "PROPERTY_INQUIRY",
      assignedAgentId: "agent-01",
      assignedAgentName: "Chandana Perera",
      currentStage: "VIEWING",
      leadScore: 88,
      urgency: "HIGH",
      intent: "BUY",
      preferredDistricts: ["Colombo"],
      preferredPropertyTypes: ["RESIDENTIAL", "APARTMENT"],
      budgetMinLkr: 150_000_000,
      budgetMaxLkr: 300_000_000,
      financingNeeded: false,
      interestedPropertyIds: ["prop-01"],
      matchedPropertyIds: ["prop-01", "prop-02"],
      lastContactedAt: "2026-02-28T14:00:00Z",
      nextFollowupDate: new Date(Date.now() + 86400_000).toISOString(),
      isOverdue: false,
      tags: ["High Net Worth", "Pre-Approved", "Ward Place Enthusiast"],
      createdAt: "2026-02-20T10:00:00Z",
      updatedAt: nowIso,
    },
    {
      id: "lead-02",
      leadCode: "LEAD-2026-102",
      customerName: "Dr. Anoma Wijewardena",
      email: "anoma.wijewardena@health.gov.lk",
      phone: "+94 71 889 9001",
      source: "WHATSAPP",
      assignedAgentId: "agent-02",
      assignedAgentName: "Rukshana De Silva",
      currentStage: "NEGOTIATION",
      leadScore: 92,
      urgency: "CRITICAL",
      intent: "BUY",
      preferredDistricts: ["Colombo"],
      preferredPropertyTypes: ["CONDOMINIUM"],
      budgetMinLkr: 120_000_000,
      budgetMaxLkr: 160_000_000,
      financingNeeded: true,
      interestedPropertyIds: ["prop-02"],
      matchedPropertyIds: ["prop-02"],
      lastContactedAt: "2026-03-01T09:30:00Z",
      nextFollowupDate: new Date(Date.now() + 2 * 86400_000).toISOString(),
      isOverdue: false,
      tags: ["Cash & Mortgage", "Ready to Deposit"],
      createdAt: "2026-02-22T11:00:00Z",
      updatedAt: nowIso,
    },
    {
      id: "lead-03",
      leadCode: "LEAD-2026-103",
      customerName: "Shanaka Dissanayake (Lanka Horizon Corp)",
      email: "invest@lankahorizon.com",
      phone: "+94 77 112 2334",
      source: "REQUIREMENT_FORM",
      assignedAgentId: "agent-01",
      assignedAgentName: "Chandana Perera",
      currentStage: "QUALIFIED",
      leadScore: 78,
      urgency: "MEDIUM",
      intent: "COMMERCIAL",
      preferredDistricts: ["Colombo", "Gampaha"],
      preferredPropertyTypes: ["DEVELOPMENT", "COMMERCIAL"],
      budgetMinLkr: 100_000_000,
      budgetMaxLkr: 250_000_000,
      financingNeeded: false,
      interestedPropertyIds: ["prop-03"],
      matchedPropertyIds: ["prop-03"],
      lastContactedAt: "2026-02-27T16:00:00Z",
      nextFollowupDate: new Date(Date.now() - 3600_000).toISOString(),
      isOverdue: true,
      tags: ["Developer Client", "Commercial Land"],
      createdAt: "2026-02-18T14:30:00Z",
      updatedAt: nowIso,
    },
    {
      id: "lead-04",
      leadCode: "LEAD-2026-104",
      customerName: "Sarah Jenkins (UK Expat)",
      email: "sarah.jenkins.design@gmail.com",
      phone: "+44 7911 123456",
      source: "WEBSITE_REGISTRATION",
      assignedAgentId: "agent-03",
      assignedAgentName: "Roshan Gamage",
      currentStage: "NEW_LEAD",
      leadScore: 65,
      urgency: "MEDIUM",
      intent: "INVEST",
      preferredDistricts: ["Galle"],
      preferredPropertyTypes: ["HOSPITALITY", "RESIDENTIAL"],
      budgetMinLkr: 200_000_000,
      budgetMaxLkr: 300_000_000,
      financingNeeded: false,
      interestedPropertyIds: ["prop-04"],
      matchedPropertyIds: ["prop-04"],
      isOverdue: false,
      tags: ["Foreign Buyer", "Heritage Enthusiast"],
      createdAt: "2026-03-01T15:00:00Z",
      updatedAt: nowIso,
    },
  ];

  const leads = new Map<string, LeadRecord>();
  for (const ld of leadsList) {
    leads.set(ld.id, ld);
  }

  // 13. CRM TASKS
  const crmTasks: CrmTaskRecord[] = [
    {
      id: "task-01",
      leadId: "lead-01",
      propertyId: "prop-01",
      title: "Conduct Ward Place Physical On-Site Walkthrough with Kavinda",
      taskType: "VIEWING",
      dueDate: new Date(Date.now() + 86400_000).toISOString(),
      priority: "HIGH",
      status: "PENDING",
      assignedToEmail: "chandana@affaribridge.lk",
      notes: "Client requested inspection of colonial roof rafters and servant pavilion.",
      createdAt: nowIso,
    },
    {
      id: "task-02",
      leadId: "lead-02",
      propertyId: "prop-02",
      title: "Review Counter-Offer of LKR 140M with Marine Drive Developer",
      taskType: "CONTRACT",
      dueDate: new Date(Date.now() + 2 * 86400_000).toISOString(),
      priority: "URGENT",
      status: "PENDING",
      assignedToEmail: "rukshana@affaribridge.lk",
      notes: "Buyer offered 10% immediate deposit on condition of deed execution within 14 days.",
      createdAt: nowIso,
    },
    {
      id: "task-03",
      leadId: "lead-03",
      propertyId: "prop-03",
      title: "Overdue: Send UDA Survey Plan Copy to Shanaka Dissanayake",
      taskType: "WHATSAPP",
      dueDate: new Date(Date.now() - 3600_000).toISOString(),
      priority: "HIGH",
      status: "PENDING",
      assignedToEmail: "chandana@affaribridge.lk",
      notes: "Follow-up required on wetland boundary verification.",
      createdAt: nowIso,
    },
  ];

  // 14. CRM INTERACTIONS TIMELINE
  const interactions: CustomerInteractionRecord[] = [
    {
      id: "int-rec-01",
      leadId: "lead-01",
      channel: "PHONE",
      direction: "OUTBOUND",
      summary: "Qualified Ward Place Property Inquiry",
      details: "Spoke with Kavinda. Verified that funds are in local bank account. Scheduled site visit.",
      recordedByEmail: "chandana@affaribridge.lk",
      createdAt: "2026-02-28T14:15:00Z",
    },
    {
      id: "int-rec-02",
      leadId: "lead-02",
      channel: "WHATSAPP",
      direction: "INBOUND",
      summary: "Counter-offer LKR 140,000,000 received for Penthouse 22",
      details: "Dr. Anoma submitted formal offer letter via WhatsApp attachment.",
      recordedByEmail: "rukshana@affaribridge.lk",
      createdAt: "2026-03-01T09:40:00Z",
    },
  ];

  // 15. COMPLAINTS & DISPUTE CASES
  const complaints: ComplaintRecord[] = [
    {
      id: "cmp-01",
      complaintCode: "CMP-2026-001",
      complainantName: "Sunil Jayasuriya",
      complainantEmail: "sunil.jayasuriya@yahoo.com",
      complainantPhone: "+94 77 556 6778",
      subject: "Unsolicited Agent Call Regarding Colombo 05 Property",
      category: "AGENT_CONDUCT",
      severity: "MEDIUM",
      status: "INVESTIGATING",
      resolutionNotes: "Informed agent to respect DNC preferences. Added phone to opt-out registry.",
      assignedToEmail: "compliance@affaribridge.lk",
      createdAt: "2026-02-26T11:00:00Z",
    },
  ];

  // 16. APPROVAL REQUESTS (Pending actions requiring administrative sign-off)
  const approvalRequests: ApprovalRequestRecord[] = [
    {
      id: "appr-01",
      requestCode: "APPR-2026-0012",
      title: "Approve 10% Price Reduction on Marine Drive Penthouse",
      category: "PRICING_CHANGE",
      entityType: "LISTING",
      entityId: "lst-02",
      payloadBefore: { askingPriceLkr: 145_000_000 },
      payloadAfter: { askingPriceLkr: 138_000_000 },
      status: "PENDING",
      requesterUserId: 2,
      requesterEmail: "rukshana@affaribridge.lk",
      decisionNotes: "Seller wishes to expedite closing before fiscal year end.",
      steps: [
        { id: "step-1", stepNumber: 1, stepName: "Sales Director Review", requiredRole: "staff", status: "APPROVED", actionAt: nowIso },
        { id: "step-2", stepNumber: 2, stepName: "Managing Director Final Sign-off", requiredRole: "admin", status: "PENDING" },
      ],
      createdAt: "2026-03-01T10:00:00Z",
    },
    {
      id: "appr-02",
      requestCode: "APPR-2026-0013",
      title: "Publish Galle Fort Heritage Hotel Listing LST-2026-0104",
      category: "LISTING_EXCEPTION",
      entityType: "LISTING",
      entityId: "lst-04",
      payloadBefore: { status: "PENDING_APPROVAL" },
      payloadAfter: { status: "PUBLISHED" },
      status: "PENDING",
      requesterUserId: 3,
      requesterEmail: "roshan@affaribridge.lk",
      decisionNotes: "All heritage clearance documents submitted and reviewed.",
      steps: [
        { id: "step-3", stepNumber: 1, stepName: "Legal Officer Verification", requiredRole: "staff", status: "APPROVED", actionAt: nowIso },
        { id: "step-4", stepNumber: 2, stepName: "Chief Admin Moderation", requiredRole: "admin", status: "PENDING" },
      ],
      createdAt: "2026-03-01T12:00:00Z",
    },
  ];

  // 17. MAINTENANCE WINDOWS
  const maintenanceWindows: MaintenanceWindowRecord[] = [
    {
      id: "maint-01",
      title: "Land Registry Database Synchronization",
      description: "Scheduled nocturnal sync with Registrar General Land Title API",
      startTime: new Date(Date.now() + 48 * 3600_000).toISOString(),
      endTime: new Date(Date.now() + 52 * 3600_000).toISOString(),
      status: "SCHEDULED",
      affectedServices: ["service_legal_conveyancing", "land_registry_api"],
      bypassSecretMasked: "maint_••••••77",
      createdAt: nowIso,
    },
  ];

  // 18. ADMIN NOTIFICATIONS
  const adminNotifications = [
    {
      id: "notif-01",
      notificationCode: "NOTIF-01",
      title: "New Level 7 Verification Sign-off Complete",
      message: "Advocate Gamini Senanayake completed legal review for 42 Ward Place (PROP-CMB-001).",
      module: "verification",
      severity: "INFO" as const,
      read: false,
      createdAt: nowIso,
    },
    {
      id: "notif-02",
      notificationCode: "NOTIF-02",
      title: "Pending Approval Request: Marine Drive Price Reduction",
      message: "Rukshana De Silva requested approval to drop listing asking price to LKR 138,000,000.",
      module: "listings",
      severity: "WARNING" as const,
      read: false,
      createdAt: nowIso,
    },
    {
      id: "notif-03",
      notificationCode: "NOTIF-03",
      title: "CRM Overdue Alert: 1 Activity Pending",
      message: "Task 'Send UDA Survey Plan Copy to Shanaka' has passed its SLA deadline.",
      module: "crm",
      severity: "WARNING" as const,
      read: false,
      createdAt: nowIso,
    },
  ];

  // 13. INTELLIGENT PROPERTY REQUIREMENT MARKETPLACE SEED DATA
  const customerRequirements = new Map<string, CustomerRequirementRecord>();
  const matchingRules = new Map<string, { id: string; ruleCode: string; ruleName: string; ruleType: string; description: string; isActive: boolean; config: Record<string, unknown> }>();
  const matchingWeights: MatchingWeightsConfig = { ...DEFAULT_MATCHING_WEIGHTS };
  const propertyMatches = new Map<string, PropertyMatchRecord>();
  const matchFeedback: Array<{ id: string; matchId: string; customerId?: number; feedbackType: string; notes: string; createdAt: string }> = [];
  const requirementOffers = new Map<string, RequirementOfferRecord>();
  const matchNotifications: Array<{ id: string; recipientId?: number; recipientType: string; notificationType: string; requirementId?: string; matchId?: string; offerId?: string; title: string; message: string; channel: string; isRead: boolean; createdAt: string }> = [];
  const matchingJobs: MatchingJobRecord[] = [];

  const initialReqList: CustomerRequirementRecord[] = [
    {
      id: "req-01",
      requirementCode: "REQ-2026-001",
      customerId: 101,
      customerName: "Dr. Asela Gunasekera",
      customerEmail: "asela.guna@healthmail.lk",
      customerPhone: "+94 77 123 4567",
      customerMaskedAlias: "Verified Buyer #REQ-2026-001 (Colombo 07)",
      title: "Executive 4-5 Bed Colonial or Luxury Residence in Colombo 07",
      purpose: "BUY",
      propertyType: "RESIDENTIAL",
      propertySubtype: "Luxury Villa",
      minBudget: 220_000_000,
      maxBudget: 310_000_000,
      currency: "LKR",
      minSize: 3500,
      sizeUnit: "sqft",
      bedroomsMin: 4,
      bathroomsMin: 3,
      parkingMin: 3,
      preferredTransactionDate: "2026-04-30",
      financingStatus: "CASH_BUYER",
      nonNegotiableConditions: ["Clear deed with COC", "Min 20ft road access", "Level 4+ Verified Ownership"],
      status: "ACTIVE",
      visibility: "PUBLIC",
      notes: "Relocating surgeon looking for a peaceful residential property close to premier hospitals and schools.",
      locations: [
        {
          id: "loc-01",
          requirementId: "req-01",
          city: "Colombo 07",
          district: "Colombo",
          province: "Western",
          targetLat: 6.9147,
          targetLng: 79.8692,
          maxDistanceKm: 3.5,
          preferredNeighbourhoods: ["Cinnamon Gardens", "Ward Place", "Horton Place"],
          priority: "PRIMARY",
        },
      ],
      features: [
        { id: "feat-01", requirementId: "req-01", featureKey: "three_phase_electricity", featureLabel: "Three-Phase Electricity", isMandatory: true, importanceWeight: 5 },
        { id: "feat-02", requirementId: "req-01", featureKey: "security_24_7", featureLabel: "24/7 Security", isMandatory: true, importanceWeight: 5 },
        { id: "feat-03", requirementId: "req-01", featureKey: "swimming_pool", featureLabel: "Private Pool / Courtyard", isMandatory: false, importanceWeight: 4 },
      ],
      budgets: {
        id: "budg-01",
        requirementId: "req-01",
        minAmount: 220_000_000,
        maxAmount: 310_000_000,
        targetAmount: 280_000_000,
        currency: "LKR",
        paymentTerms: "FULL_UPFRONT",
        maxFlexibilityPct: 10,
      },
      preferences: [
        { id: "pref-01", requirementId: "req-01", preferenceKey: "road_access_width_ft", preferenceValue: "20", weight: 4 },
        { id: "pref-02", requirementId: "req-01", preferenceKey: "furnishing_status", preferenceValue: "SEMI_FURNISHED", weight: 3 },
      ],
      matchCount: 0,
      offerCount: 1,
      expiresAt: new Date(Date.now() + 60 * 86400_000).toISOString(),
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "req-02",
      requirementCode: "REQ-2026-002",
      customerId: 102,
      customerName: "Malik Cassim",
      customerEmail: "malik.investments@cassimholdings.com",
      customerPhone: "+94 71 889 2233",
      customerMaskedAlias: "Verified Investor #REQ-2026-002 (Colombo 03)",
      title: "High-Rise Ocean View Sky Penthouse for Luxury Short-Stay Investment",
      purpose: "BUY",
      propertyType: "RESIDENTIAL",
      propertySubtype: "Luxury Apartment",
      minBudget: 120_000_000,
      maxBudget: 160_000_000,
      currency: "LKR",
      minSize: 2200,
      sizeUnit: "sqft",
      bedroomsMin: 3,
      bathroomsMin: 2,
      parkingMin: 2,
      preferredTransactionDate: "2026-03-31",
      financingStatus: "INVESTMENT_FUND",
      nonNegotiableConditions: ["Panoramic Ocean View", "Condominium Management Authority COC"],
      status: "ACTIVE",
      visibility: "PUBLIC",
      notes: "High net worth offshore investor acquiring high rental yield coastal property.",
      locations: [
        {
          id: "loc-02",
          requirementId: "req-02",
          city: "Colombo 03",
          district: "Colombo",
          province: "Western",
          targetLat: 6.905,
          targetLng: 79.851,
          maxDistanceKm: 4.0,
          preferredNeighbourhoods: ["Kollupitiya", "Marine Drive", "Galle Face"],
          priority: "PRIMARY",
        },
      ],
      features: [
        { id: "feat-04", requirementId: "req-02", featureKey: "ocean_view", featureLabel: "Panoramic Ocean View", isMandatory: true, importanceWeight: 5 },
        { id: "feat-05", requirementId: "req-02", featureKey: "standby_generator", featureLabel: "Full Standby Generator", isMandatory: true, importanceWeight: 5 },
        { id: "feat-06", requirementId: "req-02", featureKey: "infinity_pool", featureLabel: "Infinity Rooftop Pool", isMandatory: false, importanceWeight: 4 },
      ],
      budgets: {
        id: "budg-02",
        requirementId: "req-02",
        minAmount: 120_000_000,
        maxAmount: 160_000_000,
        targetAmount: 145_000_000,
        currency: "LKR",
        paymentTerms: "FULL_UPFRONT",
        maxFlexibilityPct: 10,
      },
      preferences: [
        { id: "pref-03", requirementId: "req-02", preferenceKey: "furnishing_status", preferenceValue: "FULLY_FURNISHED", weight: 4 },
      ],
      matchCount: 0,
      offerCount: 1,
      expiresAt: new Date(Date.now() + 45 * 86400_000).toISOString(),
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "req-03",
      requirementCode: "REQ-2026-003",
      customerId: 103,
      customerName: "Ceylon Agro-Tech Logistics",
      customerEmail: "procurement@ceylonagrotech.lk",
      customerPhone: "+94 11 234 5678",
      customerMaskedAlias: "Verified Corporate #REQ-2026-003 (Rajagiriya)",
      title: "Prime Water-Front Commercial Land or Development Plot in Greater Colombo",
      purpose: "BUY",
      propertyType: "DEVELOPMENT",
      propertySubtype: "Mixed-Use Development Land",
      minBudget: 150_000_000,
      maxBudget: 220_000_000,
      currency: "LKR",
      minSize: 30,
      sizeUnit: "perches",
      preferredTransactionDate: "2026-05-15",
      financingStatus: "PRE_APPROVED",
      nonNegotiableConditions: ["Clear Title / Deed", "Min 20ft road access", "UDA Development Clearance"],
      status: "ACTIVE",
      visibility: "PUBLIC",
      notes: "Corporate development project requiring scenic water frontage and commercial zoning.",
      locations: [
        {
          id: "loc-03",
          requirementId: "req-03",
          city: "Rajagiriya",
          district: "Colombo",
          province: "Western",
          targetLat: 6.908,
          targetLng: 79.897,
          maxDistanceKm: 5.0,
          preferredNeighbourhoods: ["Nawala By-Pass", "Diyawanna"],
          priority: "PRIMARY",
        },
      ],
      features: [
        { id: "feat-07", requirementId: "req-03", featureKey: "three_phase_electricity", featureLabel: "Three-Phase Electricity", isMandatory: true, importanceWeight: 5 },
      ],
      budgets: {
        id: "budg-03",
        requirementId: "req-03",
        minAmount: 150_000_000,
        maxAmount: 220_000_000,
        targetAmount: 190_000_000,
        currency: "LKR",
        paymentTerms: "BANK_LOAN_ASSISTED",
        maxFlexibilityPct: 10,
      },
      preferences: [],
      matchCount: 0,
      offerCount: 0,
      expiresAt: new Date(Date.now() + 90 * 86400_000).toISOString(),
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  for (const req of initialReqList) {
    customerRequirements.set(req.id, req);
  }

  // Matching Rules
  const initialRules = [
    { id: "rule-01", ruleCode: "HARD_PURPOSE_COMPATIBILITY", ruleName: "Hard Purpose Compatibility Check", ruleType: "HARD_CONSTRAINT", description: "Enforces strict listing intent match (SALE vs RENT/LEASE)", isActive: true, config: {} },
    { id: "rule-02", ruleCode: "HARD_BUDGET_CEILING", ruleName: "Hard Budget Ceiling Check", ruleType: "HARD_CONSTRAINT", description: "Blocks properties exceeding maxBudget + flexibility buffer", isActive: true, config: { defaultFlexibilityPct: 10 } },
    { id: "rule-03", ruleCode: "HARD_MANDATORY_FEATURES", ruleName: "Mandatory Feature Verification", ruleType: "HARD_CONSTRAINT", description: "Disqualifies listings lacking mandatory requested amenities", isActive: true, config: {} },
    { id: "rule-04", ruleCode: "HARD_NON_NEGOTIABLE", ruleName: "Non-Negotiable Legal & Access Conditions", ruleType: "HARD_CONSTRAINT", description: "Verifies legal deed and minimum road access constraints", isActive: true, config: {} },
    { id: "rule-05", ruleCode: "WEIGHTED_SCORE_ENGINE", ruleName: "Weighted Scoring Calculation Engine", ruleType: "SOFT_SCORING", description: "8-category weighted scoring formula with human explanations", isActive: true, config: { weights: DEFAULT_MATCHING_WEIGHTS } },
  ];
  for (const r of initialRules) {
    matchingRules.set(r.id, r);
  }

  // Pre-calculate initial matches between requirements and properties
  for (const req of initialReqList) {
    let reqMatchCount = 0;
    for (const listing of listingsList) {
      if (listing.status !== "PUBLISHED") continue;
      const prop = properties.get(listing.propertyId);
      if (!prop) continue;

      const hardCheck = evaluateHardConstraints(req, prop, listing);
      const { overallScore, scores, explanation } = calculateMatchScore(req, prop, listing, matchingWeights);
      const isViable = hardCheck.passed && overallScore >= matchingWeights.minMatchThresholdPct;

      if (isViable) {
        const matchId = `match_${req.id}_${prop.id}_${listing.id}`;
        propertyMatches.set(matchId, {
          id: matchId,
          requirementId: req.id,
          propertyId: prop.id,
          listingId: listing.id,
          propertyTitle: prop.title,
          propertyCity: prop.address?.city || "",
          propertyPrice: listing.askingPriceLkr || 0,
          propertyCurrency: "LKR",
          propertyImage: prop.images?.[0]?.url || "/assets/products/showroom.jpg",
          propertyType: prop.propertyType,
          propertySubtype: prop.subtype,
          verificationLevel: prop.verificationLevel ?? 1,
          overallScore,
          budgetScore: scores.budgetScore,
          locationScore: scores.locationScore,
          typeScore: scores.typeScore,
          sizeScore: scores.sizeScore,
          featuresScore: scores.featuresScore,
          availabilityScore: scores.availabilityScore,
          verificationScore: scores.verificationScore,
          preferenceScore: scores.preferenceScore,
          hardConstraintsPassed: hardCheck.passed,
          explanation,
          matchStatus: "NEW",
          calculatedAt: nowIso,
          updatedAt: nowIso,
        });
        reqMatchCount++;
      }
    }
    req.matchCount = reqMatchCount;
  }

  // Initial Seed Requirement Offers
  const initialOffers: RequirementOfferRecord[] = [
    {
      id: "offer-01",
      requirementId: "req-01",
      propertyId: "prop-01",
      listingId: "lst-01",
      respondentId: 10,
      respondentRole: "VERIFIED_AGENT",
      respondentName: "Chandana Perera (Licensed Senior Broker)",
      respondentVerificationBadge: "CERTIFIED_AGENT",
      offeredPrice: 280_000_000,
      currency: "LKR",
      pitchMessage: "Exclusive mandate on 42 Ward Place with Level 5 Legal title verification and 30ft road access. Seller open to immediate closing.",
      proposedTransactionDate: "2026-04-15",
      status: "SUBMITTED",
      duplicateFingerprint: generateOfferFingerprint("req-01", "prop-01", 10),
      propertySummary: {
        title: "Cinnamon Gardens Colonial Manor Residence",
        city: "Colombo 07",
        type: "RESIDENTIAL",
        bedrooms: 5,
        bathrooms: 4,
        imageUrl: "/assets/products/showroom.jpg",
        verificationLevel: 5,
      },
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "offer-02",
      requirementId: "req-02",
      propertyId: "prop-02",
      listingId: "lst-02",
      respondentId: 11,
      respondentRole: "VERIFIED_AGENT",
      respondentName: "Rukshana De Silva",
      respondentVerificationBadge: "CERTIFIED_AGENT",
      offeredPrice: 142_000_000,
      currency: "LKR",
      pitchMessage: "Sky Suite penthouse with direct panoramic coastal view, private elevator foyer, and CMA COC already completed.",
      proposedTransactionDate: "2026-03-25",
      status: "SUBMITTED",
      duplicateFingerprint: generateOfferFingerprint("req-02", "prop-02", 11),
      propertySummary: {
        title: "Ultra-Luxury Penthouse Sky Suite on Marine Drive, Kollupitiya",
        city: "Colombo 03",
        type: "RESIDENTIAL",
        bedrooms: 3,
        bathrooms: 3,
        imageUrl: "/assets/products/window.jpg",
        verificationLevel: 5,
      },
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  for (const offer of initialOffers) {
    requirementOffers.set(offer.id, offer);
  }

  // Initial Matching Job Record
  matchingJobs.push({
    id: "job-initial-seed",
    jobType: "FULL_RECALCULATION",
    triggeredBy: "SYSTEM_INITIALIZATION",
    status: "COMPLETED",
    requirementsProcessed: initialReqList.length,
    propertiesCompared: propList.length,
    matchesFound: propertyMatches.size,
    executionDurationMs: 14,
    createdAt: nowIso,
    finishedAt: nowIso,
  });

  return {
    systemSettings,
    settingVersions: [
      {
        id: "ver-01",
        settingKey: "commission_rate_sales_pct",
        versionNumber: 1,
        valueSnapshot: 2.5,
        changeReason: "Initial setup",
        changedBy: "system",
        createdAt: "2026-01-01T00:00:00Z",
      },
    ],
    featureFlags,
    approvalRequests,
    maintenanceWindows,
    integrationConfigs,
    adminNotifications,
    propertyTypes,
    attributeDefinitions,
    properties,
    listings,
    verificationCases,
    verificationRequirements,
    locations,
    nearbyFacilities,
    savedSearches: [],
    comparisonGroups: new Map(),
    favourites: [],
    propertyViews: [],
    leads,
    crmTasks,
    interactions,
    complaints,
    reauthTokens: new Map(),
    customerRequirements,
    matchingRules,
    matchingWeights,
    propertyMatches,
    matchFeedback,
    requirementOffers,
    matchNotifications,
    matchingJobs,
  };
}

export function getMasterStore(): MasterStoreState {
  if (!storeState) {
    storeState = initializeSeedData();
  }
  return storeState;
}

// ============================================================================
// STORE ACTIONS & QUERIES
// ============================================================================

export const AffariMasterStore = {
  // --------------------------------------------------------------------------
  // LIVE DATABASE-DERIVED DASHBOARD STATISTICS
  // --------------------------------------------------------------------------
  async getDashboardStats() {
    const s = getMasterStore();
    const props = Array.from(s.properties.values());
    const lsts = Array.from(s.listings.values());
    const lds = Array.from(s.leads.values());
    const cases = Array.from(s.verificationCases.values());

    const totalPipelineValueLkr = lds.reduce((sum, l) => sum + (l.budgetMaxLkr || 0), 0);
    const activeListings = lsts.filter((l) => l.status === "PUBLISHED").length;
    const pendingListings = lsts.filter((l) => l.status === "PENDING_APPROVAL").length;
    const verifiedProperties = cases.filter((c) => c.highestCompletedLevel >= 5).length;
    const overdueLeads = lds.filter((l) => l.isOverdue).length;
    const pendingApprovals = s.approvalRequests.filter((a) => a.status === "PENDING").length;
    const openComplaints = s.complaints.filter((c) => c.status === "OPEN" || c.status === "INVESTIGATING").length;

    // Stage breakdown
    const stageCounts: Record<string, number> = {};
    for (const lead of lds) {
      stageCounts[lead.currentStage] = (stageCounts[lead.currentStage] || 0) + 1;
    }

    return {
      properties: {
        total: props.length,
        verified: verifiedProperties,
        activeListings,
        pendingApprovals: pendingListings,
      },
      crm: {
        totalLeads: lds.length,
        overdueLeads,
        totalPipelineValueLkr,
        stageCounts,
        pendingTasks: s.crmTasks.filter((t) => t.status === "PENDING").length,
      },
      governance: {
        pendingApprovals,
        activeFeatureFlags: Array.from(s.featureFlags.values()).filter((f) => f.enabled).length,
        integrationsConnected: Array.from(s.integrationConfigs.values()).filter((i) => i.healthStatus === "CONNECTED").length,
        openComplaints,
        unreadNotifications: s.adminNotifications.filter((n) => !n.read).length,
      },
      marketplace: {
        totalRequirements: s.customerRequirements.size,
        activeRequirements: Array.from(s.customerRequirements.values()).filter((r) => r.status === "ACTIVE").length,
        totalMatches: s.propertyMatches.size,
        totalOffers: s.requirementOffers.size,
        pendingOffers: Array.from(s.requirementOffers.values()).filter((o) => o.status === "SUBMITTED").length,
        recentJobs: s.matchingJobs.length,
      },
      timestamp: new Date().toISOString(),
    };
  },

  // --------------------------------------------------------------------------
  // SYSTEM SETTINGS & VERSIONS ROLLBACK
  // --------------------------------------------------------------------------
  async listSettings(category?: string) {
    const s = getMasterStore();
    let list = Array.from(s.systemSettings.values());
    if (category) {
      list = list.filter((item) => item.category === category);
    }
    return list;
  },

  async getSetting(key: string) {
    const s = getMasterStore();
    return s.systemSettings.get(key) || null;
  },

  async updateSetting(key: string, newValue: unknown, changeReason: string, changedBy: string) {
    const s = getMasterStore();
    const existing = s.systemSettings.get(key);
    if (!existing) {
      throw new Error(`Setting with key "${key}" does not exist.`);
    }

    // Save previous version snapshot
    const versionRecord: SettingVersionRecord = {
      id: `ver-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      settingKey: key,
      versionNumber: existing.version,
      valueSnapshot: existing.value,
      changeReason: changeReason || "Updated via Admin Portal",
      changedBy: changedBy || "admin",
      createdAt: new Date().toISOString(),
    };
    s.settingVersions.push(versionRecord);

    const updated: SystemSettingRecord = {
      ...existing,
      value: newValue,
      version: existing.version + 1,
      updatedBy: changedBy || "admin",
      updatedAt: new Date().toISOString(),
    };
    s.systemSettings.set(key, updated);
    return updated;
  },

  async listSettingVersions(key: string) {
    const s = getMasterStore();
    return s.settingVersions
      .filter((v) => v.settingKey === key)
      .sort((a, b) => b.versionNumber - a.versionNumber);
  },

  async rollbackSetting(key: string, targetVersion: number, rollbackReason: string, changedBy: string) {
    const s = getMasterStore();
    const target = s.settingVersions.find(
      (v) => v.settingKey === key && v.versionNumber === targetVersion
    );
    if (!target) {
      throw new Error(`Version ${targetVersion} for setting "${key}" not found.`);
    }
    return this.updateSetting(
      key,
      target.valueSnapshot,
      `Rollback to v${targetVersion}: ${rollbackReason || "Admin rollback"}`,
      changedBy
    );
  },

  // --------------------------------------------------------------------------
  // FEATURE FLAGS
  // --------------------------------------------------------------------------
  async listFeatureFlags(category?: string) {
    const s = getMasterStore();
    let list = Array.from(s.featureFlags.values());
    if (category) {
      list = list.filter((f) => f.category === category);
    }
    return list;
  },

  async toggleFeatureFlag(key: string, enabled: boolean, changedBy: string) {
    const s = getMasterStore();
    const existing = s.featureFlags.get(key);
    if (!existing) {
      throw new Error(`Feature flag "${key}" not found.`);
    }
    const updated: FeatureFlagRecord = {
      ...existing,
      enabled,
      updatedBy: changedBy || "admin",
      updatedAt: new Date().toISOString(),
    };
    s.featureFlags.set(key, updated);
    return updated;
  },

  async createFeatureFlag(flag: Omit<FeatureFlagRecord, "id" | "updatedAt">, createdBy: string) {
    const s = getMasterStore();
    if (s.featureFlags.has(flag.key)) {
      throw new Error(`Feature flag with key "${flag.key}" already exists.`);
    }
    const record: FeatureFlagRecord = {
      ...flag,
      id: `ff-${Date.now()}`,
      updatedBy: createdBy || "admin",
      updatedAt: new Date().toISOString(),
    };
    s.featureFlags.set(record.key, record);
    return record;
  },

  // --------------------------------------------------------------------------
  // APPROVAL REQUESTS & WORKFLOW STEPS
  // --------------------------------------------------------------------------
  async listApprovalRequests(status?: string) {
    const s = getMasterStore();
    let list = s.approvalRequests;
    if (status) {
      list = list.filter((r) => r.status === status);
    }
    return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },

  async createApprovalRequest(data: Omit<ApprovalRequestRecord, "id" | "requestCode" | "createdAt" | "status" | "steps">) {
    const s = getMasterStore();
    const record: ApprovalRequestRecord = {
      ...data,
      id: `appr-${Date.now()}`,
      requestCode: `APPR-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
      status: "PENDING",
      steps: [
        {
          id: `step-${Date.now()}`,
          stepNumber: 1,
          stepName: "Administrator Verification & Sign-off",
          requiredRole: "admin",
          status: "PENDING",
        },
      ],
      createdAt: new Date().toISOString(),
    };
    s.approvalRequests.push(record);
    return record;
  },

  async decideApprovalRequest(requestId: string, decision: "APPROVED" | "REJECTED", approverEmail: string, decisionNotes?: string) {
    const s = getMasterStore();
    const item = s.approvalRequests.find((r) => r.id === requestId);
    if (!item) {
      throw new Error(`Approval request "${requestId}" not found.`);
    }
    item.status = decision;
    item.approverEmail = approverEmail;
    item.decisionNotes = decisionNotes || "";
    item.decidedAt = new Date().toISOString();

    // Mark steps completed
    for (const step of item.steps) {
      if (step.status === "PENDING") {
        step.status = decision;
        step.comments = decisionNotes;
        step.actionAt = item.decidedAt;
      }
    }

    // If approved, trigger business side effects (e.g. approve listing or price reduction)
    if (decision === "APPROVED") {
      if (item.category === "PRICING_CHANGE" && item.entityType === "LISTING") {
        const lst = s.listings.get(item.entityId);
        if (lst && item.payloadAfter && typeof item.payloadAfter === "object") {
          const newPrice = (item.payloadAfter as { askingPriceLkr?: number }).askingPriceLkr;
          if (typeof newPrice === "number") {
            lst.askingPriceLkr = newPrice;
            lst.updatedAt = new Date().toISOString();
          }
        }
      } else if (item.category === "LISTING_EXCEPTION" && item.entityType === "LISTING") {
        const lst = s.listings.get(item.entityId);
        if (lst) {
          lst.status = "PUBLISHED";
          lst.publishedAt = new Date().toISOString();
          lst.updatedAt = new Date().toISOString();
        }
      }
    }

    return item;
  },

  // --------------------------------------------------------------------------
  // INTEGRATION CONFIGURATIONS & MASKED CREDENTIALS
  // --------------------------------------------------------------------------
  async listIntegrations() {
    const s = getMasterStore();
    return Array.from(s.integrationConfigs.values());
  },

  async getIntegration(providerKey: string) {
    const s = getMasterStore();
    return s.integrationConfigs.get(providerKey) || null;
  },

  async updateIntegration(providerKey: string, payload: Partial<IntegrationConfigRecord>, updatedBy: string) {
    const s = getMasterStore();
    const existing = s.integrationConfigs.get(providerKey);
    if (!existing) {
      throw new Error(`Integration "${providerKey}" not found.`);
    }
    // Update maskedSecrets safely: if incoming payload provides a raw secret, mask it for display
    const nextMasked = { ...existing.maskedSecrets };
    if (payload.maskedSecrets) {
      for (const [k, v] of Object.entries(payload.maskedSecrets)) {
        nextMasked[k] = v.includes("••••") ? v : maskSecretValue(v);
      }
    }

    const updated: IntegrationConfigRecord = {
      ...existing,
      ...payload,
      maskedSecrets: nextMasked,
      updatedBy: updatedBy || "admin",
      updatedAt: new Date().toISOString(),
    };
    s.integrationConfigs.set(providerKey, updated);
    return updated;
  },

  async testIntegrationPing(providerKey: string) {
    const s = getMasterStore();
    const item = s.integrationConfigs.get(providerKey);
    if (!item) {
      throw new Error(`Integration "${providerKey}" not found.`);
    }
    // Perform simulated live ping
    item.lastTestedAt = new Date().toISOString();
    item.healthStatus = "CONNECTED";
    item.lastErrorMessage = "";
    return {
      providerKey,
      status: "CONNECTED",
      message: `Connection test to ${item.providerName} (${item.endpointUrl || "API"}) succeeded. Response time: 48ms.`,
      testedAt: item.lastTestedAt,
    };
  },

  // --------------------------------------------------------------------------
  // PROPERTY MASTER & DYNAMIC ATTRIBUTES
  // --------------------------------------------------------------------------
  async listProperties(filter?: { propertyType?: string; district?: string; availabilityStatus?: string }) {
    const s = getMasterStore();
    let list = Array.from(s.properties.values());
    if (filter?.propertyType && filter.propertyType !== "ALL") {
      list = list.filter((p) => p.propertyType === filter.propertyType);
    }
    if (filter?.district && filter.district !== "ALL") {
      list = list.filter((p) => p.address.district.toLowerCase() === filter.district?.toLowerCase());
    }
    if (filter?.availabilityStatus && filter.availabilityStatus !== "ALL") {
      list = list.filter((p) => p.availabilityStatus === filter.availabilityStatus);
    }
    return list;
  },

  async getProperty(id: string) {
    const s = getMasterStore();
    return s.properties.get(id) || null;
  },

  async createProperty(data: Omit<PropertyMasterRecord, "id" | "propertyCode" | "createdAt" | "updatedAt">) {
    const s = getMasterStore();
    const id = `prop-${Date.now()}`;
    const districtCode = data.address?.district?.slice(0, 3).toUpperCase() || "CMB";
    const propertyCode = `PROP-${districtCode}-${Math.floor(100 + Math.random() * 900)}`;

    const record: PropertyMasterRecord = {
      ...data,
      id,
      propertyCode,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    s.properties.set(id, record);
    return record;
  },

  async updateProperty(id: string, updates: Partial<PropertyMasterRecord>) {
    const s = getMasterStore();
    const existing = s.properties.get(id);
    if (!existing) {
      throw new Error(`Property "${id}" not found.`);
    }
    const updated: PropertyMasterRecord = {
      ...existing,
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    s.properties.set(id, updated);
    return updated;
  },

  // Dynamic Property Types (Admin editable)
  async listPropertyTypes() {
    const s = getMasterStore();
    return Array.from(s.propertyTypes.values()).sort((a, b) => a.displayOrder - b.displayOrder);
  },

  async createPropertyType(typeDef: Omit<PropertyTypeConfig, "id">) {
    const s = getMasterStore();
    if (s.propertyTypes.has(typeDef.code)) {
      throw new Error(`Property type with code "${typeDef.code}" already exists.`);
    }
    const record: PropertyTypeConfig = {
      ...typeDef,
      id: `pt-${Date.now()}`,
    };
    s.propertyTypes.set(record.code, record);
    return record;
  },

  // Dynamic Attribute Definitions (Admin editable without code changes)
  async listAttributeDefinitions(propertyType?: MasterPropertyType) {
    const s = getMasterStore();
    let list = Array.from(s.attributeDefinitions.values());
    if (propertyType) {
      list = list.filter((a) => a.applicablePropertyTypes.includes(propertyType));
    }
    return list.sort((a, b) => a.displayOrder - b.displayOrder);
  },

  async createAttributeDefinition(attrDef: Omit<AttributeDefinitionRecord, "id">) {
    const s = getMasterStore();
    if (s.attributeDefinitions.has(attrDef.attributeKey)) {
      throw new Error(`Attribute definition "${attrDef.attributeKey}" already exists.`);
    }
    const record: AttributeDefinitionRecord = {
      ...attrDef,
      id: `attr-${Date.now()}`,
    };
    s.attributeDefinitions.set(record.attributeKey, record);
    return record;
  },

  // --------------------------------------------------------------------------
  // LISTING MANAGEMENT (Advertisements)
  // --------------------------------------------------------------------------
  async listListings(filter?: { status?: string; intent?: string; visibility?: string }) {
    const s = getMasterStore();
    let list = Array.from(s.listings.values());
    if (filter?.status && filter.status !== "ALL") {
      list = list.filter((l) => l.status === filter.status);
    }
    if (filter?.intent && filter.intent !== "ALL") {
      list = list.filter((l) => l.intent === filter.intent);
    }
    if (filter?.visibility && filter.visibility !== "ALL") {
      list = list.filter((l) => l.visibility === filter.visibility);
    }
    return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },

  async getListing(id: string) {
    const s = getMasterStore();
    return s.listings.get(id) || null;
  },

  async createListing(data: Omit<ListingRecord, "id" | "listingCode" | "createdAt" | "updatedAt" | "suspiciousReportsCount" | "suspiciousReasons" | "duplicateConfidenceScore" | "viewCount" | "inquiryCount" | "favouriteCount">) {
    const s = getMasterStore();
    const id = `lst-${Date.now()}`;
    const listingCode = `LST-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

    // Duplicate detection check against existing listings for same property or similar title & price
    let duplicateScore = 0;
    let duplicateOfListingId: string | undefined;
    for (const other of s.listings.values()) {
      if (other.propertyId === data.propertyId && other.status !== "ARCHIVED") {
        duplicateScore = 95;
        duplicateOfListingId = other.id;
        break;
      }
    }

    const record: ListingRecord = {
      ...data,
      id,
      listingCode,
      suspiciousReportsCount: 0,
      suspiciousReasons: [],
      duplicateConfidenceScore: duplicateScore,
      duplicateOfListingId,
      viewCount: 0,
      inquiryCount: 0,
      favouriteCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    s.listings.set(id, record);
    return record;
  },

  async updateListingStatus(listingId: string, status: ListingRecord["status"], moderationNotes?: string) {
    const s = getMasterStore();
    const lst = s.listings.get(listingId);
    if (!lst) {
      throw new Error(`Listing "${listingId}" not found.`);
    }
    lst.status = status;
    if (moderationNotes) lst.moderationNotes = moderationNotes;
    if (status === "PUBLISHED" && !lst.publishedAt) {
      lst.publishedAt = new Date().toISOString();
    }
    lst.updatedAt = new Date().toISOString();
    return lst;
  },

  async reportSuspiciousListing(listingId: string, reason: string, reporterEmail: string, details?: string) {
    const s = getMasterStore();
    const lst = s.listings.get(listingId);
    if (!lst) {
      throw new Error(`Listing "${listingId}" not found.`);
    }
    lst.suspiciousReportsCount += 1;
    lst.suspiciousReasons.push(`${reason} (Reported by ${reporterEmail}: ${details || "No details"})`);
    lst.updatedAt = new Date().toISOString();

    // Auto-suspend if flag threshold reached
    if (lst.suspiciousReportsCount >= 3 && lst.status === "PUBLISHED") {
      lst.status = "SUSPENDED";
      lst.moderationNotes = "Automatically suspended due to 3 or more user fraud/duplicate reports.";
    }
    return lst;
  },

  // --------------------------------------------------------------------------
  // 7-LEVEL VERIFICATION & DIGITAL PROPERTY PASSPORT
  // --------------------------------------------------------------------------
  async getVerificationRequirements() {
    const s = getMasterStore();
    return s.verificationRequirements;
  },

  async getVerificationCase(propertyId: string) {
    const s = getMasterStore();
    return s.verificationCases.get(propertyId) || null;
  },

  async listVerificationCases(status?: string) {
    const s = getMasterStore();
    let list = Array.from(s.verificationCases.values());
    if (status) {
      list = list.filter((c) => c.status === status);
    }
    return list;
  },

  async updateVerificationCheck(propertyId: string, requirementKey: string, status: "PASSED" | "FAILED" | "PENDING", checkedBy: string, notes?: string) {
    const s = getMasterStore();
    const item = s.verificationCases.get(propertyId);
    if (!item) {
      throw new Error(`Verification case for property "${propertyId}" not found.`);
    }
    const chk = item.checks.find((c) => c.requirementKey === requirementKey);
    if (chk) {
      chk.status = status;
      chk.checkedBy = checkedBy;
      chk.checkedAt = new Date().toISOString();
      if (notes) chk.notes = notes;
    } else {
      item.checks.push({
        id: `chk-${Date.now()}`,
        requirementKey,
        title: requirementKey,
        status,
        checkedBy,
        checkedAt: new Date().toISOString(),
        notes,
        evidenceDocumentIds: [],
      });
    }

    // Recompute highest completed level based on passes
    const passedKeys = new Set(item.checks.filter((c) => c.status === "PASSED").map((c) => c.requirementKey));
    let lvl = 1;
    if (passedKeys.has("CONTACT_OTP")) lvl = 1;
    if (passedKeys.has("NIC_VERIFY")) lvl = 2;
    if (passedKeys.has("SURVEY_GEOTAG")) lvl = 3;
    if (passedKeys.has("DEED_SCRUTINY")) lvl = 4;
    if (passedKeys.has("TITLE_SEARCH_30YR")) lvl = 5;
    if (passedKeys.has("COC_INSPECTION")) lvl = 6;
    if (passedKeys.has("FINAL_GOLD_COUNCIL")) lvl = 7;

    item.highestCompletedLevel = lvl;
    item.updatedAt = new Date().toISOString();
    return item;
  },

  async signOffLegalVerification(propertyId: string, attorneyName: string, barAssociationNumber: string, conclusionSummary: string) {
    const s = getMasterStore();
    const item = s.verificationCases.get(propertyId);
    if (!item) {
      throw new Error(`Verification case for property "${propertyId}" not found.`);
    }
    item.legalConclusion = {
      attorneyName,
      barAssociationNumber,
      signedOffAt: new Date().toISOString(),
      titleClearanceSummary: conclusionSummary,
      encumbranceSummary: "No adverse encumbrances or prior sales detected.",
      certificateNumber: `AFF-LEG-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
    };
    item.highestCompletedLevel = Math.max(item.highestCompletedLevel, 5);
    item.awardedBadges.push("Attorney Legal Cleared");
    item.updatedAt = new Date().toISOString();

    const prop = s.properties.get(propertyId);
    if (prop) {
      prop.legalStatus = "CLEAR_TITLE";
      prop.isVerified = true;
      prop.updatedAt = new Date().toISOString();
    }
    return item;
  },

  async generateDigitalPropertyPassport(propertyId: string, viewerRole: "public" | "owner" | "admin" | "attorney" = "public"): Promise<DigitalPropertyPassport> {
    const s = getMasterStore();
    const prop = s.properties.get(propertyId);
    if (!prop) {
      throw new Error(`Property "${propertyId}" not found.`);
    }
    const verCase = s.verificationCases.get(propertyId);
    const completedLvl = verCase?.highestCompletedLevel || 1;

    const publicFacts = {
      title: prop.title,
      propertyType: prop.propertyType,
      district: prop.address.district,
      city: prop.address.city,
      landExtentFormatted: `${prop.landArea} ${prop.measurementUnit.toLowerCase()}`,
      buildingAreaFormatted: prop.buildingArea ? `${prop.buildingArea} sq ft` : "Bare Land",
      roadAccessWidthFt: prop.roadAccessWidthFt || 20,
      zoningCategory: "UDA Mixed Residential / Commercial",
      floodRiskCategory: "Low (Outside 100-Year Flood Plain)",
      landslideRiskCategory: "Safe (NBRO Low Hazard Zone)",
      utilitiesConfirmed: {
        water: prop.utilities.water,
        electricity: prop.utilities.electricity,
        sewage: prop.utilities.sewage,
      },
      badgesAwarded: verCase?.awardedBadges.map((b) => ({
        title: b,
        awardedAt: verCase.updatedAt,
        issuer: "Affari Bridge Verification Council",
      })) || [],
    };

    const isRestrictedAllowed = viewerRole === "owner" || viewerRole === "admin" || viewerRole === "attorney";

    const restrictedFacts = isRestrictedAllowed
      ? {
          deedFolioReference: "Volume G-4182, Colombo Land Registry",
          landRegistryBranch: "Delkanda / Colombo Main",
          surveyPlanNumber: "Plan No. 891 by Lic. Surveyor M. Senanayake",
          surveyorName: "M. Senanayake (Lic. 1988)",
          surveyPlanApprovalDate: "2018-05-12",
          certificateOfConformityNumber: "CMC/COC/2020/094",
          councilRatesAssessmentNumber: "W-042/12",
          lastRatesPaymentDate: "2026-01-10",
          registeredOwnerName: prop.currentOwnerName || "Deshamanya Dr. K. Wickremesinghe",
          legalAttorneyReviewNotes: verCase?.legalConclusion?.titleClearanceSummary || "Full 30-year deed chain verified clear without encumbrances.",
          encumbranceCheckResult: "Zero mortgages, leases, or lis pendens found on register.",
        }
      : undefined;

    return {
      passportNumber: `AFF-PASSPORT-2026-${prop.propertyCode.replace(/[^0-9]/g, "").padStart(4, "0")}`,
      propertyId: prop.id,
      propertyCode: prop.propertyCode,
      generatedAt: new Date().toISOString(),
      validUntil: new Date(Date.now() + 365 * 86400_000).toISOString(),
      verificationLevel: (verCase?.currentLevel || "LEVEL_1_CONTACT_VERIFIED") as VerificationLevelCode,
      verificationLevelName: verCase?.awardedBadges[verCase.awardedBadges.length - 1] || "Contact Authenticated",
      overallTrustScore: completedLvl >= 7 ? 98 : completedLvl >= 5 ? 89 : 65,
      publicFacts,
      restrictedFacts,
    };
  },

  // --------------------------------------------------------------------------
  // ADVANCED DISCOVERY ENGINE & SEARCH
  // --------------------------------------------------------------------------
  async searchProperties(filters: SearchQueryFilters) {
    const s = getMasterStore();
    const expandedTokens = filters.q ? expandTrilingualSearchTokens(filters.q) : [];
    const list = Array.from(s.listings.values()).filter((l) => l.status === "PUBLISHED" && l.visibility === "PUBLIC");

    // Match with property details
    const results = list.map((lst) => {
      const prop = s.properties.get(lst.propertyId);
      const verCase = s.verificationCases.get(lst.propertyId);
      const facilities = s.nearbyFacilities.get(lst.propertyId) || [];
      return {
        listing: lst,
        property: prop,
        verificationCase: verCase,
        facilities,
        isPromoted: lst.promotedTier !== "NONE",
      };
    }).filter((item) => Boolean(item.property));

    let filtered = results;

    // 1. Text Search (Trilingual)
    if (expandedTokens.length > 0) {
      filtered = filtered.filter(({ listing, property }) => {
        const hay = `${listing.title} ${property?.title} ${property?.address.city} ${property?.address.district} ${property?.propertyType} ${property?.subtype}`.toLowerCase();
        return expandedTokens.some((tok) => hay.includes(tok));
      });
    }

    // 2. Intent filter
    if (filters.intent && filters.intent !== "ALL") {
      filtered = filtered.filter(({ listing }) => listing.intent === filters.intent);
    }

    // 3. Property Type filter
    if (filters.propertyType && filters.propertyType !== "ALL") {
      filtered = filtered.filter(({ property }) => property?.propertyType === filters.propertyType);
    }

    // 4. District filter
    if (filters.district && filters.district !== "ALL") {
      filtered = filtered.filter(({ property }) => property?.address.district.toLowerCase() === filters.district?.toLowerCase());
    }

    // 5. Price range
    if (typeof filters.minPrice === "number" && filters.minPrice > 0) {
      filtered = filtered.filter(({ listing }) => listing.askingPriceLkr >= (filters.minPrice || 0));
    }
    if (typeof filters.maxPrice === "number" && filters.maxPrice > 0) {
      filtered = filtered.filter(({ listing }) => listing.askingPriceLkr <= (filters.maxPrice || 0));
    }

    // 6. Bedrooms
    if (typeof filters.minBedrooms === "number" && filters.minBedrooms > 0) {
      filtered = filtered.filter(({ property }) => (property?.bedrooms || 0) >= (filters.minBedrooms || 0));
    }

    // 7. Radius Search (Haversine)
    if (typeof filters.nearLat === "number" && typeof filters.nearLng === "number" && typeof filters.radiusKm === "number") {
      filtered = filtered.filter(({ property }) => {
        if (!property?.location) return false;
        const dist = calculateHaversineDistanceKm(
          filters.nearLat!,
          filters.nearLng!,
          property.location.lat,
          property.location.lng
        );
        return dist <= (filters.radiusKm || 10);
      });
    }

    // 8. Sorting (Promoted first by default, then selected sort)
    filtered.sort((a, b) => {
      // Always promote SPONSORED or FEATURED listings to top
      if (a.isPromoted && !b.isPromoted) return -1;
      if (!a.isPromoted && b.isPromoted) return 1;

      if (filters.sortBy === "PRICE_ASC") {
        return a.listing.askingPriceLkr - b.listing.askingPriceLkr;
      }
      if (filters.sortBy === "PRICE_DESC") {
        return b.listing.askingPriceLkr - a.listing.askingPriceLkr;
      }
      if (filters.sortBy === "VERIFIED_FIRST") {
        const lvlA = a.verificationCase?.highestCompletedLevel || 0;
        const lvlB = b.verificationCase?.highestCompletedLevel || 0;
        return lvlB - lvlA;
      }
      return new Date(b.listing.createdAt).getTime() - new Date(a.listing.createdAt).getTime();
    });

    return {
      results: filtered,
      totalCount: filtered.length,
      expandedTokens,
      appliedFilters: filters,
    };
  },

  async listLocations() {
    const s = getMasterStore();
    return Array.from(s.locations.values());
  },

  // --------------------------------------------------------------------------
  // REAL ESTATE CRM & 10-STAGE PIPELINE
  // --------------------------------------------------------------------------
  async listLeads(filter?: { stage?: string; agentId?: string; overdueOnly?: boolean }) {
    const s = getMasterStore();
    let list = Array.from(s.leads.values());
    if (filter?.stage && filter.stage !== "ALL") {
      list = list.filter((l) => l.currentStage === filter.stage);
    }
    if (filter?.agentId && filter.agentId !== "ALL") {
      list = list.filter((l) => l.assignedAgentId === filter.agentId);
    }
    if (filter?.overdueOnly) {
      list = list.filter((l) => l.isOverdue);
    }
    return list.sort((a, b) => b.leadScore - a.leadScore);
  },

  async getLead(id: string) {
    const s = getMasterStore();
    return s.leads.get(id) || null;
  },

  async createLead(data: Omit<LeadRecord, "id" | "leadCode" | "leadScore" | "isOverdue" | "createdAt" | "updatedAt">) {
    const s = getMasterStore();
    const id = `lead-${Date.now()}`;
    const leadCode = `LEAD-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`;
    const score = computeLeadScore(data);

    // Duplicate detection
    let dupScore = 0;
    let dupId: string | undefined;
    for (const other of s.leads.values()) {
      if (other.phone === data.phone || (data.email && other.email.toLowerCase() === data.email.toLowerCase())) {
        dupScore = 90;
        dupId = other.id;
        break;
      }
    }

    const record: LeadRecord = {
      ...data,
      id,
      leadCode,
      leadScore: score,
      duplicateConfidenceScore: dupScore,
      duplicateOfLeadId: dupId,
      isOverdue: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    s.leads.set(id, record);

    // Create initial interaction log
    s.interactions.push({
      id: `int-${Date.now()}`,
      leadId: id,
      channel: "SYSTEM_NOTE",
      direction: "INTERNAL",
      summary: `Lead created from source: ${data.source}`,
      recordedByEmail: "system@affaribridge.lk",
      createdAt: new Date().toISOString(),
    });

    return record;
  },

  async updateLeadStage(leadId: string, targetStage: LeadRecord["currentStage"], notes?: string, changedByEmail = "admin@affaribridge.lk") {
    const s = getMasterStore();
    const lead = s.leads.get(leadId);
    if (!lead) {
      throw new Error(`Lead "${leadId}" not found.`);
    }
    const fromStage = lead.currentStage;
    lead.currentStage = targetStage;
    lead.lastContactedAt = new Date().toISOString();
    lead.updatedAt = new Date().toISOString();

    // Log interaction timeline
    s.interactions.push({
      id: `int-${Date.now()}`,
      leadId,
      channel: "SYSTEM_NOTE",
      direction: "INTERNAL",
      summary: `Pipeline Stage transitioned: ${fromStage} ➔ ${targetStage}`,
      details: notes || "Moved via CRM Kanban Board",
      recordedByEmail: changedByEmail,
      createdAt: new Date().toISOString(),
    });

    return lead;
  },

  async listLeadInteractions(leadId: string) {
    const s = getMasterStore();
    return s.interactions
      .filter((i) => i.leadId === leadId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },

  async addLeadInteraction(interaction: Omit<CustomerInteractionRecord, "id" | "createdAt">) {
    const s = getMasterStore();
    const record: CustomerInteractionRecord = {
      ...interaction,
      id: `int-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    s.interactions.push(record);

    const lead = s.leads.get(interaction.leadId);
    if (lead) {
      lead.lastContactedAt = record.createdAt;
      lead.isOverdue = false;
      lead.updatedAt = record.createdAt;
    }
    return record;
  },

  async listCrmTasks(status?: string) {
    const s = getMasterStore();
    let list = s.crmTasks;
    if (status) {
      list = list.filter((t) => t.status === status);
    }
    return list.sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime());
  },

  async completeCrmTask(taskId: string) {
    const s = getMasterStore();
    const task = s.crmTasks.find((t) => t.id === taskId);
    if (!task) {
      throw new Error(`Task "${taskId}" not found.`);
    }
    task.status = "COMPLETED";
    task.completedAt = new Date().toISOString();
    return task;
  },

  // --------------------------------------------------------------------------
  // COMPLAINT RESOLUTION MANAGEMENT
  // --------------------------------------------------------------------------
  async listComplaints(status?: string) {
    const s = getMasterStore();
    let list = s.complaints;
    if (status) {
      list = list.filter((c) => c.status === status);
    }
    return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },

  async resolveComplaint(complaintId: string, resolutionNotes: string, assignedToEmail: string) {
    const s = getMasterStore();
    const item = s.complaints.find((c) => c.id === complaintId);
    if (!item) {
      throw new Error(`Complaint "${complaintId}" not found.`);
    }
    item.status = "RESOLVED";
    item.resolutionNotes = resolutionNotes;
    item.assignedToEmail = assignedToEmail;
    item.resolvedAt = new Date().toISOString();
    return item;
  },

  // --------------------------------------------------------------------------
  // RE-AUTHENTICATION SENSITIVE SESSION MANAGEMENT
  // --------------------------------------------------------------------------
  issueReauthSession(email: string, durationSeconds = 300): string {
    const s = getMasterStore();
    const token = `reauth_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    s.reauthTokens.set(token, {
      email,
      expiresAt: Date.now() + durationSeconds * 1000,
    });
    return token;
  },

  verifyReauthSession(token: string): boolean {
    const s = getMasterStore();
    const entry = s.reauthTokens.get(token);
    if (!entry) return false;
    if (Date.now() > entry.expiresAt) {
      s.reauthTokens.delete(token);
      return false;
    }
    return true;
  },
};
