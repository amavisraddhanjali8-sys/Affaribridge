/**
 * AFFARI BRIDGE - LEGAL SERVICE PROVIDER MARKETPLACE & CONFIDENTIAL CASE DOMAIN
 * Pure TypeScript domain types, Sri Lankan legal governance rules, privilege isolation checks,
 * document-level ACL evaluation, and AI-substitution prohibition checks.
 */

export type LegalServiceCategoryKey =
  | "TITLE_INVESTIGATION"
  | "DEED_REVIEW"
  | "OWNERSHIP_VERIFICATION"
  | "LAND_REGISTRY_SEARCH"
  | "ENCUMBRANCE_INVESTIGATION"
  | "SALE_AGREEMENT_PREP"
  | "TENANCY_AGREEMENT_PREP"
  | "LEASE_AGREEMENT_REVIEW"
  | "PROPERTY_TRANSFER_ASSISTANCE"
  | "LEGAL_CONSULTATION"
  | "DISPUTE_REFERRAL";

export type LegalProviderType = "LAWYER" | "NOTARY" | "LEGAL_FIRM";
export type CredentialVerificationStatus = "PENDING" | "UNDER_REVIEW" | "APPROVED" | "REJECTED" | "SUSPENDED";
export type LegalCaseStatus =
  | "DRAFT"
  | "CONSENT_PENDING"
  | "QUOTATION_SENT"
  | "ASSIGNED"
  | "IN_REVIEW"
  | "SEARCH_IN_PROGRESS"
  | "OPINION_ISSUED"
  | "COMPLETED"
  | "REFERRED"
  | "CANCELLED";

export type DocumentAccessScope =
  | "CLIENT_AND_LAWYER"
  | "LAWYER_ONLY"
  | "PARTIES_AND_LAWYER"
  | "PUBLIC_VERIFICATION_SUMMARY";

export const SRI_LANKA_LEGAL_COMPLIANCE_NOTICE =
  "Sri Lankan Legal Compliance Notice: All property conveyances, long-term leases, title opinions, and notarized instruments must be reviewed against applicable Sri Lankan legislation (including the Prevention of Frauds Ordinance, Notaries Ordinance, Registration of Documents Ordinance, Stamp Duty enactments, and Apartment Ownership Law) by a qualified Attorney-at-Law or Notary Public holding a valid practicing certificate. AI-generated text or platform summaries NEVER substitute for qualified legal review.";

export interface LegalServiceDefinition {
  id: number;
  serviceKey: LegalServiceCategoryKey;
  title: string;
  description: string;
  requiredDocuments: string[];
  slaTargetHours: number;
  requiresNotaryWarrant: boolean;
  isActive: boolean;
  defaultFeeLkr: number;
  currency: string;
}

export interface LegalServicePriceRecord {
  id: number;
  serviceId: number;
  serviceKey: LegalServiceCategoryKey;
  providerId: number | null;
  tierName: string;
  baseFeeLkr: number;
  governmentDisbursementLkr: number;
  currency: string;
  estimatedDays: number;
  isActive: boolean;
}

export interface ProfessionalCredentialRecord {
  id: number;
  providerId: number;
  credentialType:
    | "BAR_ASSOCIATION_CERTIFICATE"
    | "SUPREME_COURT_ENROLLMENT"
    | "NOTARY_PUBLIC_WARRANT"
    | "PROFESSIONAL_INDEMNITY_INSURANCE";
  licenseNumber: string;
  issuingAuthority: string;
  jurisdictionProvince: string;
  issuedAt: string;
  expiresAt: string;
  documentUrl: string;
  status: CredentialVerificationStatus;
  reviewedByEmail: string;
  reviewedAt: string | null;
  reviewNotes: string;
}

export interface LegalProviderRecord {
  id: number;
  providerCode: string;
  userId: number | null;
  email: string;
  fullName: string;
  firmName: string;
  providerType: LegalProviderType;
  barEnrollmentNumber: string;
  notaryWarrantNumber: string;
  languages: string[];
  practiceDistricts: string[];
  specialties: LegalServiceCategoryKey[];
  credentialStatus: CredentialVerificationStatus;
  isApprovedForMarketplace: boolean;
  bio: string;
  yearsExperience: number;
  rating: number;
  activeCasesCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface LegalCaseRecord {
  id: number;
  caseCode: string;
  serviceKey: LegalServiceCategoryKey;
  transactionId: number | null;
  propertyId: string;
  propertyTitle: string;
  clientUserId: number | null;
  clientEmail: string;
  clientName: string;
  isIndependentOpinionRequest: boolean;
  customerConsentGranted: boolean;
  customerConsentAt: string | null;
  customerConsentText: string;
  assignedProviderId: number | null;
  assignedProviderEmail: string;
  assignedProviderName: string;
  quotedFeeLkr: number;
  quotationAccepted: boolean;
  quotationAcceptedAt: string | null;
  confidentialityLevel: "STRICT_ATTORNEY_CLIENT" | "STANDARD_MATTER";
  status: LegalCaseStatus;
  slaTargetAt: string;
  summaryNonConfidential: string;
  sriLankanLawComplianceChecked: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface LegalCaseAssignmentRecord {
  id: number;
  caseId: number;
  providerId: number;
  providerUserId: number | null;
  providerEmail: string;
  providerName: string;
  assignmentType: "PRIMARY_COUNSEL" | "INDEPENDENT_OPINION" | "NOTARIAL_ATTESTATION" | "DISPUTE_COUNSEL";
  status: "PROPOSED" | "ACCEPTED" | "ACTIVE" | "COMPLETED" | "REASSIGNED";
  assignedByEmail: string;
  assignedAt: string;
}

export interface LegalCaseParticipantRecord {
  id: number;
  caseId: number;
  userId: number | null;
  email: string;
  name: string;
  roleInCase: "CLIENT" | "ASSIGNED_LAWYER" | "ASSIGNED_NOTARY" | "COUNTERPARTY_COUNSEL" | "CO_CLIENT";
  consentToShareConfidential: boolean;
  addedAt: string;
}

export interface LegalCaseCommunicationRecord {
  id: number;
  caseId: number;
  senderUserId: number | null;
  senderEmail: string;
  senderName: string;
  senderRole: string;
  messageType: "CONFIDENTIAL_ADVICE" | "CLIENT_QUERY" | "REGISTRY_UPDATE" | "DOCUMENT_REQUEST";
  subject: string;
  body: string;
  isAttorneyClientPrivileged: boolean;
  createdAt: string;
}

export interface LegalCaseDocumentRecord {
  id: number;
  caseId: number;
  documentCode: string;
  title: string;
  documentCategory:
    | "DEED_EXTRACT"
    | "PEDIGREE_REPORT"
    | "LAND_REGISTRY_FOLIO"
    | "ENCUMBRANCE_CERTIFICATE"
    | "DRAFT_AGREEMENT"
    | "LEGAL_OPINION_PDF"
    | "CLIENT_ID"
    | "DISPUTE_BRIEF";
  fileUrl: string;
  uploadedByEmail: string;
  uploadedByRole: string;
  accessScope: DocumentAccessScope;
  allowedEmails: string[];
  reviewedAgainstSriLankanLaw: boolean;
  uploadedAt: string;
}

export interface LegalChecklistRecord {
  id: number;
  caseId: number;
  statuteOrRule: string;
  itemLabel: string;
  isMandatory: boolean;
  status: "PENDING" | "VERIFIED" | "DEFICIENCY_FOUND" | "NOT_APPLICABLE";
  findings: string;
  verifiedByEmail: string;
  verifiedAt: string | null;
}

export interface LegalReviewRecord {
  id: number;
  caseId: number;
  reviewerProviderId: number;
  reviewerEmail: string;
  reviewerName: string;
  reviewScope: string;
  riskRating: "LOW" | "MODERATE" | "HIGH" | "CRITICAL";
  sriLankanLawComplianceNotes: string;
  deficiencies: string[];
  status: "DRAFT" | "FINALIZED";
  createdAt: string;
}

export interface LegalOpinionRecord {
  id: number;
  opinionCode: string;
  caseId: number;
  providerId: number;
  authorUserId: number | null;
  authorEmail: string;
  authorName: string;
  authorBarLicense: string;
  isIndependentOpinion: boolean;
  conclusion: "CLEAR_TITLE" | "CONDITIONAL_CLEARANCE" | "DEFECTIVE_TITLE" | "REQUIRES_COURT_REMEDY" | "AGREEMENT_APPROVED";
  executiveSummary: string;
  detailedLegalAnalysis: string;
  applicableSriLankanStatutes: string[];
  reviewedUnderSriLankanLaw: boolean;
  authorIsLicensedHumanLawyer: boolean;
  authoredByAi: boolean;
  issuedAt: string;
}

export interface LegalAppointmentRecord {
  id: number;
  caseId: number;
  appointmentId: number | null;
  providerId: number;
  providerName: string;
  clientEmail: string;
  scheduledDate: string;
  scheduledTime: string;
  meetingMode: "IN_PERSON" | "VIRTUAL";
  purpose: string;
  status: "SCHEDULED" | "COMPLETED" | "CANCELLED";
  createdAt: string;
}

export interface LegalCaseStatusHistoryRecord {
  id: number;
  caseId: number;
  previousStatus: string;
  newStatus: string;
  reason: string;
  changedByEmail: string;
  changedByRole: string;
  changedAt: string;
}

export interface LegalInvoiceRecord {
  id: number;
  invoiceCode: string;
  caseId: number;
  providerId: number;
  clientEmail: string;
  professionalFeeLkr: number;
  disbursementsLkr: number;
  totalAmountLkr: number;
  currency: string;
  status: "QUOTED" | "ACCEPTED" | "PAID" | "CANCELLED";
  acceptedAt: string | null;
  paidAt: string | null;
  createdAt: string;
}

export interface LegalAdminConfig {
  requireCredentialApprovalBeforeAssignment: boolean;
  requireCustomerConsentBeforeCaseSharing: boolean;
  enforceQualifiedHumanReview: boolean;
  prohibitAiLegalSubstitution: boolean;
  defaultSlaTargetHours: number;
  platformLegalCoordinationFeePct: number;
  sriLankanLawComplianceNotice: string;
  updatedAt: string;
  updatedBy: string;
}

export const DEFAULT_LEGAL_SERVICES: LegalServiceDefinition[] = [
  {
    id: 1,
    serviceKey: "TITLE_INVESTIGATION",
    title: "30+ Year Title Investigation & Pedigree Examination",
    description: "Comprehensive examination of ownership lineage across at least 30 years per conveyancing practice in Sri Lanka.",
    requiredDocuments: ["Current Title Deed", "Prior Deeds", "Survey Plan"],
    slaTargetHours: 120,
    requiresNotaryWarrant: true,
    isActive: true,
    defaultFeeLkr: 45_000,
    currency: "LKR",
  },
  {
    id: 2,
    serviceKey: "DEED_REVIEW",
    title: "Deed Review & Drafting Accuracy Audit",
    description: "Verification of execution compliance under the Prevention of Frauds Ordinance and Notaries Ordinance.",
    requiredDocuments: ["Deed Copy", "NIC/Passport of Parties"],
    slaTargetHours: 48,
    requiresNotaryWarrant: false,
    isActive: true,
    defaultFeeLkr: 25_000,
    currency: "LKR",
  },
  {
    id: 3,
    serviceKey: "OWNERSHIP_VERIFICATION",
    title: "Beneficial & Legal Ownership Verification",
    description: "Validation of absolute, undivided, life-interest, or condominium ownership and co-owner consents.",
    requiredDocuments: ["Deed Copy", "Power of Attorney (if applicable)", "Death/Probate Records"],
    slaTargetHours: 72,
    requiresNotaryWarrant: false,
    isActive: true,
    defaultFeeLkr: 30_000,
    currency: "LKR",
  },
  {
    id: 4,
    serviceKey: "LAND_REGISTRY_SEARCH",
    title: "Land Registry Search Coordination",
    description: "Coordinated folio extraction and physical inspection at District Land Registries across Sri Lanka.",
    requiredDocuments: ["Folio / Volume Reference", "Survey Plan Number"],
    slaTargetHours: 96,
    requiresNotaryWarrant: true,
    isActive: true,
    defaultFeeLkr: 22_000,
    currency: "LKR",
  },
  {
    id: 5,
    serviceKey: "ENCUMBRANCE_INVESTIGATION",
    title: "Encumbrance, Mortgage & Caveat Investigation",
    description: "Detection of active mortgages, lis pendens notices, caveats, seizures, or easements registered against the land.",
    requiredDocuments: ["Title Deed", "Folio Extract"],
    slaTargetHours: 72,
    requiresNotaryWarrant: true,
    isActive: true,
    defaultFeeLkr: 28_000,
    currency: "LKR",
  },
  {
    id: 6,
    serviceKey: "SALE_AGREEMENT_PREP",
    title: "Sale & Purchase Agreement Preparation",
    description: "Drafting enforceable conditional or unconditional Sale Agreements with deposit protection clauses.",
    requiredDocuments: ["Deed Reference", "Agreed Commercial Terms", "Party KYC"],
    slaTargetHours: 48,
    requiresNotaryWarrant: true,
    isActive: true,
    defaultFeeLkr: 35_000,
    currency: "LKR",
  },
  {
    id: 7,
    serviceKey: "TENANCY_AGREEMENT_PREP",
    title: "Residential Tenancy Agreement Preparation",
    description: "Tailored Sri Lankan tenancy agreements covering security deposit, notice periods, and Rent Act boundaries.",
    requiredDocuments: ["Owner & Tenant ID", "Property Details", "Rent Terms"],
    slaTargetHours: 24,
    requiresNotaryWarrant: false,
    isActive: true,
    defaultFeeLkr: 15_000,
    currency: "LKR",
  },
  {
    id: 8,
    serviceKey: "LEASE_AGREEMENT_REVIEW",
    title: "Commercial Lease Agreement Review",
    description: "Corporate lease review covering notarization rules (leases over 1 month), sub-letting, and indemnity terms.",
    requiredDocuments: ["Draft Commercial Lease", "Corporate Registration", "COC"],
    slaTargetHours: 48,
    requiresNotaryWarrant: false,
    isActive: true,
    defaultFeeLkr: 32_000,
    currency: "LKR",
  },
  {
    id: 9,
    serviceKey: "PROPERTY_TRANSFER_ASSISTANCE",
    title: "Property Transfer & Notarial Attestation Assistance",
    description: "End-to-end execution of Deed of Transfer, Stamp Duty assessment, and Land Registry lodging.",
    requiredDocuments: ["Clearance Report", "Tax / Municipal Non-Vesting Certificates", "IDs"],
    slaTargetHours: 168,
    requiresNotaryWarrant: true,
    isActive: true,
    defaultFeeLkr: 75_000,
    currency: "LKR",
  },
  {
    id: 10,
    serviceKey: "LEGAL_CONSULTATION",
    title: "Independent Property Legal Consultation",
    description: "Confidential 1-on-1 consultation with an approved Sri Lankan Attorney-at-Law or Notary Public.",
    requiredDocuments: ["Summary of Question / Relevant Deed"],
    slaTargetHours: 24,
    requiresNotaryWarrant: false,
    isActive: true,
    defaultFeeLkr: 12_000,
    currency: "LKR",
  },
  {
    id: 11,
    serviceKey: "DISPUTE_REFERRAL",
    title: "Property Dispute & Partition Action Referral",
    description: "Confidential triage and referral to senior civil litigation counsel for boundary, partition, or eviction disputes.",
    requiredDocuments: ["Dispute Statement", "Deeds / Notices"],
    slaTargetHours: 48,
    requiresNotaryWarrant: false,
    isActive: true,
    defaultFeeLkr: 20_000,
    currency: "LKR",
  },
];

export const DEFAULT_LEGAL_ADMIN_CONFIG: LegalAdminConfig = {
  requireCredentialApprovalBeforeAssignment: true,
  requireCustomerConsentBeforeCaseSharing: true,
  enforceQualifiedHumanReview: true,
  prohibitAiLegalSubstitution: true,
  defaultSlaTargetHours: 72,
  platformLegalCoordinationFeePct: 5.0,
  sriLankanLawComplianceNotice: SRI_LANKA_LEGAL_COMPLIANCE_NOTICE,
  updatedAt: "2026-01-01T00:00:00.000Z",
  updatedBy: "system",
};

export interface PrivilegeActorContext {
  authenticated: boolean;
  userId: number | null;
  email: string;
  approvedRoles: string[];
  isAdmin: boolean;
}

/**
 * STRICT PRIVILEGE ISOLATION CHECK:
 * Prevents ordinary real estate agents and unauthorized administrators from accessing
 * confidential attorney-client legal communications, drafts, and privileged notes.
 */
export function canAccessConfidentialLegalCommunications(params: {
  legalCase: Pick<LegalCaseRecord, "clientUserId" | "clientEmail" | "assignedProviderEmail">;
  participants: Array<Pick<LegalCaseParticipantRecord, "userId" | "email" | "roleInCase">>;
  actor: PrivilegeActorContext;
}): { allowed: boolean; reason?: string } {
  if (!params.actor.authenticated) {
    return { allowed: false, reason: "Authentication is required to access legal case communications." };
  }

  const actorEmail = params.actor.email.toLowerCase();
  const roleSet = new Set(params.actor.approvedRoles.map((r) => r.toLowerCase()));

  // Explicitly detect ordinary real estate agents & brokers — always denied unless they ARE the personal client themselves
  const isClientOwner =
    (params.legalCase.clientUserId !== null && params.actor.userId === params.legalCase.clientUserId) ||
    params.legalCase.clientEmail.toLowerCase() === actorEmail;

  const isAssignedCounsel =
    (roleSet.has("lawyer") || roleSet.has("notary")) &&
    params.legalCase.assignedProviderEmail.toLowerCase() === actorEmail;

  const explicitPrivilegedParticipant = params.participants.some((p) => {
    const matchIdentity =
      (p.userId !== null && params.actor.userId === p.userId) ||
      p.email.toLowerCase() === actorEmail;
    if (!matchIdentity) return false;
    return p.roleInCase === "CLIENT" || p.roleInCase === "CO_CLIENT" || p.roleInCase === "ASSIGNED_LAWYER" || p.roleInCase === "ASSIGNED_NOTARY";
  });

  if (isClientOwner || isAssignedCounsel || explicitPrivilegedParticipant) {
    return { allowed: true };
  }

  if (roleSet.has("real_estate_agent") || roleSet.has("agent") || roleSet.has("broker")) {
    return {
      allowed: false,
      reason:
        "PRIVILEGE_ISOLATION_DENIED: Real estate agents and brokers are strictly prohibited from viewing confidential client-attorney legal communications.",
    };
  }

  // Even administrators cannot inspect privileged legal communications unless they are an actual case client or assigned legal counsel
  if (params.actor.isAdmin || roleSet.has("admin") || roleSet.has("staff") || roleSet.has("super_admin")) {
    return {
      allowed: false,
      reason:
        "PRIVILEGE_ISOLATION_DENIED: Administrative users may manage credentials, SLAs, and fees, but cannot read confidential client-attorney communications.",
    };
  }

  return {
    allowed: false,
    reason: "PRIVILEGE_ISOLATION_DENIED: You are not an authorized party or assigned legal counsel for this matter.",
  };
}

/**
 * Document-level access control check respecting fine-grained sharing scopes.
 */
export function canAccessLegalDocument(params: {
  doc: Pick<LegalCaseDocumentRecord, "accessScope" | "allowedEmails" | "uploadedByEmail">;
  legalCase: Pick<LegalCaseRecord, "clientUserId" | "clientEmail" | "assignedProviderEmail">;
  participants: Array<Pick<LegalCaseParticipantRecord, "userId" | "email" | "roleInCase">>;
  actor: PrivilegeActorContext;
}): { allowed: boolean; reason?: string } {
  if (!params.actor.authenticated) {
    return { allowed: false, reason: "Authentication required to access case documents." };
  }

  const actorEmail = params.actor.email.toLowerCase();
  if (params.doc.uploadedByEmail.toLowerCase() === actorEmail) {
    return { allowed: true };
  }
  if (params.doc.allowedEmails.some((e) => e.toLowerCase() === actorEmail)) {
    return { allowed: true };
  }

  const roleSet = new Set(params.actor.approvedRoles.map((r) => r.toLowerCase()));
  const isAssignedCounsel =
    (roleSet.has("lawyer") || roleSet.has("notary")) &&
    params.legalCase.assignedProviderEmail.toLowerCase() === actorEmail;
  const isClientOwner =
    (params.legalCase.clientUserId !== null && params.actor.userId === params.legalCase.clientUserId) ||
    params.legalCase.clientEmail.toLowerCase() === actorEmail;

  if (params.doc.accessScope === "LAWYER_ONLY") {
    return isAssignedCounsel
      ? { allowed: true }
      : { allowed: false, reason: "DOCUMENT_ACL_DENIED: Document restricted to assigned legal counsel only." };
  }

  if (params.doc.accessScope === "CLIENT_AND_LAWYER") {
    return isAssignedCounsel || isClientOwner
      ? { allowed: true }
      : { allowed: false, reason: "DOCUMENT_ACL_DENIED: Restricted to the instructing client and assigned counsel." };
  }

  if (params.doc.accessScope === "PARTIES_AND_LAWYER") {
    const isParticipant = params.participants.some(
      (p) =>
        (p.userId !== null && p.userId === params.actor.userId) ||
        p.email.toLowerCase() === actorEmail
    );
    return isAssignedCounsel || isClientOwner || isParticipant
      ? { allowed: true }
      : { allowed: false, reason: "DOCUMENT_ACL_DENIED: Restricted to authorized legal case participants." };
  }

  // PUBLIC_VERIFICATION_SUMMARY is visible to authenticated stakeholders or admins
  return { allowed: true };
}

/**
 * Validates that legal opinions are authored strictly by an approved human lawyer/notary
 * and reviewed against Sri Lankan law — blocking AI-generated substitution.
 */
export function validateQualifiedLegalOpinion(input: {
  authorIsLicensedHumanLawyer?: boolean;
  authoredByAi?: boolean;
  reviewedUnderSriLankanLaw?: boolean;
  providerCredentialStatus: CredentialVerificationStatus;
  executiveSummary?: string;
}): { valid: boolean; reason?: string } {
  if (input.authoredByAi === true) {
    return {
      valid: false,
      reason:
        "AI_SUBSTITUTION_PROHIBITED: AI-generated conclusions are strictly prohibited from substituting for qualified Sri Lankan legal review.",
    };
  }
  if (input.authorIsLicensedHumanLawyer !== true) {
    return {
      valid: false,
      reason: "QUALIFIED_COUNSEL_REQUIRED: Legal opinion must be attested by a licensed human Attorney-at-Law or Notary Public.",
    };
  }
  if (input.providerCredentialStatus !== "APPROVED") {
    return {
      valid: false,
      reason: "CREDENTIAL_UNAPPROVED: Provider credentials must be verified and approved before issuing a formal legal opinion.",
    };
  }
  if (input.reviewedUnderSriLankanLaw !== true) {
    return {
      valid: false,
      reason:
        "SRI_LANKAN_LAW_REVIEW_REQUIRED: Opinion must confirm statutory review against applicable Sri Lankan property and notarial law.",
    };
  }
  if (!input.executiveSummary || input.executiveSummary.trim().length < 15) {
    return {
      valid: false,
      reason: "SUMMARY_REQUIRED: Provide a substantive legal opinion executive summary (at least 15 characters).",
    };
  }
  return { valid: true };
}
