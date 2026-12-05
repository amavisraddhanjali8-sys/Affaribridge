/**
 * AFFARI BRIDGE - FINANCIAL SERVICES & BANK PARTNER INTEGRATION DOMAIN
 * Pure TypeScript models, versioned Sri Lankan statutory stamp duty & tax rules,
 * loan eligibility estimation (clearly separated from formal bank approval),
 * bank representative consent isolation, and regulated-lending / credential safeguards.
 */

export type FinancingRequestStatus =
  | "DRAFT"
  | "CONSENT_RECORDED"
  | "REFERRED_TO_BANK"
  | "BANK_OFFICER_REVIEW"
  | "DOCUMENTS_REQUESTED"
  | "CONDITIONAL_OFFER_BY_BANK"
  | "FINAL_BANK_APPROVED"
  | "DECLINED"
  | "WITHDRAWN";

export const FINANCING_REGULATORY_DISCLAIMER =
  "Regulatory Notice: Affari Bridge provides indicative home loan comparisons, affordability estimates, and consented customer referrals to licensed Sri Lankan financial institutions. Affari Bridge is NOT a licensed bank or finance company, does NOT perform regulated lending, and never collects online banking passwords, PINs, OTPs, or payment card credentials. Any affordability or eligibility figure is an estimate only and does NOT constitute formal credit approval.";

export interface FinancialPartnerRecord {
  id: number;
  partnerCode: string;
  institutionName: string;
  institutionType: "LICENSED_COMMERCIAL_BANK" | "HOUSING_FINANCE_CORP" | "ISLAMIC_FINANCE_WINDOW";
  centralBankLicenseRef: string;
  assignedOfficerEmail: string;
  assignedOfficerName: string;
  contactHotline: string;
  districtCoverage: string[];
  avgProcessingDays: number;
  isApprovedPartner: boolean;
  isActive: boolean;
  createdAt: string;
}

export interface LoanProductRecord {
  id: number;
  productCode: string;
  partnerId: number;
  partnerName: string;
  productName: string;
  purpose: "HOME_PURCHASE" | "CONSTRUCTION" | "LAND_ACQUISITION" | "REFINANCE" | "COMMERCIAL_MORTGAGE";
  minAmountLkr: number;
  maxAmountLkr: number;
  maxLtvPct: number;
  minTenureYears: number;
  maxTenureYears: number;
  processingFeePct: number;
  earlySettlementFeePct: number;
  validFrom: string;
  validTo: string;
  isActive: boolean;
}

export interface LoanInterestRateRecord {
  id: number;
  loanProductId: number;
  rateType: "FIXED_5YR" | "FIXED_3YR" | "FLOATING_AWPR" | "MIXED";
  annualRatePct: number;
  marginOverAwprPct: number;
  effectiveFrom: string;
  effectiveTo: string;
  notes: string;
}

export interface LoanEligibilityRuleRecord {
  id: number;
  loanProductId: number;
  minMonthlyIncomeLkr: number;
  maxDebtServiceRatioPct: number; // e.g., 45% or 50% of net monthly income
  minApplicantAge: number;
  maxMaturityAge: number;
  residencyRequirement: string;
  mandatoryDocuments: string[];
  effectiveFrom: string;
  effectiveTo: string;
}

export interface StatutoryFeeRuleVersion {
  versionCode: string;
  effectiveFrom: string;
  effectiveTo: string | null;
  lawReference: string;
  transferStampDutyFirstSlabLimitLkr: number;
  transferStampDutyFirstSlabPct: number;
  transferStampDutyBalancePct: number;
  leaseStampDutyPctOfAggregateRent: number;
  landRegistryRegistrationFeeLkr: number;
  recommendedNotaryFeePct: number;
  notes: string;
}

export const VERSIONED_STATUTORY_FEE_RULES: StatutoryFeeRuleVersion[] = [
  {
    versionCode: "SL-TAX-2026-V1",
    effectiveFrom: "2025-01-01",
    effectiveTo: null,
    lawReference: "Sri Lanka Stamp Duty (Special Provisions) & Provincial Council Transfer Statutes",
    transferStampDutyFirstSlabLimitLkr: 100_000,
    transferStampDutyFirstSlabPct: 3.0,
    transferStampDutyBalancePct: 4.0,
    leaseStampDutyPctOfAggregateRent: 1.0,
    landRegistryRegistrationFeeLkr: 7_500,
    recommendedNotaryFeePct: 1.5,
    notes: "Standard Sri Lankan transfer stamp duty (3% first LKR 100,000 + 4% balance) and 1% lease stamp duty.",
  },
  {
    versionCode: "SL-TAX-2024-LEGACY",
    effectiveFrom: "2020-01-01",
    effectiveTo: "2024-12-31",
    lawReference: "Historical Provincial Stamp Duty Benchmark (2020-2024)",
    transferStampDutyFirstSlabLimitLkr: 100_000,
    transferStampDutyFirstSlabPct: 3.0,
    transferStampDutyBalancePct: 4.0,
    leaseStampDutyPctOfAggregateRent: 1.0,
    landRegistryRegistrationFeeLkr: 5_000,
    recommendedNotaryFeePct: 1.25,
    notes: "Archived statutory schedule for historical comparison dates prior to 2025.",
  },
];

export function resolveStatutoryRuleForDate(
  asOfDate: string,
  rules: StatutoryFeeRuleVersion[] = VERSIONED_STATUTORY_FEE_RULES
): StatutoryFeeRuleVersion {
  const targetMs = new Date(asOfDate || new Date().toISOString().slice(0, 10)).getTime();
  const matched = rules.find((r) => {
    const startMs = new Date(r.effectiveFrom).getTime();
    const endMs = r.effectiveTo ? new Date(r.effectiveTo).getTime() : Infinity;
    return targetMs >= startMs && targetMs <= endMs;
  });
  return matched || rules[0];
}

export interface AcquisitionCostInput {
  propertyPriceLkr: number;
  dealType: "PURCHASE" | "COMMERCIAL_LEASE" | "RENTAL";
  downPaymentPct: number;
  annualInterestRatePct: number;
  loanTermYears: number;
  leaseAggregateMonths?: number;
  asOfDate?: string;
}

export interface AcquisitionCostEstimate {
  ruleVersionCode: string;
  ruleEffectiveFrom: string;
  lawReference: string;
  propertyPriceLkr: number;
  downPaymentLkr: number;
  loanAmountLkr: number;
  monthlyInstalmentLkr: number;
  totalInterestPayableLkr: number;
  totalBorrowingCostLkr: number;
  estimatedStampDutyLkr: number;
  estimatedLegalFeeLkr: number;
  landRegistryFeeLkr: number;
  bankProcessingAndValuationEstimateLkr: number;
  totalUpfrontCashRequiredLkr: number;
  interestRateScenarios: Array<{
    scenarioLabel: string;
    annualRatePct: number;
    monthlyInstalmentLkr: number;
    totalBorrowingCostLkr: number;
  }>;
  disclaimer: string;
}

export function calculateAcquisitionAndLoanEstimate(
  input: AcquisitionCostInput,
  rules?: StatutoryFeeRuleVersion[]
): AcquisitionCostEstimate {
  const asOf = input.asOfDate || new Date().toISOString().slice(0, 10);
  const rule = resolveStatutoryRuleForDate(asOf, rules);
  const price = Math.max(0, Number(input.propertyPriceLkr) || 0);

  let estimatedStampDutyLkr = 0;
  if (input.dealType === "PURCHASE") {
    const firstSlab = Math.min(price, rule.transferStampDutyFirstSlabLimitLkr);
    const balance = Math.max(0, price - rule.transferStampDutyFirstSlabLimitLkr);
    estimatedStampDutyLkr = Math.round(
      firstSlab * (rule.transferStampDutyFirstSlabPct / 100) +
        balance * (rule.transferStampDutyBalancePct / 100)
    );
  } else {
    const months = Math.max(12, Number(input.leaseAggregateMonths) || 24);
    estimatedStampDutyLkr = Math.round((price * months * rule.leaseStampDutyPctOfAggregateRent) / 100);
  }

  const estimatedLegalFeeLkr = Math.round((price * rule.recommendedNotaryFeePct) / 100);
  const downPaymentPct = Math.max(0, Math.min(100, Number(input.downPaymentPct) || 20));
  const downPaymentLkr = input.dealType === "PURCHASE" ? Math.round((price * downPaymentPct) / 100) : 0;
  const loanAmountLkr = input.dealType === "PURCHASE" ? Math.max(0, price - downPaymentLkr) : 0;

  const emiForRate = (ratePct: number) => {
    if (loanAmountLkr <= 0 || input.loanTermYears <= 0) return 0;
    const r = ratePct / 100 / 12;
    const n = input.loanTermYears * 12;
    if (r === 0) return loanAmountLkr / n;
    const f = Math.pow(1 + r, n);
    return (loanAmountLkr * r * f) / (f - 1);
  };

  const baseEmi = emiForRate(input.annualInterestRatePct);
  const monthlyInstalmentLkr = Math.round(baseEmi);
  const totalPayments = Math.round(baseEmi * input.loanTermYears * 12);
  const totalInterestPayableLkr = Math.max(0, totalPayments - loanAmountLkr);
  const bankProcessingAndValuationEstimateLkr = loanAmountLkr > 0 ? Math.round(loanAmountLkr * 0.005 + 35_000) : 0;
  const totalBorrowingCostLkr = loanAmountLkr + totalInterestPayableLkr + bankProcessingAndValuationEstimateLkr;
  const totalUpfrontCashRequiredLkr =
    downPaymentLkr +
    estimatedStampDutyLkr +
    estimatedLegalFeeLkr +
    rule.landRegistryRegistrationFeeLkr +
    bankProcessingAndValuationEstimateLkr;

  const interestRateScenarios = [-2.0, 0, 2.0, 4.0].map((delta) => {
    const r = Math.max(2.0, Number((input.annualInterestRatePct + delta).toFixed(2)));
    const m = emiForRate(r);
    const totalPay = Math.round(m * input.loanTermYears * 12);
    return {
      scenarioLabel: delta === 0 ? "Base Rate" : delta > 0 ? `+${delta}% Stress` : `${delta}% Easing`,
      annualRatePct: r,
      monthlyInstalmentLkr: Math.round(m),
      totalBorrowingCostLkr: totalPay + bankProcessingAndValuationEstimateLkr,
    };
  });

  return {
    ruleVersionCode: rule.versionCode,
    ruleEffectiveFrom: rule.effectiveFrom,
    lawReference: rule.lawReference,
    propertyPriceLkr: price,
    downPaymentLkr,
    loanAmountLkr,
    monthlyInstalmentLkr,
    totalInterestPayableLkr,
    totalBorrowingCostLkr,
    estimatedStampDutyLkr,
    estimatedLegalFeeLkr,
    landRegistryFeeLkr: rule.landRegistryRegistrationFeeLkr,
    bankProcessingAndValuationEstimateLkr,
    totalUpfrontCashRequiredLkr,
    interestRateScenarios,
    disclaimer: FINANCING_REGULATORY_DISCLAIMER,
  };
}

export interface AffordabilityCalculationRecord {
  id: number;
  userEmail: string;
  monthlyNetIncomeLkr: number;
  existingMonthlyDebtLkr: number;
  targetPropertyPriceLkr: number;
  requestedTenureYears: number;
  assumedRatePct: number;
  maxDebtServiceRatioPct: number;
  maxAffordableMonthlyInstalmentLkr: number;
  estimatedMaxLoanLkr: number;
  estimatedRequiredDownPaymentLkr: number;
  eligibilityLabel: "ESTIMATED_ELIGIBLE" | "PARTIAL_ELIGIBILITY" | "BELOW_ESTIMATED_THRESHOLD";
  isFormalBankApproval: false;
  disclaimer: string;
  calculatedAt: string;
}

export interface FinancingRequestRecord {
  id: number;
  requestCode: string;
  applicantUserId: number | null;
  applicantEmail: string;
  applicantName: string;
  propertyId: string;
  propertyTitle: string;
  propertyValueLkr: number;
  requestedLoanAmountLkr: number;
  requestedTenureYears: number;
  monthlyNetIncomeLkr: number;
  loanProductId: number;
  partnerId: number;
  partnerName: string;
  assignedBankOfficerEmail: string;
  customerConsentGranted: boolean;
  consentGrantedAt: string | null;
  appointmentRequestedDate: string | null;
  appointmentRequestedTime: string | null;
  status: FinancingRequestStatus;
  approvalClassification: "INDICATIVE_ESTIMATE_ONLY" | "FORMAL_BANK_DECISION_BY_PARTNER";
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface FinancingDocumentRecord {
  id: number;
  financingRequestId: number;
  documentType: "NIC_PASSPORT" | "SALARY_SLIPS" | "TAX_RETURNS" | "SALE_AGREEMENT" | "TITLE_DEED";
  title: string;
  fileUrl: string;
  uploadedByEmail: string;
  verificationStatus: "PENDING" | "REVIEWED_BY_BANK";
  uploadedAt: string;
}

export interface FinancingReferralRecord {
  id: number;
  referralCode: string;
  financingRequestId: number;
  partnerId: number;
  partnerName: string;
  assignedBankOfficerEmail: string;
  consentId: number;
  status: "ACTIVE" | "UNDER_ASSESSMENT" | "COMPLETED" | "REVOKED";
  referredAt: string;
}

export interface FinancingStatusHistoryRecord {
  id: number;
  financingRequestId: number;
  fromStatus: string;
  toStatus: string;
  reason: string;
  actorEmail: string;
  actorRole: string;
  changedAt: string;
}

export interface FinancingConsentRecord {
  id: number;
  financingRequestId: number;
  applicantEmail: string;
  partnerId: number;
  consentScope: string;
  consentGranted: boolean;
  consentText: string;
  grantedAt: string;
  revokedAt: string | null;
}

export interface FinancingAdminConfig {
  requireExplicitConsentBeforeBankReferral: boolean;
  prohibitBankCredentialCollection: boolean;
  defaultMaxDebtServiceRatioPct: number;
  statutoryFeeRules: StatutoryFeeRuleVersion[];
  regulatoryDisclaimer: string;
  updatedAt: string;
  updatedBy: string;
}

export const DEFAULT_FINANCING_ADMIN_CONFIG: FinancingAdminConfig = {
  requireExplicitConsentBeforeBankReferral: true,
  prohibitBankCredentialCollection: true,
  defaultMaxDebtServiceRatioPct: 45,
  statutoryFeeRules: VERSIONED_STATUTORY_FEE_RULES,
  regulatoryDisclaimer: FINANCING_REGULATORY_DISCLAIMER,
  updatedAt: "2026-01-01T00:00:00.000Z",
  updatedBy: "system",
};

const FORBIDDEN_CREDENTIAL_FIELDS = [
  "bankpassword",
  "onlinebankingpin",
  "atmpin",
  "cardnumber",
  "cvv",
  "cvc",
  "otpcode",
  "banklogin",
];

/**
 * Rejects any payload attempting to submit restricted online-banking or payment credentials.
 */
export function assertNoRestrictedFinancialCredentials(payload: Record<string, unknown>): void {
  const keys = Object.keys(payload || {}).map((k) => k.toLowerCase().replace(/[^a-z0-9]/g, ""));
  for (const key of keys) {
    if (FORBIDDEN_CREDENTIAL_FIELDS.some((f) => key.includes(f))) {
      throw new Error(
        "CREDENTIAL_COLLECTION_PROHIBITED: Affari Bridge does not collect online banking logins, PINs, OTPs, or payment card credentials."
      );
    }
  }
}

/**
 * Ensures approved Bank Representatives may only inspect applications explicitly referred to them
 * AND carrying active customer consent.
 */
export function canBankOfficerAccessFinancingRequest(params: {
  request: Pick<
    FinancingRequestRecord,
    "applicantEmail" | "assignedBankOfficerEmail" | "customerConsentGranted"
  >;
  actorEmail: string;
  approvedRoles: string[];
  isAdmin: boolean;
}): { allowed: boolean; reason?: string } {
  const emailLower = params.actorEmail.toLowerCase();
  if (params.request.applicantEmail.toLowerCase() === emailLower || params.isAdmin) {
    return { allowed: true };
  }

  const roleSet = new Set(params.approvedRoles.map((r) => r.toLowerCase()));
  if (roleSet.has("bank_representative") || roleSet.has("bank_partner")) {
    if (!params.request.customerConsentGranted) {
      return {
        allowed: false,
        reason: "CONSENT_REQUIRED: Customer has not granted consent for bank partner access.",
      };
    }
    if (params.request.assignedBankOfficerEmail.toLowerCase() !== emailLower) {
      return {
        allowed: false,
        reason: "REFERRAL_SCOPE_DENIED: Bank representative may only view explicitly assigned financing referrals.",
      };
    }
    return { allowed: true };
  }

  return {
    allowed: false,
    reason: "FINANCING_ACCESS_DENIED: You are not authorized to access this financing application.",
  };
}
