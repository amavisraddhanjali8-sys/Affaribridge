import { Router, type NextFunction, type Request, type Response } from "express";
import { optionalAuth, type AuthRequest } from "../middleware/auth.ts";
import { verifySignedToken } from "../utils/securityHelpers.ts";
import { iamStore } from "../db/iamStore.ts";
import type { IamTokenPayload } from "../middleware/iamAuth.ts";
import {
  FinancingAuthorizationError,
  FinancingStore,
  FinancingValidationError,
  type FinancingActorContext,
} from "../db/financingStore.ts";
import {
  FINANCING_REGULATORY_DISCLAIMER,
  type FinancingRequestStatus,
} from "../../shared/financingDomain.ts";

const router = Router();

const ADMIN_ROLES = new Set(["admin", "super_admin", "staff", "compliance_officer", "finance_officer"]);

async function resolveFinancingActor(req: Request): Promise<FinancingActorContext> {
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

function handleFinancingError(err: unknown, res: Response, next: NextFunction) {
  if (err instanceof FinancingAuthorizationError) {
    return res.status(err.statusCode).json({ error: err.code, message: err.message });
  }
  if (err instanceof FinancingValidationError) {
    return res.status(err.statusCode).json({ error: err.code, message: err.message });
  }
  return next(err);
}

// ============================================================================
// 1. LOAN PRODUCTS & FINANCIAL PARTNERS (/api/v1/loan-products)
// ============================================================================
router.get("/loan-products", (req: Request, res: Response) => {
  const includeInactive = req.query.includeInactive === "true";
  const purpose = typeof req.query.purpose === "string" ? req.query.purpose : undefined;
  return res.json({
    loanProducts: FinancingStore.listLoanProducts({ purpose, includeInactive }),
    disclaimer: FINANCING_REGULATORY_DISCLAIMER,
  });
});

router.post("/loan-products", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveFinancingActor(req);
    if (!actor.authenticated || !actor.isAdmin) {
      return res.status(403).json({ message: "Administrator role required to configure loan products." });
    }
    const product = FinancingStore.upsertLoanProduct(req.body || {});
    return res.status(201).json({ product });
  } catch (err) {
    return handleFinancingError(err, res, next);
  }
});

router.put("/loan-products/:id", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveFinancingActor(req);
    if (!actor.authenticated || !actor.isAdmin) {
      return res.status(403).json({ message: "Administrator role required to update loan products." });
    }
    const product = FinancingStore.upsertLoanProduct({
      ...(req.body || {}),
      id: Number(req.params.id),
    });
    return res.json({ product });
  } catch (err) {
    return handleFinancingError(err, res, next);
  }
});

router.get("/loan-products/partners", (req: Request, res: Response) => {
  const includeInactive = req.query.includeInactive === "true";
  return res.json({
    partners: FinancingStore.listPartners(includeInactive),
    disclaimer: FINANCING_REGULATORY_DISCLAIMER,
  });
});

router.post("/loan-products/partners", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveFinancingActor(req);
    if (!actor.authenticated || !actor.isAdmin) {
      return res.status(403).json({ message: "Administrator role required to register financial partners." });
    }
    const partner = FinancingStore.upsertPartner(req.body || {});
    return res.status(201).json({ partner });
  } catch (err) {
    return handleFinancingError(err, res, next);
  }
});

router.put("/loan-products/partners/:id", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveFinancingActor(req);
    if (!actor.authenticated || !actor.isAdmin) {
      return res.status(403).json({ message: "Administrator role required to update financial partners." });
    }
    const partner = FinancingStore.upsertPartner({
      ...(req.body || {}),
      id: Number(req.params.id),
    });
    return res.json({ partner });
  } catch (err) {
    return handleFinancingError(err, res, next);
  }
});

// ============================================================================
// 2. ACQUISITION COST & AFFORDABILITY CALCULATORS (/api/v1/calculators)
// ============================================================================
router.post("/calculators/acquisition-cost", (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = req.body || {};
    const estimate = FinancingStore.calculateAcquisitionCost({
      propertyPriceLkr: Number(body.propertyPriceLkr || 0),
      dealType: (body.dealType || "PURCHASE") as "PURCHASE" | "COMMERCIAL_LEASE" | "RENTAL",
      downPaymentPct: Number(body.downPaymentPct ?? 25),
      annualInterestRatePct: Number(body.annualInterestRatePct ?? 11.25),
      loanTermYears: Number(body.loanTermYears ?? body.loanTenureYears ?? 15),
      leaseAggregateMonths: body.leaseAggregateMonths ? Number(body.leaseAggregateMonths) : undefined,
      asOfDate:
        typeof body.asOfDate === "string"
          ? body.asOfDate
          : typeof body.transactionDate === "string"
          ? body.transactionDate
          : undefined,
    });
    return res.json({ estimate });
  } catch (err) {
    return handleFinancingError(err, res, next);
  }
});

router.post("/calculators/affordability", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveFinancingActor(req);
    const body = req.body || {};
    const calculation = FinancingStore.calculateAffordability({
      userEmail: actor.email || undefined,
      monthlyNetIncomeLkr: Number(body.monthlyNetIncomeLkr || 0),
      existingMonthlyDebtLkr: Number(body.existingMonthlyDebtLkr || 0),
      targetPropertyPriceLkr: Number(body.targetPropertyPriceLkr || 0),
      requestedTenureYears: Number(body.requestedTenureYears ?? 15),
      assumedRatePct: Number(body.assumedRatePct ?? 11.25),
      maxDebtServiceRatioPct: body.maxDebtServiceRatioPct ? Number(body.maxDebtServiceRatioPct) : undefined,
    });
    return res.json({ calculation });
  } catch (err) {
    return handleFinancingError(err, res, next);
  }
});

// ============================================================================
// 3. FINANCING GOVERNANCE & CONSENTED REFERRAL DESK (/api/v1/financing)
// ============================================================================
router.get("/financing/admin/config", optionalAuth, async (_req: Request, res: Response) => {
  const config = await FinancingStore.getAdminConfig();
  return res.json({ config, regulatoryDisclaimer: FINANCING_REGULATORY_DISCLAIMER });
});

router.put("/financing/admin/config", optionalAuth, async (req: Request, res: Response) => {
  const actor = await resolveFinancingActor(req);
  if (!actor.authenticated || !actor.isAdmin) {
    return res.status(403).json({ message: "Administrator role required to configure financing rules." });
  }
  const config = await FinancingStore.updateAdminConfig(req.body || {}, actor.email);
  return res.json({ message: "Financing configuration saved.", config });
});

router.get("/financing/requests", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveFinancingActor(req);
    if (!actor.authenticated) {
      return res.status(401).json({ message: "Authentication required to access financing referrals." });
    }
    const requests = FinancingStore.listFinancingRequestsForActor(actor);
    return res.json({ requests, regulatoryDisclaimer: FINANCING_REGULATORY_DISCLAIMER });
  } catch (err) {
    return handleFinancingError(err, res, next);
  }
});

router.post("/financing/requests", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveFinancingActor(req);
    if (!actor.authenticated) {
      return res.status(401).json({ message: "Authentication required to submit a consented financing referral." });
    }
    const result = FinancingStore.createFinancingRequest(req.body || {}, actor);
    return res.status(201).json(result);
  } catch (err) {
    return handleFinancingError(err, res, next);
  }
});

router.get("/financing/requests/:id", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveFinancingActor(req);
    if (!actor.authenticated) {
      return res.status(401).json({ message: "Authentication required to view financing application workspace." });
    }
    const workspace = FinancingStore.getFinancingRequestWorkspace(Number(req.params.id), actor);
    if (!workspace) {
      return res.status(404).json({ message: "Financing request not found." });
    }
    return res.json(workspace);
  } catch (err) {
    return handleFinancingError(err, res, next);
  }
});

router.patch("/financing/requests/:id/status", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveFinancingActor(req);
    if (!actor.authenticated) {
      return res.status(401).json({ message: "Authentication required." });
    }
    const updated = FinancingStore.updateFinancingStatus(
      Number(req.params.id),
      req.body?.status as FinancingRequestStatus,
      String(req.body?.reason || ""),
      actor
    );
    return res.json({ request: updated });
  } catch (err) {
    return handleFinancingError(err, res, next);
  }
});

router.post("/financing/requests/:id/documents", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveFinancingActor(req);
    if (!actor.authenticated) {
      return res.status(401).json({ message: "Authentication required." });
    }
    const document = FinancingStore.uploadFinancingDocument(Number(req.params.id), req.body || {}, actor);
    return res.status(201).json({ document });
  } catch (err) {
    return handleFinancingError(err, res, next);
  }
});

export default router;
