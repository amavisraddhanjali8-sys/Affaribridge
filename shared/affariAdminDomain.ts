/**
 * Comprehensive Domain Models, Types, and Helper Utilities
 * for AFFARI BRIDGE Centralized Administration Portal, Property Master,
 * 7-Level Verification & Digital Passport, Discovery Engine, and CRM.
 */

// ============================================================================
// 1. ADMIN MODULES (All 29 modules)
// ============================================================================
export const ADMIN_MODULES = [
  { id: "users", name: "User Management", group: "Governance", icon: "FiUsers" },
  { id: "roles", name: "Roles & Permissions", group: "Governance", icon: "FiShield" },
  { id: "properties", name: "Property Master", group: "Property", icon: "FiHome" },
  { id: "listings", name: "Listing Approvals", group: "Property", icon: "FiCheckSquare" },
  { id: "inquiries", name: "Customer Inquiries", group: "CRM", icon: "FiHelpCircle" },
  { id: "crm", name: "CRM & Sales Pipeline", group: "CRM", icon: "FiTrello" },
  { id: "agents", name: "Agent Management", group: "Operations", icon: "FiUserCheck" },
  { id: "partners", name: "Partner Management", group: "Operations", icon: "FiBriefcase" },
  { id: "legal", name: "Legal Services", group: "Services", icon: "FiFileText" },
  { id: "financial", name: "Financial Services", group: "Services", icon: "FiDollarSign" },
  { id: "rental", name: "Rental Management", group: "Property", icon: "FiKey" },
  { id: "payments", name: "Payments & Refunds", group: "Finance", icon: "FiCreditCard" },
  { id: "commissions", name: "Commission Rules", group: "Finance", icon: "FiPercent" },
  { id: "subscriptions", name: "Subscription Plans", group: "Finance", icon: "FiAward" },
  { id: "cms", name: "Website Content", group: "Content", icon: "FiLayout" },
  { id: "email_templates", name: "Email Templates", group: "Communication", icon: "FiMail" },
  { id: "sms_templates", name: "SMS Templates", group: "Communication", icon: "FiMessageSquare" },
  { id: "whatsapp_templates", name: "WhatsApp Templates", group: "Communication", icon: "FiSmartphone" },
  { id: "chatbot", name: "AI Chatbot Config", group: "Automation", icon: "FiCpu" },
  { id: "workflows", name: "Automation Workflows", group: "Automation", icon: "FiGitBranch" },
  { id: "notifications", name: "Notification Rules", group: "Communication", icon: "FiBell" },
  { id: "pricing", name: "Pricing Rules", group: "Finance", icon: "FiTag" },
  { id: "policies", name: "Business Policies", group: "Governance", icon: "FiBookOpen" },
  { id: "feature_flags", name: "Feature Flags", group: "System", icon: "FiToggleRight" },
  { id: "integrations", name: "Integration Manager", group: "System", icon: "FiSliders" },
  { id: "reports", name: "Reports & Analytics", group: "Analytics", icon: "FiBarChart2" },
  { id: "audit_logs", name: "Audit Trail", group: "Governance", icon: "FiActivity" },
  { id: "complaints", name: "Complaint Resolution", group: "CRM", icon: "FiAlertTriangle" },
  { id: "security", name: "Security Monitoring", group: "Governance", icon: "FiLock" },
] as const;

export type AdminModuleId = (typeof ADMIN_MODULES)[number]["id"];

// ============================================================================
// 2. SYSTEM SETTINGS & ROLLBACK
// ============================================================================
export interface SystemSettingRecord {
  id: string;
  settingKey: string;
  category: "GENERAL" | "SECURITY" | "PRICING" | "NOTIFICATION" | "WORKFLOW" | "COMPLIANCE" | "MAPS";
  label: string;
  description: string;
  dataType: "STRING" | "NUMBER" | "BOOLEAN" | "JSON";
  value: unknown;
  isSensitive: boolean;
  isEncrypted: boolean;
  version: number;
  requiresReauth: boolean;
  requiresApproval: boolean;
  updatedBy: string;
  updatedAt: string;
}

export interface SettingVersionRecord {
  id: string;
  settingKey: string;
  versionNumber: number;
  valueSnapshot: unknown;
  changeReason: string;
  changedBy: string;
  createdAt: string;
}

export interface ConfigurationChangeRecord {
  id: string;
  changeKey: string;
  entityType: "SETTING" | "FEATURE_FLAG" | "INTEGRATION" | "POLICY" | "PRICING";
  entityId: string;
  beforeValue: unknown;
  afterValue: unknown;
  reason: string;
  requestedBy: string;
  approvedBy?: string;
  status: "APPLIED" | "ROLLED_BACK" | "PENDING_APPROVAL";
  createdAt: string;
}

// ============================================================================
// 3. FEATURE FLAGS
// ============================================================================
export interface FeatureFlagRecord {
  id: string;
  key: string;
  name: string;
  description: string;
  category: "SERVICE" | "PAGE" | "ACCOUNT_TYPE" | "CHANNEL" | "FEATURE";
  enabled: boolean;
  scope: "ALL" | "ADMIN_ONLY" | "STAFF_ONLY" | "BETA_USERS";
  rolloutPercentage: number; // 0 to 100
  tags: string[];
  updatedBy: string;
  updatedAt: string;
}

export interface MaintenanceWindowRecord {
  id: string;
  title: string;
  description: string;
  startTime: string;
  endTime: string;
  status: "SCHEDULED" | "ACTIVE" | "COMPLETED" | "CANCELLED";
  affectedServices: string[];
  bypassSecretMasked: string;
  createdAt: string;
}

export interface ApprovalRequestRecord {
  id: string;
  requestCode: string;
  title: string;
  category: "PRICING_CHANGE" | "FEATURE_TOGGLE" | "LISTING_EXCEPTION" | "VERIFICATION_SIGN_OFF" | "REFUND" | "CONFIG";
  entityType: string;
  entityId: string;
  payloadBefore: unknown;
  payloadAfter: unknown;
  status: "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";
  requesterUserId: number | null;
  requesterEmail: string;
  approverEmail?: string;
  decisionNotes?: string;
  steps: ApprovalStepRecord[];
  createdAt: string;
  decidedAt?: string;
}

export interface ApprovalStepRecord {
  id: string;
  stepNumber: number;
  stepName: string;
  requiredRole: "admin" | "staff" | "legal_officer" | "finance_head";
  assignedUserEmail?: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  comments?: string;
  actionAt?: string;
}

// ============================================================================
// 4. INTEGRATION MANAGEMENT & ENCRYPTED CREDENTIALS
// ============================================================================
export interface IntegrationConfigRecord {
  id: string;
  providerKey: string;
  providerName: string;
  category: "PAYMENT" | "SMS" | "WHATSAPP" | "EMAIL" | "MAPS" | "LAND_REGISTRY" | "CREDIT_BUREAU" | "AI_ASSISTANT";
  enabled: boolean;
  isLiveMode: boolean;
  endpointUrl: string;
  maskedSecrets: Record<string, string>; // e.g. { apiKey: "sk_live_••••••51A", webhookSecret: "whsec_••••" }
  healthStatus: "CONNECTED" | "DEGRADED" | "ERROR" | "NOT_CONFIGURED";
  lastTestedAt?: string;
  lastErrorMessage?: string;
  supportedActions: string[];
  configJson: Record<string, unknown>;
  updatedBy: string;
  updatedAt: string;
}

// ============================================================================
// 5. PROPERTY MASTER & DYNAMIC ATTRIBUTES
// ============================================================================
export type MasterPropertyType =
  | "RESIDENTIAL"
  | "COMMERCIAL"
  | "INDUSTRIAL"
  | "AGRICULTURAL"
  | "HOSPITALITY"
  | "WAREHOUSE"
  | "OFFICE"
  | "RETAIL"
  | "APARTMENT"
  | "CONDOMINIUM"
  | "DEVELOPMENT";

export type MeasurementUnit = "PERCHES" | "ACRES" | "SQ_FT" | "SQ_METERS" | "HECTARES";

export interface PropertyTypeConfig {
  id: string;
  code: MasterPropertyType;
  displayName: string;
  subtypes: string[];
  defaultMeasurementUnit: MeasurementUnit;
  allowedUnits: MeasurementUnit[];
  supportsBedrooms: boolean;
  supportsBathrooms: boolean;
  supportsFloors: boolean;
  isActive: boolean;
  displayOrder: number;
}

export interface AttributeDefinitionRecord {
  id: string;
  attributeKey: string;
  label: string;
  category: "DIMENSIONS" | "STRUCTURAL" | "UTILITIES" | "LEGAL" | "FINANCIAL" | "AMENITIES" | "ACCESSIBILITY";
  dataType: "TEXT" | "NUMBER" | "BOOLEAN" | "SELECT" | "MULTI_SELECT" | "DATE";
  applicablePropertyTypes: MasterPropertyType[];
  unit?: string;
  options?: string[];
  isRequired: boolean;
  isFilterable: boolean;
  isSearchable: boolean;
  displayOrder: number;
  defaultValue?: unknown;
}

export interface PropertyMasterRecord {
  id: string;
  propertyCode: string; // e.g. PROP-CMB-0421
  title: string;
  propertyType: MasterPropertyType;
  subtype: string;
  ownershipType: "FREEHOLD" | "LEASEHOLD" | "SINO_LANKAN_GRANT" | "CONDOMINIUM_TITLE" | "JOINT_OWNERSHIP";
  availabilityStatus: "AVAILABLE" | "UNDER_OFFER" | "RESERVED" | "SOLD" | "LEASED" | "OFF_MARKET";
  legalStatus: "CLEAR_TITLE" | "UNDER_LEGAL_REVIEW" | "ENCUMBERED" | "DEED_PENDING" | "UNVERIFIED";
  physicalCondition: "Brand New" | "Excellent" | "Move-in Ready" | "Renovation Opportunity" | "Under Construction" | "Bare Land";
  address: {
    line1: string;
    line2?: string;
    locality: string;
    city: string;
    district: string;
    province: string;
    postalCode: string;
    landmark?: string;
  };
  location: {
    lat: number;
    lng: number;
    accuracyMeters?: number;
  };
  landArea: number;
  buildingArea?: number;
  measurementUnit: MeasurementUnit;
  bedrooms?: number;
  bathrooms?: number;
  parkingSpaces?: number;
  floorsCount?: number;
  buildingAgeYears?: number;
  furnishingStatus: "UNFURNISHED" | "SEMI_FURNISHED" | "FULLY_FURNISHED";
  constructionMaterials: string[];
  roadAccessWidthFt: number;
  utilities: {
    water: "MAIN_LINE" | "TUBE_WELL" | "WELL" | "NONE";
    electricity: "SINGLE_PHASE" | "THREE_PHASE" | "SOLAR_BACKUP" | "NONE";
    sewage: "MUNICIPAL" | "SEPTIC_TANK" | "SOAKAGE_PIT";
    internetFiber: boolean;
  };
  customAttributeValues: Record<string, unknown>;
  features: string[];
  images: Array<{ url: string; caption?: string; isCover?: boolean; id: string }>;
  videos: Array<{ url: string; title: string; provider: "DIRECT" | "YOUTUBE" | "VIMEO" }>;
  floorPlans: Array<{ url: string; floorName: string; areaSqFt?: number }>;
  virtualTourUrl?: string;
  documents: Array<{
    id: string;
    documentType: "DEED" | "SURVEY_PLAN" | "COC" | "TITLE_EXTRACT" | "BUILDING_APPROVAL" | "TAX_RECEIPT" | "UTILITY_BILL" | "VALUATION_REPORT";
    title: string;
    fileUrl: string;
    verified: boolean;
    expiresAt?: string;
    uploadedAt: string;
  }>;
  valuationEstimateLkr: number;
  lastValuationDate?: string;
  lastInspectedAt?: string;
  currentOwnerName: string;
  currentOwnerContact: string;
  ownershipHistory: Array<{
    period: string;
    ownerName: string;
    deedNumber: string;
    transferType: string;
  }>;
  inspectionHistory: Array<{
    date: string;
    inspectorName: string;
    scoreOutof10: number;
    summary: string;
  }>;
  priceHistory: Array<{
    date: string;
    priceLkr: number;
    action: string;
    recordedBy: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

// ============================================================================
// 6. PROPERTY LISTING (Advertisements separated from physical master property)
// ============================================================================
export interface ListingRecord {
  id: string;
  listingCode: string; // e.g. LST-2026-0891
  propertyId: string;
  title: string;
  intent: "SALE" | "RENT" | "LEASE";
  visibility: "PUBLIC" | "PRIVATE" | "DRAFT" | "OFF_MARKET";
  status: "DRAFT" | "PENDING_APPROVAL" | "APPROVED" | "PUBLISHED" | "SUSPENDED" | "EXPIRED" | "ARCHIVED";
  askingPriceLkr: number;
  priceUnit: "TOTAL" | "PER_MONTH" | "PER_PERCH" | "PER_SQFT" | "PER_YEAR";
  isNegotiable: boolean;
  minimumAcceptablePriceLkr?: number; // confidential
  promotedTier: "NONE" | "FEATURED" | "SPONSORED_TOP" | "HOME_SHOWCASE";
  publishedAt?: string;
  expiresAt: string;
  assignedAgentId?: string;
  assignedAgentName?: string;
  assignedAgentPhone?: string;
  sellerUserId?: number;
  suspiciousReportsCount: number;
  suspiciousReasons: string[];
  duplicateConfidenceScore: number;
  duplicateOfListingId?: string;
  viewCount: number;
  inquiryCount: number;
  favouriteCount: number;
  moderationNotes?: string;
  createdAt: string;
  updatedAt: string;
}

// ============================================================================
// 7. 7-LEVEL PROPERTY VERIFICATION & DIGITAL PROPERTY PASSPORT
// ============================================================================
export type VerificationLevelCode =
  | "LEVEL_1_CONTACT_VERIFIED"
  | "LEVEL_2_IDENTITY_VERIFIED"
  | "LEVEL_3_EXISTENCE_VERIFIED"
  | "LEVEL_4_OWNERSHIP_EVIDENCE_REVIEWED"
  | "LEVEL_5_PROFESSIONAL_LEGAL_VERIFIED"
  | "LEVEL_6_PHYSICAL_INSPECTION_COMPLETED"
  | "LEVEL_7_COMPREHENSIVE_PROPERTY_VERIFIED";

export interface VerificationRequirementDef {
  level: VerificationLevelCode;
  order: number;
  title: string;
  description: string;
  requiredDocuments: string[];
  requiresProfessionalSignoff: boolean;
  eligibleProfessionalRoles: string[];
  badgeTitle: string;
  badgeValidityMonths: number;
  standardFeeLkr: number;
}

export interface VerificationCheckRecord {
  id: string;
  requirementKey: string;
  title: string;
  status: "PASSED" | "FAILED" | "PENDING" | "WAIVED";
  checkedAt?: string;
  checkedBy?: string;
  notes?: string;
  evidenceDocumentIds: string[];
}

export interface VerificationCaseRecord {
  id: string;
  caseCode: string;
  propertyId: string;
  listingId?: string;
  currentLevel: VerificationLevelCode;
  highestCompletedLevel: number; // 0 to 7
  status: "INITIATED" | "EVIDENCE_SUBMITTED" | "LEGAL_REVIEW" | "PHYSICAL_INSPECTION" | "COMPLETED" | "REJECTED";
  assignedLegalOfficer?: string;
  assignedInspector?: string;
  checks: VerificationCheckRecord[];
  missingDocuments: string[];
  expiringDocuments: Array<{ name: string; expiresAt: string }>;
  riskFlags: Array<{
    severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
    flagType: "TITLE_DEFECT" | "ZONING_RESTRICTION" | "TAX_ARREARS" | "BOUNDARY_DISPUTE" | "NBRO_LANDSLIDE" | "FLOOD_PLAIN";
    summary: string;
    detectedAt: string;
    resolved: boolean;
  }>;
  legalConclusion?: {
    attorneyName: string;
    barAssociationNumber: string;
    signedOffAt: string;
    titleClearanceSummary: string;
    encumbranceSummary: string;
    certificateNumber: string;
  };
  inspectionConclusion?: {
    engineerName: string;
    charteredInstitutionNumber: string;
    inspectedAt: string;
    structuralScore: number;
    cocStatus: "VALID_COC" | "PROVISIONAL" | "NOT_OBTAINED";
  };
  awardedBadges: string[];
  createdAt: string;
  updatedAt: string;
}

export interface DigitalPropertyPassport {
  passportNumber: string; // e.g. AFF-PASSPORT-2026-0042
  propertyId: string;
  propertyCode: string;
  qrCodeDataUrl?: string;
  generatedAt: string;
  validUntil: string;
  verificationLevel: VerificationLevelCode;
  verificationLevelName: string;
  overallTrustScore: number; // 0 - 100
  // Public verifiable facts (viewable by everyone)
  publicFacts: {
    title: string;
    propertyType: string;
    district: string;
    city: string;
    landExtentFormatted: string;
    buildingAreaFormatted: string;
    roadAccessWidthFt: number;
    zoningCategory: string;
    floodRiskCategory: string;
    landslideRiskCategory: string;
    utilitiesConfirmed: {
      water: string;
      electricity: string;
      sewage: string;
    };
    badgesAwarded: Array<{ title: string; awardedAt: string; issuer: string }>;
  };
  // Restricted legal & ownership records (visible strictly to verified owner, legal counsel, or admin)
  restrictedFacts?: {
    deedFolioReference: string;
    landRegistryBranch: string;
    surveyPlanNumber: string;
    surveyorName: string;
    surveyPlanApprovalDate: string;
    certificateOfConformityNumber: string;
    councilRatesAssessmentNumber: string;
    lastRatesPaymentDate: string;
    registeredOwnerName: string;
    legalAttorneyReviewNotes: string;
    encumbranceCheckResult: string;
  };
}

// ============================================================================
// 8. DISCOVERY ENGINE & LOCATION HIERARCHY
// ============================================================================
export interface LocationHierarchyNode {
  id: string;
  code: string;
  nameEn: string;
  nameSi: string;
  nameTa: string;
  level: "PROVINCE" | "DISTRICT" | "CITY" | "LOCALITY";
  parentId?: string;
  coordinates: { lat: number; lng: number };
  popularListingCount: number;
  averagePricePerPerchLkr?: number;
  riskProfile: {
    floodRiskLevel: "LOW" | "MODERATE" | "HIGH";
    landslideRiskLevel: "NONE" | "LOW" | "MODERATE" | "HIGH";
    dataSource: string;
    lastUpdated: string;
  };
}

export interface NearbyFacilityRecord {
  id: string;
  propertyId: string;
  facilityType: "HOSPITAL" | "SCHOOL" | "SUPERMARKET" | "EXPRESSWAY_ENTRANCE" | "RAILWAY_STATION" | "BUS_STAND" | "BANK";
  name: string;
  distanceKm: number;
  travelMinutesEstimate: number;
  travelMode: "DRIVE" | "WALK";
}

export interface SearchQueryFilters {
  q?: string;
  intent?: "SALE" | "RENT" | "LEASE" | "ALL";
  propertyType?: string;
  district?: string;
  city?: string;
  minPrice?: number;
  maxPrice?: number;
  minBedrooms?: number;
  minLandArea?: number;
  measurementUnit?: MeasurementUnit;
  verificationLevel?: string;
  features?: string[];
  nearLat?: number;
  nearLng?: number;
  radiusKm?: number;
  polygonPoints?: Array<{ lat: number; lng: number }>;
  sortBy?: "PRICE_ASC" | "PRICE_DESC" | "NEWEST" | "VERIFIED_FIRST" | "FEATURED";
  language?: "en" | "si" | "ta";
}

export interface SavedSearchRecord {
  id: string;
  userId: number;
  title: string;
  criteria: SearchQueryFilters;
  alertFrequency: "INSTANT" | "DAILY" | "WEEKLY" | "OFF";
  notificationChannels: Array<"EMAIL" | "SMS" | "WHATSAPP">;
  newMatchesCount: number;
  createdAt: string;
}

export interface PropertyComparisonGroup {
  id: string;
  userId?: number;
  sessionKey?: string;
  title: string;
  propertyIds: string[];
  createdAt: string;
}

// ============================================================================
// 9. REAL ESTATE CRM & 10-STAGE PIPELINE
// ============================================================================
export type PipelineStageCode =
  | "NEW_LEAD"
  | "CONTACTED"
  | "QUALIFIED"
  | "MATCHED"
  | "VIEWING"
  | "NEGOTIATION"
  | "VERIFICATION"
  | "TRANSACTION"
  | "COMPLETED"
  | "AFTER_SALES";

export interface PipelineStageDef {
  code: PipelineStageCode;
  order: number;
  name: string;
  description: string;
  color: string;
  maxSlaHours: number;
  requiresNotesBeforeMove: boolean;
}

export const CRM_PIPELINE_STAGES: PipelineStageDef[] = [
  { code: "NEW_LEAD", order: 1, name: "New Lead", description: "Inquiry or registration recorded", color: "#3B82F6", maxSlaHours: 2, requiresNotesBeforeMove: false },
  { code: "CONTACTED", order: 2, name: "Contacted", description: "Initial outreach completed via phone/WhatsApp", color: "#6366F1", maxSlaHours: 12, requiresNotesBeforeMove: true },
  { code: "QUALIFIED", order: 3, name: "Qualified", description: "Budget, location, and timeframe confirmed", color: "#8B5CF6", maxSlaHours: 24, requiresNotesBeforeMove: true },
  { code: "MATCHED", order: 4, name: "Matched", description: "Target properties shortlisted and shared", color: "#EC4899", maxSlaHours: 48, requiresNotesBeforeMove: false },
  { code: "VIEWING", order: 5, name: "Viewing", description: "Site visit or physical inspection scheduled", color: "#F59E0B", maxSlaHours: 72, requiresNotesBeforeMove: true },
  { code: "NEGOTIATION", order: 6, name: "Negotiation", description: "Offer submitted, counter-offers in progress", color: "#10B981", maxSlaHours: 96, requiresNotesBeforeMove: true },
  { code: "VERIFICATION", order: 7, name: "Verification", description: "Deed check & title extraction underway", color: "#06B6D4", maxSlaHours: 120, requiresNotesBeforeMove: true },
  { code: "TRANSACTION", order: 8, name: "Transaction", description: "Sale agreement drafted, deposit escrowed", color: "#059669", maxSlaHours: 168, requiresNotesBeforeMove: true },
  { code: "COMPLETED", order: 9, name: "Completed", description: "Deed signed, possession handed over", color: "#15803D", maxSlaHours: 0, requiresNotesBeforeMove: true },
  { code: "AFTER_SALES", order: 10, name: "After-Sales", description: "Utility transfer, municipal assessment transfer", color: "#475569", maxSlaHours: 720, requiresNotesBeforeMove: false },
];

export type LeadSourceType =
  | "WEBSITE_REGISTRATION"
  | "PROPERTY_INQUIRY"
  | "REQUIREMENT_FORM"
  | "WHATSAPP"
  | "EMAIL"
  | "TELEPHONE"
  | "SOCIAL_MEDIA"
  | "AGENT_REFERRAL"
  | "PARTNER_REFERRAL"
  | "MANUAL_ENTRY";

export interface LeadRecord {
  id: string;
  leadCode: string;
  customerName: string;
  email: string;
  phone: string;
  source: LeadSourceType;
  assignedAgentId?: string;
  assignedAgentName?: string;
  currentStage: PipelineStageCode;
  leadScore: number; // 0 to 100
  urgency: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  intent: "BUY" | "RENT" | "INVEST" | "SELL" | "COMMERCIAL";
  preferredDistricts: string[];
  preferredPropertyTypes: string[];
  budgetMinLkr: number;
  budgetMaxLkr: number;
  financingNeeded: boolean;
  interestedPropertyIds: string[];
  matchedPropertyIds: string[];
  lastContactedAt?: string;
  nextFollowupDate?: string;
  isOverdue: boolean;
  tags: string[];
  duplicateConfidenceScore?: number;
  duplicateOfLeadId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CrmTaskRecord {
  id: string;
  leadId?: string;
  propertyId?: string;
  title: string;
  taskType: "CALL" | "WHATSAPP" | "EMAIL" | "MEETING" | "VIEWING" | "DOC_REVIEW" | "CONTRACT";
  dueDate: string;
  priority: "LOW" | "NORMAL" | "HIGH" | "URGENT";
  status: "PENDING" | "COMPLETED" | "CANCELLED";
  assignedToEmail: string;
  notes?: string;
  completedAt?: string;
  createdAt: string;
}

export interface CustomerInteractionRecord {
  id: string;
  leadId: string;
  channel: "PHONE" | "WHATSAPP" | "EMAIL" | "IN_PERSON" | "SYSTEM_NOTE" | "PORTAL_MESSAGE";
  direction: "INBOUND" | "OUTBOUND" | "INTERNAL";
  summary: string;
  details?: string;
  recordedByEmail: string;
  createdAt: string;
}

export interface ComplaintRecord {
  id: string;
  complaintCode: string;
  complainantName: string;
  complainantEmail: string;
  complainantPhone: string;
  subject: string;
  category: "PROPERTY_MISREPRESENTATION" | "AGENT_CONDUCT" | "ESCROW_DISPUTE" | "LEGAL_DELAY" | "SYSTEM_BUG" | "OTHER";
  relatedEntityId?: string;
  relatedEntityType?: "LISTING" | "AGENT" | "SERVICE_CASE" | "PROPERTY";
  severity: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
  status: "OPEN" | "INVESTIGATING" | "RESOLVED" | "DISMISSED";
  resolutionNotes?: string;
  assignedToEmail?: string;
  resolvedAt?: string;
  createdAt: string;
}

// ============================================================================
// 10. TRILINGUAL SEARCH HELPER DICTIONARY
// ============================================================================
export const TRILINGUAL_DICTIONARY: Record<string, { en: string; si: string; ta: string }> = {
  land: { en: "land", si: "ඉඩම්", ta: "காணி" },
  house: { en: "house", si: "නිවස", ta: "வீடு" },
  apartment: { en: "apartment", si: "මහල් නිවාසය", ta: "அடுக்குமாடி" },
  commercial: { en: "commercial", si: "වාණිජ", ta: "வணிக" },
  colombo: { en: "colombo", si: "කොළඹ", ta: "கொழும்பு" },
  kandy: { en: "kandy", si: "මහනුවර", ta: "கண்டி" },
  galle: { en: "galle", si: "ගාල්ල", ta: "காலி" },
  rent: { en: "rent", si: "කුලියට", ta: "வாடகைக்கு" },
  sale: { en: "sale", si: "විකිණීමට", ta: "விற்பனைக்கு" },
  verified: { en: "verified", si: "සත්‍යාපිත", ta: "சரிபார்க்கப்பட்டது" },
};

/**
 * Normalizes user search input and expands across Sinhala / Tamil / English terms
 */
export function expandTrilingualSearchTokens(query: string): string[] {
  if (!query || typeof query !== "string") return [];
  const lower = query.toLowerCase().trim();
  const rawTokens = lower.split(/[\s,+/]+/).filter((t) => t.length > 1);
  const expanded = new Set<string>(rawTokens);

  for (const token of rawTokens) {
    for (const [key, map] of Object.entries(TRILINGUAL_DICTIONARY)) {
      if (
        token === key ||
        token === map.en.toLowerCase() ||
        token === map.si ||
        token === map.ta
      ) {
        expanded.add(map.en.toLowerCase());
        expanded.add(map.si);
        expanded.add(map.ta);
      }
    }
  }

  return Array.from(expanded);
}

/**
 * Calculates Haversine distance in kilometers between two geo-coordinates
 */
export function calculateHaversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371; // Earth radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 100) / 100;
}

/**
 * Computes lead score (0 to 100) based on budget, urgency, and verified contact
 */
export function computeLeadScore(lead: Partial<LeadRecord>): number {
  let score = 25; // baseline
  if (lead.phone && lead.phone.length >= 9) score += 15;
  if (lead.email && lead.email.includes("@")) score += 15;
  if (lead.budgetMaxLkr && lead.budgetMaxLkr >= 20_000_000) score += 15;
  if (lead.urgency === "CRITICAL") score += 20;
  else if (lead.urgency === "HIGH") score += 12;
  else if (lead.urgency === "MEDIUM") score += 5;
  if (lead.preferredDistricts && lead.preferredDistricts.length > 0) score += 10;
  return Math.min(100, Math.max(5, score));
}

/**
 * Masks sensitive API keys, secrets, and auth tokens for safe UI rendering
 */
export function maskSecretValue(raw: string): string {
  if (!raw || typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (trimmed.length <= 6) return "••••••••";
  const start = trimmed.slice(0, 4);
  const end = trimmed.slice(-3);
  return `${start}••••••••${end}`;
}

export * from "./requirementMarketplaceDomain.ts";

