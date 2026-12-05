/**
 * AFFARI BRIDGE - INTELLIGENT PROPERTY REQUIREMENT MARKETPLACE STORE
 * Connects Customer Requirements, Match Scoring Engine, Offer/Proposal Deduplication,
 * and Administrative Matching Weights backed by AffariMasterStore state.
 */

import { getMasterStore } from "./affariMasterStore.ts";
import {
  type PropertyMasterRecord,
  type ListingRecord,
} from "../../shared/affariAdminDomain.ts";
import {
  type CustomerRequirementRecord,
  type MatchFeedbackType,
  type MatchingJobRecord,
  type MatchingWeightsConfig,
  type OfferStatus,
  type PropertyMatchRecord,
  type RequirementOfferRecord,
  type RequirementStatus,
  calculateMatchScore,
  evaluateHardConstraints,
  generateCustomerMaskedAlias,
  generateOfferFingerprint,
} from "../../shared/requirementMarketplaceDomain.ts";

function buildAdaptedListing(listing: ListingRecord) {
  return {
    ...listing,
    listingType: listing.intent || "SALE",
    price: listing.askingPriceLkr || 0,
    currency: "LKR",
  };
}

function buildAdaptedProperty(
  prop: PropertyMasterRecord,
  verificationCases: Map<string, { propertyId: string; highestCompletedLevel?: number }>
): PropertyMasterRecord & { verificationLevel?: number } {
  let highestLevel = (prop as PropertyMasterRecord & { verificationLevel?: number }).verificationLevel;
  if (typeof highestLevel !== "number") {
    for (const vc of verificationCases.values()) {
      if (vc.propertyId === prop.id && typeof vc.highestCompletedLevel === "number") {
        highestLevel = vc.highestCompletedLevel;
        break;
      }
    }
  }
  return {
    ...prop,
    verificationLevel: typeof highestLevel === "number" ? highestLevel : 5,
  };
}

function sanitizeRequirement(
  req: CustomerRequirementRecord,
  includePrivateDetails = false
): CustomerRequirementRecord {
  const s = getMasterStore();
  let matchCount = 0;
  for (const m of s.propertyMatches.values()) {
    if (m.requirementId === req.id) matchCount++;
  }
  let offerCount = 0;
  for (const o of s.requirementOffers.values()) {
    if (o.requirementId === req.id) offerCount++;
  }

  const base: CustomerRequirementRecord = {
    ...req,
    matchCount,
    offerCount,
  };

  if (includePrivateDetails) {
    return base;
  }

  return {
    ...base,
    customerName: req.customerMaskedAlias,
    customerEmail: "contact-shielded@affaribridge.lk",
    customerPhone: "",
  };
}

function calculateMatchesForRequirement(req: CustomerRequirementRecord): number {
  const s = getMasterStore();
  // Remove previous auto-matches for this requirement so recalculation stays idempotent
  for (const [key, existing] of s.propertyMatches.entries()) {
    if (existing.requirementId === req.id) {
      s.propertyMatches.delete(key);
    }
  }

  if (req.status !== "ACTIVE") {
    req.matchCount = 0;
    return 0;
  }

  let matchedCount = 0;
  const nowIso = new Date().toISOString();

  for (const listing of s.listings.values()) {
    if (listing.status !== "PUBLISHED") continue;
    const rawProp = s.properties.get(listing.propertyId);
    if (!rawProp) continue;

    const adaptedProp = buildAdaptedProperty(rawProp, s.verificationCases);
    const adaptedListing = buildAdaptedListing(listing);

    const hardCheck = evaluateHardConstraints(
      req,
      adaptedProp,
      adaptedListing as unknown as Parameters<typeof evaluateHardConstraints>[2]
    );
    const { overallScore, scores, explanation } = calculateMatchScore(
      req,
      adaptedProp,
      adaptedListing,
      s.matchingWeights
    );

    const isViable =
      hardCheck.passed && overallScore >= (s.matchingWeights.minMatchThresholdPct ?? 60);

    if (isViable) {
      const matchId = `match_${req.id}_${adaptedProp.id}_${listing.id}`;
      s.propertyMatches.set(matchId, {
        id: matchId,
        requirementId: req.id,
        propertyId: adaptedProp.id,
        listingId: listing.id,
        propertyTitle: adaptedProp.title,
        propertyCity: adaptedProp.address?.city || "",
        propertyPrice: listing.askingPriceLkr || 0,
        propertyCurrency: "LKR",
        propertyImage: adaptedProp.images?.[0]?.url || "/assets/products/showroom.jpg",
        propertyType: adaptedProp.propertyType,
        propertySubtype: adaptedProp.subtype,
        verificationLevel: adaptedProp.verificationLevel ?? 5,
        overallScore,
        budgetScore: scores.budgetScore,
        locationScore: scores.locationScore,
        typeScore: scores.typeScore,
        sizeScore: scores.sizeScore,
        featuresScore: scores.featuresScore,
        availabilityScore: scores.availabilityScore,
        verificationScore: scores.verificationScore,
        preferenceScore: scores.preferenceScore,
        hardConstraintsPassed: true,
        explanation,
        matchStatus: "NEW",
        calculatedAt: nowIso,
        updatedAt: nowIso,
      });
      matchedCount++;
    }
  }

  req.matchCount = matchedCount;
  return matchedCount;
}

let initialMatchesSynced = false;
function ensureInitialMatchesSynced() {
  if (initialMatchesSynced) return;
  initialMatchesSynced = true;
  const s = getMasterStore();
  if (s.propertyMatches.size === 0) {
    for (const req of s.customerRequirements.values()) {
      calculateMatchesForRequirement(req);
    }
  }
}

export const RequirementMarketplaceStore = {
  listRequirements(filters?: {
    purpose?: string;
    propertyType?: string;
    city?: string;
    minBudget?: number;
    maxBudget?: number;
    status?: string;
    visibility?: string;
    search?: string;
    includePrivateDetails?: boolean;
  }): CustomerRequirementRecord[] {
    ensureInitialMatchesSynced();
    const s = getMasterStore();
    let list = Array.from(s.customerRequirements.values());

    if (filters?.status && filters.status !== "ALL") {
      list = list.filter((r) => r.status === filters.status);
    } else {
      list = list.filter((r) => r.status !== "ARCHIVED");
    }

    if (filters?.purpose && filters.purpose !== "ALL") {
      const pUpper = filters.purpose.toUpperCase();
      list = list.filter((r) => r.purpose === pUpper);
    }

    if (filters?.propertyType && filters.propertyType !== "ALL") {
      const ptUpper = filters.propertyType.toUpperCase();
      list = list.filter((r) => String(r.propertyType).toUpperCase() === ptUpper);
    }

    if (filters?.city && filters.city.trim()) {
      const cLower = filters.city.trim().toLowerCase();
      list = list.filter((r) =>
        r.locations.some(
          (l) =>
            l.city.toLowerCase().includes(cLower) ||
            (l.district || "").toLowerCase().includes(cLower)
        )
      );
    }

    if (typeof filters?.minBudget === "number" && !Number.isNaN(filters.minBudget)) {
      const minB = filters.minBudget;
      list = list.filter((r) => r.maxBudget >= minB);
    }

    if (typeof filters?.maxBudget === "number" && !Number.isNaN(filters.maxBudget)) {
      const maxB = filters.maxBudget;
      list = list.filter((r) => r.minBudget <= maxB);
    }

    if (filters?.visibility && filters.visibility !== "ALL") {
      list = list.filter((r) => r.visibility === filters.visibility);
    }

    if (filters?.search && filters.search.trim()) {
      const q = filters.search.trim().toLowerCase();
      list = list.filter((r) => {
        const locText = r.locations.map((l) => `${l.city} ${l.district || ""}`).join(" ");
        const hay = `${r.title} ${r.requirementCode} ${r.propertySubtype || ""} ${r.notes || ""} ${locText}`.toLowerCase();
        return hay.includes(q);
      });
    }

    return list
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      .map((r) => sanitizeRequirement(r, filters?.includePrivateDetails));
  },

  getRequirementById(id: string, includePrivateDetails = false): CustomerRequirementRecord | null {
    ensureInitialMatchesSynced();
    const s = getMasterStore();
    const req =
      s.customerRequirements.get(id) ||
      Array.from(s.customerRequirements.values()).find((r) => r.requirementCode === id);
    if (!req) return null;
    return sanitizeRequirement(req, includePrivateDetails);
  },

  createRequirement(payload: Partial<CustomerRequirementRecord>): CustomerRequirementRecord {
    ensureInitialMatchesSynced();
    const s = getMasterStore();
    const nowIso = new Date().toISOString();

    const seqNum = s.customerRequirements.size + 1;
    const requirementCode = `REQ-${new Date().getFullYear()}-${String(seqNum).padStart(3, "0")}`;
    const id = payload.id || `req-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const primaryCity = payload.locations?.[0]?.city || "Colombo";
    const customerName = payload.customerName || "Verified Client";

    const maxBudget = Number(payload.maxBudget || 0);
    const minBudget = Number(payload.minBudget || Math.round(maxBudget * 0.7));

    const record: CustomerRequirementRecord = {
      id,
      requirementCode,
      customerId: payload.customerId,
      customerName,
      customerEmail: payload.customerEmail || "client@affaribridge.lk",
      customerPhone: payload.customerPhone || "",
      customerMaskedAlias:
        payload.customerMaskedAlias ||
        generateCustomerMaskedAlias(customerName, primaryCity, requirementCode),
      title: String(payload.title || "Untitled Property Requirement"),
      purpose: (payload.purpose || "BUY") as CustomerRequirementRecord["purpose"],
      propertyType: payload.propertyType || "RESIDENTIAL",
      propertySubtype: payload.propertySubtype,
      minBudget,
      maxBudget,
      currency: payload.currency || "LKR",
      minSize: payload.minSize ? Number(payload.minSize) : undefined,
      maxSize: payload.maxSize ? Number(payload.maxSize) : undefined,
      sizeUnit: payload.sizeUnit || "sqft",
      bedroomsMin: payload.bedroomsMin ? Number(payload.bedroomsMin) : undefined,
      bathroomsMin: payload.bathroomsMin ? Number(payload.bathroomsMin) : undefined,
      parkingMin: payload.parkingMin ? Number(payload.parkingMin) : undefined,
      preferredTransactionDate: payload.preferredTransactionDate,
      financingStatus: payload.financingStatus || "CASH_BUYER",
      nonNegotiableConditions: Array.isArray(payload.nonNegotiableConditions)
        ? payload.nonNegotiableConditions
        : [],
      status: payload.status || "ACTIVE",
      visibility: payload.visibility || s.matchingWeights.defaultVisibility || "PUBLIC",
      notes: payload.notes,
      locations: Array.isArray(payload.locations) ? payload.locations : [],
      features: Array.isArray(payload.features) ? payload.features : [],
      budgets: payload.budgets || {
        id: `budg-${Date.now()}`,
        requirementId: id,
        minAmount: minBudget,
        maxAmount: maxBudget,
        targetAmount: Math.round((minBudget + maxBudget) / 2),
        currency: payload.currency || "LKR",
        maxFlexibilityPct: 10,
      },
      preferences: Array.isArray(payload.preferences) ? payload.preferences : [],
      matchCount: 0,
      offerCount: 0,
      expiresAt: payload.expiresAt || new Date(Date.now() + 60 * 86400_000).toISOString(),
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    s.customerRequirements.set(record.id, record);
    calculateMatchesForRequirement(record);

    if (record.matchCount > 0) {
      s.matchNotifications.push({
        id: `mnotif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        recipientId: record.customerId,
        recipientType: "CUSTOMER",
        notificationType: "NEW_MATCHES_FOUND",
        requirementId: record.id,
        title: `${record.matchCount} Verified Properties Matched`,
        message: `Your requirement "${record.title}" matched ${record.matchCount} verified listings.`,
        channel: "IN_APP",
        isRead: false,
        createdAt: nowIso,
      });
    }

    return sanitizeRequirement(record, true);
  },

  updateRequirement(id: string, patch: Partial<CustomerRequirementRecord>): CustomerRequirementRecord {
    ensureInitialMatchesSynced();
    const s = getMasterStore();
    const existing = s.customerRequirements.get(id);
    if (!existing) {
      throw new Error(`Requirement "${id}" not found.`);
    }

    const updated: CustomerRequirementRecord = {
      ...existing,
      ...patch,
      id: existing.id,
      requirementCode: existing.requirementCode,
      updatedAt: new Date().toISOString(),
    };

    if (typeof patch.minBudget === "number" || typeof patch.maxBudget === "number") {
      updated.budgets = {
        ...(existing.budgets || {
          minAmount: updated.minBudget,
          maxAmount: updated.maxBudget,
          currency: updated.currency,
          maxFlexibilityPct: 10,
        }),
        minAmount: updated.minBudget,
        maxAmount: updated.maxBudget,
        targetAmount: Math.round((updated.minBudget + updated.maxBudget) / 2),
      };
    }

    s.customerRequirements.set(id, updated);
    calculateMatchesForRequirement(updated);

    return sanitizeRequirement(updated, true);
  },

  updateRequirementStatus(id: string, status: RequirementStatus): CustomerRequirementRecord {
    ensureInitialMatchesSynced();
    const s = getMasterStore();
    const existing = s.customerRequirements.get(id);
    if (!existing) {
      throw new Error(`Requirement "${id}" not found.`);
    }
    existing.status = status;
    existing.updatedAt = new Date().toISOString();
    if (status !== "ACTIVE") {
      for (const [mKey, m] of s.propertyMatches.entries()) {
        if (m.requirementId === id) {
          s.propertyMatches.delete(mKey);
        }
      }
      existing.matchCount = 0;
    } else {
      calculateMatchesForRequirement(existing);
    }
    return sanitizeRequirement(existing, true);
  },

  deleteRequirement(id: string): boolean {
    ensureInitialMatchesSynced();
    const s = getMasterStore();
    const existing = s.customerRequirements.get(id);
    if (!existing) return false;
    existing.status = "ARCHIVED";
    existing.updatedAt = new Date().toISOString();
    for (const [mKey, m] of s.propertyMatches.entries()) {
      if (m.requirementId === id) {
        s.propertyMatches.delete(mKey);
      }
    }
    existing.matchCount = 0;
    return true;
  },

  listMatches(filters?: {
    requirementId?: string;
    propertyId?: string;
    minScore?: number;
    status?: string;
  }): PropertyMatchRecord[] {
    ensureInitialMatchesSynced();
    const s = getMasterStore();
    let list = Array.from(s.propertyMatches.values());

    if (filters?.requirementId) {
      list = list.filter((m) => m.requirementId === filters.requirementId);
    }
    if (filters?.propertyId) {
      list = list.filter((m) => m.propertyId === filters.propertyId);
    }
    if (typeof filters?.minScore === "number" && !Number.isNaN(filters.minScore)) {
      const minS = filters.minScore;
      list = list.filter((m) => m.overallScore >= minS);
    }
    if (filters?.status && filters.status !== "ALL") {
      list = list.filter((m) => m.matchStatus === filters.status);
    }

    return list.sort((a, b) => b.overallScore - a.overallScore);
  },

  getMatchById(id: string): PropertyMatchRecord | null {
    ensureInitialMatchesSynced();
    const s = getMasterStore();
    return s.propertyMatches.get(id) || null;
  },

  recordMatchFeedback(
    matchId: string,
    customerId: number | undefined,
    feedbackType: MatchFeedbackType | string,
    notes = ""
  ): PropertyMatchRecord {
    ensureInitialMatchesSynced();
    const s = getMasterStore();
    const match = s.propertyMatches.get(matchId);
    if (!match) {
      throw new Error(`Match record "${matchId}" not found.`);
    }

    const nowIso = new Date().toISOString();
    s.matchFeedback.push({
      id: `fb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      matchId,
      customerId,
      feedbackType,
      notes,
      createdAt: nowIso,
    });

    if (feedbackType === "SHORTLISTED") {
      match.matchStatus = "SHORTLISTED";
    } else if (feedbackType === "ACCEPTED") {
      match.matchStatus = "OFFER_SUBMITTED";
    } else if (feedbackType === "INFO_REQUESTED") {
      match.matchStatus = "VIEWED";
    } else if (
      feedbackType === "REJECTED" ||
      feedbackType === "NOT_RELEVANT" ||
      feedbackType === "PRICE_HIGH"
    ) {
      match.matchStatus = "DISMISSED";
    }

    match.updatedAt = nowIso;
    return match;
  },

  recalculateAllMatches(triggeredBy = "MANUAL_TRIGGER"): MatchingJobRecord {
    ensureInitialMatchesSynced();
    const s = getMasterStore();
    const startedMs = Date.now();
    const createdAt = new Date().toISOString();

    let totalMatches = 0;
    let requirementsProcessed = 0;
    for (const req of s.customerRequirements.values()) {
      requirementsProcessed++;
      totalMatches += calculateMatchesForRequirement(req);
    }

    const finishedAt = new Date().toISOString();
    const job: MatchingJobRecord = {
      id: `job-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      jobType: "FULL_RECALCULATION",
      triggeredBy,
      status: "COMPLETED",
      requirementsProcessed,
      propertiesCompared: s.properties.size,
      matchesFound: totalMatches,
      executionDurationMs: Math.max(1, Date.now() - startedMs),
      createdAt,
      finishedAt,
    };

    s.matchingJobs.unshift(job);
    return job;
  },

  listOffers(filters?: {
    requirementId?: string;
    propertyId?: string;
    respondentId?: number;
    status?: string;
  }): RequirementOfferRecord[] {
    ensureInitialMatchesSynced();
    const s = getMasterStore();
    let list = Array.from(s.requirementOffers.values());

    if (filters?.requirementId) {
      list = list.filter((o) => o.requirementId === filters.requirementId);
    }
    if (filters?.propertyId) {
      list = list.filter((o) => o.propertyId === filters.propertyId);
    }
    if (typeof filters?.respondentId === "number" && !Number.isNaN(filters.respondentId)) {
      list = list.filter((o) => o.respondentId === filters.respondentId);
    }
    if (filters?.status && filters.status !== "ALL") {
      list = list.filter((o) => o.status === filters.status);
    }

    return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },

  createOffer(payload: {
    requirementId: string;
    propertyId: string;
    listingId?: string;
    respondentId: number;
    respondentRole: RequirementOfferRecord["respondentRole"];
    respondentName: string;
    respondentVerificationBadge?: string;
    offeredPrice: number;
    currency?: string;
    pitchMessage: string;
    proposedTransactionDate?: string;
  }): RequirementOfferRecord {
    ensureInitialMatchesSynced();
    const s = getMasterStore();
    const req = s.customerRequirements.get(payload.requirementId);
    if (!req) {
      throw new Error(`Requirement "${payload.requirementId}" not found.`);
    }

    const fingerprint = generateOfferFingerprint(
      payload.requirementId,
      payload.propertyId,
      payload.respondentId
    );

    // Block duplicate active offers from the same respondent on the same requirement + property
    for (const existing of s.requirementOffers.values()) {
      if (
        existing.duplicateFingerprint === fingerprint &&
        existing.status !== "WITHDRAWN" &&
        existing.status !== "REJECTED"
      ) {
        throw new Error(
          `DUPLICATE_OFFER: You have already submitted an active proposal for requirement "${payload.requirementId}" with property "${payload.propertyId}".`
        );
      }
    }

    // Simple daily rate-limit protection per respondent
    const oneDayAgo = Date.now() - 86_400_000;
    let recentCount = 0;
    for (const existing of s.requirementOffers.values()) {
      if (
        existing.respondentId === payload.respondentId &&
        new Date(existing.createdAt).getTime() >= oneDayAgo
      ) {
        recentCount++;
      }
    }
    if (recentCount >= 25) {
      throw new Error("RATE_LIMIT_EXCEEDED: Maximum daily proposal submissions exceeded.");
    }

    const prop = s.properties.get(payload.propertyId);
    const adaptedProp = prop ? buildAdaptedProperty(prop, s.verificationCases) : null;
    const nowIso = new Date().toISOString();

    const offer: RequirementOfferRecord = {
      id: `offer-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      requirementId: payload.requirementId,
      propertyId: payload.propertyId,
      listingId: payload.listingId || `lst-${payload.propertyId}`,
      respondentId: payload.respondentId,
      respondentRole: payload.respondentRole || "VERIFIED_AGENT",
      respondentName: payload.respondentName,
      respondentVerificationBadge: payload.respondentVerificationBadge || "CERTIFIED_AGENT",
      offeredPrice: Number(payload.offeredPrice),
      currency: payload.currency || "LKR",
      pitchMessage: payload.pitchMessage,
      proposedTransactionDate: payload.proposedTransactionDate,
      status: "SUBMITTED",
      duplicateFingerprint: fingerprint,
      propertySummary: adaptedProp
        ? {
            title: adaptedProp.title,
            city: adaptedProp.address?.city || "",
            type: adaptedProp.propertyType,
            bedrooms: adaptedProp.bedrooms,
            bathrooms: adaptedProp.bathrooms,
            imageUrl: adaptedProp.images?.[0]?.url || "/assets/products/showroom.jpg",
            verificationLevel: adaptedProp.verificationLevel ?? 5,
          }
        : undefined,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    s.requirementOffers.set(offer.id, offer);
    req.offerCount = (req.offerCount || 0) + 1;
    req.updatedAt = nowIso;

    s.matchNotifications.push({
      id: `mnotif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      recipientId: req.customerId,
      recipientType: "CUSTOMER",
      notificationType: "NEW_OFFER_RECEIVED",
      requirementId: req.id,
      offerId: offer.id,
      title: `New Verified Proposal for ${req.requirementCode}`,
      message: `${offer.respondentName} submitted a proposal at ${offer.currency} ${offer.offeredPrice.toLocaleString()}.`,
      channel: "IN_APP",
      isRead: false,
      createdAt: nowIso,
    });

    return offer;
  },

  updateOfferStatus(
    id: string,
    status: OfferStatus,
    customerResponseNotes = ""
  ): RequirementOfferRecord {
    ensureInitialMatchesSynced();
    const s = getMasterStore();
    const offer = s.requirementOffers.get(id);
    if (!offer) {
      throw new Error(`Proposal "${id}" not found.`);
    }

    const nowIso = new Date().toISOString();
    offer.status = status;
    offer.customerResponseNotes = customerResponseNotes;
    offer.updatedAt = nowIso;

    s.matchNotifications.push({
      id: `mnotif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      recipientId: offer.respondentId,
      recipientType: "AGENT",
      notificationType: "OFFER_STATUS_CHANGED",
      requirementId: offer.requirementId,
      offerId: offer.id,
      title: `Proposal ${status}`,
      message: `Client updated your proposal status to ${status}.`,
      channel: "IN_APP",
      isRead: false,
      createdAt: nowIso,
    });

    return offer;
  },

  getMatchingWeights(): MatchingWeightsConfig {
    const s = getMasterStore();
    return { ...s.matchingWeights };
  },

  updateMatchingWeights(
    patch: Partial<MatchingWeightsConfig>,
    recalculateImmediately = true
  ): MatchingWeightsConfig {
    const s = getMasterStore();
    const numericFields = [
      "budgetWeight",
      "locationWeight",
      "propertyTypeWeight",
      "sizeWeight",
      "requiredFeaturesWeight",
      "availabilityWeight",
      "verificationLevelWeight",
      "customerPreferencesWeight",
      "minMatchThresholdPct",
    ] as const;

    const cleanPatch: Partial<MatchingWeightsConfig> = { ...patch };
    for (const field of numericFields) {
      if (cleanPatch[field] !== undefined) {
        cleanPatch[field] = Number(cleanPatch[field]);
      }
    }

    s.matchingWeights = {
      ...s.matchingWeights,
      ...cleanPatch,
      updatedAt: new Date().toISOString(),
    };

    if (recalculateImmediately) {
      this.recalculateAllMatches("WEIGHT_CONFIGURATION_UPDATE");
    }

    return { ...s.matchingWeights };
  },

  listMatchingRules() {
    const s = getMasterStore();
    return Array.from(s.matchingRules.values());
  },

  listMatchingJobs(): MatchingJobRecord[] {
    const s = getMasterStore();
    return [...s.matchingJobs].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  },

  listMatchNotifications(recipientId?: number) {
    const s = getMasterStore();
    let list = [...s.matchNotifications];
    if (typeof recipientId === "number" && !Number.isNaN(recipientId)) {
      list = list.filter((n) => n.recipientId === recipientId || n.recipientId === undefined);
    }
    return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },
};
