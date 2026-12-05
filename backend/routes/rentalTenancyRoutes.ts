import { Router, type NextFunction, type Request, type Response } from "express";
import { optionalAuth, type AuthRequest } from "../middleware/auth.ts";
import { verifySignedToken } from "../utils/securityHelpers.ts";
import { iamStore } from "../db/iamStore.ts";
import type { IamTokenPayload } from "../middleware/iamAuth.ts";
import {
  RentalAuthorizationError,
  RentalTenancyStore,
  RentalValidationError,
  type RentalActorContext,
} from "../db/rentalTenancyStore.ts";
import {
  TENANCY_FAIR_LAWFUL_NOTICE,
  type DepositAdjustmentRecord,
  type MoveInspectionRecord,
  type RentalPaymentRecord,
  type TenancyNoticeRecord,
} from "../../shared/rentalTenancyDomain.ts";

const router = Router();

const ADMIN_ROLES = new Set(["admin", "super_admin", "staff", "compliance_officer", "finance_officer"]);

async function resolveRentalActor(req: Request): Promise<RentalActorContext> {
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

function handleRentalError(err: unknown, res: Response, next: NextFunction) {
  if (err instanceof RentalAuthorizationError) {
    return res.status(err.statusCode).json({ error: err.code, message: err.message });
  }
  if (err instanceof RentalValidationError) {
    return res.status(err.statusCode).json({ error: err.code, message: err.message });
  }
  return next(err);
}

// ============================================================================
// 1. ADMIN CONFIGURATION (/api/v1/rentals/admin/config)
// ============================================================================
router.get("/rentals/admin/config", optionalAuth, async (_req: Request, res: Response) => {
  const config = await RentalTenancyStore.getAdminConfig();
  return res.json({ config, fairLawfulNotice: TENANCY_FAIR_LAWFUL_NOTICE });
});

router.put("/rentals/admin/config", optionalAuth, async (req: Request, res: Response) => {
  const actor = await resolveRentalActor(req);
  if (!actor.authenticated || !actor.isAdmin) {
    return res.status(403).json({ message: "Administrator role required to configure rental policies." });
  }
  const config = await RentalTenancyStore.updateAdminConfig(req.body || {}, actor.email);
  return res.json({ message: "Rental & tenancy governance configuration saved.", config });
});

// ============================================================================
// 2. RENTAL UNITS, APPLICATIONS, CONSENT SCREENING & INVOICE JOB (/api/v1/rentals)
// ============================================================================
router.get("/rentals/units", (req: Request, res: Response) => {
  const occupancyStatus =
    typeof req.query.occupancyStatus === "string" ? req.query.occupancyStatus : undefined;
  return res.json({
    units: RentalTenancyStore.listUnits({ occupancyStatus }),
    fairLawfulNotice: TENANCY_FAIR_LAWFUL_NOTICE,
  });
});

router.post("/rentals/units", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveRentalActor(req);
    if (!actor.authenticated) {
      return res.status(401).json({ message: "Authentication required to list a rental unit." });
    }
    const body = req.body || {};
    const unit = RentalTenancyStore.createUnit({
      propertyId: body.propertyId,
      title: String(body.title || "Rental Unit"),
      district: String(body.district || "Colombo"),
      unitType: body.unitType || "APARTMENT",
      bedrooms: Number(body.bedrooms ?? 2),
      floorAreaSqft: Number(body.floorAreaSqft ?? 1200),
      monthlyRentLkr: Number(body.monthlyRentLkr),
      securityDepositLkr: body.securityDepositLkr ? Number(body.securityDepositLkr) : undefined,
      landlordUserId: actor.userId,
      landlordEmail: actor.email,
      landlordName: actor.name,
    });
    return res.status(201).json({ unit });
  } catch (err) {
    return handleRentalError(err, res, next);
  }
});

router.get("/rentals/applications", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveRentalActor(req);
    if (!actor.authenticated) {
      return res.status(401).json({ message: "Authentication required to view rental applications." });
    }
    return res.json({
      applications: RentalTenancyStore.listApplications(actor),
      fairLawfulNotice: TENANCY_FAIR_LAWFUL_NOTICE,
    });
  } catch (err) {
    return handleRentalError(err, res, next);
  }
});

router.post("/rentals/applications", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveRentalActor(req);
    if (!actor.authenticated) {
      return res.status(401).json({ message: "Authentication required to submit a rental application." });
    }
    const application = RentalTenancyStore.submitApplication(req.body || {}, actor);
    return res.status(201).json({ application });
  } catch (err) {
    return handleRentalError(err, res, next);
  }
});

router.post("/rentals/applications/:id/screen", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveRentalActor(req);
    if (!actor.authenticated) {
      return res.status(401).json({ message: "Authentication required to run tenant screening." });
    }
    const result = RentalTenancyStore.runConsentBasedScreening(
      Number(req.params.id),
      String(req.body?.notes || ""),
      actor
    );
    return res.json(result);
  } catch (err) {
    return handleRentalError(err, res, next);
  }
});

router.patch("/rentals/applications/:id/review", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveRentalActor(req);
    if (!actor.authenticated) {
      return res.status(401).json({ message: "Authentication required to review rental applications." });
    }
    const result = RentalTenancyStore.reviewApplication(
      Number(req.params.id),
      req.body?.decision === "DECLINED" ? "DECLINED" : "APPROVED",
      String(req.body?.notes || ""),
      actor
    );
    return res.json(result);
  } catch (err) {
    return handleRentalError(err, res, next);
  }
});

router.post("/rentals/jobs/generate-invoices", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveRentalActor(req);
    if (!actor.authenticated) {
      return res.status(401).json({ message: "Authentication required to run billing generation." });
    }
    const summary = RentalTenancyStore.runRecurringInvoiceJob({
      billingPeriod: String(req.body?.billingPeriod || new Date().toISOString().slice(0, 7)),
      tenancyId: req.body?.tenancyId ? Number(req.body.tenancyId) : undefined,
    });
    return res.json(summary);
  } catch (err) {
    return handleRentalError(err, res, next);
  }
});

// ============================================================================
// 3. TENANCY LIFECYCLE, INSPECTIONS, NOTICES, RENT REVIEWS & RENEWALS (/api/v1/tenancies)
// ============================================================================
router.get("/tenancies", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveRentalActor(req);
    if (!actor.authenticated) {
      return res.status(401).json({ message: "Authentication required to access tenancies." });
    }
    const viewParam = req.query.view;
    const roleView = viewParam === "landlord" || viewParam === "tenant" ? viewParam : "all";
    return res.json({
      tenancies: RentalTenancyStore.listTenanciesForActor(actor, roleView),
      fairLawfulNotice: TENANCY_FAIR_LAWFUL_NOTICE,
    });
  } catch (err) {
    return handleRentalError(err, res, next);
  }
});

router.get("/tenancies/:id", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveRentalActor(req);
    if (!actor.authenticated) {
      return res.status(401).json({ message: "Authentication required to view tenancy workspace." });
    }
    const workspace = RentalTenancyStore.getTenancyWorkspace(Number(req.params.id), actor);
    if (!workspace) {
      return res.status(404).json({ message: "Tenancy agreement not found." });
    }
    return res.json(workspace);
  } catch (err) {
    return handleRentalError(err, res, next);
  }
});

router.post("/tenancies/:id/notices", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveRentalActor(req);
    if (!actor.authenticated) {
      return res.status(401).json({ message: "Authentication required." });
    }
    const body = req.body || {};
    const notice = RentalTenancyStore.createNoticeOrMaintenanceRequest(
      Number(req.params.id),
      {
        noticeType: (body.noticeType || "MAINTENANCE_REQUEST") as TenancyNoticeRecord["noticeType"],
        title: String(body.title || ""),
        message: String(body.message || ""),
        priority: (body.priority || "MEDIUM") as TenancyNoticeRecord["priority"],
        isAutomatedEviction: Boolean(body.isAutomatedEviction),
        isAutomatedPenalty: Boolean(body.isAutomatedPenalty),
      },
      actor
    );
    return res.status(201).json({ notice });
  } catch (err) {
    return handleRentalError(err, res, next);
  }
});

router.post("/tenancies/:id/inspections", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveRentalActor(req);
    if (!actor.authenticated) {
      return res.status(401).json({ message: "Authentication required." });
    }
    const body = req.body || {};
    const inspection = RentalTenancyStore.recordMoveInspection(
      Number(req.params.id),
      body.inspectionType === "MOVE_OUT" ? "MOVE_OUT" : "MOVE_IN",
      {
        inspectedDate: body.inspectedDate,
        overallCondition: (body.overallCondition || "GOOD") as MoveInspectionRecord["overallCondition"],
        meterReadings: body.meterReadings,
        checklist: Array.isArray(body.checklist) ? body.checklist : [],
        notes: body.notes,
      },
      actor
    );
    return res.status(201).json({ inspection });
  } catch (err) {
    return handleRentalError(err, res, next);
  }
});

router.post("/tenancies/:id/rent-reviews", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveRentalActor(req);
    if (!actor.authenticated) {
      return res.status(401).json({ message: "Authentication required." });
    }
    const body = req.body || {};
    const review = RentalTenancyStore.proposeRentReview(Number(req.params.id), {
      proposedRentLkr: Number(body.proposedRentLkr),
      effectiveDate: String(body.effectiveDate || new Date().toISOString().slice(0, 10)),
      rationale: String(body.rationale || ""),
    });
    return res.status(201).json({ review });
  } catch (err) {
    return handleRentalError(err, res, next);
  }
});

router.patch("/tenancies/rent-reviews/:reviewId/respond", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveRentalActor(req);
    if (!actor.authenticated) {
      return res.status(401).json({ message: "Authentication required." });
    }
    const review = RentalTenancyStore.respondToRentReview(
      Number(req.params.reviewId),
      req.body?.decision === "DECLINED" ? "DECLINED" : "ACCEPTED_BY_TENANT",
      actor
    );
    return res.json({ review });
  } catch (err) {
    return handleRentalError(err, res, next);
  }
});

router.post("/tenancies/:id/renewals", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveRentalActor(req);
    if (!actor.authenticated) {
      return res.status(401).json({ message: "Authentication required." });
    }
    const body = req.body || {};
    const renewal = RentalTenancyStore.createRenewal(Number(req.params.id), {
      newEndDate: String(body.newEndDate || ""),
      newMonthlyRentLkr: Number(body.newMonthlyRentLkr),
    });
    return res.status(201).json({ renewal });
  } catch (err) {
    return handleRentalError(err, res, next);
  }
});

// ============================================================================
// 4. RENTAL PAYMENTS, REMINDERS & RECEIPTS (/api/v1/rental-payments)
// ============================================================================
router.post("/rental-payments/invoices/:invoiceId/remind", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveRentalActor(req);
    if (!actor.authenticated) {
      return res.status(401).json({ message: "Authentication required." });
    }
    const invoice = RentalTenancyStore.sendRentalReminder(Number(req.params.invoiceId), actor);
    return res.json({ invoice });
  } catch (err) {
    return handleRentalError(err, res, next);
  }
});

router.post("/rental-payments/invoices/:invoiceId/pay", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveRentalActor(req);
    if (!actor.authenticated) {
      return res.status(401).json({ message: "Authentication required to record rent payment." });
    }
    const body = req.body || {};
    const result = RentalTenancyStore.recordPaymentAndReceipt(
      Number(req.params.invoiceId),
      {
        amountLkr: Number(body.amountLkr),
        paymentMethod: (body.paymentMethod || "BANK_TRANSFER") as RentalPaymentRecord["paymentMethod"],
        referenceNumber: String(body.referenceNumber || `REF-${Date.now()}`),
      },
      actor
    );
    return res.status(201).json(result);
  } catch (err) {
    return handleRentalError(err, res, next);
  }
});

// ============================================================================
// 5. SECURITY DEPOSITS & TENANCY SETTLEMENT (/api/v1/deposits)
// ============================================================================
router.post("/deposits/tenancy/:tenancyId/adjustments", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveRentalActor(req);
    if (!actor.authenticated) {
      return res.status(401).json({ message: "Authentication required." });
    }
    const body = req.body || {};
    const result = RentalTenancyStore.addDepositAdjustment(
      Number(req.params.tenancyId),
      {
        moveOutInspectionId: body.moveOutInspectionId ? Number(body.moveOutInspectionId) : null,
        category: (body.category || "CLEANING") as DepositAdjustmentRecord["category"],
        description: String(body.description || "Move-out restoration adjustment"),
        amountLkr: Number(body.amountLkr || 0),
      },
      actor
    );
    return res.status(201).json(result);
  } catch (err) {
    return handleRentalError(err, res, next);
  }
});

router.post("/deposits/tenancy/:tenancyId/settle", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveRentalActor(req);
    if (!actor.authenticated) {
      return res.status(401).json({ message: "Authentication required to settle deposit and close tenancy." });
    }
    const result = RentalTenancyStore.settleDepositAndCloseTenancy(Number(req.params.tenancyId), actor);
    return res.json(result);
  } catch (err) {
    return handleRentalError(err, res, next);
  }
});

export default router;
