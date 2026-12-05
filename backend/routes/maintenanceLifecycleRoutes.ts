import { Router, type NextFunction, type Request, type Response } from "express";
import { optionalAuth, type AuthRequest } from "../middleware/auth.ts";
import { verifySignedToken } from "../utils/securityHelpers.ts";
import { iamStore } from "../db/iamStore.ts";
import type { IamTokenPayload } from "../middleware/iamAuth.ts";
import {
  MaintenanceAuthorizationError,
  MaintenanceLifecycleStore,
  MaintenanceValidationError,
  type MaintenanceActorContext,
} from "../db/maintenanceLifecycleStore.ts";
import type {
  AfterSalesCaseStatus,
  MaintenancePriorityCode,
  MaintenanceRequestStatus,
  MaintenanceServiceType,
  RenovationStatus,
  WarrantyClaimStatus,
} from "../../shared/maintenanceLifecycleDomain.ts";

const router = Router();

const ADMIN_ROLES = new Set([
  "admin",
  "super_admin",
  "staff",
  "compliance_officer",
  "customer_service_officer",
  "finance_officer",
]);

async function resolveMaintenanceActor(req: Request): Promise<MaintenanceActorContext> {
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

function handleMaintenanceError(err: unknown, res: Response, next: NextFunction) {
  if (err instanceof MaintenanceAuthorizationError) {
    return res.status(err.statusCode).json({ error: err.code, message: err.message });
  }
  if (err instanceof MaintenanceValidationError) {
    return res.status(err.statusCode).json({ error: err.code, message: err.message });
  }
  return next(err);
}

// ============================================================================
// 1. MAINTENANCE CATEGORIES, PRIORITIES, REQUESTS & SCHEDULES (/api/v1/maintenance)
// ============================================================================
router.get("/maintenance/config", (_req: Request, res: Response) => {
  return res.json({
    categories: MaintenanceLifecycleStore.listCategories(false),
    priorities: MaintenanceLifecycleStore.listPriorityRules(),
    adminConfig: MaintenanceLifecycleStore.getAdminConfig(),
  });
});

router.patch("/maintenance/admin-config", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveMaintenanceActor(req);
    const config = MaintenanceLifecycleStore.updateAdminConfig(actor, req.body || {});
    return res.json({ config });
  } catch (err) {
    return handleMaintenanceError(err, res, next);
  }
});

router.patch("/maintenance/categories/:code", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveMaintenanceActor(req);
    const category = MaintenanceLifecycleStore.updateCategory(
      actor,
      String(req.params.code) as MaintenanceServiceType,
      req.body || {}
    );
    return res.json({ category });
  } catch (err) {
    return handleMaintenanceError(err, res, next);
  }
});

router.patch("/maintenance/priorities/:code", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveMaintenanceActor(req);
    const priority = MaintenanceLifecycleStore.updatePriorityRule(
      actor,
      String(req.params.code) as MaintenancePriorityCode,
      req.body || {}
    );
    return res.json({ priority });
  } catch (err) {
    return handleMaintenanceError(err, res, next);
  }
});

router.get("/maintenance/schedules", (req: Request, res: Response) => {
  const propertyId = typeof req.query.propertyId === "string" ? req.query.propertyId : undefined;
  return res.json({ schedules: MaintenanceLifecycleStore.listSchedules(propertyId) });
});

router.post("/maintenance/schedules", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveMaintenanceActor(req);
    const schedule = MaintenanceLifecycleStore.createSchedule(actor, req.body || {});
    return res.status(201).json({ schedule });
  } catch (err) {
    return handleMaintenanceError(err, res, next);
  }
});

router.post(
  "/maintenance/schedules/:scheduleId/execute",
  optionalAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const actor = await resolveMaintenanceActor(req);
      const result = MaintenanceLifecycleStore.executeScheduledMaintenance(
        actor,
        String(req.params.scheduleId)
      );
      return res.status(201).json(result);
    } catch (err) {
      return handleMaintenanceError(err, res, next);
    }
  }
);

router.get("/maintenance/requests", optionalAuth, async (req: Request, res: Response) => {
  const actor = await resolveMaintenanceActor(req);
  const propertyId = typeof req.query.propertyId === "string" ? req.query.propertyId : undefined;
  const status = typeof req.query.status === "string" ? req.query.status : undefined;
  const priorityCode = typeof req.query.priorityCode === "string" ? req.query.priorityCode : undefined;
  const serviceType = typeof req.query.serviceType === "string" ? req.query.serviceType : undefined;
  return res.json({
    requests: MaintenanceLifecycleStore.listRequests(actor, {
      propertyId,
      status,
      priorityCode,
      serviceType,
    }),
  });
});

router.post("/maintenance/requests", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveMaintenanceActor(req);
    const request = MaintenanceLifecycleStore.reportMaintenanceIssue(actor, req.body || {});
    return res.status(201).json({ request });
  } catch (err) {
    return handleMaintenanceError(err, res, next);
  }
});

router.post(
  "/maintenance/requests/:requestId/assign",
  optionalAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const actor = await resolveMaintenanceActor(req);
      const assigned = MaintenanceLifecycleStore.assignPartner(
        actor,
        String(req.params.requestId),
        req.body || {}
      );
      return res.status(201).json(assigned);
    } catch (err) {
      return handleMaintenanceError(err, res, next);
    }
  }
);

router.post(
  "/maintenance/requests/:requestId/quotes",
  optionalAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const actor = await resolveMaintenanceActor(req);
      const quoted = MaintenanceLifecycleStore.submitMaintenanceQuote(
        actor,
        String(req.params.requestId),
        req.body || {}
      );
      return res.status(201).json(quoted);
    } catch (err) {
      return handleMaintenanceError(err, res, next);
    }
  }
);

router.post(
  "/maintenance/quotes/:quoteId/approve",
  optionalAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const actor = await resolveMaintenanceActor(req);
      const approved = MaintenanceLifecycleStore.approveMaintenanceQuote(
        actor,
        String(req.params.quoteId)
      );
      return res.json(approved);
    } catch (err) {
      return handleMaintenanceError(err, res, next);
    }
  }
);

router.patch(
  "/maintenance/requests/:requestId/status",
  optionalAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const actor = await resolveMaintenanceActor(req);
      const updated = MaintenanceLifecycleStore.updateRequestStatus(
        actor,
        String(req.params.requestId),
        {
          status: req.body?.status as MaintenanceRequestStatus,
          escalationReason: req.body?.escalationReason,
          actualCostLkr: req.body?.actualCostLkr,
        }
      );
      return res.json({ request: updated });
    } catch (err) {
      return handleMaintenanceError(err, res, next);
    }
  }
);

router.post(
  "/maintenance/requests/:requestId/confirm",
  optionalAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const actor = await resolveMaintenanceActor(req);
      const completed = await MaintenanceLifecycleStore.confirmMaintenanceCompletion(
        actor,
        String(req.params.requestId),
        req.body || {}
      );
      return res.json({ request: completed });
    } catch (err) {
      return handleMaintenanceError(err, res, next);
    }
  }
);

// ============================================================================
// 2. PROPERTY ASSETS & SERVICE HISTORY (/api/v1/assets)
// ============================================================================
router.get("/assets", (req: Request, res: Response) => {
  const propertyId = typeof req.query.propertyId === "string" ? req.query.propertyId : undefined;
  return res.json({ assets: MaintenanceLifecycleStore.listAssets(propertyId) });
});

router.post("/assets", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveMaintenanceActor(req);
    const asset = MaintenanceLifecycleStore.createAsset(actor, req.body || {});
    return res.status(201).json({ asset });
  } catch (err) {
    return handleMaintenanceError(err, res, next);
  }
});

router.post("/assets/:assetId/service-history", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveMaintenanceActor(req);
    const result = await MaintenanceLifecycleStore.logAssetService(
      actor,
      String(req.params.assetId),
      req.body || {}
    );
    return res.status(201).json(result);
  } catch (err) {
    return handleMaintenanceError(err, res, next);
  }
});

// ============================================================================
// 3. RENOVATION PROJECTS, MILESTONES & EXPENSES (/api/v1/renovations)
// ============================================================================
router.get("/renovations", optionalAuth, async (req: Request, res: Response) => {
  const actor = await resolveMaintenanceActor(req);
  const propertyId = typeof req.query.propertyId === "string" ? req.query.propertyId : undefined;
  return res.json({ renovations: MaintenanceLifecycleStore.listRenovations(actor, propertyId) });
});

router.post("/renovations", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveMaintenanceActor(req);
    const project = MaintenanceLifecycleStore.createRenovationProject(actor, req.body || {});
    return res.status(201).json({ renovation: project });
  } catch (err) {
    return handleMaintenanceError(err, res, next);
  }
});

router.post(
  "/renovations/:projectId/expenses",
  optionalAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const actor = await resolveMaintenanceActor(req);
      const added = MaintenanceLifecycleStore.addRenovationExpense(
        actor,
        String(req.params.projectId),
        req.body || {}
      );
      return res.status(201).json(added);
    } catch (err) {
      return handleMaintenanceError(err, res, next);
    }
  }
);

router.patch(
  "/renovations/:projectId",
  optionalAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const actor = await resolveMaintenanceActor(req);
      const updated = await MaintenanceLifecycleStore.updateRenovationStatusAndMilestone(
        actor,
        String(req.params.projectId),
        {
          status: req.body?.status as RenovationStatus | undefined,
          milestoneId: req.body?.milestoneId,
          milestoneStatus: req.body?.milestoneStatus,
        }
      );
      return res.json({ renovation: updated });
    } catch (err) {
      return handleMaintenanceError(err, res, next);
    }
  }
);

// ============================================================================
// 4. WARRANTIES & WARRANTY CLAIMS (/api/v1/warranties)
// ============================================================================
router.get("/warranties", (req: Request, res: Response) => {
  const propertyId = typeof req.query.propertyId === "string" ? req.query.propertyId : undefined;
  return res.json(MaintenanceLifecycleStore.listWarranties(propertyId));
});

router.post("/warranties", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveMaintenanceActor(req);
    const warranty = MaintenanceLifecycleStore.createWarranty(actor, req.body || {});
    return res.status(201).json({ warranty });
  } catch (err) {
    return handleMaintenanceError(err, res, next);
  }
});

router.post("/warranties/claims", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveMaintenanceActor(req);
    const claim = MaintenanceLifecycleStore.submitWarrantyClaim(actor, req.body || {});
    return res.status(201).json({ claim });
  } catch (err) {
    return handleMaintenanceError(err, res, next);
  }
});

router.patch(
  "/warranties/claims/:claimId",
  optionalAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const actor = await resolveMaintenanceActor(req);
      const claim = await MaintenanceLifecycleStore.processWarrantyClaim(
        actor,
        String(req.params.claimId),
        {
          status: req.body?.status as WarrantyClaimStatus,
          approvedSettlementLkr: req.body?.approvedSettlementLkr,
          resolutionNotes: String(req.body?.resolutionNotes || ""),
        }
      );
      return res.json({ claim });
    } catch (err) {
      return handleMaintenanceError(err, res, next);
    }
  }
);

// ============================================================================
// 5. AFTER-SALES CASES (/api/v1/after-sales)
// ============================================================================
router.get("/after-sales", optionalAuth, async (req: Request, res: Response) => {
  const actor = await resolveMaintenanceActor(req);
  const propertyId = typeof req.query.propertyId === "string" ? req.query.propertyId : undefined;
  return res.json({ cases: MaintenanceLifecycleStore.listAfterSalesCases(actor, propertyId) });
});

router.post("/after-sales", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveMaintenanceActor(req);
    const afterSalesCase = MaintenanceLifecycleStore.createAfterSalesCase(actor, req.body || {});
    return res.status(201).json({ case: afterSalesCase });
  } catch (err) {
    return handleMaintenanceError(err, res, next);
  }
});

router.patch(
  "/after-sales/:caseId",
  optionalAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const actor = await resolveMaintenanceActor(req);
      const updated = MaintenanceLifecycleStore.updateAfterSalesCase(
        actor,
        String(req.params.caseId),
        {
          status: req.body?.status as AfterSalesCaseStatus,
          resolutionSummary: req.body?.resolutionSummary,
          satisfactionRating: req.body?.satisfactionRating,
        }
      );
      return res.json({ case: updated });
    } catch (err) {
      return handleMaintenanceError(err, res, next);
    }
  }
);

export default router;
