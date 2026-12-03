import {
  calculateHaversineDistanceKm,
  type MasterPropertyType,
  type PropertyMasterRecord,
} from "./affariAdminDomain.ts";

export interface MatchableListingRecord {
  price?: number;
  askingPriceLkr?: number;
  listingType?: string;
  intent?: string;
  currency?: string;
  [key: string]: unknown;
}

export type CustomerRequirementPurpose = "BUY" | "RENT" | "LEASE" | "INVEST";
export type FinancingStatus =
  | "CASH_BUYER"
  | "PRE_APPROVED"
  | "LOAN_PENDING"
  | "MORTGAGE_REQUIRED"
  | "INVESTMENT_FUND";
export type RequirementStatus = "ACTIVE" | "PAUSED" | "FULFILLED" | "EXPIRED" | "ARCHIVED";
export type RequirementVisibility = "PUBLIC" | "VERIFIED_AGENTS_ONLY" | "PRIVATE";
export type MatchFeedbackType =
  | "SHORTLISTED"
  | "REJECTED"
  | "INFO_REQUESTED"
  | "ACCEPTED"
  | "NOT_RELEVANT"
  | "PRICE_HIGH";
export type OfferStatus =
  | "SUBMITTED"
  | "SHORTLISTED"
  | "ACCEPTED"
  | "REJECTED"
  | "INFO_REQUESTED"
  | "WITHDRAWN"
  | "EXPIRED";

export interface RequirementLocationItem {
  id?: string;
  requirementId?: string;
  city: string;
  district?: string;
  province?: string;
  targetLat?: number;
  targetLng?: number;
  maxDistanceKm?: number;
  preferredNeighbourhoods?: string[];
  priority?: "PRIMARY" | "SECONDARY";
}

export interface RequirementFeatureItem {
  id?: string;
  requirementId?: string;
  featureKey: string;
  featureLabel: string;
  isMandatory: boolean;
  importanceWeight: number; // 1 to 5
}

export interface RequirementBudgetItem {
  id?: string;
  requirementId?: string;
  minAmount: number;
  maxAmount: number;
  targetAmount?: number;
  currency: string;
  paymentTerms?: string;
  maxFlexibilityPct?: number; // e.g. 10%
}

export interface RequirementPreferenceItem {
  id?: string;
  requirementId?: string;
  preferenceKey: string;
  preferenceValue: string;
  weight: number; // 1 to 5
}

export interface CustomerRequirementRecord {
  id: string;
  requirementCode: string;
  customerId?: number;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  customerMaskedAlias: string;
  title: string;
  purpose: CustomerRequirementPurpose;
  propertyType: MasterPropertyType | string;
  propertySubtype?: string;
  minBudget: number;
  maxBudget: number;
  currency: string;
  minSize?: number;
  maxSize?: number;
  sizeUnit: string;
  bedroomsMin?: number;
  bathroomsMin?: number;
  parkingMin?: number;
  preferredTransactionDate?: string;
  financingStatus: FinancingStatus;
  nonNegotiableConditions: string[];
  status: RequirementStatus;
  visibility: RequirementVisibility;
  notes?: string;
  locations: RequirementLocationItem[];
  features: RequirementFeatureItem[];
  budgets?: RequirementBudgetItem;
  preferences: RequirementPreferenceItem[];
  matchCount: number;
  offerCount: number;
  expiresAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface MatchingWeightsConfig {
  id?: string;
  name: string;
  isActive: boolean;
  budgetWeight: number; // default 25
  locationWeight: number; // default 20
  propertyTypeWeight: number; // default 15
  sizeWeight: number; // default 10
  requiredFeaturesWeight: number; // default 10
  availabilityWeight: number; // default 5
  verificationLevelWeight: number; // default 10
  customerPreferencesWeight: number; // default 5
  minMatchThresholdPct: number; // default 60%
  notificationFrequency: "INSTANT" | "DAILY_DIGEST" | "WEEKLY";
  defaultVisibility: "PUBLIC" | "VERIFIED_AGENTS_ONLY";
  createdAt?: string;
  updatedAt?: string;
}

export const DEFAULT_MATCHING_WEIGHTS: MatchingWeightsConfig = {
  name: "DEFAULT_WEIGHTS",
  isActive: true,
  budgetWeight: 25.0,
  locationWeight: 20.0,
  propertyTypeWeight: 15.0,
  sizeWeight: 10.0,
  requiredFeaturesWeight: 10.0,
  availabilityWeight: 5.0,
  verificationLevelWeight: 10.0,
  customerPreferencesWeight: 5.0,
  minMatchThresholdPct: 60.0,
  notificationFrequency: "INSTANT",
  defaultVisibility: "PUBLIC",
};

export interface MatchCategoryExplanation {
  score: number;
  maxScore: number;
  reason: string;
}

export interface MatchExplanation {
  summary: string;
  highlights: string[];
  advisories: string[];
  categoryBreakdown: {
    budget: MatchCategoryExplanation;
    location: MatchCategoryExplanation;
    propertyType: MatchCategoryExplanation;
    size: MatchCategoryExplanation;
    features: MatchCategoryExplanation;
    availability: MatchCategoryExplanation;
    verification: MatchCategoryExplanation;
    preferences: MatchCategoryExplanation;
  };
}

export interface PropertyMatchRecord {
  id: string;
  requirementId: string;
  propertyId: string;
  listingId: string;
  propertyTitle: string;
  propertyCity: string;
  propertyPrice: number;
  propertyCurrency: string;
  propertyImage?: string;
  propertyType: string;
  propertySubtype?: string;
  verificationLevel: number;
  overallScore: number; // 0 to 100
  budgetScore: number;
  locationScore: number;
  typeScore: number;
  sizeScore: number;
  featuresScore: number;
  availabilityScore: number;
  verificationScore: number;
  preferenceScore: number;
  hardConstraintsPassed: boolean;
  failedConstraintReason?: string;
  explanation: MatchExplanation;
  matchStatus: "NEW" | "NOTIFIED" | "VIEWED" | "SHORTLISTED" | "DISMISSED" | "OFFER_SUBMITTED";
  calculatedAt: string;
  updatedAt: string;
}

export interface RequirementOfferRecord {
  id: string;
  requirementId: string;
  propertyId: string;
  listingId: string;
  respondentId: number;
  respondentRole: "PROPERTY_OWNER" | "VERIFIED_AGENT" | "BROKER";
  respondentName: string;
  respondentVerificationBadge: string;
  offeredPrice: number;
  currency: string;
  pitchMessage: string;
  proposedTransactionDate?: string;
  status: OfferStatus;
  customerResponseNotes?: string;
  duplicateFingerprint: string;
  propertySummary?: {
    title: string;
    city: string;
    type: string;
    bedrooms?: number;
    bathrooms?: number;
    imageUrl?: string;
    verificationLevel: number;
  };
  createdAt: string;
  updatedAt: string;
}

export interface MatchingJobRecord {
  id: string;
  jobType: "FULL_RECALCULATION" | "REQUIREMENT_TRIGGERED" | "PROPERTY_TRIGGERED" | "SCHEDULED_BATCH";
  triggeredBy: string;
  status: "PENDING" | "RUNNING" | "COMPLETED" | "FAILED";
  requirementsProcessed: number;
  propertiesCompared: number;
  matchesFound: number;
  executionDurationMs: number;
  errorMessage?: string;
  createdAt: string;
  finishedAt?: string;
}

/**
 * Creates a privacy-shielded alias for public/agent requirement browsing
 */
export function generateCustomerMaskedAlias(name: string, city: string, code: string): string {
  const roleTitle = name.toLowerCase().includes("invest")
    ? "Verified Investor"
    : name.toLowerCase().includes("tenant")
    ? "Verified Tenant"
    : "Verified Buyer";
  const cityLabel = city ? ` (${city})` : "";
  return `${roleTitle} #${code}${cityLabel}`;
}

/**
 * Evaluates Hard Constraints before calculating match scores.
 * If any hard constraint fails, the property is disqualified or flagged as non-viable.
 */
export function evaluateHardConstraints(
  requirement: CustomerRequirementRecord,
  property: PropertyMasterRecord,
  listing: PropertyListingRecord
): { passed: boolean; failedReasons: string[] } {
  const failedReasons: string[] = [];

  // 1. Purpose vs Listing Type compatibility
  const reqPurpose = requirement.purpose;
  const listType = listing.listingType; // "SALE" | "RENT" | "LEASE" | "SALE_OR_LEASE"

  if (reqPurpose === "BUY" || reqPurpose === "INVEST") {
    if (listType !== "SALE" && listType !== "SALE_OR_LEASE") {
      failedReasons.push(`Purpose mismatch: Customer requires purchase (${reqPurpose}), but listing is for ${listType}.`);
    }
  } else if (reqPurpose === "RENT") {
    if (listType !== "RENT" && listType !== "SALE_OR_LEASE") {
      failedReasons.push(`Purpose mismatch: Customer requires rental, but listing is for ${listType}.`);
    }
  } else if (reqPurpose === "LEASE") {
    if (listType !== "LEASE" && listType !== "RENT" && listType !== "SALE_OR_LEASE") {
      failedReasons.push(`Purpose mismatch: Customer requires leasehold, but listing is for ${listType}.`);
    }
  }

  // 2. Budget Ceiling with flexibility threshold
  const flexibilityPct = requirement.budgets?.maxFlexibilityPct ?? 10;
  const maxPriceCeiling = requirement.maxBudget * (1 + flexibilityPct / 100);
  if (requirement.maxBudget > 0 && listing.price > maxPriceCeiling) {
    const diffM = Math.round((listing.price - requirement.maxBudget) / 1000000);
    failedReasons.push(
      `Budget ceiling exceeded: Listing price (${listing.currency} ${listing.price.toLocaleString()}) exceeds max budget threshold by ${diffM}M ${listing.currency}.`
    );
  }

  // 3. Property Type Broad Category Constraint
  if (
    requirement.propertyType &&
    requirement.propertyType !== "ANY" &&
    property.propertyType !== requirement.propertyType
  ) {
    // Check if commercial subtypes overlap
    const commercialBroadTypes = ["COMMERCIAL", "OFFICE", "RETAIL", "WAREHOUSE", "INDUSTRIAL"];
    const isBothCommercial =
      commercialBroadTypes.includes(requirement.propertyType) &&
      commercialBroadTypes.includes(property.propertyType);

    if (!isBothCommercial) {
      failedReasons.push(
        `Property type mismatch: Customer requires ${requirement.propertyType}, but property is categorized as ${property.propertyType}.`
      );
    }
  }

  // 4. Non-negotiable Conditions
  if (requirement.nonNegotiableConditions && requirement.nonNegotiableConditions.length > 0) {
    for (const cond of requirement.nonNegotiableConditions) {
      const lowerCond = cond.toLowerCase();

      // Check Clear Deed / Legal verification condition
      if (lowerCond.includes("deed") || lowerCond.includes("clear title") || lowerCond.includes("legal")) {
        if (property.legalStatus !== "CLEAR_TITLE" && (property.verificationLevel ?? 1) < 4) {
          failedReasons.push(`Non-negotiable condition not met: "${cond}" requires Clear Title / Verified Legal status.`);
        }
      }

      // Check Minimum Bedrooms
      if (lowerCond.includes("bedroom") || lowerCond.includes("bed")) {
        const minBeds = requirement.bedroomsMin || 0;
        if (minBeds > 0 && (property.bedrooms || 0) < minBeds) {
          failedReasons.push(
            `Non-negotiable condition not met: Customer strictly requires minimum ${minBeds} bedrooms, property has ${property.bedrooms || 0}.`
          );
        }
      }

      // Check Minimum Parking
      if (lowerCond.includes("parking")) {
        const minPark = requirement.parkingMin || 0;
        if (minPark > 0 && (property.parkingSpaces || 0) < minPark) {
          failedReasons.push(
            `Non-negotiable condition not met: Customer strictly requires minimum ${minPark} parking spaces, property has ${property.parkingSpaces || 0}.`
          );
        }
      }

      // Check Road Access
      if (lowerCond.includes("road") && lowerCond.includes("20ft")) {
        if (property.roadAccessWidthFt && property.roadAccessWidthFt < 20) {
          failedReasons.push(`Non-negotiable condition not met: Requires min 20ft road access, property has ${property.roadAccessWidthFt}ft.`);
        }
      }
    }
  }

  // 5. Mandatory Features Constraint
  if (requirement.features && requirement.features.length > 0) {
    const mandatoryFeatures = requirement.features.filter((f) => f.isMandatory);
    const propFeatures = new Set(
      (property.features || []).map((f) => f.toLowerCase().replace(/[^a-z0-9]/g, "_"))
    );
    const propFeaturesText = (property.features || []).join(" ").toLowerCase();
    const utilitiesText = JSON.stringify(property.utilities || {}).toLowerCase();
    const customAttrsText = JSON.stringify(property.customAttributeValues || {}).toLowerCase();

    for (const mf of mandatoryFeatures) {
      const cleanKey = mf.featureKey.toLowerCase().replace(/[^a-z0-9]/g, "_");
      const keyParts = cleanKey.split("_").filter((p) => p.length > 2);

      const hasFeature =
        propFeatures.has(cleanKey) ||
        (property.features || []).some((pf) => pf.toLowerCase().includes(mf.featureKey.toLowerCase())) ||
        propFeaturesText.includes(mf.featureKey.toLowerCase()) ||
        keyParts.every((part) => propFeaturesText.includes(part) || utilitiesText.includes(part) || customAttrsText.includes(part)) ||
        (cleanKey.includes("electricity") && (utilitiesText.includes("three_phase") || utilitiesText.includes("solar") || customAttrsText.includes("phase"))) ||
        (cleanKey.includes("security") && (propFeaturesText.includes("security") || propFeaturesText.includes("cctv"))) ||
        (cleanKey.includes("pool") && propFeaturesText.includes("pool")) ||
        (cleanKey.includes("generator") && (propFeaturesText.includes("generator") || utilitiesText.includes("generator")));

      if (!hasFeature) {
        failedReasons.push(`Mandatory required feature missing: "${mf.featureLabel}".`);
      }
    }
  }

  return {
    passed: failedReasons.length === 0,
    failedReasons,
  };
}

/**
 * Calculates a configurable weighted matching score (0 to 100) and produces
 * a human-understandable explanation of the match.
 */
export function calculateMatchScore(
  requirement: CustomerRequirementRecord,
  property: PropertyMasterRecord,
  listing: MatchableListingRecord,
  weights: MatchingWeightsConfig = DEFAULT_MATCHING_WEIGHTS
): {
  overallScore: number;
  scores: {
    budgetScore: number;
    locationScore: number;
    typeScore: number;
    sizeScore: number;
    featuresScore: number;
    availabilityScore: number;
    verificationScore: number;
    preferenceScore: number;
  };
  explanation: MatchExplanation;
} {
  const highlights: string[] = [];
  const advisories: string[] = [];

  // ==========================================
  // 1. BUDGET COMPATIBILITY SCORE (0 to 100)
  // ==========================================
  let budgetScore = 70;
  const targetBudget = requirement.budgets?.targetAmount || (requirement.minBudget + requirement.maxBudget) / 2 || requirement.maxBudget;
  const price = Number(listing.price ?? listing.askingPriceLkr ?? 0);
  const currency = listing.currency || "LKR";
  let budgetReason = "";

  if (requirement.maxBudget > 0) {
    if (price <= targetBudget) {
      budgetScore = 100;
      highlights.push(`Priced comfortably within budget at ${currency} ${price.toLocaleString()} (Target: ${targetBudget.toLocaleString()})`);
      budgetReason = `Within target budget of ${targetBudget.toLocaleString()} ${currency} (100% score)`;
    } else if (price <= requirement.maxBudget) {
      const budgetPct = 1 - (price - targetBudget) / (requirement.maxBudget - targetBudget + 1);
      budgetScore = Math.round(80 + budgetPct * 20);
      highlights.push(`Within maximum budget threshold at ${currency} ${price.toLocaleString()}`);
      budgetReason = `Within upper budget limit of ${requirement.maxBudget.toLocaleString()} ${currency} (${budgetScore}% score)`;
    } else {
      const flexibility = (requirement.budgets?.maxFlexibilityPct ?? 10) / 100;
      const overPct = (price - requirement.maxBudget) / (requirement.maxBudget * flexibility || 1);
      budgetScore = Math.max(30, Math.round(80 - overPct * 50));
      advisories.push(`Asking price is slightly above ideal budget (${Math.round(overPct * 10)}% over maximum)`);
      budgetReason = `Exceeds max budget by ${(price - requirement.maxBudget).toLocaleString()} ${currency} but within allowable flexibility buffer (${budgetScore}% score)`;
    }
  } else {
    budgetScore = 80;
    budgetReason = "No strict budget ceiling specified.";
  }

  // ==========================================
  // 2. LOCATION COMPATIBILITY SCORE (0 to 100)
  // ==========================================
  let locationScore = 50;
  let locationReason = "";
  const propCity = property.address?.city || "";
  const propDistrict = property.address?.district || "";
  const matchedLoc = requirement.locations.find(
    (l) =>
      l.city.toLowerCase() === propCity.toLowerCase() ||
      (l.district && l.district.toLowerCase() === propDistrict.toLowerCase())
  );

  if (matchedLoc) {
    if (
      matchedLoc.targetLat &&
      matchedLoc.targetLng &&
      property.location?.lat &&
      property.location?.lng
    ) {
      const distKm = calculateHaversineDistanceKm(
        matchedLoc.targetLat,
        matchedLoc.targetLng,
        property.location.lat,
        property.location.lng
      );
      const maxDist = matchedLoc.maxDistanceKm || 5.0;

      if (distKm <= 1.5) {
        locationScore = 100;
        highlights.push(`Prime target location: only ${distKm}km from requested coordinates in ${propCity}`);
        locationReason = `Ultra-close proximity: ${distKm}km from target epicenter in ${propCity} (100% score)`;
      } else if (distKm <= maxDist) {
        locationScore = Math.round(75 + ((maxDist - distKm) / maxDist) * 25);
        highlights.push(`Within preferred ${maxDist}km radius in ${propCity} (${distKm}km away)`);
        locationReason = `Within ${maxDist}km search radius (${distKm}km distance) in ${propCity} (${locationScore}% score)`;
      } else {
        locationScore = Math.max(40, Math.round(75 - ((distKm - maxDist) / maxDist) * 35));
        advisories.push(`Located ${distKm}km from target epicenter (${maxDist}km preferred)`);
        locationReason = `${distKm}km distance from preferred epicenter in ${propCity} (${locationScore}% score)`;
      }
    } else {
      locationScore = 90;
      highlights.push(`Located directly in desired municipality: ${propCity}, ${propDistrict}`);
      locationReason = `Exact city match: ${propCity}, ${propDistrict} (90% score)`;
    }
  } else {
    locationScore = 40;
    advisories.push(`Located in ${propCity || "nearby district"} outside primary target cities`);
    locationReason = `Located in ${propCity || "neighbouring area"} (40% score)`;
  }

  // ==========================================
  // 3. PROPERTY TYPE SCORE (0 to 100)
  // ==========================================
  let typeScore = 60;
  let typeReason = "";
  if (!requirement.propertyType || requirement.propertyType === "ANY") {
    typeScore = 90;
    typeReason = "Flexible property type specification.";
  } else if (property.propertyType === requirement.propertyType) {
    if (
      requirement.propertySubtype &&
      property.subtype &&
      property.subtype.toLowerCase() === requirement.propertySubtype.toLowerCase()
    ) {
      typeScore = 100;
      highlights.push(`Exact subtype match: ${property.subtype} (${property.propertyType})`);
      typeReason = `Exact property type & subtype match: ${property.subtype} (100% score)`;
    } else {
      typeScore = 90;
      highlights.push(`Property category matches requested ${property.propertyType}`);
      typeReason = `Matches requested category ${property.propertyType} (${property.subtype || "Standard"}) (90% score)`;
    }
  } else {
    typeScore = 50;
    typeReason = `Adjacent category ${property.propertyType} compared to requested ${requirement.propertyType} (50% score)`;
  }

  // ==========================================
  // 4. SIZE COMPATIBILITY SCORE (0 to 100)
  // ==========================================
  let sizeScore = 75;
  let sizeReason = "";
  const propSize = property.buildingArea || property.landArea || 0;
  if (requirement.minSize && requirement.minSize > 0) {
    if (propSize >= requirement.minSize && (!requirement.maxSize || propSize <= requirement.maxSize)) {
      sizeScore = 100;
      highlights.push(`Size fits requested parameters: ${propSize.toLocaleString()} ${property.measurementUnit}`);
      sizeReason = `Size (${propSize} ${property.measurementUnit}) perfectly within bounds [${requirement.minSize} - ${requirement.maxSize || "∞"}] (100% score)`;
    } else if (propSize < requirement.minSize) {
      const ratio = propSize / requirement.minSize;
      sizeScore = Math.max(30, Math.round(ratio * 80));
      advisories.push(`Property size (${propSize} ${property.measurementUnit}) is slightly smaller than requested ${requirement.minSize} ${requirement.sizeUnit}`);
      sizeReason = `Smaller than target minimum ${requirement.minSize} ${requirement.sizeUnit} (${sizeScore}% score)`;
    } else if (requirement.maxSize && propSize > requirement.maxSize) {
      const ratio = requirement.maxSize / propSize;
      sizeScore = Math.max(50, Math.round(ratio * 90));
      highlights.push(`Generous floor area: ${propSize.toLocaleString()} ${property.measurementUnit} (exceeds minimum)`);
      sizeReason = `Exceeds max size (${propSize} vs ${requirement.maxSize} ${requirement.sizeUnit}) (${sizeScore}% score)`;
    }
  } else {
    sizeScore = 85;
    sizeReason = "No strict size constraints provided.";
  }

  // ==========================================
  // 5. REQUIRED FEATURES SCORE (0 to 100)
  // ==========================================
  let featuresScore = 80;
  let featuresReason = "";
  if (requirement.features && requirement.features.length > 0) {
    let matchedWeight = 0;
    let totalWeight = 0;
    const propFeaturesLower = (property.features || []).map((f) => f.toLowerCase());

    for (const rf of requirement.features) {
      const weight = rf.importanceWeight || 3;
      totalWeight += weight;
      const cleanKey = rf.featureKey.toLowerCase().replace(/[^a-z0-9]/g, " ");
      const isPresent = propFeaturesLower.some((pf) => pf.includes(cleanKey) || cleanKey.includes(pf));
      if (isPresent) {
        matchedWeight += weight;
      }
    }

    if (totalWeight > 0) {
      const ratio = matchedWeight / totalWeight;
      featuresScore = Math.round(ratio * 100);
      if (featuresScore >= 90) {
        highlights.push(`Equipped with requested features (${matchedWeight}/${totalWeight} weighted feature score)`);
        featuresReason = `Matches almost all requested features (${featuresScore}% score)`;
      } else {
        featuresReason = `Matches ${Math.round(ratio * 100)}% of requested amenities (${featuresScore}% score)`;
      }
    }
  } else {
    featuresScore = 85;
    featuresReason = "No specific custom amenities requested.";
  }

  // ==========================================
  // 6. AVAILABILITY SCORE (0 to 100)
  // ==========================================
  let availabilityScore = 80;
  let availabilityReason = "";
  if (property.availabilityStatus === "AVAILABLE") {
    availabilityScore = 100;
    highlights.push("Property is immediately available for transaction & handover");
    availabilityReason = "Immediate availability and vacant possession (100% score)";
  } else if (property.availabilityStatus === "UNDER_OFFER") {
    availabilityScore = 50;
    advisories.push("Property is currently under offer, backup inquiries permitted");
    availabilityReason = "Under offer status (50% score)";
  } else {
    availabilityScore = 30;
    availabilityReason = `Property status is ${property.availabilityStatus} (30% score)`;
  }

  // ==========================================
  // 7. VERIFICATION LEVEL SCORE (0 to 100)
  // ==========================================
  let verificationScore = 50;
  let verificationReason = "";
  const vLevel = property.verificationLevel ?? 1;

  if (vLevel >= 7) {
    verificationScore = 100;
    highlights.push("Comprehensive Digital Property Passport & Full Audit Verified");
    verificationReason = "Level 7 Comprehensive Property Passport (100% score)";
  } else if (vLevel >= 5) {
    verificationScore = 95;
    highlights.push("Level 5 Professional Legal Title Verified by Bar Association Attorney");
    verificationReason = "Level 5 Legal & Ownership Title Verified (95% score)";
  } else if (vLevel >= 3) {
    verificationScore = 75;
    highlights.push("Property existence & physical inspection confirmed");
    verificationReason = "Level 3-4 Physical & Existence verified (75% score)";
  } else {
    verificationScore = 40;
    advisories.push("Preliminary unverified listing — verification in progress");
    verificationReason = "Basic verification level (40% score)";
  }

  // ==========================================
  // 8. CUSTOMER PREFERENCES SCORE (0 to 100)
  // ==========================================
  let preferenceScore = 75;
  let preferenceReason = "";
  let matchedPrefs = 0;
  const totalPrefs = requirement.preferences?.length || 0;

  if (totalPrefs > 0) {
    for (const pref of requirement.preferences) {
      const pKey = pref.preferenceKey.toLowerCase();
      const pVal = pref.preferenceValue.toLowerCase();

      if (pKey.includes("furnish") && property.furnishingStatus?.toLowerCase().includes(pVal)) {
        matchedPrefs++;
      } else if (pKey.includes("road") && property.roadAccessWidthFt && property.roadAccessWidthFt >= Number(pVal)) {
        matchedPrefs++;
      } else if (pKey.includes("age") && property.buildingAgeYears && property.buildingAgeYears <= Number(pVal)) {
        matchedPrefs++;
      }
    }
    const ratio = matchedPrefs / totalPrefs;
    preferenceScore = Math.round(50 + ratio * 50);
    preferenceReason = `Matches ${matchedPrefs}/${totalPrefs} secondary customer preferences (${preferenceScore}% score)`;
  } else {
    preferenceScore = 80;
    preferenceReason = "Standard customer preference alignment.";
  }

  // ==========================================
  // FINAL WEIGHTED SCORE CALCULATION
  // ==========================================
  const totalWeight =
    weights.budgetWeight +
    weights.locationWeight +
    weights.propertyTypeWeight +
    weights.sizeWeight +
    weights.requiredFeaturesWeight +
    weights.availabilityWeight +
    weights.verificationLevelWeight +
    weights.customerPreferencesWeight;

  const weightedSum =
    budgetScore * weights.budgetWeight +
    locationScore * weights.locationWeight +
    typeScore * weights.propertyTypeWeight +
    sizeScore * weights.sizeWeight +
    featuresScore * weights.requiredFeaturesWeight +
    availabilityScore * weights.availabilityWeight +
    verificationScore * weights.verificationLevelWeight +
    preferenceScore * weights.customerPreferencesWeight;

  const overallScore = Math.round((weightedSum / (totalWeight || 100)) * 10) / 10;

  // Build Summary
  let summary = "";
  if (overallScore >= 90) {
    summary = `${overallScore}% Exceptional Match — Highly compatible with customer requirement`;
  } else if (overallScore >= 75) {
    summary = `${overallScore}% Strong Match — High alignment across key criteria`;
  } else if (overallScore >= 60) {
    summary = `${overallScore}% Moderate Match — Meets primary conditions with minor deviations`;
  } else {
    summary = `${overallScore}% Low Alignment — Several parameter discrepancies`;
  }

  return {
    overallScore,
    scores: {
      budgetScore,
      locationScore,
      typeScore,
      sizeScore,
      featuresScore,
      availabilityScore,
      verificationScore,
      preferenceScore,
    },
    explanation: {
      summary,
      highlights,
      advisories,
      categoryBreakdown: {
        budget: {
          score: Math.round((budgetScore * weights.budgetWeight) / 100),
          maxScore: weights.budgetWeight,
          reason: budgetReason,
        },
        location: {
          score: Math.round((locationScore * weights.locationWeight) / 100),
          maxScore: weights.locationWeight,
          reason: locationReason,
        },
        propertyType: {
          score: Math.round((typeScore * weights.propertyTypeWeight) / 100),
          maxScore: weights.propertyTypeWeight,
          reason: typeReason,
        },
        size: {
          score: Math.round((sizeScore * weights.sizeWeight) / 100),
          maxScore: weights.sizeWeight,
          reason: sizeReason,
        },
        features: {
          score: Math.round((featuresScore * weights.requiredFeaturesWeight) / 100),
          maxScore: weights.requiredFeaturesWeight,
          reason: featuresReason,
        },
        availability: {
          score: Math.round((availabilityScore * weights.availabilityWeight) / 100),
          maxScore: weights.availabilityWeight,
          reason: availabilityReason,
        },
        verification: {
          score: Math.round((verificationScore * weights.verificationLevelWeight) / 100),
          maxScore: weights.verificationLevelWeight,
          reason: verificationReason,
        },
        preferences: {
          score: Math.round((preferenceScore * weights.customerPreferencesWeight) / 100),
          maxScore: weights.customerPreferencesWeight,
          reason: preferenceReason,
        },
      },
    },
  };
}

/**
 * Computes a unique duplicate fingerprint for a requirement offer to prevent spam
 */
export function generateOfferFingerprint(
  requirementId: string,
  propertyId: string,
  respondentId: number
): string {
  return `${requirementId}_${propertyId}_${respondentId}`.toLowerCase();
}
