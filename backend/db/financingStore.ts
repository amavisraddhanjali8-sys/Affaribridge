/**
 * AFFARI BRIDGE - FINANCIAL SERVICES & BANK PARTNER INTEGRATION STORE
 * Enforces versioned tax/stamp duty calculation, bank partner consent & assignment
 * isolation, prohibition on collecting banking credentials, and clear separation between
 * estimated eligibility and formal bank approval.
 */

import { getCmsDoc, setCmsDoc } from "./repositories.ts";
import { db, isMemoryFallbackActive } from "./index.ts";
import {
  financialPartners,
  loanProducts,
  loanInterestRates,
  loanEligibilityRules,
  financingRequests,
  financingDocuments,
  financingReferrals,
  financingStatusHistory,
  affordabilityCalculations,
  financingConsents,
} from "./schema.ts";
import {
  DEFAULT_FINANCING_ADMIN_CONFIG,
  FINANCING_REGULATORY_DISCLAIMER,
  assertNoRestrictedFinancialCredentials,
  calculateAcquisitionAndLoanEstimate,
  canBankOfficerAccessFinancingRequest,
  type AcquisitionCostEstimate,
  type AcquisitionCostInput,
  type AffordabilityCalculationRecord,
  type FinancialPartnerRecord,
  type FinancingAdminConfig,
  type FinancingConsentRecord,
  type FinancingDocumentRecord,
  type FinancingReferralRecord,
  type FinancingRequestRecord,
  type FinancingRequestStatus,
  type FinancingStatusHistoryRecord,
  type LoanEligibilityRuleRecord,
  type LoanInterestRateRecord,
  type LoanProductRecord,
} from "../../shared/financingDomain.ts";

export class FinancingAuthorizationError extends Error {
  statusCode = 403;
  code: string;
  constructor(message: string, code = "FINANCING_FORBIDDEN") {
    super(message);
    this.name = "FinancingAuthorizationError";
    this.code = code;
  }
}

export class FinancingValidationError extends Error {
  statusCode: number;
  code: string;
  constructor(message: string, statusCode = 400, code = "FINANCING_VALIDATION_ERROR") {
    super(message);
    this.name = "FinancingValidationError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

export function _getFinancingSchemaTables() {
  return {
    db,
    isMemoryFallbackActive,
    financialPartners,
    loanProducts,
    loanInterestRates,
    loanEligibilityRules,
    financingRequests,
    financingDocuments,
    financingReferrals,
    financingStatusHistory,
    affordabilityCalculations,
    financingConsents,
  };
}

const FINANCING_ADMIN_CONFIG_KEY = "financing_partners_admin_config";

export interface FinancingActorContext {
  authenticated: boolean;
  userId: number | null;
  email: string;
  name: string;
  approvedRoles: string[];
  isAdmin: boolean;
}

interface FinancingMemoryState {
  nextIds: {
    partner: number;
    product: number;
    rate: number;
    rule: number;
    request: number;
    consent: number;
    referral: number;
    doc: number;
    history: number;
    calc: number;
  };
  partners: FinancialPartnerRecord[];
  products: LoanProductRecord[];
  rates: LoanInterestRateRecord[];
  eligibilityRules: LoanEligibilityRuleRecord[];
  requests: FinancingRequestRecord[];
  consents: FinancingConsentRecord[];
  referrals: FinancingReferralRecord[];
  documents: FinancingDocumentRecord[];
  statusHistory: FinancingStatusHistoryRecord[];
  affordabilityCalculations: AffordabilityCalculationRecord[];
  adminConfig: FinancingAdminConfig;
}

function seedFinancingState(): FinancingMemoryState {
  const nowIso = new Date().toISOString();

  const partners: FinancialPartnerRecord[] = [
    {
      id: 1,
      partnerCode: "BNK-HNB-01",
      institutionName: "Hatton National Bank PLC — Home Loans Desk",
      institutionType: "LICENSED_COMMERCIAL_BANK",
      centralBankLicenseRef: "CBSL-LCB-004",
      assignedOfficerEmail: "mortgage.hnb@partnerbank.lk",
      assignedOfficerName: "Dilshan Abeyratne (Senior Credit Officer)",
      contactHotline: "+94 11 266 4664",
      districtCoverage: ["Colombo", "Gampaha", "Kandy", "Galle"],
      avgProcessingDays: 10,
      isApprovedPartner: true,
      isActive: true,
      createdAt: nowIso,
    },
    {
      id: 2,
      partnerCode: "BNK-COMB-02",
      institutionName: "Commercial Bank of Ceylon PLC — Housing Finance",
      institutionType: "LICENSED_COMMERCIAL_BANK",
      centralBankLicenseRef: "CBSL-LCB-001",
      assignedOfficerEmail: "housing.combank@partnerbank.lk",
      assignedOfficerName: "Nadine Fernando (Relationship Manager)",
      contactHotline: "+94 11 248 6000",
      districtCoverage: ["Colombo", "Gampaha", "Kandy", "Kurunegala", "Galle"],
      avgProcessingDays: 12,
      isApprovedPartner: true,
      isActive: true,
      createdAt: nowIso,
    },
    {
      id: 3,
      partnerCode: "BNK-SAMP-03",
      institutionName: "Sampath Bank PLC — Sevana & Green Home Loans",
      institutionType: "LICENSED_COMMERCIAL_BANK",
      centralBankLicenseRef: "CBSL-LCB-009",
      assignedOfficerEmail: "sevana.sampath@partnerbank.lk",
      assignedOfficerName: "Ruwan Wijetunga (Property Finance Specialist)",
      contactHotline: "+94 11 230 3050",
      districtCoverage: ["Colombo", "Gampaha", "Kandy"],
      avgProcessingDays: 9,
      isApprovedPartner: true,
      isActive: true,
      createdAt: nowIso,
    },
  ];

  const products: LoanProductRecord[] = [
    {
      id: 1,
      productCode: "HNB-SHAKTHI-5YR",
      partnerId: 1,
      partnerName: partners[0].institutionName,
      productName: "HNB Prime Residence 5-Year Fixed Mortgage",
      purpose: "HOME_PURCHASE",
      minAmountLkr: 3_000_000,
      maxAmountLkr: 250_000_000,
      maxLtvPct: 75,
      minTenureYears: 5,
      maxTenureYears: 25,
      processingFeePct: 0.5,
      earlySettlementFeePct: 2.0,
      validFrom: "2026-01-01",
      validTo: "2027-12-31",
      isActive: true,
    },
    {
      id: 2,
      productCode: "COMB-AWPR-FLOAT",
      partnerId: 2,
      partnerName: partners[1].institutionName,
      productName: "ComBank Smart Housing AWPR-Linked Facility",
      purpose: "HOME_PURCHASE",
      minAmountLkr: 2_500_000,
      maxAmountLkr: 200_000_000,
      maxLtvPct: 80,
      minTenureYears: 3,
      maxTenureYears: 25,
      processingFeePct: 0.4,
      earlySettlementFeePct: 1.5,
      validFrom: "2026-01-01",
      validTo: "2027-06-30",
      isActive: true,
    },
    {
      id: 3,
      productCode: "SAMP-LAND-BUILD",
      partnerId: 3,
      partnerName: partners[2].institutionName,
      productName: "Sampath Solar-Ready Home Construction Loan",
      purpose: "CONSTRUCTION",
      minAmountLkr: 4_000_000,
      maxAmountLkr: 150_000_000,
      maxLtvPct: 70,
      minTenureYears: 5,
      maxTenureYears: 20,
      processingFeePct: 0.5,
      earlySettlementFeePct: 2.5,
      validFrom: "2026-01-01",
      validTo: "2027-12-31",
      isActive: true,
    },
  ];

  const rates: LoanInterestRateRecord[] = [
    {
      id: 1,
      loanProductId: 1,
      rateType: "FIXED_5YR",
      annualRatePct: 11.25,
      marginOverAwprPct: 1.75,
      effectiveFrom: "2026-06-01",
      effectiveTo: "2027-03-31",
      notes: "11.25% fixed first 5 years, floating AWPR+1.75% thereafter.",
    },
    {
      id: 2,
      loanProductId: 2,
      rateType: "FLOATING_AWPR",
      annualRatePct: 10.9,
      marginOverAwprPct: 1.4,
      effectiveFrom: "2026-06-01",
      effectiveTo: "2027-06-30",
      notes: "Quarterly AWPR reset with salary routing concession.",
    },
    {
      id: 3,
      loanProductId: 3,
      rateType: "MIXED",
      annualRatePct: 11.5,
      marginOverAwprPct: 2.0,
      effectiveFrom: "2026-06-01",
      effectiveTo: "2027-12-31",
      notes: "Progressive stage disbursement aligned with Chartered Engineer certification.",
    },
  ];

  const eligibilityRules: LoanEligibilityRuleRecord[] = [
    {
      id: 1,
      loanProductId: 1,
      minMonthlyIncomeLkr: 250_000,
      maxDebtServiceRatioPct: 45,
      minApplicantAge: 21,
      maxMaturityAge: 65,
      residencyRequirement: "Sri Lankan Citizen / Dual Citizen / PR",
      mandatoryDocuments: ["NIC/Passport", "6 Months Salary Slips", "Employer Confirmation", "Certified Title Deed"],
      effectiveFrom: "2026-01-01",
      effectiveTo: "2027-12-31",
    },
    {
      id: 2,
      loanProductId: 2,
      minMonthlyIncomeLkr: 200_000,
      maxDebtServiceRatioPct: 50,
      minApplicantAge: 21,
      maxMaturityAge: 65,
      residencyRequirement: "Resident or Overseas Sri Lankan Remitter",
      mandatoryDocuments: ["NIC/Passport", "Tax Returns / Salary Slips", "Survey Plan & Deed"],
      effectiveFrom: "2026-01-01",
      effectiveTo: "2027-06-30",
    },
    {
      id: 3,
      loanProductId: 3,
      minMonthlyIncomeLkr: 300_000,
      maxDebtServiceRatioPct: 45,
      minApplicantAge: 23,
      maxMaturityAge: 62,
      residencyRequirement: "Sri Lankan Resident",
      mandatoryDocuments: ["Approved Building Plan", "BOQ", "Title Deed", "Income Proof"],
      effectiveFrom: "2026-01-01",
      effectiveTo: "2027-12-31",
    },
  ];

  const requests: FinancingRequestRecord[] = [
    {
      id: 1,
      requestCode: "FIN-2026-001",
      applicantUserId: 102,
      applicantEmail: "malik.investments@cassimholdings.com",
      applicantName: "Malik Cassim",
      propertyId: "prop-02",
      propertyTitle: "Marine Drive Oceanfront Penthouse Sky Suite",
      propertyValueLkr: 138_000_000,
      requestedLoanAmountLkr: 90_000_000,
      requestedTenureYears: 15,
      monthlyNetIncomeLkr: 2_600_000,
      loanProductId: 1,
      partnerId: 1,
      partnerName: partners[0].institutionName,
      assignedBankOfficerEmail: "mortgage.hnb@partnerbank.lk",
      customerConsentGranted: true,
      consentGrantedAt: nowIso,
      appointmentRequestedDate: "2026-12-12",
      appointmentRequestedTime: "10:30",
      status: "BANK_OFFICER_REVIEW",
      approvalClassification: "INDICATIVE_ESTIMATE_ONLY",
      notes: "Applicant consented to refer income dossier to HNB Senior Credit Officer.",
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const consents: FinancingConsentRecord[] = [
    {
      id: 1,
      financingRequestId: 1,
      applicantEmail: "malik.investments@cassimholdings.com",
      partnerId: 1,
      consentScope: "SHARE_APPLICATION_AND_INCOME_DOCUMENTS",
      consentGranted: true,
      consentText:
        "I explicitly authorize Affari Bridge to share this mortgage inquiry and attached income documents exclusively with Hatton National Bank PLC.",
      grantedAt: nowIso,
      revokedAt: null,
    },
  ];

  const referrals: FinancingReferralRecord[] = [
    {
      id: 1,
      referralCode: "FREF-2026-001",
      financingRequestId: 1,
      partnerId: 1,
      partnerName: partners[0].institutionName,
      assignedBankOfficerEmail: "mortgage.hnb@partnerbank.lk",
      consentId: 1,
      status: "UNDER_ASSESSMENT",
      referredAt: nowIso,
    },
  ];

  const documents: FinancingDocumentRecord[] = [
    {
      id: 1,
      financingRequestId: 1,
      documentType: "TAX_RETURNS",
      title: "Audited Personal & Dividend Income Statement 2025/26",
      fileUrl: "/uploads/fin-income-cassim.pdf",
      uploadedByEmail: "malik.investments@cassimholdings.com",
      verificationStatus: "PENDING",
      uploadedAt: nowIso,
    },
  ];

  const statusHistory: FinancingStatusHistoryRecord[] = [
    {
      id: 1,
      financingRequestId: 1,
      fromStatus: "CONSENT_RECORDED",
      toStatus: "BANK_OFFICER_REVIEW",
      reason: "Consented referral accepted by HNB Housing Desk.",
      actorEmail: "mortgage.hnb@partnerbank.lk",
      actorRole: "bank_representative",
      changedAt: nowIso,
    },
  ];

  return {
    nextIds: {
      partner: 4,
      product: 4,
      rate: 4,
      rule: 4,
      request: 2,
      consent: 2,
      referral: 2,
      doc: 2,
      history: 2,
      calc: 1,
    },
    partners,
    products,
    rates,
    eligibilityRules,
    requests,
    consents,
    referrals,
    documents,
    statusHistory,
    affordabilityCalculations: [],
    adminConfig: { ...DEFAULT_FINANCING_ADMIN_CONFIG },
  };
}

let finState: FinancingMemoryState | null = null;
function getFinState(): FinancingMemoryState {
  if (!finState) finState = seedFinancingState();
  return finState;
}

export const FinancingStore = {
  async getAdminConfig(): Promise<FinancingAdminConfig> {
    const s = getFinState();
    try {
      const saved = await getCmsDoc<FinancingAdminConfig>(FINANCING_ADMIN_CONFIG_KEY, s.adminConfig);
      if (saved && Array.isArray(saved.statutoryFeeRules)) {
        s.adminConfig = saved;
      }
    } catch {
      // memory fallback
    }
    return s.adminConfig;
  },

  async updateAdminConfig(patch: Partial<FinancingAdminConfig>, actorEmail: string): Promise<FinancingAdminConfig> {
    const s = getFinState();
    s.adminConfig = {
      ...s.adminConfig,
      ...patch,
      prohibitBankCredentialCollection: true,
      requireExplicitConsentBeforeBankReferral: true,
      regulatoryDisclaimer: FINANCING_REGULATORY_DISCLAIMER,
      updatedAt: new Date().toISOString(),
      updatedBy: actorEmail,
    };
    await setCmsDoc(FINANCING_ADMIN_CONFIG_KEY, s.adminConfig as unknown as Record<string, unknown>).catch(() => null);
    return s.adminConfig;
  },

  listPartners(includeInactive = false): FinancialPartnerRecord[] {
    const list = getFinState().partners;
    return includeInactive ? [...list] : list.filter((p) => p.isApprovedPartner && p.isActive);
  },

  upsertPartner(input: Partial<FinancialPartnerRecord> & { institutionName: string; assignedOfficerEmail: string }): FinancialPartnerRecord {
    const s = getFinState();
    if (input.id) {
      const existing = s.partners.find((p) => p.id === input.id);
      if (!existing) throw new FinancingValidationError("Financial partner not found.", 404);
      Object.assign(existing, input, { id: existing.id });
      return existing;
    }
    const id = s.nextIds.partner++;
    const created: FinancialPartnerRecord = {
      id,
      partnerCode: input.partnerCode || `BNK-SL-${String(id).padStart(2, "0")}`,
      institutionName: input.institutionName,
      institutionType: input.institutionType || "LICENSED_COMMERCIAL_BANK",
      centralBankLicenseRef: input.centralBankLicenseRef || `CBSL-LCB-${100 + id}`,
      assignedOfficerEmail: input.assignedOfficerEmail.toLowerCase(),
      assignedOfficerName: input.assignedOfficerName || "Bank Credit Desk",
      contactHotline: input.contactHotline || "+94 11 200 0000",
      districtCoverage: input.districtCoverage || ["Colombo"],
      avgProcessingDays: Number(input.avgProcessingDays || 12),
      isApprovedPartner: input.isApprovedPartner !== false,
      isActive: input.isActive !== false,
      createdAt: new Date().toISOString(),
    };
    s.partners.push(created);
    return created;
  },

  listLoanProducts(filters?: { purpose?: string; includeInactive?: boolean }) {
    const s = getFinState();
    let list = filters?.includeInactive ? [...s.products] : s.products.filter((p) => p.isActive);
    if (filters?.purpose && filters.purpose !== "ALL") {
      list = list.filter((p) => p.purpose === filters.purpose);
    }
    return list.map((prod) => ({
      ...prod,
      partner: s.partners.find((p) => p.id === prod.partnerId) || null,
      rates: s.rates.filter((r) => r.loanProductId === prod.id),
      eligibilityRules: s.eligibilityRules.filter((e) => e.loanProductId === prod.id),
    }));
  },

  upsertLoanProduct(
    input: Partial<LoanProductRecord> & {
      partnerId: number;
      productName: string;
      annualRatePct?: number;
      maxDebtServiceRatioPct?: number;
      minMonthlyIncomeLkr?: number;
    }
  ) {
    const s = getFinState();
    const partner = s.partners.find((p) => p.id === input.partnerId);
    if (!partner) throw new FinancingValidationError("Financial partner not found.", 404);

    if (input.id) {
      const existing = s.products.find((p) => p.id === input.id);
      if (!existing) throw new FinancingValidationError("Loan product not found.", 404);
      Object.assign(existing, input, { id: existing.id, partnerName: partner.institutionName });
      if (typeof input.annualRatePct === "number") {
        const rate = s.rates.find((r) => r.loanProductId === existing.id);
        if (rate) rate.annualRatePct = input.annualRatePct;
      }
      return existing;
    }

    const id = s.nextIds.product++;
    const prod: LoanProductRecord = {
      id,
      productCode: input.productCode || `PROD-${id}`,
      partnerId: partner.id,
      partnerName: partner.institutionName,
      productName: input.productName,
      purpose: input.purpose || "HOME_PURCHASE",
      minAmountLkr: Number(input.minAmountLkr || 2_000_000),
      maxAmountLkr: Number(input.maxAmountLkr || 150_000_000),
      maxLtvPct: Number(input.maxLtvPct || 75),
      minTenureYears: Number(input.minTenureYears || 3),
      maxTenureYears: Number(input.maxTenureYears || 25),
      processingFeePct: Number(input.processingFeePct || 0.5),
      earlySettlementFeePct: Number(input.earlySettlementFeePct || 2.0),
      validFrom: input.validFrom || "2026-01-01",
      validTo: input.validTo || "2027-12-31",
      isActive: input.isActive !== false,
    };
    s.products.push(prod);

    s.rates.push({
      id: s.nextIds.rate++,
      loanProductId: prod.id,
      rateType: "FIXED_5YR",
      annualRatePct: Number(input.annualRatePct || 11.5),
      marginOverAwprPct: 1.75,
      effectiveFrom: prod.validFrom,
      effectiveTo: prod.validTo,
      notes: "Configurable partner rate schedule",
    });

    s.eligibilityRules.push({
      id: s.nextIds.rule++,
      loanProductId: prod.id,
      minMonthlyIncomeLkr: Number(input.minMonthlyIncomeLkr || 200_000),
      maxDebtServiceRatioPct: Number(input.maxDebtServiceRatioPct || 45),
      minApplicantAge: 21,
      maxMaturityAge: 65,
      residencyRequirement: "Sri Lankan Citizen / Resident",
      mandatoryDocuments: ["NIC/Passport", "Income Proof", "Title Deed"],
      effectiveFrom: prod.validFrom,
      effectiveTo: prod.validTo,
    });

    return prod;
  },

  calculateAcquisitionCost(input: AcquisitionCostInput): AcquisitionCostEstimate {
    const s = getFinState();
    return calculateAcquisitionAndLoanEstimate(input, s.adminConfig.statutoryFeeRules);
  },

  calculateAffordability(input: {
    userEmail?: string;
    monthlyNetIncomeLkr: number;
    existingMonthlyDebtLkr: number;
    targetPropertyPriceLkr: number;
    requestedTenureYears: number;
    assumedRatePct: number;
    maxDebtServiceRatioPct?: number;
  }): AffordabilityCalculationRecord {
    const s = getFinState();
    const income = Math.max(0, Number(input.monthlyNetIncomeLkr) || 0);
    const existingDebt = Math.max(0, Number(input.existingMonthlyDebtLkr) || 0);
    const price = Math.max(1, Number(input.targetPropertyPriceLkr) || 1);
    const years = Math.max(1, Math.min(30, Number(input.requestedTenureYears) || 15));
    const rate = Math.max(1, Number(input.assumedRatePct) || 11.25);
    const maxDsr = Number(input.maxDebtServiceRatioPct || s.adminConfig.defaultMaxDebtServiceRatioPct || 45);

    const maxTotalDebtService = (income * maxDsr) / 100;
    const maxAffordableMonthly = Math.max(0, Math.round(maxTotalDebtService - existingDebt));

    const r = rate / 100 / 12;
    const n = years * 12;
    const pvFactor = r > 0 ? (Math.pow(1 + r, n) - 1) / (r * Math.pow(1 + r, n)) : n;
    const rawEstimatedLoan = Math.round(maxAffordableMonthly * pvFactor);
    const ltvCapLoan = Math.round(price * 0.75);
    const estimatedMaxLoanLkr = Math.min(rawEstimatedLoan, ltvCapLoan);
    const estimatedRequiredDownPaymentLkr = Math.max(0, price - estimatedMaxLoanLkr);

    const eligibilityLabel: AffordabilityCalculationRecord["eligibilityLabel"] =
      estimatedMaxLoanLkr >= ltvCapLoan * 0.9
        ? "ESTIMATED_ELIGIBLE"
        : estimatedMaxLoanLkr > price * 0.35
        ? "PARTIAL_ELIGIBILITY"
        : "BELOW_ESTIMATED_THRESHOLD";

    const record: AffordabilityCalculationRecord = {
      id: s.nextIds.calc++,
      userEmail: input.userEmail || "",
      monthlyNetIncomeLkr: income,
      existingMonthlyDebtLkr: existingDebt,
      targetPropertyPriceLkr: price,
      requestedTenureYears: years,
      assumedRatePct: rate,
      maxDebtServiceRatioPct: maxDsr,
      maxAffordableMonthlyInstalmentLkr: maxAffordableMonthly,
      estimatedMaxLoanLkr,
      estimatedRequiredDownPaymentLkr,
      eligibilityLabel,
      isFormalBankApproval: false,
      disclaimer:
        "Estimated Affordability Only: This calculation is NOT a formal bank sanction or credit commitment.",
      calculatedAt: new Date().toISOString(),
    };
    s.affordabilityCalculations.push(record);
    return record;
  },

  listFinancingRequestsForActor(actor: FinancingActorContext): FinancingRequestRecord[] {
    const s = getFinState();
    return s.requests
      .filter(
        (req) =>
          canBankOfficerAccessFinancingRequest({
            request: req,
            actorEmail: actor.email,
            approvedRoles: actor.approvedRoles,
            isAdmin: actor.isAdmin,
          }).allowed
      )
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  },

  getFinancingRequestWorkspace(requestId: number, actor: FinancingActorContext) {
    const s = getFinState();
    const req = s.requests.find((r) => r.id === requestId);
    if (!req) return null;

    const access = canBankOfficerAccessFinancingRequest({
      request: req,
      actorEmail: actor.email,
      approvedRoles: actor.approvedRoles,
      isAdmin: actor.isAdmin,
    });
    if (!access.allowed) {
      throw new FinancingAuthorizationError(access.reason || "Access denied to financing application.");
    }

    return {
      request: req,
      consents: s.consents.filter((c) => c.financingRequestId === req.id),
      referrals: s.referrals.filter((ref) => ref.financingRequestId === req.id),
      documents: s.documents.filter((d) => d.financingRequestId === req.id),
      statusHistory: s.statusHistory.filter((h) => h.financingRequestId === req.id),
      regulatoryDisclaimer: FINANCING_REGULATORY_DISCLAIMER,
    };
  },

  createFinancingRequest(
    rawInput: Record<string, unknown> & {
      propertyId: string;
      propertyTitle: string;
      propertyValueLkr: number;
      requestedLoanAmountLkr: number;
      requestedTenureYears: number;
      monthlyNetIncomeLkr: number;
      loanProductId: number;
      customerConsentGranted: boolean;
      consentText?: string;
      appointmentRequestedDate?: string | null;
      appointmentRequestedTime?: string | null;
      notes?: string;
    },
    actor: FinancingActorContext
  ) {
    try {
      assertNoRestrictedFinancialCredentials(rawInput);
    } catch (err) {
      throw new FinancingValidationError((err as Error).message, 400, "CREDENTIAL_COLLECTION_PROHIBITED");
    }

    const s = getFinState();
    if (s.adminConfig.requireExplicitConsentBeforeBankReferral && !rawInput.customerConsentGranted) {
      throw new FinancingValidationError(
        "EXPLICIT_CONSENT_REQUIRED: Customer consent is mandatory before creating a bank financing referral."
      );
    }

    const product = s.products.find((p) => p.id === Number(rawInput.loanProductId));
    if (!product) throw new FinancingValidationError("Selected loan product not found.", 404);
    const partner = s.partners.find((p) => p.id === product.partnerId);
    if (!partner || !partner.isApprovedPartner) {
      throw new FinancingValidationError("Selected financial partner is unavailable or unapproved.", 400);
    }

    const nowIso = new Date().toISOString();
    const id = s.nextIds.request++;
    const finReq: FinancingRequestRecord = {
      id,
      requestCode: `FIN-${new Date().getFullYear()}-${String(id).padStart(3, "0")}`,
      applicantUserId: actor.userId,
      applicantEmail: actor.email.toLowerCase(),
      applicantName: actor.name,
      propertyId: rawInput.propertyId || `prop-${id}`,
      propertyTitle: rawInput.propertyTitle || "Selected Property",
      propertyValueLkr: Number(rawInput.propertyValueLkr),
      requestedLoanAmountLkr: Number(rawInput.requestedLoanAmountLkr),
      requestedTenureYears: Number(rawInput.requestedTenureYears || 15),
      monthlyNetIncomeLkr: Number(rawInput.monthlyNetIncomeLkr),
      loanProductId: product.id,
      partnerId: partner.id,
      partnerName: partner.institutionName,
      assignedBankOfficerEmail: partner.assignedOfficerEmail.toLowerCase(),
      customerConsentGranted: true,
      consentGrantedAt: nowIso,
      appointmentRequestedDate: rawInput.appointmentRequestedDate || null,
      appointmentRequestedTime: rawInput.appointmentRequestedTime || null,
      status: "REFERRED_TO_BANK",
      approvalClassification: "INDICATIVE_ESTIMATE_ONLY",
      notes: rawInput.notes || "",
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    s.requests.push(finReq);

    const consent: FinancingConsentRecord = {
      id: s.nextIds.consent++,
      financingRequestId: finReq.id,
      applicantEmail: finReq.applicantEmail,
      partnerId: partner.id,
      consentScope: "SHARE_APPLICATION_AND_INCOME_DOCUMENTS",
      consentGranted: true,
      consentText:
        rawInput.consentText ||
        `Applicant explicitly consents to refer this financing dossier solely to ${partner.institutionName}.`,
      grantedAt: nowIso,
      revokedAt: null,
    };
    s.consents.push(consent);

    const referral: FinancingReferralRecord = {
      id: s.nextIds.referral++,
      referralCode: `FREF-${new Date().getFullYear()}-${String(s.nextIds.referral).padStart(3, "0")}`,
      financingRequestId: finReq.id,
      partnerId: partner.id,
      partnerName: partner.institutionName,
      assignedBankOfficerEmail: partner.assignedOfficerEmail.toLowerCase(),
      consentId: consent.id,
      status: "ACTIVE",
      referredAt: nowIso,
    };
    s.referrals.push(referral);

    s.statusHistory.push({
      id: s.nextIds.history++,
      financingRequestId: finReq.id,
      fromStatus: "CONSENT_RECORDED",
      toStatus: "REFERRED_TO_BANK",
      reason: `Consented referral routed to ${partner.institutionName}. Not a bank approval.`,
      actorEmail: actor.email,
      actorRole: actor.approvedRoles[0] || "buyer",
      changedAt: nowIso,
    });

    return {
      request: finReq,
      consent,
      referral,
      disclaimer: FINANCING_REGULATORY_DISCLAIMER,
    };
  },

  updateFinancingStatus(
    requestId: number,
    newStatus: FinancingRequestStatus,
    reason: string,
    actor: FinancingActorContext
  ): FinancingRequestRecord {
    const s = getFinState();
    const req = s.requests.find((r) => r.id === requestId);
    if (!req) throw new FinancingValidationError(`Financing request #${requestId} not found.`, 404);

    const access = canBankOfficerAccessFinancingRequest({
      request: req,
      actorEmail: actor.email,
      approvedRoles: actor.approvedRoles,
      isAdmin: actor.isAdmin,
    });
    if (!access.allowed) {
      throw new FinancingAuthorizationError(access.reason || "Unauthorized to update financing status.");
    }

    const isBankOrAdmin =
      actor.isAdmin ||
      (actor.approvedRoles.includes("bank_representative") &&
        req.assignedBankOfficerEmail.toLowerCase() === actor.email.toLowerCase());

    if (
      (newStatus === "CONDITIONAL_OFFER_BY_BANK" || newStatus === "FINAL_BANK_APPROVED") &&
      !isBankOrAdmin
    ) {
      throw new FinancingAuthorizationError(
        "Only the assigned licensed bank representative can issue a bank credit decision."
      );
    }

    const prev = req.status;
    req.status = newStatus;
    if (newStatus === "CONDITIONAL_OFFER_BY_BANK" || newStatus === "FINAL_BANK_APPROVED") {
      req.approvalClassification = "FORMAL_BANK_DECISION_BY_PARTNER";
    }
    req.updatedAt = new Date().toISOString();

    s.statusHistory.push({
      id: s.nextIds.history++,
      financingRequestId: req.id,
      fromStatus: prev,
      toStatus: newStatus,
      reason: reason || `Status updated to ${newStatus}`,
      actorEmail: actor.email,
      actorRole: actor.approvedRoles[0] || "user",
      changedAt: req.updatedAt,
    });

    return req;
  },

  uploadFinancingDocument(
    requestId: number,
    rawInput: Record<string, unknown> & {
      documentType: FinancingDocumentRecord["documentType"];
      title: string;
      fileUrl: string;
    },
    actor: FinancingActorContext
  ): FinancingDocumentRecord {
    try {
      assertNoRestrictedFinancialCredentials(rawInput);
    } catch (err) {
      throw new FinancingValidationError((err as Error).message, 400, "CREDENTIAL_COLLECTION_PROHIBITED");
    }

    const s = getFinState();
    const req = s.requests.find((r) => r.id === requestId);
    if (!req) throw new FinancingValidationError(`Financing request #${requestId} not found.`, 404);

    const access = canBankOfficerAccessFinancingRequest({
      request: req,
      actorEmail: actor.email,
      approvedRoles: actor.approvedRoles,
      isAdmin: actor.isAdmin,
    });
    if (!access.allowed) {
      throw new FinancingAuthorizationError(access.reason || "Access denied.");
    }

    const doc: FinancingDocumentRecord = {
      id: s.nextIds.doc++,
      financingRequestId: req.id,
      documentType: rawInput.documentType || "INCOME_PROOF" as FinancingDocumentRecord["documentType"],
      title: rawInput.title,
      fileUrl: rawInput.fileUrl,
      uploadedByEmail: actor.email,
      verificationStatus: "PENDING",
      uploadedAt: new Date().toISOString(),
    };
    s.documents.push(doc);
    return doc;
  },
};
