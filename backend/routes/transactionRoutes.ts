import { Router, type NextFunction, type Request, type Response } from "express";
import { optionalAuth, type AuthRequest } from "../middleware/auth.ts";
import { verifySignedToken } from "../utils/securityHelpers.ts";
import { iamStore } from "../db/iamStore.ts";
import type { IamTokenPayload } from "../middleware/iamAuth.ts";
import {
  TransactionConflictError,
  TransactionStore,
  TransactionValidationError,
  type TxActor,
} from "../db/transactionStore.ts";
import {
  ONLINE_TRANSACTION_LEGAL_DISCLAIMER,
  type DealType,
  type OfferConditionInput,
  type TransactionApprovalRecord,
  type TransactionStatus,
} from "../../shared/transactionDomain.ts";

const router = Router();

const ADMIN_ROLES = new Set([
  "admin",
  "super_admin",
  "staff",
  "customer_service_officer",
  "finance_officer",
]);
const COMPLIANCE_ROLES = new Set(["admin", "super_admin", "compliance_officer", "auditor"]);

async function resolveTxActor(req: Request): Promise<TxActor> {
  const authReq = req as AuthRequest;
  if (authReq.user) {
    const r = String(authReq.user.role || "customer").toLowerCase();
    return {
      authenticated: true,
      userId: authReq.user.userId ?? null,
      email: authReq.user.email.toLowerCase(),
      name: authReq.user.name || authReq.user.email,
      role: r,
      approvedRoles: [r],
      isAdmin: ADMIN_ROLES.has(r),
      isCompliance: COMPLIANCE_ROLES.has(r),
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
          role: roleKeys[0] || "buyer",
          approvedRoles: roleKeys,
          isAdmin: roleKeys.some((k) => ADMIN_ROLES.has(k)),
          isCompliance: roleKeys.some((k) => COMPLIANCE_ROLES.has(k)),
        };
      }
    }
  }

  return {
    authenticated: false,
    userId: null,
    email: "",
    name: "",
    role: "guest",
    approvedRoles: [],
    isAdmin: false,
    isCompliance: false,
  };
}

function handleTxError(err: unknown, res: Response, next: NextFunction) {
  if (err instanceof TransactionConflictError) {
    return res.status(409).json({ error: err.code, message: err.message });
  }
  if (err instanceof TransactionValidationError) {
    return res.status(err.statusCode).json({ error: err.code, message: err.message });
  }
  return next(err);
}

function requireActor(actor: TxActor, res: Response): actor is TxActor {
  if (!actor.authenticated) {
    res.status(401).json({ message: "Authentication required for offer and transaction actions." });
    return false;
  }
  return true;
}

// ============================================================================
// 1. OFFERS & IMMUTABLE VERSIONING (/api/v1/offers)
// ============================================================================
router.get("/offers", optionalAuth, async (req: Request, res: Response) => {
  const actor = await resolveTxActor(req);
  const offersList = TransactionStore.listOffers({
    propertyId: req.query.propertyId ? String(req.query.propertyId) : undefined,
    dealType: req.query.dealType ? String(req.query.dealType) : undefined,
    status: req.query.status ? String(req.query.status) : undefined,
    actorEmail: actor.authenticated ? actor.email : undefined,
    isAdmin: actor.isAdmin || actor.isCompliance || !actor.authenticated,
  });
  return res.json({
    offers: offersList,
    legalDisclaimer: ONLINE_TRANSACTION_LEGAL_DISCLAIMER,
  });
});

router.get("/offers/:id", optionalAuth, async (req: Request, res: Response) => {
  const details = TransactionStore.getOfferDetails(req.params.id);
  if (!details) return res.status(404).json({ message: "Offer not found." });
  return res.json({ ...details, legalDisclaimer: ONLINE_TRANSACTION_LEGAL_DISCLAIMER });
});

router.get("/offers/:id/versions", async (req: Request, res: Response) => {
  const idNum = Number(req.params.id);
  const versions = TransactionStore.getOfferVersions(idNum);
  return res.json({ versions });
});

router.post("/offers", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveTxActor(req);
    if (!requireActor(actor, res)) return;
    const body = req.body || {};
    const result = await TransactionStore.createOffer(
      {
        dealType: (body.dealType || "PURCHASE") as DealType,
        propertyId: String(body.propertyId || "prop-01"),
        propertyTitle: body.propertyTitle ? String(body.propertyTitle) : undefined,
        listingId: body.listingId ? String(body.listingId) : undefined,
        amountLkr: Number(body.amountLkr),
        depositAmountLkr: body.depositAmountLkr ? Number(body.depositAmountLkr) : undefined,
        isConditional: Boolean(body.isConditional),
        conditions: Array.isArray(body.conditions) ? (body.conditions as OfferConditionInput[]) : [],
        financingType: body.financingType,
        proposedClosingDate: body.proposedClosingDate ? String(body.proposedClosingDate) : undefined,
        leaseTermMonths: body.leaseTermMonths ? Number(body.leaseTermMonths) : null,
        expiryHours: body.expiryHours ? Number(body.expiryHours) : undefined,
        notes: body.notes ? String(body.notes) : "",
        sellerEmail: body.sellerEmail ? String(body.sellerEmail) : undefined,
        sellerName: body.sellerName ? String(body.sellerName) : undefined,
      },
      actor
    );
    return res.status(201).json({
      message: "Offer submitted with immutable version snapshot.",
      ...result,
      legalDisclaimer: ONLINE_TRANSACTION_LEGAL_DISCLAIMER,
    });
  } catch (err) {
    return handleTxError(err, res, next);
  }
});

router.patch("/offers/:id", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveTxActor(req);
    if (!requireActor(actor, res)) return;
    const body = req.body || {};
    const result = await TransactionStore.modifyOffer(
      Number(req.params.id),
      {
        amountLkr: body.amountLkr !== undefined ? Number(body.amountLkr) : undefined,
        depositAmountLkr: body.depositAmountLkr !== undefined ? Number(body.depositAmountLkr) : undefined,
        conditions: Array.isArray(body.conditions) ? body.conditions : undefined,
        proposedClosingDate: body.proposedClosingDate,
        notes: body.notes,
        changeReason: body.changeReason,
      },
      actor
    );
    return res.json({
      message: "Offer updated with new immutable version created.",
      ...result,
    });
  } catch (err) {
    return handleTxError(err, res, next);
  }
});

router.post("/offers/:id/counteroffer", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveTxActor(req);
    if (!requireActor(actor, res)) return;
    const body = req.body || {};
    const result = await TransactionStore.submitCounteroffer(
      Number(req.params.id),
      {
        amountLkr: Number(body.amountLkr),
        depositAmountLkr: body.depositAmountLkr ? Number(body.depositAmountLkr) : undefined,
        proposedClosingDate: body.proposedClosingDate,
        conditions: Array.isArray(body.conditions) ? body.conditions : undefined,
        rationale: String(body.rationale || "Counteroffer terms proposed"),
      },
      actor
    );
    return res.status(201).json({
      message: "Counteroffer recorded with new immutable offer version.",
      ...result,
    });
  } catch (err) {
    return handleTxError(err, res, next);
  }
});

router.post("/offers/:id/accept", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveTxActor(req);
    if (!requireActor(actor, res)) return;
    const result = await TransactionStore.acceptOffer(Number(req.params.id), actor, {
      createTransactionAutomatically: req.body?.createTransactionAutomatically !== false,
      legalDisclaimerAccepted: Boolean(req.body?.legalDisclaimerAccepted ?? true),
    });
    return res.json({
      message: "Offer accepted and locked. Transaction workflow initialized.",
      ...result,
      legalDisclaimer: ONLINE_TRANSACTION_LEGAL_DISCLAIMER,
    });
  } catch (err) {
    return handleTxError(err, res, next);
  }
});

router.post("/offers/:id/reject", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveTxActor(req);
    if (!requireActor(actor, res)) return;
    const updated = await TransactionStore.rejectOffer(
      Number(req.params.id),
      String(req.body?.reason || "Offer declined"),
      actor
    );
    return res.json({ message: "Offer declined.", offer: updated });
  } catch (err) {
    return handleTxError(err, res, next);
  }
});

// ============================================================================
// 2. CONFIDENTIAL NEGOTIATIONS (/api/v1/negotiations)
// ============================================================================
router.get("/negotiations", optionalAuth, async (req: Request, res: Response) => {
  const actor = await resolveTxActor(req);
  if (!requireActor(actor, res)) return;
  const list = TransactionStore.listNegotiations(actor);
  return res.json({ negotiations: list });
});

router.post("/negotiations", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveTxActor(req);
    if (!requireActor(actor, res)) return;
    const body = req.body || {};
    const neg = TransactionStore.createNegotiation(
      {
        offerId: body.offerId ? Number(body.offerId) : null,
        propertyId: String(body.propertyId || "prop-01"),
        propertyTitle: body.propertyTitle,
        dealType: body.dealType,
        summary: body.summary,
        participants: Array.isArray(body.participants) ? body.participants : [],
      },
      actor
    );
    return res.status(201).json({ negotiation: neg });
  } catch (err) {
    return handleTxError(err, res, next);
  }
});

router.get("/negotiations/:id/messages", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveTxActor(req);
    if (!requireActor(actor, res)) return;
    const messages = TransactionStore.getNegotiationMessages(Number(req.params.id), actor);
    return res.json({ messages });
  } catch (err) {
    return handleTxError(err, res, next);
  }
});

router.post("/negotiations/:id/messages", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveTxActor(req);
    if (!requireActor(actor, res)) return;
    const body = req.body || {};
    const msg = TransactionStore.addNegotiationMessage(
      Number(req.params.id),
      {
        body: String(body.body || ""),
        messageType: body.messageType,
        proposedAmountLkr: body.proposedAmountLkr ? Number(body.proposedAmountLkr) : null,
      },
      actor
    );
    return res.status(201).json({ message: msg });
  } catch (err) {
    return handleTxError(err, res, next);
  }
});

// ============================================================================
// 3. TRANSACTIONS STATE MACHINE & ADMIN TEMPLATES (/api/v1/transactions)
// ============================================================================
router.get("/transactions/admin/config", optionalAuth, async (req: Request, res: Response) => {
  const actor = await resolveTxActor(req);
  if (!actor.authenticated || (!actor.isAdmin && !actor.isCompliance)) {
    return res.status(403).json({ message: "Administrator access required for transaction workflow configuration." });
  }
  const config = await TransactionStore.getAdminConfig();
  return res.json({ config });
});

router.put("/transactions/admin/config", optionalAuth, async (req: Request, res: Response) => {
  const actor = await resolveTxActor(req);
  if (!actor.authenticated || (!actor.isAdmin && !actor.isCompliance)) {
    return res.status(403).json({ message: "Administrator access required to update transaction templates." });
  }
  const config = await TransactionStore.updateAdminConfig(req.body || {}, actor.email);
  return res.json({ message: "Transaction templates and fee rules updated.", config });
});

router.get("/transactions", optionalAuth, async (req: Request, res: Response) => {
  const list = TransactionStore.listTransactions({
    dealType: req.query.dealType ? String(req.query.dealType) : undefined,
    status: req.query.status ? String(req.query.status) : undefined,
  });
  return res.json({
    transactions: list,
    legalDisclaimer: ONLINE_TRANSACTION_LEGAL_DISCLAIMER,
  });
});

router.get("/transactions/:id", optionalAuth, async (req: Request, res: Response) => {
  const workspace = TransactionStore.getTransactionWorkspace(req.params.id);
  if (!workspace) {
    return res.status(404).json({ message: "Transaction not found." });
  }
  return res.json(workspace);
});

router.post("/transactions/:id/transition", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveTxActor(req);
    if (!requireActor(actor, res)) return;
    const { targetStatus, reason } = req.body || {};
    if (!targetStatus) {
      return res.status(400).json({ message: "targetStatus is required." });
    }
    const tx = await TransactionStore.transitionTransaction(
      Number(req.params.id),
      targetStatus as TransactionStatus,
      String(reason || ""),
      actor
    );
    return res.json({ message: `Transaction transitioned to ${tx.status}.`, transaction: tx });
  } catch (err) {
    return handleTxError(err, res, next);
  }
});

router.post("/transactions/:id/reservations", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveTxActor(req);
    if (!requireActor(actor, res)) return;
    const body = req.body || {};
    const reservation = await TransactionStore.createReservationRequest(
      {
        transactionId: Number(req.params.id),
        offerId: body.offerId ? Number(body.offerId) : null,
        propertyId: String(body.propertyId || "prop-01"),
        propertyTitle: body.propertyTitle,
        reservationFeeLkr: Number(body.reservationFeeLkr || 500_000),
        legalDisclaimerAccepted: Boolean(body.legalDisclaimerAccepted),
      },
      actor
    );
    return res.status(201).json({
      message: "Reservation hold request recorded. Note: not a legally completed transfer.",
      reservation,
      legalDisclaimer: ONLINE_TRANSACTION_LEGAL_DISCLAIMER,
    });
  } catch (err) {
    return handleTxError(err, res, next);
  }
});

router.post("/transactions/reservations/:resId/payments", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveTxActor(req);
    if (!requireActor(actor, res)) return;
    const body = req.body || {};
    const result = await TransactionStore.recordReservationPayment(
      Number(req.params.resId),
      {
        amountLkr: Number(body.amountLkr || 500_000),
        paymentMethod: body.paymentMethod || "BANK_TRANSFER",
        referenceNumber: String(body.referenceNumber || `REF-${Date.now()}`),
        verifyImmediately: Boolean(body.verifyImmediately),
      },
      actor
    );
    return res.status(201).json({ message: "Reservation payment logged.", ...result });
  } catch (err) {
    return handleTxError(err, res, next);
  }
});

router.patch("/transactions/:id/conditions/:condId", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveTxActor(req);
    if (!requireActor(actor, res)) return;
    const cond = TransactionStore.satisfyTransactionCondition(
      Number(req.params.id),
      Number(req.params.condId),
      req.body?.status || "SATISFIED",
      actor
    );
    return res.json({ condition: cond });
  } catch (err) {
    return handleTxError(err, res, next);
  }
});

router.post("/transactions/:id/tasks", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveTxActor(req);
    if (!requireActor(actor, res)) return;
    const body = req.body || {};
    const task = TransactionStore.addTransactionTask(Number(req.params.id), {
      stageKey: String(body.stageKey || "DUE_DILIGENCE"),
      title: String(body.title || "Untitled Task"),
      description: body.description,
      assignedRole: String(body.assignedRole || "AGENT"),
      assignedEmail: body.assignedEmail,
      priority: body.priority,
      dueDate: body.dueDate,
    });
    return res.status(201).json({ task });
  } catch (err) {
    return handleTxError(err, res, next);
  }
});

router.patch("/transactions/:id/tasks/:taskId", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveTxActor(req);
    if (!requireActor(actor, res)) return;
    const task = TransactionStore.updateTransactionTaskStatus(
      Number(req.params.id),
      Number(req.params.taskId),
      req.body?.status || "COMPLETED",
      actor
    );
    return res.json({ task });
  } catch (err) {
    return handleTxError(err, res, next);
  }
});

router.post("/transactions/:id/documents", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveTxActor(req);
    if (!requireActor(actor, res)) return;
    const body = req.body || {};
    const doc = TransactionStore.addTransactionDocument(
      Number(req.params.id),
      {
        documentType: body.documentType || "SALE_AGREEMENT",
        title: String(body.title || "Transaction Document"),
        fileUrl: String(body.fileUrl || "/uploads/tx-doc.pdf"),
        mandatory: Boolean(body.mandatory),
        verifyImmediately: Boolean(body.verifyImmediately),
      },
      actor
    );
    return res.status(201).json({ document: doc });
  } catch (err) {
    return handleTxError(err, res, next);
  }
});

router.post("/transactions/:id/approvals", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveTxActor(req);
    if (!requireActor(actor, res)) return;
    const body = req.body || {};
    const approval = TransactionStore.decideTransactionApproval(
      Number(req.params.id),
      body.approvalType as TransactionApprovalRecord["approvalType"],
      body.decision === "REJECTED" ? "REJECTED" : "APPROVED",
      String(body.comments || ""),
      actor
    );
    return res.json({ approval });
  } catch (err) {
    return handleTxError(err, res, next);
  }
});

// ============================================================================
// 4. HANDOVERS (/api/v1/handovers)
// ============================================================================
router.get("/handovers", optionalAuth, (_req: Request, res: Response) => {
  return res.json({ handovers: TransactionStore.listHandovers() });
});

router.post("/handovers", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveTxActor(req);
    if (!requireActor(actor, res)) return;
    const body = req.body || {};
    const handover = TransactionStore.scheduleHandover(
      {
        transactionId: Number(body.transactionId),
        scheduledDate: String(body.scheduledDate || new Date().toISOString().slice(0, 10)),
        scheduledTime: body.scheduledTime,
        keysCount: body.keysCount ? Number(body.keysCount) : undefined,
        meterReadings: body.meterReadings,
        inventoryChecklist: body.inventoryChecklist,
        remarks: body.remarks,
      },
      actor
    );
    return res.status(201).json({ handover });
  } catch (err) {
    return handleTxError(err, res, next);
  }
});

router.patch("/handovers/:id/complete", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveTxActor(req);
    if (!requireActor(actor, res)) return;
    const body = req.body || {};
    const handover = TransactionStore.completeHandover(
      Number(req.params.id),
      {
        meterReadings: body.meterReadings,
        keysCount: body.keysCount ? Number(body.keysCount) : undefined,
        remarks: body.remarks,
      },
      actor
    );
    return res.json({ message: "Property handover completed and recorded.", handover });
  } catch (err) {
    return handleTxError(err, res, next);
  }
});

export default router;
