/**
 * AFFARI BRIDGE - LEGAL SERVICE PROVIDER MARKETPLACE & CONFIDENTIAL CASE STORE
 * Enforces Sri Lankan legal governance, credential verification before case assignment,
 * customer consent capture, strict privilege isolation blocking ordinary agents & unauthorized admins,
 * document-level ACLs, and prohibition of AI-generated conclusions substituting for qualified counsel.
 */

import { getCmsDoc, setCmsDoc } from "./repositories.ts";
import { db, isMemoryFallbackActive } from "./index.ts";
import {
  legalProviders,
  professionalCredentials,
  legalServices,
  legalServicePrices,
  legalCases,
  legalCaseAssignments,
  legalCaseParticipants,
  legalCaseDocuments,
  legalChecklists,
  legalReviews,
  legalOpinions,
  legalAppointments,
  legalCaseStatusHistory,
  legalInvoices,
} from "./schema.ts";
import {
  DEFAULT_LEGAL_ADMIN_CONFIG,
  DEFAULT_LEGAL_SERVICES,
  SRI_LANKA_LEGAL_COMPLIANCE_NOTICE,
  canAccessConfidentialLegalCommunications,
  canAccessLegalDocument,
  validateQualifiedLegalOpinion,
  type CredentialVerificationStatus,
  type DocumentAccessScope,
  type LegalAdminConfig,
  type LegalAppointmentRecord,
  type LegalCaseAssignmentRecord,
  type LegalCaseCommunicationRecord,
  type LegalCaseDocumentRecord,
  type LegalCaseParticipantRecord,
  type LegalCaseRecord,
  type LegalCaseStatus,
  type LegalCaseStatusHistoryRecord,
  type LegalChecklistRecord,
  type LegalInvoiceRecord,
  type LegalOpinionRecord,
  type LegalProviderRecord,
  type LegalReviewRecord,
  type LegalServiceCategoryKey,
  type LegalServiceDefinition,
  type LegalServicePriceRecord,
  type PrivilegeActorContext,
  type ProfessionalCredentialRecord,
} from "../../shared/legalServiceDomain.ts";

export class LegalAuthorizationError extends Error {
  statusCode: number;
  code: string;
  constructor(message: string, statusCode = 403, code = "LEGAL_FORBIDDEN") {
    super(message);
    this.name = "LegalAuthorizationError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

export class LegalValidationError extends Error {
  statusCode: number;
  code: string;
  constructor(message: string, statusCode = 400, code = "LEGAL_VALIDATION_ERROR") {
    super(message);
    this.name = "LegalValidationError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

const LEGAL_ADMIN_CONFIG_CMS_KEY = "legal_service_admin_governance_config";

export function _getLegalSchemaTables() {
  return {
    db,
    isMemoryFallbackActive,
    legalProviders,
    professionalCredentials,
    legalServices,
    legalServicePrices,
    legalCases,
    legalCaseAssignments,
    legalCaseParticipants,
    legalCaseDocuments,
    legalChecklists,
    legalReviews,
    legalOpinions,
    legalAppointments,
    legalCaseStatusHistory,
    legalInvoices,
  };
}

interface LegalMemoryState {
  nextIds: {
    provider: number;
    credential: number;
    service: number;
    price: number;
    legalCase: number;
    assignment: number;
    participant: number;
    communication: number;
    document: number;
    checklist: number;
    review: number;
    opinion: number;
    appointment: number;
    statusHistory: number;
    invoice: number;
  };
  providers: LegalProviderRecord[];
  credentials: ProfessionalCredentialRecord[];
  services: LegalServiceDefinition[];
  servicePrices: LegalServicePriceRecord[];
  cases: LegalCaseRecord[];
  assignments: LegalCaseAssignmentRecord[];
  participants: LegalCaseParticipantRecord[];
  communications: LegalCaseCommunicationRecord[];
  documents: LegalCaseDocumentRecord[];
  checklists: LegalChecklistRecord[];
  reviews: LegalReviewRecord[];
  opinions: LegalOpinionRecord[];
  appointments: LegalAppointmentRecord[];
  statusHistory: LegalCaseStatusHistoryRecord[];
  invoices: LegalInvoiceRecord[];
  adminConfig: LegalAdminConfig;
}

function seedLegalState(): LegalMemoryState {
  const nowIso = new Date().toISOString();
  const sla72h = new Date(Date.now() + 72 * 3600_000).toISOString();

  const initialProviders: LegalProviderRecord[] = [
    {
      id: 1,
      providerCode: "LEG-SL-001",
      userId: 201,
      email: "counsel.perera@colombochambers.lk",
      fullName: "Sanath Perera, AAL & Notary Public",
      firmName: "Colombo Chambers & Notarial Practice",
      providerType: "NOTARY",
      barEnrollmentNumber: "BASL-EN-2009-4182",
      notaryWarrantNumber: "NP-CMB-WEST-1190",
      languages: ["English", "Sinhala"],
      practiceDistricts: ["Colombo", "Gampaha"],
      specialties: [
        "TITLE_INVESTIGATION",
        "DEED_REVIEW",
        "OWNERSHIP_VERIFICATION",
        "LAND_REGISTRY_SEARCH",
        "ENCUMBRANCE_INVESTIGATION",
        "SALE_AGREEMENT_PREP",
        "PROPERTY_TRANSFER_ASSISTANCE",
        "LEGAL_CONSULTATION",
      ],
      credentialStatus: "APPROVED",
      isApprovedForMarketplace: true,
      bio: "Senior Sri Lankan conveyancing Attorney-at-Law and Notary Public with 16 years executing high-value Colombo freehold transfers.",
      yearsExperience: 16,
      rating: 4.94,
      activeCasesCount: 1,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 2,
      providerCode: "LEG-SL-002",
      userId: 202,
      email: "nisha.jayasinghe@lankalegal.lk",
      fullName: "Nisha Jayasinghe, AAL",
      firmName: "Jayasinghe Commercial & Property Law",
      providerType: "LAWYER",
      barEnrollmentNumber: "BASL-EN-2014-6091",
      notaryWarrantNumber: "",
      languages: ["English", "Sinhala", "Tamil"],
      practiceDistricts: ["Colombo", "Kandy", "Galle"],
      specialties: [
        "DEED_REVIEW",
        "TENANCY_AGREEMENT_PREP",
        "LEASE_AGREEMENT_REVIEW",
        "LEGAL_CONSULTATION",
        "DISPUTE_REFERRAL",
      ],
      credentialStatus: "APPROVED",
      isApprovedForMarketplace: true,
      bio: "Independent title opinion specialist, commercial leasing counsel, and real estate dispute referral practitioner.",
      yearsExperience: 11,
      rating: 4.89,
      activeCasesCount: 1,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 3,
      providerCode: "LEG-SL-003",
      userId: 203,
      email: "applicant.fernando@newcounsel.lk",
      fullName: "Kavinda Fernando, AAL",
      firmName: "Fernando Legal Associates",
      providerType: "LAWYER",
      barEnrollmentNumber: "BASL-EN-2022-8840",
      notaryWarrantNumber: "",
      languages: ["English", "Sinhala"],
      practiceDistricts: ["Colombo"],
      specialties: ["DEED_REVIEW", "LEGAL_CONSULTATION"],
      credentialStatus: "PENDING",
      isApprovedForMarketplace: false,
      bio: "Applicant Attorney awaiting BASL Annual Practicing Certificate verification by Compliance Desk.",
      yearsExperience: 4,
      rating: 4.7,
      activeCasesCount: 0,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const initialCredentials: ProfessionalCredentialRecord[] = [
    {
      id: 1,
      providerId: 1,
      credentialType: "BAR_ASSOCIATION_CERTIFICATE",
      licenseNumber: "BASL-APC-2026-4182",
      issuingAuthority: "Bar Association of Sri Lanka",
      jurisdictionProvince: "Western Province",
      issuedAt: "2026-01-01",
      expiresAt: "2026-12-31",
      documentUrl: "/uploads/creds/basl-4182.pdf",
      status: "APPROVED",
      reviewedByEmail: "compliance@affaribridge.lk",
      reviewedAt: nowIso,
      reviewNotes: "Verified against Supreme Court Roll & 2026 Practicing Certificate.",
    },
    {
      id: 2,
      providerId: 1,
      credentialType: "NOTARY_PUBLIC_WARRANT",
      licenseNumber: "NP-CMB-WEST-1190",
      issuingAuthority: "Registrar General's Department of Sri Lanka",
      jurisdictionProvince: "Western Province (Colombo Judicial Zone)",
      issuedAt: "2011-05-10",
      expiresAt: "2035-12-31",
      documentUrl: "/uploads/creds/notary-warrant-1190.pdf",
      status: "APPROVED",
      reviewedByEmail: "compliance@affaribridge.lk",
      reviewedAt: nowIso,
      reviewNotes: "Active Notary Public Warrant confirmed.",
    },
    {
      id: 3,
      providerId: 2,
      credentialType: "BAR_ASSOCIATION_CERTIFICATE",
      licenseNumber: "BASL-APC-2026-6091",
      issuingAuthority: "Bar Association of Sri Lanka",
      jurisdictionProvince: "Western & Central Provinces",
      issuedAt: "2026-01-05",
      expiresAt: "2026-12-31",
      documentUrl: "/uploads/creds/basl-6091.pdf",
      status: "APPROVED",
      reviewedByEmail: "compliance@affaribridge.lk",
      reviewedAt: nowIso,
      reviewNotes: "Approved for independent opinions & commercial lease reviews.",
    },
    {
      id: 4,
      providerId: 3,
      credentialType: "BAR_ASSOCIATION_CERTIFICATE",
      licenseNumber: "BASL-APC-2026-8840",
      issuingAuthority: "Bar Association of Sri Lanka",
      jurisdictionProvince: "Western Province",
      issuedAt: "2026-02-01",
      expiresAt: "2026-12-31",
      documentUrl: "/uploads/creds/basl-8840.pdf",
      status: "PENDING",
      reviewedByEmail: "",
      reviewedAt: null,
      reviewNotes: "Pending compliance officer review.",
    },
  ];

  const initialServices = DEFAULT_LEGAL_SERVICES.map((s) => ({ ...s }));
  const initialPrices: LegalServicePriceRecord[] = initialServices.map((s, idx) => ({
    id: idx + 1,
    serviceId: s.id,
    serviceKey: s.serviceKey,
    providerId: null,
    tierName: "Standard Platform Fee Schedule",
    baseFeeLkr: s.defaultFeeLkr,
    governmentDisbursementLkr: s.serviceKey === "LAND_REGISTRY_SEARCH" ? 4_500 : 2_500,
    currency: "LKR",
    estimatedDays: Math.max(1, Math.ceil(s.slaTargetHours / 24)),
    isActive: true,
  }));

  const initialCases: LegalCaseRecord[] = [
    {
      id: 1,
      caseCode: "LC-2026-001",
      serviceKey: "TITLE_INVESTIGATION",
      transactionId: 1,
      propertyId: "prop-01",
      propertyTitle: "Cinnamon Gardens Colonial Manor Residence",
      clientUserId: 101,
      clientEmail: "asela.guna@healthmail.lk",
      clientName: "Dr. Asela Gunasekera",
      isIndependentOpinionRequest: false,
      customerConsentGranted: true,
      customerConsentAt: nowIso,
      customerConsentText: "Client authorized Sanath Perera, AAL to access deeds and conduct Colombo Land Registry extraction.",
      assignedProviderId: 1,
      assignedProviderEmail: "counsel.perera@colombochambers.lk",
      assignedProviderName: "Sanath Perera, AAL & Notary Public",
      quotedFeeLkr: 47_500,
      quotationAccepted: true,
      quotationAcceptedAt: nowIso,
      confidentialityLevel: "STRICT_ATTORNEY_CLIENT",
      status: "SEARCH_IN_PROGRESS",
      slaTargetAt: sla72h,
      summaryNonConfidential: "30-year title investigation and Colombo Land Registry folio extraction active.",
      sriLankanLawComplianceChecked: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 2,
      caseCode: "LC-2026-002",
      serviceKey: "LEGAL_CONSULTATION",
      transactionId: null,
      propertyId: "prop-02",
      propertyTitle: "Marine Drive Oceanfront Penthouse Sky Suite",
      clientUserId: 102,
      clientEmail: "malik.investments@cassimholdings.com",
      clientName: "Malik Cassim",
      isIndependentOpinionRequest: true,
      customerConsentGranted: true,
      customerConsentAt: nowIso,
      customerConsentText: "Client requested confidential independent legal opinion on Condominium Ownership compliance.",
      assignedProviderId: 2,
      assignedProviderEmail: "nisha.jayasinghe@lankalegal.lk",
      assignedProviderName: "Nisha Jayasinghe, AAL",
      quotedFeeLkr: 25_000,
      quotationAccepted: true,
      quotationAcceptedAt: nowIso,
      confidentialityLevel: "STRICT_ATTORNEY_CLIENT",
      status: "OPINION_ISSUED",
      slaTargetAt: sla72h,
      summaryNonConfidential: "Independent legal opinion completed and delivered confidentially to client.",
      sriLankanLawComplianceChecked: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const initialAssignments: LegalCaseAssignmentRecord[] = [
    {
      id: 1,
      caseId: 1,
      providerId: 1,
      providerUserId: 201,
      providerEmail: "counsel.perera@colombochambers.lk",
      providerName: "Sanath Perera, AAL & Notary Public",
      assignmentType: "NOTARIAL_ATTESTATION",
      status: "ACTIVE",
      assignedByEmail: "asela.guna@healthmail.lk",
      assignedAt: nowIso,
    },
    {
      id: 2,
      caseId: 2,
      providerId: 2,
      providerUserId: 202,
      providerEmail: "nisha.jayasinghe@lankalegal.lk",
      providerName: "Nisha Jayasinghe, AAL",
      assignmentType: "INDEPENDENT_OPINION",
      status: "ACTIVE",
      assignedByEmail: "malik.investments@cassimholdings.com",
      assignedAt: nowIso,
    },
  ];

  const initialParticipants: LegalCaseParticipantRecord[] = [
    {
      id: 1,
      caseId: 1,
      userId: 101,
      email: "asela.guna@healthmail.lk",
      name: "Dr. Asela Gunasekera",
      roleInCase: "CLIENT",
      consentToShareConfidential: true,
      addedAt: nowIso,
    },
    {
      id: 2,
      caseId: 1,
      userId: 201,
      email: "counsel.perera@colombochambers.lk",
      name: "Sanath Perera, AAL & Notary Public",
      roleInCase: "ASSIGNED_NOTARY",
      consentToShareConfidential: true,
      addedAt: nowIso,
    },
    {
      id: 3,
      caseId: 2,
      userId: 102,
      email: "malik.investments@cassimholdings.com",
      name: "Malik Cassim",
      roleInCase: "CLIENT",
      consentToShareConfidential: true,
      addedAt: nowIso,
    },
    {
      id: 4,
      caseId: 2,
      userId: 202,
      email: "nisha.jayasinghe@lankalegal.lk",
      name: "Nisha Jayasinghe, AAL",
      roleInCase: "ASSIGNED_LAWYER",
      consentToShareConfidential: true,
      addedAt: nowIso,
    },
  ];

  const initialComms: LegalCaseCommunicationRecord[] = [
    {
      id: 1,
      caseId: 1,
      senderUserId: 201,
      senderEmail: "counsel.perera@colombochambers.lk",
      senderName: "Sanath Perera, AAL & Notary Public",
      senderRole: "NOTARY",
      messageType: "CONFIDENTIAL_ADVICE",
      subject: "Preliminary Folios Extracted at Colombo Land Registry",
      body: "Confidential Update: I have reviewed Day Book volumes back to 1994. Prior partition decree 1042 is clean; awaiting current Tax/Municipal non-vesting endorsement before advising final stamp duty wire.",
      isAttorneyClientPrivileged: true,
      createdAt: nowIso,
    },
    {
      id: 2,
      caseId: 2,
      senderUserId: 202,
      senderEmail: "nisha.jayasinghe@lankalegal.lk",
      senderName: "Nisha Jayasinghe, AAL",
      senderRole: "LAWYER",
      messageType: "CONFIDENTIAL_ADVICE",
      subject: "Independent Advice on Condominium Management Corporation Liabilities",
      body: "Confidential Legal Note: Reviewed the registered Condominium Plan and Management Corporation minutes; confirm zero special capital levies pending against Sky Suite unit.",
      isAttorneyClientPrivileged: true,
      createdAt: nowIso,
    },
  ];

  const initialDocs: LegalCaseDocumentRecord[] = [
    {
      id: 1,
      caseId: 1,
      documentCode: "LDOC-001",
      title: "30-Year Deed Chain Working Pedigree Schedule",
      documentCategory: "PEDIGREE_REPORT",
      fileUrl: "/uploads/legal/pedigree-lc-001.pdf",
      uploadedByEmail: "counsel.perera@colombochambers.lk",
      uploadedByRole: "NOTARY",
      accessScope: "CLIENT_AND_LAWYER",
      allowedEmails: ["asela.guna@healthmail.lk", "counsel.perera@colombochambers.lk"],
      reviewedAgainstSriLankanLaw: true,
      uploadedAt: nowIso,
    },
    {
      id: 2,
      caseId: 1,
      documentCode: "LDOC-002",
      title: "Internal Counsel Litigation Cross-Check Notes",
      documentCategory: "DISPUTE_BRIEF",
      fileUrl: "/uploads/legal/counsel-internal-notes.pdf",
      uploadedByEmail: "counsel.perera@colombochambers.lk",
      uploadedByRole: "NOTARY",
      accessScope: "LAWYER_ONLY",
      allowedEmails: ["counsel.perera@colombochambers.lk"],
      reviewedAgainstSriLankanLaw: true,
      uploadedAt: nowIso,
    },
  ];

  const initialChecklists: LegalChecklistRecord[] = [
    {
      id: 1,
      caseId: 1,
      statuteOrRule: "Prevention of Frauds Ordinance (Cap. 70)",
      itemLabel: "Notarial attestation & two-witness execution verification",
      isMandatory: true,
      status: "VERIFIED",
      findings: "Confirmed valid notarial attestation on prior deeds 4182 & 1042.",
      verifiedByEmail: "counsel.perera@colombochambers.lk",
      verifiedAt: nowIso,
    },
    {
      id: 2,
      caseId: 1,
      statuteOrRule: "Registration of Documents Ordinance (Cap. 117)",
      itemLabel: "30-Year Land Registry folio continuity & encumbrance extract",
      isMandatory: true,
      status: "PENDING",
      findings: "Folio check in progress at Colombo Land Registry.",
      verifiedByEmail: "",
      verifiedAt: null,
    },
  ];

  const initialOpinions: LegalOpinionRecord[] = [
    {
      id: 1,
      opinionCode: "LOP-2026-001",
      caseId: 2,
      providerId: 2,
      authorUserId: 202,
      authorEmail: "nisha.jayasinghe@lankalegal.lk",
      authorName: "Nisha Jayasinghe, AAL",
      authorBarLicense: "BASL-EN-2014-6091",
      isIndependentOpinion: true,
      conclusion: "CLEAR_TITLE",
      executiveSummary:
        "Clear condominium title confirmed under Apartment Ownership Law No. 11 of 1973 (as amended) with valid CMA COC.",
      detailedLegalAnalysis:
        "Independent examination of the registered Condominium Plan, Deed of Declaration, and Municipal Council Assessment Register confirms valid marketable freehold strata title with no registered mortgages or statutory encumbrances.",
      applicableSriLankanStatutes: [
        "Apartment Ownership Law No. 11 of 1973 (as amended)",
        "Prevention of Frauds Ordinance",
        "Registration of Documents Ordinance",
      ],
      reviewedUnderSriLankanLaw: true,
      authorIsLicensedHumanLawyer: true,
      authoredByAi: false,
      issuedAt: nowIso,
    },
  ];

  const initialInvoices: LegalInvoiceRecord[] = [
    {
      id: 1,
      invoiceCode: "LINV-2026-001",
      caseId: 1,
      providerId: 1,
      clientEmail: "asela.guna@healthmail.lk",
      professionalFeeLkr: 45_000,
      disbursementsLkr: 2_500,
      totalAmountLkr: 47_500,
      currency: "LKR",
      status: "ACCEPTED",
      acceptedAt: nowIso,
      paidAt: null,
      createdAt: nowIso,
    },
    {
      id: 2,
      invoiceCode: "LINV-2026-002",
      caseId: 2,
      providerId: 2,
      clientEmail: "malik.investments@cassimholdings.com",
      professionalFeeLkr: 25_000,
      disbursementsLkr: 0,
      totalAmountLkr: 25_000,
      currency: "LKR",
      status: "PAID",
      acceptedAt: nowIso,
      paidAt: nowIso,
      createdAt: nowIso,
    },
  ];

  const initialHistory: LegalCaseStatusHistoryRecord[] = [
    {
      id: 1,
      caseId: 1,
      previousStatus: "ASSIGNED",
      newStatus: "SEARCH_IN_PROGRESS",
      reason: "Customer consent & quotation accepted; Land Registry search commenced.",
      changedByEmail: "counsel.perera@colombochambers.lk",
      changedByRole: "NOTARY",
      changedAt: nowIso,
    },
  ];

  return {
    nextIds: {
      provider: 4,
      credential: 5,
      service: 12,
      price: 12,
      legalCase: 3,
      assignment: 3,
      participant: 5,
      communication: 3,
      document: 3,
      checklist: 3,
      review: 1,
      opinion: 2,
      appointment: 1,
      statusHistory: 2,
      invoice: 3,
    },
    providers: initialProviders,
    credentials: initialCredentials,
    services: initialServices,
    servicePrices: initialPrices,
    cases: initialCases,
    assignments: initialAssignments,
    participants: initialParticipants,
    communications: initialComms,
    documents: initialDocs,
    checklists: initialChecklists,
    reviews: [],
    opinions: initialOpinions,
    appointments: [],
    statusHistory: initialHistory,
    invoices: initialInvoices,
    adminConfig: { ...DEFAULT_LEGAL_ADMIN_CONFIG },
  };
}

let legalState: LegalMemoryState | null = null;
function getLegalState(): LegalMemoryState {
  if (!legalState) {
    legalState = seedLegalState();
  }
  return legalState;
}

export const LegalServiceStore = {
  // --------------------------------------------------------------------------
  // ADMIN CONFIG, CREDENTIAL APPROVALS & SERVICES
  // --------------------------------------------------------------------------
  async getAdminConfig(): Promise<LegalAdminConfig> {
    const s = getLegalState();
    try {
      const saved = await getCmsDoc<LegalAdminConfig>(LEGAL_ADMIN_CONFIG_CMS_KEY, s.adminConfig);
      if (saved && typeof saved.requireCredentialApprovalBeforeAssignment === "boolean") {
        s.adminConfig = saved;
      }
    } catch {
      // keep memory fallback
    }
    return s.adminConfig;
  },

  async updateAdminConfig(patch: Partial<LegalAdminConfig>, actorEmail: string): Promise<LegalAdminConfig> {
    const s = getLegalState();
    s.adminConfig = {
      ...s.adminConfig,
      ...patch,
      sriLankanLawComplianceNotice: SRI_LANKA_LEGAL_COMPLIANCE_NOTICE,
      prohibitAiLegalSubstitution: true, // permanently enforced
      updatedAt: new Date().toISOString(),
      updatedBy: actorEmail,
    };
    await setCmsDoc(LEGAL_ADMIN_CONFIG_CMS_KEY, s.adminConfig as unknown as Record<string, unknown>).catch(() => null);
    return s.adminConfig;
  },

  listServices() {
    const s = getLegalState();
    return s.services.map((svc) => ({
      ...svc,
      pricing: s.servicePrices.filter((p) => p.serviceKey === svc.serviceKey && p.isActive),
    }));
  },

  updateServiceDefinition(
    serviceKey: LegalServiceCategoryKey,
    patch: Partial<LegalServiceDefinition>
  ): LegalServiceDefinition {
    const s = getLegalState();
    const svc = s.services.find((item) => item.serviceKey === serviceKey);
    if (!svc) {
      throw new LegalValidationError(`Legal service "${serviceKey}" not found.`, 404);
    }
    Object.assign(svc, patch, { serviceKey: svc.serviceKey, id: svc.id });
    if (typeof patch.defaultFeeLkr === "number") {
      for (const p of s.servicePrices) {
        if (p.serviceKey === serviceKey && p.providerId === null) {
          p.baseFeeLkr = patch.defaultFeeLkr;
        }
      }
    }
    return svc;
  },

  listProviders(includeUnapproved = false) {
    const s = getLegalState();
    const list = includeUnapproved
      ? s.providers
      : s.providers.filter((p) => p.isApprovedForMarketplace && p.credentialStatus === "APPROVED");
    return list.map((p) => ({
      ...p,
      credentials: s.credentials.filter((c) => c.providerId === p.id),
    }));
  },

  applyAsLegalProvider(input: {
    email: string;
    fullName: string;
    firmName?: string;
    providerType: LegalProviderRecord["providerType"];
    barEnrollmentNumber: string;
    notaryWarrantNumber?: string;
    languages?: string[];
    practiceDistricts?: string[];
    specialties?: LegalServiceCategoryKey[];
    bio?: string;
    yearsExperience?: number;
    credentialDocumentUrl?: string;
    userId?: number | null;
  }) {
    const s = getLegalState();
    if (!input.email || !input.fullName || !input.barEnrollmentNumber) {
      throw new LegalValidationError("email, fullName, and barEnrollmentNumber are required.");
    }
    const nowIso = new Date().toISOString();
    const id = s.nextIds.provider++;
    const provider: LegalProviderRecord = {
      id,
      providerCode: `LEG-SL-${String(id).padStart(3, "0")}`,
      userId: input.userId ?? null,
      email: input.email.toLowerCase(),
      fullName: input.fullName,
      firmName: input.firmName || `${input.fullName} Chambers`,
      providerType: input.providerType || "LAWYER",
      barEnrollmentNumber: input.barEnrollmentNumber,
      notaryWarrantNumber: input.notaryWarrantNumber || "",
      languages: input.languages || ["English", "Sinhala"],
      practiceDistricts: input.practiceDistricts || ["Colombo"],
      specialties: input.specialties || ["LEGAL_CONSULTATION", "DEED_REVIEW"],
      credentialStatus: "PENDING",
      isApprovedForMarketplace: false,
      bio: input.bio || "",
      yearsExperience: Number(input.yearsExperience || 1),
      rating: 4.8,
      activeCasesCount: 0,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    s.providers.push(provider);

    const cred: ProfessionalCredentialRecord = {
      id: s.nextIds.credential++,
      providerId: provider.id,
      credentialType: input.notaryWarrantNumber ? "NOTARY_PUBLIC_WARRANT" : "BAR_ASSOCIATION_CERTIFICATE",
      licenseNumber: input.notaryWarrantNumber || input.barEnrollmentNumber,
      issuingAuthority: input.notaryWarrantNumber
        ? "Registrar General's Department of Sri Lanka"
        : "Bar Association of Sri Lanka",
      jurisdictionProvince: "Western Province",
      issuedAt: nowIso.slice(0, 10),
      expiresAt: `${new Date().getFullYear() + 1}-12-31`,
      documentUrl: input.credentialDocumentUrl || "/uploads/creds/pending-credential.pdf",
      status: "PENDING",
      reviewedByEmail: "",
      reviewedAt: null,
      reviewNotes: "",
    };
    s.credentials.push(cred);
    return { provider, credentials: [cred] };
  },

  reviewProviderCredentials(
    providerId: number,
    decision: CredentialVerificationStatus,
    reviewNotes: string,
    reviewerActor: PrivilegeActorContext
  ): LegalProviderRecord {
    if (!reviewerActor.isAdmin && !reviewerActor.approvedRoles.includes("compliance_officer")) {
      throw new LegalAuthorizationError("Only authorized compliance administrators may verify professional credentials.");
    }
    const s = getLegalState();
    const provider = s.providers.find((p) => p.id === providerId);
    if (!provider) {
      throw new LegalValidationError(`Legal provider #${providerId} not found.`, 404);
    }
    const nowIso = new Date().toISOString();
    provider.credentialStatus = decision;
    provider.isApprovedForMarketplace = decision === "APPROVED";
    provider.updatedAt = nowIso;

    for (const cred of s.credentials) {
      if (cred.providerId === providerId) {
        cred.status = decision;
        cred.reviewedByEmail = reviewerActor.email;
        cred.reviewedAt = nowIso;
        cred.reviewNotes = reviewNotes || `Reviewed: ${decision}`;
      }
    }
    return provider;
  },

  // --------------------------------------------------------------------------
  // CASES, CONSENT, ASSIGNMENT, QUOTATION & STRICT PRIVILEGE ISOLATION
  // --------------------------------------------------------------------------
  listCasesForActor(actor: PrivilegeActorContext) {
    const s = getLegalState();
    const roleSet = new Set(actor.approvedRoles.map((r) => r.toLowerCase()));
    const emailLower = actor.email.toLowerCase();

    return s.cases
      .filter((c) => {
        // Clients & assigned lawyers always see their own cases
        if (c.clientEmail.toLowerCase() === emailLower) return true;
        if (c.assignedProviderEmail.toLowerCase() === emailLower) return true;
        if (s.participants.some((p) => p.caseId === c.id && p.email.toLowerCase() === emailLower)) return true;
        // Admins see non-confidential SLA & fee summary ONLY (communications remain hidden)
        if (actor.isAdmin || roleSet.has("compliance_officer")) return true;
        // Ordinary agents cannot see other people's confidential legal cases
        return false;
      })
      .map((c) => {
        const commAccess = canAccessConfidentialLegalCommunications({
          legalCase: c,
          participants: s.participants.filter((p) => p.caseId === c.id),
          actor,
        });
        return {
          ...c,
          hasConfidentialCommunicationAccess: commAccess.allowed,
        };
      });
  },

  createLegalCase(
    input: {
      serviceKey: LegalServiceCategoryKey;
      transactionId?: number | null;
      propertyId?: string;
      propertyTitle?: string;
      isIndependentOpinionRequest?: boolean;
      customerConsentGranted: boolean;
      customerConsentText?: string;
      preferredProviderId?: number | null;
      summaryNonConfidential?: string;
    },
    actor: PrivilegeActorContext & { name: string }
  ) {
    const s = getLegalState();
    const svc = s.services.find((item) => item.serviceKey === input.serviceKey);
    if (!svc) {
      throw new LegalValidationError(`Unsupported legal service: ${input.serviceKey}`);
    }

    if (s.adminConfig.requireCustomerConsentBeforeCaseSharing && !input.customerConsentGranted) {
      throw new LegalValidationError(
        "Explicit customer consent is required before creating a legal matter and sharing documents with legal counsel."
      );
    }

    const nowIso = new Date().toISOString();
    const id = s.nextIds.legalCase++;
    const slaTargetAt = new Date(Date.now() + svc.slaTargetHours * 3600_000).toISOString();

    let assignedProvider: LegalProviderRecord | undefined;
    if (input.preferredProviderId) {
      assignedProvider = s.providers.find((p) => p.id === input.preferredProviderId);
      if (!assignedProvider) {
        throw new LegalValidationError(`Preferred provider #${input.preferredProviderId} not found.`, 404);
      }
      if (
        s.adminConfig.requireCredentialApprovalBeforeAssignment &&
        (!assignedProvider.isApprovedForMarketplace || assignedProvider.credentialStatus !== "APPROVED")
      ) {
        throw new LegalValidationError(
          `Provider ${assignedProvider.fullName} is not yet approved (${assignedProvider.credentialStatus}) and cannot be assigned.`
        );
      }
    }

    const newCase: LegalCaseRecord = {
      id,
      caseCode: `LC-${new Date().getFullYear()}-${String(id).padStart(3, "0")}`,
      serviceKey: input.serviceKey,
      transactionId: input.transactionId ?? null,
      propertyId: input.propertyId || "",
      propertyTitle: input.propertyTitle || "Selected Property",
      clientUserId: actor.userId,
      clientEmail: actor.email.toLowerCase(),
      clientName: actor.name,
      isIndependentOpinionRequest: Boolean(
        input.isIndependentOpinionRequest || input.serviceKey === "LEGAL_CONSULTATION"
      ),
      customerConsentGranted: Boolean(input.customerConsentGranted),
      customerConsentAt: input.customerConsentGranted ? nowIso : null,
      customerConsentText:
        input.customerConsentText ||
        "Client granted explicit informed consent under PDPA & Attorney-Client mandate to review property records.",
      assignedProviderId: assignedProvider ? assignedProvider.id : null,
      assignedProviderEmail: assignedProvider ? assignedProvider.email : "",
      assignedProviderName: assignedProvider ? assignedProvider.fullName : "",
      quotedFeeLkr: svc.defaultFeeLkr,
      quotationAccepted: false,
      quotationAcceptedAt: null,
      confidentialityLevel: "STRICT_ATTORNEY_CLIENT",
      status: assignedProvider ? "QUOTATION_SENT" : "CONSENT_PENDING",
      slaTargetAt,
      summaryNonConfidential: input.summaryNonConfidential || `${svc.title} matter opened.`,
      sriLankanLawComplianceChecked: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    s.cases.push(newCase);

    s.participants.push({
      id: s.nextIds.participant++,
      caseId: newCase.id,
      userId: actor.userId,
      email: actor.email.toLowerCase(),
      name: actor.name,
      roleInCase: "CLIENT",
      consentToShareConfidential: true,
      addedAt: nowIso,
    });

    if (assignedProvider) {
      this._attachProviderToCaseInternal(newCase, assignedProvider, actor.email, newCase.isIndependentOpinionRequest ? "INDEPENDENT_OPINION" : "PRIMARY_COUNSEL");
    }

    // Seed Sri Lankan statutory checklist automatically
    s.checklists.push(
      {
        id: s.nextIds.checklist++,
        caseId: newCase.id,
        statuteOrRule: "Prevention of Frauds Ordinance (Cap. 70)",
        itemLabel: "Confirm valid writing & notarial attestation before transfer",
        isMandatory: true,
        status: "PENDING",
        findings: "",
        verifiedByEmail: "",
        verifiedAt: null,
      },
      {
        id: s.nextIds.checklist++,
        caseId: newCase.id,
        statuteOrRule: "Registration of Documents Ordinance (Cap. 117)",
        itemLabel: "Inspect District Land Registry folios & encumbrances",
        isMandatory: true,
        status: "PENDING",
        findings: "",
        verifiedByEmail: "",
        verifiedAt: null,
      }
    );

    s.statusHistory.push({
      id: s.nextIds.statusHistory++,
      caseId: newCase.id,
      previousStatus: "",
      newStatus: newCase.status,
      reason: "Legal case opened with explicit client consent",
      changedByEmail: actor.email,
      changedByRole: actor.approvedRoles[0] || "client",
      changedAt: nowIso,
    });

    return {
      legalCase: newCase,
      sriLankanLawNotice: SRI_LANKA_LEGAL_COMPLIANCE_NOTICE,
    };
  },

  _attachProviderToCaseInternal(
    legalCase: LegalCaseRecord,
    provider: LegalProviderRecord,
    assignedByEmail: string,
    assignmentType: LegalCaseAssignmentRecord["assignmentType"]
  ) {
    const s = getLegalState();
    const nowIso = new Date().toISOString();
    legalCase.assignedProviderId = provider.id;
    legalCase.assignedProviderEmail = provider.email;
    legalCase.assignedProviderName = provider.fullName;
    provider.activeCasesCount += 1;

    s.assignments.push({
      id: s.nextIds.assignment++,
      caseId: legalCase.id,
      providerId: provider.id,
      providerUserId: provider.userId,
      providerEmail: provider.email,
      providerName: provider.fullName,
      assignmentType,
      status: "ACTIVE",
      assignedByEmail,
      assignedAt: nowIso,
    });

    s.participants.push({
      id: s.nextIds.participant++,
      caseId: legalCase.id,
      userId: provider.userId,
      email: provider.email,
      name: provider.fullName,
      roleInCase: provider.providerType === "NOTARY" ? "ASSIGNED_NOTARY" : "ASSIGNED_LAWYER",
      consentToShareConfidential: true,
      addedAt: nowIso,
    });

    s.invoices.push({
      id: s.nextIds.invoice++,
      invoiceCode: `LINV-${new Date().getFullYear()}-${String(s.nextIds.invoice).padStart(3, "0")}`,
      caseId: legalCase.id,
      providerId: provider.id,
      clientEmail: legalCase.clientEmail,
      professionalFeeLkr: legalCase.quotedFeeLkr,
      disbursementsLkr: 2_500,
      totalAmountLkr: legalCase.quotedFeeLkr + 2_500,
      currency: "LKR",
      status: "QUOTED",
      acceptedAt: null,
      paidAt: null,
      createdAt: nowIso,
    });
  },

  assignProviderToCase(
    caseId: number,
    providerId: number,
    assignmentType: LegalCaseAssignmentRecord["assignmentType"],
    actor: PrivilegeActorContext
  ) {
    const s = getLegalState();
    const legalCase = s.cases.find((c) => c.id === caseId);
    if (!legalCase) throw new LegalValidationError(`Legal case #${caseId} not found.`, 404);

    if (s.adminConfig.requireCustomerConsentBeforeCaseSharing && !legalCase.customerConsentGranted) {
      throw new LegalValidationError("Customer consent must be granted prior to assigning counsel.");
    }

    const provider = s.providers.find((p) => p.id === providerId);
    if (!provider) throw new LegalValidationError(`Provider #${providerId} not found.`, 404);
    if (
      s.adminConfig.requireCredentialApprovalBeforeAssignment &&
      (!provider.isApprovedForMarketplace || provider.credentialStatus !== "APPROVED")
    ) {
      throw new LegalAuthorizationError(
        `Provider ${provider.fullName} has credential status ${provider.credentialStatus} and cannot be assigned.`
      );
    }

    this._attachProviderToCaseInternal(legalCase, provider, actor.email, assignmentType);
    legalCase.status = "QUOTATION_SENT";
    legalCase.updatedAt = new Date().toISOString();
    return legalCase;
  },

  acceptQuotation(caseId: number, actor: PrivilegeActorContext): { legalCase: LegalCaseRecord; invoice: LegalInvoiceRecord | null } {
    const s = getLegalState();
    const legalCase = s.cases.find((c) => c.id === caseId);
    if (!legalCase) throw new LegalValidationError(`Legal case #${caseId} not found.`, 404);
    if (
      legalCase.clientEmail.toLowerCase() !== actor.email.toLowerCase() &&
      !actor.isAdmin
    ) {
      throw new LegalAuthorizationError("Only the instructing client can accept the legal quotation.");
    }

    const nowIso = new Date().toISOString();
    legalCase.quotationAccepted = true;
    legalCase.quotationAcceptedAt = nowIso;
    legalCase.status = "ASSIGNED";
    legalCase.updatedAt = nowIso;

    const invoice = s.invoices.find((inv) => inv.caseId === caseId) || null;
    if (invoice && invoice.status === "QUOTED") {
      invoice.status = "ACCEPTED";
      invoice.acceptedAt = nowIso;
    }

    s.statusHistory.push({
      id: s.nextIds.statusHistory++,
      caseId,
      previousStatus: "QUOTATION_SENT",
      newStatus: "ASSIGNED",
      reason: "Quotation accepted by client",
      changedByEmail: actor.email,
      changedByRole: "CLIENT",
      changedAt: nowIso,
    });

    return { legalCase, invoice };
  },

  getCaseWorkspace(caseId: number, actor: PrivilegeActorContext) {
    const s = getLegalState();
    const legalCase = s.cases.find((c) => c.id === caseId);
    if (!legalCase) return null;

    const caseParticipants = s.participants.filter((p) => p.caseId === caseId);
    const commAccess = canAccessConfidentialLegalCommunications({
      legalCase,
      participants: caseParticipants,
      actor,
    });

    const visibleDocs = s.documents
      .filter((d) => d.caseId === caseId)
      .filter((d) =>
        canAccessLegalDocument({
          doc: d,
          legalCase,
          participants: caseParticipants,
          actor,
        }).allowed
      );

    return {
      legalCase,
      participants: caseParticipants,
      assignments: s.assignments.filter((a) => a.caseId === caseId),
      checklists: s.checklists.filter((ch) => ch.caseId === caseId),
      reviews: commAccess.allowed ? s.reviews.filter((r) => r.caseId === caseId) : [],
      opinions: commAccess.allowed ? s.opinions.filter((o) => o.caseId === caseId) : [],
      communications: commAccess.allowed
        ? s.communications.filter((m) => m.caseId === caseId)
        : [],
      confidentialAccessGranted: commAccess.allowed,
      confidentialAccessReason: commAccess.reason || null,
      documents: visibleDocs,
      appointments: s.appointments.filter((ap) => ap.caseId === caseId),
      invoices: s.invoices.filter((inv) => inv.caseId === caseId),
      statusHistory: s.statusHistory.filter((h) => h.caseId === caseId),
      sriLankanLawNotice: SRI_LANKA_LEGAL_COMPLIANCE_NOTICE,
    };
  },

  getConfidentialCommunications(caseId: number, actor: PrivilegeActorContext): LegalCaseCommunicationRecord[] {
    const s = getLegalState();
    const legalCase = s.cases.find((c) => c.id === caseId);
    if (!legalCase) throw new LegalValidationError(`Legal case #${caseId} not found.`, 404);

    const caseParticipants = s.participants.filter((p) => p.caseId === caseId);
    const access = canAccessConfidentialLegalCommunications({
      legalCase,
      participants: caseParticipants,
      actor,
    });
    if (!access.allowed) {
      throw new LegalAuthorizationError(
        access.reason || "PRIVILEGE_ISOLATION_DENIED: Access to confidential legal communications denied.",
        403,
        "PRIVILEGE_ISOLATION_DENIED"
      );
    }
    return s.communications.filter((m) => m.caseId === caseId);
  },

  postConfidentialCommunication(
    caseId: number,
    input: {
      subject: string;
      body: string;
      messageType?: LegalCaseCommunicationRecord["messageType"];
    },
    actor: PrivilegeActorContext & { name: string }
  ): LegalCaseCommunicationRecord {
    const s = getLegalState();
    const legalCase = s.cases.find((c) => c.id === caseId);
    if (!legalCase) throw new LegalValidationError(`Legal case #${caseId} not found.`, 404);

    const caseParticipants = s.participants.filter((p) => p.caseId === caseId);
    const access = canAccessConfidentialLegalCommunications({
      legalCase,
      participants: caseParticipants,
      actor,
    });
    if (!access.allowed) {
      throw new LegalAuthorizationError(
        access.reason || "PRIVILEGE_ISOLATION_DENIED: Unauthorized to post confidential communications.",
        403,
        "PRIVILEGE_ISOLATION_DENIED"
      );
    }

    const msg: LegalCaseCommunicationRecord = {
      id: s.nextIds.communication++,
      caseId,
      senderUserId: actor.userId,
      senderEmail: actor.email.toLowerCase(),
      senderName: actor.name,
      senderRole: actor.approvedRoles.includes("notary")
        ? "NOTARY"
        : actor.approvedRoles.includes("lawyer")
        ? "LAWYER"
        : "CLIENT",
      messageType: input.messageType || "CONFIDENTIAL_ADVICE",
      subject: input.subject || "Privileged Case Message",
      body: input.body,
      isAttorneyClientPrivileged: true,
      createdAt: new Date().toISOString(),
    };
    s.communications.push(msg);
    legalCase.updatedAt = msg.createdAt;
    return msg;
  },

  getCaseDocuments(caseId: number, actor: PrivilegeActorContext): LegalCaseDocumentRecord[] {
    const s = getLegalState();
    const legalCase = s.cases.find((c) => c.id === caseId);
    if (!legalCase) throw new LegalValidationError(`Legal case #${caseId} not found.`, 404);
    const caseParticipants = s.participants.filter((p) => p.caseId === caseId);
    return s.documents
      .filter((d) => d.caseId === caseId)
      .filter(
        (d) =>
          canAccessLegalDocument({
            doc: d,
            legalCase,
            participants: caseParticipants,
            actor,
          }).allowed
      );
  },

  uploadCaseDocument(
    caseId: number,
    input: {
      title: string;
      documentCategory: LegalCaseDocumentRecord["documentCategory"];
      fileUrl: string;
      accessScope?: DocumentAccessScope;
      allowedEmails?: string[];
      reviewedAgainstSriLankanLaw?: boolean;
    },
    actor: PrivilegeActorContext
  ): LegalCaseDocumentRecord {
    const s = getLegalState();
    const legalCase = s.cases.find((c) => c.id === caseId);
    if (!legalCase) throw new LegalValidationError(`Legal case #${caseId} not found.`, 404);

    const caseParticipants = s.participants.filter((p) => p.caseId === caseId);
    const access = canAccessConfidentialLegalCommunications({
      legalCase,
      participants: caseParticipants,
      actor,
    });
    if (!access.allowed) {
      throw new LegalAuthorizationError(
        "PRIVILEGE_ISOLATION_DENIED: Only authorized client or assigned counsel may share documents in this legal case."
      );
    }

    const doc: LegalCaseDocumentRecord = {
      id: s.nextIds.document++,
      caseId,
      documentCode: `LDOC-${String(s.nextIds.document).padStart(3, "0")}`,
      title: input.title,
      documentCategory: input.documentCategory || "DRAFT_AGREEMENT",
      fileUrl: input.fileUrl,
      uploadedByEmail: actor.email.toLowerCase(),
      uploadedByRole: actor.approvedRoles[0] || "client",
      accessScope: input.accessScope || "CLIENT_AND_LAWYER",
      allowedEmails: Array.isArray(input.allowedEmails)
        ? input.allowedEmails.map((e) => e.toLowerCase())
        : [actor.email.toLowerCase(), legalCase.clientEmail.toLowerCase(), legalCase.assignedProviderEmail.toLowerCase()].filter(Boolean),
      reviewedAgainstSriLankanLaw: Boolean(input.reviewedAgainstSriLankanLaw),
      uploadedAt: new Date().toISOString(),
    };
    s.documents.push(doc);
    return doc;
  },

  verifyChecklistItem(
    caseId: number,
    checklistId: number,
    status: LegalChecklistRecord["status"],
    findings: string,
    actor: PrivilegeActorContext
  ): LegalChecklistRecord {
    const s = getLegalState();
    const isCounsel = actor.approvedRoles.includes("lawyer") || actor.approvedRoles.includes("notary");
    if (!isCounsel) {
      throw new LegalAuthorizationError("Only assigned qualified Lawyers or Notaries can verify statutory checklists.");
    }
    const item = s.checklists.find((c) => c.caseId === caseId && c.id === checklistId);
    if (!item) throw new LegalValidationError("Checklist item not found.", 404);
    item.status = status;
    item.findings = findings;
    item.verifiedByEmail = actor.email;
    item.verifiedAt = new Date().toISOString();
    return item;
  },

  issueLegalOpinion(
    caseId: number,
    input: {
      conclusion: LegalOpinionRecord["conclusion"];
      executiveSummary: string;
      detailedLegalAnalysis: string;
      applicableSriLankanStatutes?: string[];
      reviewedUnderSriLankanLaw: boolean;
      authorIsLicensedHumanLawyer: boolean;
      authoredByAi?: boolean;
    },
    actor: PrivilegeActorContext & { name: string }
  ): LegalOpinionRecord {
    const s = getLegalState();
    const legalCase = s.cases.find((c) => c.id === caseId);
    if (!legalCase) throw new LegalValidationError(`Legal case #${caseId} not found.`, 404);

    const roleSet = new Set(actor.approvedRoles.map((r) => r.toLowerCase()));
    if (!roleSet.has("lawyer") && !roleSet.has("notary")) {
      throw new LegalAuthorizationError(
        "QUALIFIED_COUNSEL_REQUIRED: Only approved Sri Lankan Lawyers or Notaries may issue formal legal opinions."
      );
    }

    const provider = s.providers.find(
      (p) => p.email.toLowerCase() === actor.email.toLowerCase() || p.id === legalCase.assignedProviderId
    );
    if (!provider || !provider.isApprovedForMarketplace || provider.credentialStatus !== "APPROVED") {
      throw new LegalAuthorizationError("Only credential-approved legal practitioners may sign a legal opinion.");
    }

    const validation = validateQualifiedLegalOpinion({
      authorIsLicensedHumanLawyer: input.authorIsLicensedHumanLawyer,
      authoredByAi: input.authoredByAi,
      reviewedUnderSriLankanLaw: input.reviewedUnderSriLankanLaw,
      providerCredentialStatus: provider.credentialStatus,
      executiveSummary: input.executiveSummary,
    });
    if (!validation.valid) {
      throw new LegalValidationError(validation.reason || "Invalid legal opinion payload.");
    }

    const nowIso = new Date().toISOString();
    const opinion: LegalOpinionRecord = {
      id: s.nextIds.opinion++,
      opinionCode: `LOP-${new Date().getFullYear()}-${String(s.nextIds.opinion).padStart(3, "0")}`,
      caseId,
      providerId: provider.id,
      authorUserId: actor.userId,
      authorEmail: actor.email,
      authorName: provider.fullName,
      authorBarLicense: provider.barEnrollmentNumber,
      isIndependentOpinion: legalCase.isIndependentOpinionRequest,
      conclusion: input.conclusion || "CLEAR_TITLE",
      executiveSummary: input.executiveSummary,
      detailedLegalAnalysis: input.detailedLegalAnalysis,
      applicableSriLankanStatutes:
        Array.isArray(input.applicableSriLankanStatutes) && input.applicableSriLankanStatutes.length > 0
          ? input.applicableSriLankanStatutes
          : ["Prevention of Frauds Ordinance", "Registration of Documents Ordinance"],
      reviewedUnderSriLankanLaw: true,
      authorIsLicensedHumanLawyer: true,
      authoredByAi: false,
      issuedAt: nowIso,
    };
    s.opinions.push(opinion);

    legalCase.status = "OPINION_ISSUED";
    legalCase.sriLankanLawComplianceChecked = true;
    legalCase.updatedAt = nowIso;

    s.statusHistory.push({
      id: s.nextIds.statusHistory++,
      caseId,
      previousStatus: "IN_REVIEW",
      newStatus: "OPINION_ISSUED",
      reason: `Signed qualified legal opinion ${opinion.opinionCode} issued`,
      changedByEmail: actor.email,
      changedByRole: provider.providerType,
      changedAt: nowIso,
    });

    return opinion;
  },

  scheduleLegalAppointment(
    caseId: number,
    input: { scheduledDate: string; scheduledTime: string; meetingMode?: "IN_PERSON" | "VIRTUAL"; purpose: string },
    actor: PrivilegeActorContext
  ): LegalAppointmentRecord {
    const s = getLegalState();
    const legalCase = s.cases.find((c) => c.id === caseId);
    if (!legalCase) throw new LegalValidationError(`Legal case #${caseId} not found.`, 404);
    const emailLower = actor.email.toLowerCase();
    const isAuthorized =
      actor.isAdmin ||
      legalCase.clientEmail.toLowerCase() === emailLower ||
      legalCase.assignedProviderEmail.toLowerCase() === emailLower;
    if (!isAuthorized) {
      throw new LegalAuthorizationError("Unauthorized to schedule legal appointments on this case.");
    }
    const provider = s.providers.find((p) => p.id === legalCase.assignedProviderId) || s.providers[0];
    const appt: LegalAppointmentRecord = {
      id: s.nextIds.appointment++,
      caseId,
      appointmentId: null,
      providerId: provider.id,
      providerName: provider.fullName,
      clientEmail: legalCase.clientEmail,
      scheduledDate: input.scheduledDate,
      scheduledTime: input.scheduledTime,
      meetingMode: input.meetingMode || "IN_PERSON",
      purpose: input.purpose || "Legal Consultation & Deed Inspection",
      status: "SCHEDULED",
      createdAt: new Date().toISOString(),
    };
    s.appointments.push(appt);
    return appt;
  },

  updateCaseStatus(
    caseId: number,
    newStatus: LegalCaseStatus,
    reason: string,
    actor: PrivilegeActorContext
  ): LegalCaseRecord {
    const s = getLegalState();
    const legalCase = s.cases.find((c) => c.id === caseId);
    if (!legalCase) throw new LegalValidationError(`Legal case #${caseId} not found.`, 404);
    const roleSet = new Set(actor.approvedRoles.map((r) => r.toLowerCase()));
    const isAuthorized =
      roleSet.has("lawyer") ||
      roleSet.has("notary") ||
      actor.isAdmin ||
      legalCase.clientEmail.toLowerCase() === actor.email.toLowerCase();
    if (!isAuthorized) {
      throw new LegalAuthorizationError("Unauthorized to transition legal case status.");
    }
    const prev = legalCase.status;
    legalCase.status = newStatus;
    legalCase.updatedAt = new Date().toISOString();
    s.statusHistory.push({
      id: s.nextIds.statusHistory++,
      caseId,
      previousStatus: prev,
      newStatus,
      reason: reason || `Case moved to ${newStatus}`,
      changedByEmail: actor.email,
      changedByRole: actor.approvedRoles[0] || "counsel",
      changedAt: legalCase.updatedAt,
    });
    return legalCase;
  },
};
