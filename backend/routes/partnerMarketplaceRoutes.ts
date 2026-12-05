import { Router, type NextFunction, type Request, type Response } from "express";
import { optionalAuth, type AuthRequest } from "../middleware/auth.ts";
import { verifySignedToken } from "../utils/securityHelpers.ts";
import { iamStore } from "../db/iamStore.ts";
import type { IamTokenPayload } from "../middleware/iamAuth.ts";
import {
  PartnerAuthorizationError,
  PartnerMarketplaceStore,
  PartnerValidationError,
  type PartnerActorContext,
} from "../db/partnerMarketplaceStore.ts";
import type {
  CredentialStatus,
  MilestoneStatus,
  PartnerCategoryCode,
  PartnerOnboardingStatus,
} from "../../shared/partnerMarketplaceDomain.ts";

const router = Router();

const ADMIN_ROLES = new Set([
  "admin",
  "super_admin",
  "staff",
  "compliance_officer",
  "customer_service_officer",
  "finance_officer",
]);

async function resolvePartnerActor(req: Request): Promise<PartnerActorContext> {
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

function handlePartnerError(err: unknown, res: Response, next: NextFunction) {
  if (err instanceof PartnerAuthorizationError) {
    return res.status(err.statusCode).json({ error: err.code, message: err.message });
  }
  if (err instanceof PartnerValidationError) {
    return res.status(err.statusCode).json({ error: err.code, message: err.message });
  }
  return next(err);
}

// ============================================================================
// 1. PARTNERS & CATEGORIES (/api/v1/partners)
// ============================================================================
router.get("/partners/categories", (req: Request, res: Response) => {
  const includeInactive = req.query.includeInactive === "true";
  return res.json({
    categories: PartnerMarketplaceStore.listCategories(includeInactive),
    transparencyNotice: PartnerMarketplaceStore.getTransparencyNotice(),
  });
});

router.patch(
  "/partners/categories/:code",
  optionalAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const actor = await resolvePartnerActor(req);
      const updated = PartnerMarketplaceStore.updateCategory(
        actor,
        String(req.params.code) as PartnerCategoryCode,
        req.body || {}
      );
      return res.json({ category: updated });
    } catch (err) {
      return handlePartnerError(err, res, next);
    }
  }
);

router.get("/partners/admin-config", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolvePartnerActor(req);
    if (!actor.isAdmin) {
      throw new PartnerAuthorizationError("Administrator privileges required.");
    }
    return res.json({
      config: PartnerMarketplaceStore.getAdminConfig(),
      ...PartnerMarketplaceStore.listCommissionsAndSettlements(actor),
    });
  } catch (err) {
    return handlePartnerError(err, res, next);
  }
});

router.patch("/partners/admin-config", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolvePartnerActor(req);
    const config = PartnerMarketplaceStore.updateAdminConfig(actor, req.body || {});
    return res.json({ config });
  } catch (err) {
    return handlePartnerError(err, res, next);
  }
});

router.get("/partners/dashboard", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolvePartnerActor(req);
    const partnerId = typeof req.query.partnerId === "string" ? req.query.partnerId : undefined;
    const dashboard = PartnerMarketplaceStore.getPartnerDashboard(actor, partnerId);
    return res.json(dashboard);
  } catch (err) {
    return handlePartnerError(err, res, next);
  }
});

router.get("/partners/settlements", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolvePartnerActor(req);
    return res.json(PartnerMarketplaceStore.listCommissionsAndSettlements(actor));
  } catch (err) {
    return handlePartnerError(err, res, next);
  }
});

router.post("/partners/settlements", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolvePartnerActor(req);
    const settlement = PartnerMarketplaceStore.createSettlementBatch(
      actor,
      String(req.body?.partnerId || ""),
      String(req.body?.periodLabel || "Current Cycle")
    );
    return res.status(201).json({ settlement });
  } catch (err) {
    return handlePartnerError(err, res, next);
  }
});

router.get("/partners", optionalAuth, async (req: Request, res: Response) => {
  const actor = await resolvePartnerActor(req);
  const categoryCode = typeof req.query.categoryCode === "string" ? req.query.categoryCode : undefined;
  const district = typeof req.query.district === "string" ? req.query.district : undefined;
  const includeUnverified = req.query.includeUnverified === "true" && actor.isAdmin;
  return res.json({
    partners: PartnerMarketplaceStore.listPartners({ categoryCode, district, includeUnverified }),
    transparencyNotice: PartnerMarketplaceStore.getTransparencyNotice(),
  });
});

router.post("/partners", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolvePartnerActor(req);
    const created = PartnerMarketplaceStore.applyPartner(actor, req.body || {});
    return res.status(201).json(created);
  } catch (err) {
    return handlePartnerError(err, res, next);
  }
});

router.get("/partners/:partnerId", (req: Request, res: Response) => {
  const detail = PartnerMarketplaceStore.getPartnerById(String(req.params.partnerId));
  if (!detail) {
    return res.status(404).json({ error: "PARTNER_NOT_FOUND", message: "Partner not found." });
  }
  return res.json({ partner: detail });
});

router.patch("/partners/:partnerId/status", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolvePartnerActor(req);
    const updated = PartnerMarketplaceStore.updatePartnerStatus(actor, String(req.params.partnerId), {
      status: req.body?.status as PartnerOnboardingStatus,
      isPreferredPartner: req.body?.isPreferredPartner,
      disclosedDefaultCommissionPct: req.body?.disclosedDefaultCommissionPct,
    });
    return res.json({ partner: updated });
  } catch (err) {
    return handlePartnerError(err, res, next);
  }
});

router.post("/partners/:partnerId/credentials", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolvePartnerActor(req);
    const credential = PartnerMarketplaceStore.addPartnerCredential(
      actor,
      String(req.params.partnerId),
      req.body || {}
    );
    return res.status(201).json({ credential });
  } catch (err) {
    return handlePartnerError(err, res, next);
  }
});

router.patch(
  "/partners/credentials/:credentialId/verify",
  optionalAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const actor = await resolvePartnerActor(req);
      const result = PartnerMarketplaceStore.verifyPartnerCredential(
        actor,
        String(req.params.credentialId),
        {
          status: (req.body?.status || "VERIFIED") as CredentialStatus,
          notes: req.body?.notes,
          approvePartner: req.body?.approvePartner,
        }
      );
      return res.json(result);
    } catch (err) {
      return handlePartnerError(err, res, next);
    }
  }
);

// ============================================================================
// 2. SERVICES & PACKAGES (/api/v1/services)
// ============================================================================
router.get("/services", (req: Request, res: Response) => {
  const categoryCode = typeof req.query.categoryCode === "string" ? req.query.categoryCode : undefined;
  const partnerId = typeof req.query.partnerId === "string" ? req.query.partnerId : undefined;
  return res.json(PartnerMarketplaceStore.listServices({ categoryCode, partnerId }));
});

router.post("/services", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolvePartnerActor(req);
    const service = PartnerMarketplaceStore.createPartnerService(actor, req.body || {});
    return res.status(201).json({ service });
  } catch (err) {
    return handlePartnerError(err, res, next);
  }
});

// ============================================================================
// 3. CUSTOMER SERVICE REQUESTS (/api/v1/service-requests)
// ============================================================================
router.get("/service-requests", optionalAuth, async (req: Request, res: Response) => {
  const actor = await resolvePartnerActor(req);
  const categoryCode = typeof req.query.categoryCode === "string" ? req.query.categoryCode : undefined;
  const status = typeof req.query.status === "string" ? req.query.status : undefined;
  return res.json({
    serviceRequests: PartnerMarketplaceStore.listServiceRequests(actor, { categoryCode, status }),
    transparencyNotice: PartnerMarketplaceStore.getTransparencyNotice(),
  });
});

router.post("/service-requests", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolvePartnerActor(req);
    const serviceRequest = PartnerMarketplaceStore.createServiceRequest(actor, req.body || {});
    return res.status(201).json({ serviceRequest });
  } catch (err) {
    return handlePartnerError(err, res, next);
  }
});

router.get(
  "/service-requests/:requestId/quotations",
  optionalAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const actor = await resolvePartnerActor(req);
      const data = PartnerMarketplaceStore.listQuotationsForRequest(
        actor,
        String(req.params.requestId)
      );
      return res.json(data);
    } catch (err) {
      return handlePartnerError(err, res, next);
    }
  }
);

// ============================================================================
// 4. QUOTATIONS & VERSIONS (/api/v1/quotations)
// ============================================================================
router.post("/quotations", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolvePartnerActor(req);
    const quotation = PartnerMarketplaceStore.submitQuotation(actor, req.body || {});
    return res.status(201).json({ quotation });
  } catch (err) {
    return handlePartnerError(err, res, next);
  }
});

router.post("/quotations/:quotationId/versions", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolvePartnerActor(req);
    const quotation = PartnerMarketplaceStore.reviseQuotation(
      actor,
      String(req.params.quotationId),
      req.body || {}
    );
    return res.status(201).json({ quotation });
  } catch (err) {
    return handlePartnerError(err, res, next);
  }
});

router.post("/quotations/:quotationId/accept", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolvePartnerActor(req);
    const accepted = PartnerMarketplaceStore.acceptQuotation(
      actor,
      String(req.params.quotationId),
      req.body || {}
    );
    return res.status(201).json(accepted);
  } catch (err) {
    return handlePartnerError(err, res, next);
  }
});

// ============================================================================
// 5. SERVICE ORDERS, DELIVERABLES, DISPUTES & REVIEWS (/api/v1/service-orders)
// ============================================================================
router.get("/service-orders", optionalAuth, async (req: Request, res: Response) => {
  const actor = await resolvePartnerActor(req);
  return res.json({
    serviceOrders: PartnerMarketplaceStore.listServiceOrders(actor),
  });
});

router.patch(
  "/service-orders/:orderId/progress",
  optionalAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const actor = await resolvePartnerActor(req);
      const order = PartnerMarketplaceStore.updateMilestoneAndDeliverable(
        actor,
        String(req.params.orderId),
        {
          milestoneId: req.body?.milestoneId,
          milestoneStatus: req.body?.milestoneStatus as MilestoneStatus | undefined,
          deliverableTitle: req.body?.deliverableTitle,
          deliverableUrl: req.body?.deliverableUrl,
          deliverableNotes: req.body?.deliverableNotes,
        }
      );
      return res.json({ serviceOrder: order });
    } catch (err) {
      return handlePartnerError(err, res, next);
    }
  }
);

router.post(
  "/service-orders/:orderId/confirm-completion",
  optionalAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const actor = await resolvePartnerActor(req);
      const order = await PartnerMarketplaceStore.confirmOrderCompletion(
        actor,
        String(req.params.orderId),
        req.body?.notes
      );
      return res.json({ serviceOrder: order });
    } catch (err) {
      return handlePartnerError(err, res, next);
    }
  }
);

router.post(
  "/service-orders/:orderId/disputes",
  optionalAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const actor = await resolvePartnerActor(req);
      const result = PartnerMarketplaceStore.reportDispute(
        actor,
        String(req.params.orderId),
        req.body || {}
      );
      return res.status(201).json(result);
    } catch (err) {
      return handlePartnerError(err, res, next);
    }
  }
);

router.post(
  "/service-orders/:orderId/reviews",
  optionalAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const actor = await resolvePartnerActor(req);
      const review = PartnerMarketplaceStore.submitReview(
        actor,
        String(req.params.orderId),
        req.body || {}
      );
      return res.status(201).json({ review });
    } catch (err) {
      return handlePartnerError(err, res, next);
    }
  }
);

export default router;
