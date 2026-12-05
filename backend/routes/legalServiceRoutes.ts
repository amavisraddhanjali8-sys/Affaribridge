import { Router, type NextFunction, type Request, type Response } from "express";
import { optionalAuth, type AuthRequest } from "../middleware/auth.ts";
import { verifySignedToken } from "../utils/securityHelpers.ts";
import { iamStore } from "../db/iamStore.ts";
import type { IamTokenPayload } from "../middleware/iamAuth.ts";
import {
  LegalAuthorizationError,
  LegalServiceStore,
  LegalValidationError,
} from "../db/legalServiceStore.ts";
import {
  SRI_LANKA_LEGAL_COMPLIANCE_NOTICE,
  type CredentialVerificationStatus,
  type LegalCaseStatus,
  type LegalServiceCategoryKey,
  type PrivilegeActorContext,
} from "../../shared/legalServiceDomain.ts";

const router = Router();

const ADMIN_ROLES = new Set(["admin", "super_admin", "staff", "compliance_officer"]);

async function resolveLegalActor(req: Request): Promise<PrivilegeActorContext & { name: string }> {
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

function handleLegalError(err: unknown, res: Response, next: NextFunction) {
  if (err instanceof LegalAuthorizationError) {
    return res.status(err.statusCode).json({ error: err.code, message: err.message });
  }
  if (err instanceof LegalValidationError) {
    return res.status(err.statusCode).json({ error: err.code, message: err.message });
  }
  return next(err);
}

// ============================================================================
// 1. ADMIN CONFIGURATION & COMPLIANCE NOTICE (/api/v1/legal/admin/config)
// ============================================================================
router.get("/legal/admin/config", optionalAuth, async (_req: Request, res: Response) => {
  const config = await LegalServiceStore.getAdminConfig();
  return res.json({ config, complianceNotice: SRI_LANKA_LEGAL_COMPLIANCE_NOTICE });
});

router.put("/legal/admin/config", optionalAuth, async (req: Request, res: Response) => {
  const actor = await resolveLegalActor(req);
  if (!actor.authenticated || !actor.isAdmin) {
    return res.status(403).json({ message: "Compliance or Administrator role required to configure legal governance." });
  }
  const config = await LegalServiceStore.updateAdminConfig(req.body || {}, actor.email);
  return res.json({ message: "Legal marketplace configuration saved.", config });
});

// ============================================================================
// 2. SERVICES & PROVIDERS DIRECTORY (/api/v1/legal/services & /providers)
// ============================================================================
router.get("/legal/services", (_req: Request, res: Response) => {
  return res.json({
    services: LegalServiceStore.listServices(),
    complianceNotice: SRI_LANKA_LEGAL_COMPLIANCE_NOTICE,
  });
});

router.patch("/legal/services/:serviceKey", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveLegalActor(req);
    if (!actor.authenticated || !actor.isAdmin) {
      return res.status(403).json({ message: "Administrator role required to configure legal services." });
    }
    const updated = LegalServiceStore.updateServiceDefinition(
      req.params.serviceKey as LegalServiceCategoryKey,
      req.body || {}
    );
    return res.json({ service: updated });
  } catch (err) {
    return handleLegalError(err, res, next);
  }
});

router.get("/legal/providers", optionalAuth, async (req: Request, res: Response) => {
  const actor = await resolveLegalActor(req);
  const includeAll = Boolean(req.query.includeAll === "true" && actor.isAdmin);
  return res.json({
    providers: LegalServiceStore.listProviders(includeAll),
  });
});

router.post("/legal/providers/apply", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveLegalActor(req);
    const body = req.body || {};
    const result = LegalServiceStore.applyAsLegalProvider({
      email: String(body.email || actor.email),
      fullName: String(body.fullName || actor.name),
      firmName: body.firmName,
      providerType: body.providerType || "LAWYER",
      barEnrollmentNumber: String(body.barEnrollmentNumber || ""),
      notaryWarrantNumber: body.notaryWarrantNumber,
      languages: body.languages,
      practiceDistricts: body.practiceDistricts,
      specialties: body.specialties,
      bio: body.bio,
      yearsExperience: body.yearsExperience ? Number(body.yearsExperience) : 1,
      credentialDocumentUrl: body.credentialDocumentUrl,
      userId: actor.userId,
    });
    return res.status(201).json({
      message: "Legal practitioner application submitted for BASL & Notary Warrant compliance review.",
      ...result,
    });
  } catch (err) {
    return handleLegalError(err, res, next);
  }
});

router.patch("/legal/providers/:id/credential-review", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveLegalActor(req);
    if (!actor.authenticated) {
      return res.status(401).json({ message: "Authentication required." });
    }
    const provider = LegalServiceStore.reviewProviderCredentials(
      Number(req.params.id),
      (req.body?.decision || "APPROVED") as CredentialVerificationStatus,
      String(req.body?.reviewNotes || ""),
      actor
    );
    return res.json({ message: `Provider credential status updated to ${provider.credentialStatus}.`, provider });
  } catch (err) {
    return handleLegalError(err, res, next);
  }
});

// ============================================================================
// 3. CONFIDENTIAL LEGAL CASES, OPINIONS & PRIVILEGE ISOLATION (/api/v1/legal/cases)
// ============================================================================
router.get("/legal/cases", optionalAuth, async (req: Request, res: Response) => {
  const actor = await resolveLegalActor(req);
  if (!actor.authenticated) {
    return res.status(401).json({ message: "Sign in to view legal service requests and cases." });
  }
  return res.json({
    cases: LegalServiceStore.listCasesForActor(actor),
    complianceNotice: SRI_LANKA_LEGAL_COMPLIANCE_NOTICE,
  });
});

router.post("/legal/cases", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveLegalActor(req);
    if (!actor.authenticated) {
      return res.status(401).json({ message: "Authentication required to open a legal matter." });
    }
    const body = req.body || {};
    const result = LegalServiceStore.createLegalCase(
      {
        serviceKey: body.serviceKey as LegalServiceCategoryKey,
        transactionId: body.transactionId ? Number(body.transactionId) : null,
        propertyId: body.propertyId,
        propertyTitle: body.propertyTitle,
        isIndependentOpinionRequest: Boolean(body.isIndependentOpinionRequest),
        customerConsentGranted: Boolean(body.customerConsentGranted),
        customerConsentText: body.customerConsentText,
        preferredProviderId: body.preferredProviderId ? Number(body.preferredProviderId) : null,
        summaryNonConfidential: body.summaryNonConfidential,
      },
      actor
    );
    return res.status(201).json({
      message: "Legal matter created with verified client consent.",
      ...result,
    });
  } catch (err) {
    return handleLegalError(err, res, next);
  }
});

router.get("/legal/cases/:id", optionalAuth, async (req: Request, res: Response) => {
  const actor = await resolveLegalActor(req);
  if (!actor.authenticated) {
    return res.status(401).json({ message: "Authentication required." });
  }
  const ws = LegalServiceStore.getCaseWorkspace(Number(req.params.id), actor);
  if (!ws) return res.status(404).json({ message: "Legal case not found." });
  return res.json(ws);
});

router.post("/legal/cases/:id/assign", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveLegalActor(req);
    if (!actor.authenticated) return res.status(401).json({ message: "Authentication required." });
    const updated = LegalServiceStore.assignProviderToCase(
      Number(req.params.id),
      Number(req.body?.providerId),
      req.body?.assignmentType || "PRIMARY_COUNSEL",
      actor
    );
    return res.json({ legalCase: updated });
  } catch (err) {
    return handleLegalError(err, res, next);
  }
});

router.post("/legal/cases/:id/quote-accept", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveLegalActor(req);
    if (!actor.authenticated) return res.status(401).json({ message: "Authentication required." });
    const result = LegalServiceStore.acceptQuotation(Number(req.params.id), actor);
    return res.json({ message: "Legal fee quotation accepted.", ...result });
  } catch (err) {
    return handleLegalError(err, res, next);
  }
});

router.get("/legal/cases/:id/communications", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveLegalActor(req);
    if (!actor.authenticated) return res.status(401).json({ message: "Authentication required." });
    const messages = LegalServiceStore.getConfidentialCommunications(Number(req.params.id), actor);
    return res.json({ communications: messages });
  } catch (err) {
    return handleLegalError(err, res, next);
  }
});

router.post("/legal/cases/:id/communications", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveLegalActor(req);
    if (!actor.authenticated) return res.status(401).json({ message: "Authentication required." });
    const body = req.body || {};
    const comm = LegalServiceStore.postConfidentialCommunication(
      Number(req.params.id),
      {
        subject: String(body.subject || "Case Update"),
        body: String(body.body || ""),
        messageType: body.messageType,
      },
      actor
    );
    return res.status(201).json({ communication: comm });
  } catch (err) {
    return handleLegalError(err, res, next);
  }
});

router.get("/legal/cases/:id/documents", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveLegalActor(req);
    if (!actor.authenticated) return res.status(401).json({ message: "Authentication required." });
    const documents = LegalServiceStore.getCaseDocuments(Number(req.params.id), actor);
    return res.json({ documents });
  } catch (err) {
    return handleLegalError(err, res, next);
  }
});

router.post("/legal/cases/:id/documents", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveLegalActor(req);
    if (!actor.authenticated) return res.status(401).json({ message: "Authentication required." });
    const body = req.body || {};
    const document = LegalServiceStore.uploadCaseDocument(
      Number(req.params.id),
      {
        title: String(body.title || "Legal Document"),
        documentCategory: body.documentCategory || "DRAFT_AGREEMENT",
        fileUrl: String(body.fileUrl || "/uploads/legal-doc.pdf"),
        accessScope: body.accessScope,
        allowedEmails: body.allowedEmails,
        reviewedAgainstSriLankanLaw: Boolean(body.reviewedAgainstSriLankanLaw),
      },
      actor
    );
    return res.status(201).json({ document });
  } catch (err) {
    return handleLegalError(err, res, next);
  }
});

router.patch("/legal/cases/:id/checklists/:checklistId", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveLegalActor(req);
    if (!actor.authenticated) return res.status(401).json({ message: "Authentication required." });
    const item = LegalServiceStore.verifyChecklistItem(
      Number(req.params.id),
      Number(req.params.checklistId),
      req.body?.status || "VERIFIED",
      String(req.body?.findings || ""),
      actor
    );
    return res.json({ checklistItem: item });
  } catch (err) {
    return handleLegalError(err, res, next);
  }
});

router.post("/legal/cases/:id/opinions", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveLegalActor(req);
    if (!actor.authenticated) return res.status(401).json({ message: "Authentication required." });
    const body = req.body || {};
    const opinion = LegalServiceStore.issueLegalOpinion(
      Number(req.params.id),
      {
        conclusion: body.conclusion || "CLEAR_TITLE",
        executiveSummary: String(body.executiveSummary || ""),
        detailedLegalAnalysis: String(body.detailedLegalAnalysis || ""),
        applicableSriLankanStatutes: body.applicableSriLankanStatutes,
        reviewedUnderSriLankanLaw: Boolean(body.reviewedUnderSriLankanLaw),
        authorIsLicensedHumanLawyer: Boolean(body.authorIsLicensedHumanLawyer),
        authoredByAi: Boolean(body.authoredByAi),
      },
      actor
    );
    return res.status(201).json({
      message: "Signed legal opinion issued under Sri Lankan law.",
      opinion,
      complianceNotice: SRI_LANKA_LEGAL_COMPLIANCE_NOTICE,
    });
  } catch (err) {
    return handleLegalError(err, res, next);
  }
});

router.post("/legal/cases/:id/appointments", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveLegalActor(req);
    if (!actor.authenticated) return res.status(401).json({ message: "Authentication required." });
    const body = req.body || {};
    const appt = LegalServiceStore.scheduleLegalAppointment(
      Number(req.params.id),
      {
        scheduledDate: String(body.scheduledDate || new Date().toISOString().slice(0, 10)),
        scheduledTime: String(body.scheduledTime || "14:00"),
        meetingMode: body.meetingMode || "IN_PERSON",
        purpose: String(body.purpose || "Legal Consultation"),
      },
      actor
    );
    return res.status(201).json({ appointment: appt });
  } catch (err) {
    return handleLegalError(err, res, next);
  }
});

router.patch("/legal/cases/:id/status", optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await resolveLegalActor(req);
    if (!actor.authenticated) return res.status(401).json({ message: "Authentication required." });
    const legalCase = LegalServiceStore.updateCaseStatus(
      Number(req.params.id),
      req.body?.status as LegalCaseStatus,
      String(req.body?.reason || ""),
      actor
    );
    return res.json({ legalCase });
  } catch (err) {
    return handleLegalError(err, res, next);
  }
});

export default router;
