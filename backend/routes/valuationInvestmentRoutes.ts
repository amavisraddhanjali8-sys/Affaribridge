import { Router, type NextFunction, type Request, type Response } from "express";
import { optionalAuth, type AuthRequest } from "../middleware/auth.ts";
import { verifySignedToken } from "../utils/securityHelpers.ts";
import { iamStore } from "../db/iamStore.ts";
import type { IamTokenPayload } from "../middleware/iamAuth.ts";
import {
  ValuationInvestmentStore,
  ValuationValidationError,
} from "../db/valuationInvestmentStore.ts";
import {
  INVESTMENT_NON_GUARANTEE_DISCLAIMER,
  type ValuationMethodKey,
  type ValuationRequestStatus,
} from "../../shared/valuationInvestmentDomain.ts";

const router = Router();

const ADMIN_ROLES = new Set(["admin", "super_admin", "staff", "compliance_officer", "finance_officer"]);
const VALUER_ROLES = new Set(["valuer", "surveyor", "admin", "super_admin"]);

interface ResolvedActor {
  authenticated: boolean;
  userId: number | null;
  email: string;
  name: string;
  approvedRoles: string[];
  isAdmin: boolean;
}

async function resolveValuationActor(req: Request): Promise<ResolvedActor> {
  const authReq = req as AuthRequest;
  if (authReq.user) {
    const r = String(authReq.user.role || "customer").toLowerCase();
    return {
      authenticated: true,
      userId: authReq.user.userId ?? null,
      email: authReq.user.email.toLowerCase(),
      name: authReq.user.name || authReq.user.email,
      approvedRoles: [r],
      isAdmin: ADMIN_ROLES.has(r),
    };
  }

  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim();
    const iamPayload = verifySignedToken<IamTokenPayload>(token);
    if (iamPayload && iamPayload.tokenType === "access") {
      const iamUser = await iamStore.findUserById(iamPayload.sub).catch(() => null);
      if (iamUser && iamUser.status === "ACTIVE") {
        const approved = await iamStore.listApprovedRolesForUser(iamUser.id).catch(() => []);
        const roleKeys =
          approved.length > 0
            ? approved.map((r) => r.roleKey)
            : iamPayload.approvedRoleKeys || [];
        return {
          authenticated: true,
          userId: iamUser.id,
          email: iamUser.email.toLowerCase(),
          name: iamUser.name || iamUser.email,
          approvedRoles: roleKeys,
          isAdmin: roleKeys.some((k) => ADMIN_ROLES.has(k)),
        };
      }
    }
  }

  return {
    authenticated: false,
    userId: null,
    email: "",
    name: "",
    approvedRoles: [],
    isAdmin: false,
  };
}

function handleValuationError(err: unknown, res: Response, next: NextFunction) {
  if (err instanceof ValuationValidationError) {
    return res.status(err.statusCode).json({ error: err.code, message: err.message });
  }
  return next(err);
}

// ============================================================================
// 1. VALUATION METHODS & ADMIN GOVERNANCE
// ============================================================================
router.get("/valuations/admin/config", optionalAuth, async (_req: Request, res: Response) => {
  const config = await ValuationInvestmentStore.getAdminConfig();
  return res.json({ config, disclaimer: INVESTMENT_NON_GUARANTEE_DISCLAIMER });
});

router.put("/valuations/admin/config", optionalAuth, async (req: Request, res: Response) => {
  const actor = await resolveValuationActor(req);
  if (!actor.authenticated || !actor.isAdmin) {
    return res.status(403).json({ message: "Administrator role required to configure valuation rules." });
  }
  const config = await ValuationInvestmentStore.updateAdminConfig(req.body || {}, actor.email);
  return res.json({ message: "Valuation governance configuration saved.", config });
});

router.get("/valuations/methods", (_req: Request, res: Response) => {
  return res.json({
    methods: ValuationInvestmentStore.listMethods(),
    disclaimer: INVESTMENT_NON_GUARANTEE_DISCLAIMER,
  });
});

router.patch("/valuations/methods/:methodKey", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveValuationActor(req);
    if (!actor.authenticated || !actor.isAdmin) {
      return res.status(403).json({ message: "Administrator role required to update valuation methods." });
    }
    const updated = ValuationInvestmentStore.updateMethodFee(
      req.params.methodKey as ValuationMethodKey,
      req.body || {}
    );
    return res.json({ method: updated });
  } catch (err) {
    return handleValuationError(err, res, next);
  }
});

// ============================================================================
// 2. VALUATION REQUESTS, REPORTS, COMPARABLES & ADJUSTMENTS
// ============================================================================
router.get("/valuations/requests", optionalAuth, (req: Request, res: Response) => {
  const requests = ValuationInvestmentStore.listValuationRequests({
    propertyId: typeof req.query.propertyId === "string" ? req.query.propertyId : undefined,
    status: typeof req.query.status === "string" ? req.query.status : undefined,
  });
  return res.json({ requests, disclaimer: INVESTMENT_NON_GUARANTEE_DISCLAIMER });
});

router.post("/valuations/requests", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveValuationActor(req);
    if (!actor.authenticated) {
      return res.status(401).json({ message: "Authentication required to request a property valuation." });
    }
    const body = req.body || {};
    const requestRecord = ValuationInvestmentStore.createValuationRequest({
      propertyId: String(body.propertyId || ""),
      propertyTitle: String(body.propertyTitle || "Subject Property"),
      district: String(body.district || "Colombo"),
      propertyType: body.propertyType || "RESIDENTIAL",
      landExtentPerches: Number(body.landExtentPerches || 0),
      floorAreaSqft: Number(body.floorAreaSqft || 0),
      purpose: body.purpose || "SALE_PRICING",
      methodKey: body.methodKey || "COMPARABLE_SALES",
      requestedByUserId: actor.userId,
      requestedByEmail: actor.email,
      requestedByName: actor.name,
    });
    return res.status(201).json({ request: requestRecord });
  } catch (err) {
    return handleValuationError(err, res, next);
  }
});

router.patch("/valuations/requests/:id/status", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveValuationActor(req);
    if (!actor.authenticated || !actor.approvedRoles.some((r) => VALUER_ROLES.has(r))) {
      return res.status(403).json({ message: "Approved Valuer or Administrator role required." });
    }
    const updated = ValuationInvestmentStore.updateRequestStatus(
      Number(req.params.id),
      req.body?.status as ValuationRequestStatus
    );
    return res.json({ request: updated });
  } catch (err) {
    return handleValuationError(err, res, next);
  }
});

router.get("/valuations/reports", (_req: Request, res: Response) => {
  return res.json({
    reports: ValuationInvestmentStore.listReports(),
    disclaimer: INVESTMENT_NON_GUARANTEE_DISCLAIMER,
  });
});

router.post("/valuations/reports", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveValuationActor(req);
    if (!actor.authenticated || !actor.approvedRoles.some((r) => VALUER_ROLES.has(r))) {
      return res.status(403).json({ message: "Approved Valuer or Administrator role required to issue valuation reports." });
    }
    const body = req.body || {};
    const report = ValuationInvestmentStore.issueValuationReport({
      valuationRequestId: Number(body.valuationRequestId),
      dataCategory: body.dataCategory || "CERTIFIED_VALUATION",
      assessedMarketValueLkr: Number(body.assessedMarketValueLkr),
      forcedSaleValueLkr: body.forcedSaleValueLkr ? Number(body.forcedSaleValueLkr) : undefined,
      confidenceLevel: body.confidenceLevel,
      assumptions: Array.isArray(body.assumptions) ? body.assumptions : [],
      confidenceLimitations: String(body.confidenceLimitations || ""),
      valuerName: String(body.valuerName || actor.name),
      valuerLicenseNo: String(body.valuerLicenseNo || ""),
      isCertifiedByHumanValuer: Boolean(body.isCertifiedByHumanValuer),
    });
    return res.status(201).json({ report });
  } catch (err) {
    return handleValuationError(err, res, next);
  }
});

router.post("/valuations/reports/:id/adjustments", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveValuationActor(req);
    if (!actor.authenticated || !actor.approvedRoles.some((r) => VALUER_ROLES.has(r))) {
      return res.status(403).json({ message: "Approved Valuer or Administrator role required." });
    }
    const body = req.body || {};
    const adjustment = ValuationInvestmentStore.addValuationAdjustment({
      valuationReportId: Number(req.params.id),
      comparableId: body.comparableId ? Number(body.comparableId) : null,
      factorName: String(body.factorName || "Market Factor Adjustment"),
      adjustmentPct: Number(body.adjustmentPct || 0),
      adjustmentAmountLkr: Number(body.adjustmentAmountLkr || 0),
      rationale: String(body.rationale || ""),
      createdByEmail: actor.email,
    });
    return res.status(201).json({ adjustment });
  } catch (err) {
    return handleValuationError(err, res, next);
  }
});

router.post("/valuations/automated-estimate", optionalAuth, (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = req.body || {};
    const estimate = ValuationInvestmentStore.generateAutomatedEstimate({
      propertyTitle: String(body.propertyTitle || "Subject Property"),
      district: String(body.district || "Colombo"),
      propertyType: body.propertyType || "RESIDENTIAL",
      floorAreaSqft: Number(body.floorAreaSqft || 2000),
      landExtentPerches: Number(body.landExtentPerches || 12),
    });
    return res.json({ estimate });
  } catch (err) {
    return handleValuationError(err, res, next);
  }
});

// ============================================================================
// 3. MARKET INTELLIGENCE (/api/v1/market-intelligence)
// ============================================================================
router.get("/market-intelligence", (req: Request, res: Response) => {
  const intel = ValuationInvestmentStore.getMarketIntelligence({
    district: typeof req.query.district === "string" ? req.query.district : undefined,
    propertyType: typeof req.query.propertyType === "string" ? req.query.propertyType : undefined,
  });
  return res.json(intel);
});

router.get("/market-intelligence/sources", (_req: Request, res: Response) => {
  return res.json({
    sources: ValuationInvestmentStore.listDataSources(),
    disclaimer: INVESTMENT_NON_GUARANTEE_DISCLAIMER,
  });
});

router.post("/market-intelligence/comparables", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveValuationActor(req);
    if (!actor.authenticated || !actor.approvedRoles.some((r) => VALUER_ROLES.has(r))) {
      return res.status(403).json({ message: "Valuer or Administrator role required to record comparable evidence." });
    }
    const body = req.body || {};
    const comparable = ValuationInvestmentStore.addComparableProperty({
      valuationReportId: body.valuationReportId ? Number(body.valuationReportId) : null,
      propertyTitle: String(body.propertyTitle || "Comparable Property"),
      district: String(body.district || "Colombo"),
      locality: String(body.locality || "Colombo 07"),
      propertyType: body.propertyType || "RESIDENTIAL",
      dataCategory: body.dataCategory || "ASKING_PRICE",
      sourceName: String(body.sourceName || "Affari Verified Feed"),
      observedDate: String(body.observedDate || new Date().toISOString().slice(0, 10)),
      totalPriceLkr: Number(body.totalPriceLkr || 1),
      floorAreaSqft: Number(body.floorAreaSqft || 0),
      landExtentPerches: Number(body.landExtentPerches || 0),
      distanceKm: Number(body.distanceKm || 1),
      similarityScore: Number(body.similarityScore || 85),
      notes: String(body.notes || ""),
    });
    return res.status(201).json({ comparable });
  } catch (err) {
    return handleValuationError(err, res, next);
  }
});

// ============================================================================
// 4. INVESTMENT ANALYSIS ENGINE (/api/v1/investment)
// ============================================================================
router.get("/investment/scenarios", (_req: Request, res: Response) => {
  return res.json({
    scenarios: ValuationInvestmentStore.listInvestmentScenarios(),
    disclaimer: INVESTMENT_NON_GUARANTEE_DISCLAIMER,
  });
});

router.post("/investment/analyze", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveValuationActor(req);
    const body = req.body || {};
    const result = ValuationInvestmentStore.createAndAnalyzeInvestmentScenario(
      {
        scenarioName: String(body.scenarioName || "Custom Investment Scenario"),
        propertyId: body.propertyId ? String(body.propertyId) : null,
        propertyTitle: String(body.propertyTitle || "Evaluated Investment Asset"),
        purchasePriceLkr: Number(body.purchasePriceLkr),
        closingCostsLkr: Number(body.closingCostsLkr ?? 0),
        renovationCapexLkr: Number(body.renovationCapexLkr ?? 0),
        monthlyRentLkr: Number(body.monthlyRentLkr ?? 0),
        annualRentGrowthPct: Number(body.annualRentGrowthPct ?? 4.0),
        annualAppreciationPct: Number(body.annualAppreciationPct ?? 4.5),
        holdingYears: Number(body.holdingYears ?? 5),
        vacancyRatePct: Number(body.vacancyRatePct ?? 7.5),
        annualMaintenancePctOfValue: Number(body.annualMaintenancePctOfValue ?? 0.8),
        annualPropertyTaxAndInsuranceLkr: Number(body.annualPropertyTaxAndInsuranceLkr ?? 120_000),
        managementFeePctOfRent: Number(body.managementFeePctOfRent ?? 5.0),
        useFinancing: Boolean(body.useFinancing),
        downPaymentPct: Number(body.downPaymentPct ?? 30),
        annualInterestRatePct: Number(body.annualInterestRatePct ?? 11.5),
        loanTermYears: Number(body.loanTermYears ?? 15),
        discountRatePct: Number(body.discountRatePct ?? 11.0),
      },
      {
        userId: actor.userId,
        email: actor.email || "guest-analyst@affaribridge.lk",
      }
    );
    return res.status(201).json(result);
  } catch (err) {
    return handleValuationError(err, res, next);
  }
});

export default router;
