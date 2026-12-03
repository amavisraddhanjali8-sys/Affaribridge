/**
 * AFFARI BRIDGE - INTELLIGENT PROPERTY REQUIREMENT MARKETPLACE ROUTES
 * Mounts endpoints for:
 * - /api/v1/requirements
 * - /api/v1/matches
 * - /api/v1/requirement-offers
 * - /api/v1/admin/matching/*
 */

import { Router, type Request, type Response } from "express";
import { optionalAuth, type AuthRequest } from "../middleware/auth.ts";
import { RequirementMarketplaceStore } from "../db/requirementMarketplaceStore.ts";
import { type CustomerRequirementRecord } from "../../shared/requirementMarketplaceDomain.ts";

const router = Router();

// ============================================================================
// 1. CUSTOMER REQUIREMENTS ENDPOINTS (/api/v1/requirements)
// ============================================================================

router.get("/requirements", optionalAuth, async (req: Request, res: Response) => {
  try {
    const authUser = (req as AuthRequest).user;
    const isAdmin = authUser?.role === "admin" || authUser?.role === "staff";

    const {
      purpose,
      propertyType,
      city,
      minBudget,
      maxBudget,
      status,
      visibility,
      search,
    } = req.query;

    const list = RequirementMarketplaceStore.listRequirements({
      purpose: purpose ? String(purpose) : undefined,
      propertyType: propertyType ? String(propertyType) : undefined,
      city: city ? String(city) : undefined,
      minBudget: minBudget ? Number(minBudget) : undefined,
      maxBudget: maxBudget ? Number(maxBudget) : undefined,
      status: status ? String(status) : undefined,
      visibility: visibility ? String(visibility) : undefined,
      search: search ? String(search) : undefined,
      includePrivateDetails: isAdmin,
    });

    return res.json({
      requirements: list,
      total: list.length,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return res.status(500).json({ error: (err as Error).message });
  }
});

router.get("/requirements/:id", optionalAuth, async (req: Request, res: Response) => {
  try {
    const authUser = (req as AuthRequest).user;
    const isAdmin = authUser?.role === "admin" || authUser?.role === "staff";

    const requirement = RequirementMarketplaceStore.getRequirementById(req.params.id, isAdmin);
    if (!requirement) {
      return res.status(404).json({ error: `Requirement "${req.params.id}" not found.` });
    }

    const matches = RequirementMarketplaceStore.listMatches({ requirementId: req.params.id });
    const offers = RequirementMarketplaceStore.listOffers({ requirementId: req.params.id });

    return res.json({
      requirement,
      matches,
      offers,
      matchesCount: matches.length,
      offersCount: offers.length,
    });
  } catch (err) {
    return res.status(500).json({ error: (err as Error).message });
  }
});

router.post("/requirements", optionalAuth, async (req: Request, res: Response) => {
  try {
    const body = req.body || {};
    if (!body.title || !body.purpose || !body.maxBudget) {
      return res.status(400).json({
        error: "Missing required fields: title, purpose (BUY/RENT/LEASE/INVEST), and maxBudget are mandatory.",
      });
    }

    const authUser = (req as AuthRequest).user;
    const payload: Partial<CustomerRequirementRecord> = {
      ...body,
      customerId: authUser?.userId ? Number(authUser.userId) : body.customerId || 101,
      customerName: body.customerName || authUser?.name || "Verified Client",
      customerEmail: body.customerEmail || authUser?.email || "client@affaribridge.lk",
      customerPhone: body.customerPhone || "",
    };

    const requirement = RequirementMarketplaceStore.createRequirement(payload);
    const initialMatches = RequirementMarketplaceStore.listMatches({ requirementId: requirement.id });

    return res.status(201).json({
      message: "Customer requirement published to marketplace successfully! Matches have been calculated automatically.",
      requirement,
      initialMatchesCount: initialMatches.length,
      initialMatches: initialMatches.slice(0, 5),
    });
  } catch (err) {
    return res.status(400).json({ error: (err as Error).message });
  }
});

router.put("/requirements/:id", optionalAuth, async (req: Request, res: Response) => {
  try {
    const updated = RequirementMarketplaceStore.updateRequirement(req.params.id, req.body || {});
    const matches = RequirementMarketplaceStore.listMatches({ requirementId: updated.id });

    return res.json({
      message: "Requirement updated and matches recalculated automatically.",
      requirement: updated,
      matchesCount: matches.length,
    });
  } catch (err) {
    return res.status(400).json({ error: (err as Error).message });
  }
});

router.patch("/requirements/:id/status", optionalAuth, async (req: Request, res: Response) => {
  try {
    const { status } = req.body || {};
    if (!status) {
      return res.status(400).json({ error: "status is required." });
    }
    const updated = RequirementMarketplaceStore.updateRequirementStatus(req.params.id, status);
    return res.json({
      message: `Requirement status updated to ${status}.`,
      requirement: updated,
    });
  } catch (err) {
    return res.status(400).json({ error: (err as Error).message });
  }
});

router.delete("/requirements/:id", optionalAuth, async (req: Request, res: Response) => {
  try {
    const ok = RequirementMarketplaceStore.deleteRequirement(req.params.id);
    if (!ok) {
      return res.status(404).json({ error: `Requirement "${req.params.id}" not found.` });
    }
    return res.json({ message: "Requirement archived successfully." });
  } catch (err) {
    return res.status(500).json({ error: (err as Error).message });
  }
});

router.get("/requirements/:id/matches", async (req: Request, res: Response) => {
  try {
    const matches = RequirementMarketplaceStore.listMatches({ requirementId: req.params.id });
    return res.json({
      requirementId: req.params.id,
      matches,
      total: matches.length,
    });
  } catch (err) {
    return res.status(500).json({ error: (err as Error).message });
  }
});

router.get("/requirements/:id/offers", async (req: Request, res: Response) => {
  try {
    const offers = RequirementMarketplaceStore.listOffers({ requirementId: req.params.id });
    return res.json({
      requirementId: req.params.id,
      offers,
      total: offers.length,
    });
  } catch (err) {
    return res.status(500).json({ error: (err as Error).message });
  }
});

// ============================================================================
// 2. MATCHES ENGINE ENDPOINTS (/api/v1/matches)
// ============================================================================

router.get("/matches", async (req: Request, res: Response) => {
  try {
    const { requirementId, propertyId, minScore, status } = req.query;
    const matches = RequirementMarketplaceStore.listMatches({
      requirementId: requirementId ? String(requirementId) : undefined,
      propertyId: propertyId ? String(propertyId) : undefined,
      minScore: minScore ? Number(minScore) : undefined,
      status: status ? String(status) : undefined,
    });

    return res.json({
      matches,
      total: matches.length,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return res.status(500).json({ error: (err as Error).message });
  }
});

router.get("/matches/:id", async (req: Request, res: Response) => {
  try {
    const match = RequirementMarketplaceStore.getMatchById(req.params.id);
    if (!match) {
      return res.status(404).json({ error: `Match record "${req.params.id}" not found.` });
    }
    return res.json({ match });
  } catch (err) {
    return res.status(500).json({ error: (err as Error).message });
  }
});

router.post("/matches/:id/feedback", optionalAuth, async (req: Request, res: Response) => {
  try {
    const authUser = (req as AuthRequest).user;
    const { feedbackType, notes } = req.body || {};
    if (!feedbackType) {
      return res.status(400).json({ error: "feedbackType (SHORTLISTED, REJECTED, INFO_REQUESTED, ACCEPTED) is required." });
    }

    const updated = RequirementMarketplaceStore.recordMatchFeedback(
      req.params.id,
      authUser?.userId ? Number(authUser.userId) : undefined,
      feedbackType,
      notes || ""
    );

    return res.json({
      message: `Feedback recorded: match marked as ${feedbackType}.`,
      match: updated,
    });
  } catch (err) {
    return res.status(400).json({ error: (err as Error).message });
  }
});

router.post("/matches/recalculate", optionalAuth, async (req: Request, res: Response) => {
  try {
    const triggeredBy = req.body?.triggeredBy || "MANUAL_TRIGGER";
    const job = RequirementMarketplaceStore.recalculateAllMatches(triggeredBy);
    return res.json({
      message: "Property requirement matching recalculation completed successfully.",
      job,
    });
  } catch (err) {
    return res.status(500).json({ error: (err as Error).message });
  }
});

// ============================================================================
// 3. REQUIREMENT OFFERS & PROPOSALS (/api/v1/requirement-offers)
// ============================================================================

router.get("/requirement-offers", async (req: Request, res: Response) => {
  try {
    const { requirementId, propertyId, respondentId, status } = req.query;
    const offers = RequirementMarketplaceStore.listOffers({
      requirementId: requirementId ? String(requirementId) : undefined,
      propertyId: propertyId ? String(propertyId) : undefined,
      respondentId: respondentId ? Number(respondentId) : undefined,
      status: status ? String(status) : undefined,
    });

    return res.json({
      offers,
      total: offers.length,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return res.status(500).json({ error: (err as Error).message });
  }
});

router.get("/requirement-offers/:id", async (req: Request, res: Response) => {
  try {
    const offers = RequirementMarketplaceStore.listOffers();
    const offer = offers.find((o) => o.id === req.params.id);
    if (!offer) {
      return res.status(404).json({ error: `Offer "${req.params.id}" not found.` });
    }
    return res.json({ offer });
  } catch (err) {
    return res.status(500).json({ error: (err as Error).message });
  }
});

router.post("/requirement-offers", optionalAuth, async (req: Request, res: Response) => {
  try {
    const authUser = (req as AuthRequest).user;
    const {
      requirementId,
      propertyId,
      listingId,
      offeredPrice,
      currency,
      pitchMessage,
      proposedTransactionDate,
      respondentRole,
      respondentName,
      respondentVerificationBadge,
    } = req.body || {};

    if (!requirementId || !propertyId || !offeredPrice || !pitchMessage) {
      return res.status(400).json({
        error: "Missing required fields: requirementId, propertyId, offeredPrice, and pitchMessage are mandatory.",
      });
    }

    const respondentId = authUser?.userId ? Number(authUser.userId) : req.body?.respondentId || 10;
    const defaultName = authUser?.name || respondentName || "Certified Real Estate Agent";

    const offer = RequirementMarketplaceStore.createOffer({
      requirementId,
      propertyId,
      listingId,
      respondentId,
      respondentRole: respondentRole || "VERIFIED_AGENT",
      respondentName: defaultName,
      respondentVerificationBadge: respondentVerificationBadge || "CERTIFIED_AGENT",
      offeredPrice: Number(offeredPrice),
      currency: currency || "LKR",
      pitchMessage: String(pitchMessage).trim(),
      proposedTransactionDate,
    });

    return res.status(201).json({
      message: "Proposal submitted to client successfully without exposing private contact credentials.",
      offer,
    });
  } catch (err) {
    const msg = (err as Error).message;
    if (msg.includes("DUPLICATE_OFFER")) {
      return res.status(409).json({ error: "DUPLICATE_OFFER", message: msg });
    }
    if (msg.includes("RATE_LIMIT_EXCEEDED")) {
      return res.status(429).json({ error: "RATE_LIMIT_EXCEEDED", message: msg });
    }
    return res.status(400).json({ error: msg });
  }
});

router.patch("/requirement-offers/:id/status", optionalAuth, async (req: Request, res: Response) => {
  try {
    const { status, customerResponseNotes } = req.body || {};
    if (!status) {
      return res.status(400).json({ error: "status is required." });
    }

    const updated = RequirementMarketplaceStore.updateOfferStatus(
      req.params.id,
      status,
      customerResponseNotes || ""
    );

    return res.json({
      message: `Proposal status updated to ${status}.`,
      offer: updated,
    });
  } catch (err) {
    return res.status(400).json({ error: (err as Error).message });
  }
});

// ============================================================================
// 4. ADMINISTRATIVE MATCHING WEIGHTS & GOVERNANCE (/api/v1/admin/matching/*)
// ============================================================================

router.get("/admin/matching/weights", (_req: Request, res: Response) => {
  try {
    const weights = RequirementMarketplaceStore.getMatchingWeights();
    return res.json({ weights });
  } catch (err) {
    return res.status(500).json({ error: (err as Error).message });
  }
});

router.put("/admin/matching/weights", async (req: Request, res: Response) => {
  try {
    const body = req.body || {};
    const recalculateImmediately = body.recalculateImmediately !== false;
    const updated = RequirementMarketplaceStore.updateMatchingWeights(body, recalculateImmediately);
    return res.json({
      message: "Matching weights and eligibility criteria updated successfully.",
      weights: updated,
      recalculated: recalculateImmediately,
    });
  } catch (err) {
    return res.status(400).json({ error: (err as Error).message });
  }
});

router.get("/admin/matching/rules", (_req: Request, res: Response) => {
  try {
    const rules = RequirementMarketplaceStore.listMatchingRules();
    return res.json({ rules, total: rules.length });
  } catch (err) {
    return res.status(500).json({ error: (err as Error).message });
  }
});

router.get("/admin/matching/jobs", (_req: Request, res: Response) => {
  try {
    const jobs = RequirementMarketplaceStore.listMatchingJobs();
    return res.json({ jobs, total: jobs.length });
  } catch (err) {
    return res.status(500).json({ error: (err as Error).message });
  }
});

router.get("/admin/matching/notifications", optionalAuth, (req: Request, res: Response) => {
  try {
    const authUser = (req as AuthRequest).user;
    const recipientId = req.query.recipientId ? Number(req.query.recipientId) : authUser?.userId ? Number(authUser.userId) : undefined;
    const notifs = RequirementMarketplaceStore.listMatchNotifications(recipientId);
    return res.json({ notifications: notifs, total: notifs.length });
  } catch (err) {
    return res.status(500).json({ error: (err as Error).message });
  }
});

export default router;
