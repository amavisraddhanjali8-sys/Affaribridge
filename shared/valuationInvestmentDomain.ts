/**
 * AFFARI BRIDGE - VALUATION, MARKET INTELLIGENCE & INVESTMENT ANALYSIS DOMAIN
 * Pure TypeScript domain models, NPV/IRR/ROI math engine, vacancy & maintenance
 * sensitivity modeling, and explicit data provenance / non-guarantee rules.
 */

export type ValuationDataCategory =
  | "ASKING_PRICE"
  | "COMPLETED_TRANSACTION"
  | "AUTOMATED_ESTIMATE"
  | "CERTIFIED_VALUATION";

export type ValuationMethodKey =
  | "COMPARABLE_SALES"
  | "INCOME_CAPITALIZATION"
  | "CONTRACTORS_COST"
  | "AUTOMATED_AVM";

export type ValuationRequestStatus =
  | "REQUESTED"
  | "ASSIGNED_TO_VALUER"
  | "SITE_INSPECTION_SCHEDULED"
  | "INSPECTED"
  | "DRAFT_REPORT"
  | "CERTIFIED"
  | "CANCELLED";

export const INVESTMENT_NON_GUARANTEE_DISCLAIMER =
  "Investment & Market Intelligence Notice: Automated estimates, historical indices, rental yield models, NPV, and IRR projections rely on historical asking prices, available completed deeds, and scenario assumptions. Affari Bridge does NOT guarantee future capital appreciation, rental occupancy, interest rates, or investment returns. Only an inspection-backed report signed by a Chartered Valuer (RICS / IVSL) constitutes a Certified Valuation.";

export interface ValuationMethodRecord {
  id: number;
  methodKey: ValuationMethodKey;
  title: string;
  description: string;
  applicablePropertyTypes: string[];
  requiresPhysicalInspection: boolean;
  defaultFeeLkr: number;
  estimatedTurnaroundHours: number;
  isActive: boolean;
}

export interface MarketDataSourceRecord {
  id: number;
  sourceCode: string;
  name: string;
  dataCategory: ValuationDataCategory;
  reliabilityGrade: "HIGH_VERIFIED" | "MODERATE_ASKING" | "STATISTICAL_MODEL";
  coverageDistricts: string[];
  lastRefreshedAt: string;
  freshnessSlaHours: number;
  limitationsNote: string;
  isActive: boolean;
}

export interface ValuationRequestRecord {
  id: number;
  requestCode: string;
  propertyId: string;
  propertyTitle: string;
  district: string;
  propertyType: "RESIDENTIAL" | "COMMERCIAL" | "LAND" | "APARTMENT";
  landExtentPerches: number;
  floorAreaSqft: number;
  requestedByUserId: number | null;
  requestedByEmail: string;
  requestedByName: string;
  purpose: "MORTGAGE_SECURITY" | "SALE_PRICING" | "TAX_STAMP_DUTY" | "PORTFOLIO_AUDIT" | "INSURANCE";
  methodKey: ValuationMethodKey;
  assignedValuerEmail: string;
  assignedValuerName: string;
  valuerLicenseNo: string;
  feeLkr: number;
  status: ValuationRequestStatus;
  requestedAt: string;
  updatedAt: string;
}

export interface ComparablePropertyRecord {
  id: number;
  valuationReportId: number | null;
  propertyTitle: string;
  district: string;
  locality: string;
  propertyType: string;
  dataCategory: ValuationDataCategory;
  sourceName: string;
  observedDate: string;
  totalPriceLkr: number;
  floorAreaSqft: number;
  landExtentPerches: number;
  pricePerSqftLkr: number;
  pricePerPerchLkr: number;
  distanceKm: number;
  similarityScore: number;
  notes: string;
}

export interface ValuationAdjustmentRecord {
  id: number;
  valuationReportId: number;
  comparableId: number | null;
  factorName: string;
  adjustmentPct: number;
  adjustmentAmountLkr: number;
  rationale: string;
  createdByEmail: string;
  createdAt: string;
}

export interface ValuationReportRecord {
  id: number;
  reportCode: string;
  valuationRequestId: number;
  propertyId: string;
  propertyTitle: string;
  dataCategory: ValuationDataCategory;
  methodKey: ValuationMethodKey;
  assessedMarketValueLkr: number;
  forcedSaleValueLkr: number;
  pricePerSqftLkr: number;
  pricePerPerchLkr: number;
  confidenceLevel: "HIGH" | "MODERATE" | "INDICATIVE";
  confidenceIntervalLowLkr: number;
  confidenceIntervalHighLkr: number;
  assumptions: string[];
  confidenceLimitations: string;
  dataFreshnessAt: string;
  valuerName: string;
  valuerLicenseNo: string;
  isCertifiedByHumanValuer: boolean;
  disclaimer: string;
  issuedAt: string;
}

export interface MarketObservationRecord {
  id: number;
  district: string;
  locality: string;
  propertyType: string;
  dataCategory: "ASKING_PRICE" | "COMPLETED_TRANSACTION";
  periodMonth: string; // YYYY-MM
  medianPricePerSqftLkr: number;
  medianPricePerPerchLkr: number;
  sampleSize: number;
  sourceId: number | null;
  sourceName: string;
  freshnessAt: string;
}

export interface MarketPriceIndexRecord {
  id: number;
  indexCode: string;
  district: string;
  propertyType: string;
  dataCategory: "ASKING_PRICE" | "COMPLETED_TRANSACTION";
  periodQuarter: string;
  indexValue: number; // Base 100
  yoyChangePct: number;
  qoqChangePct: number;
  confidenceNote: string;
  publishedAt: string;
}

export interface RentalMarketObservationRecord {
  id: number;
  district: string;
  locality: string;
  propertyType: string;
  bedrooms: number;
  periodMonth: string;
  medianMonthlyRentLkr: number;
  rentPerSqftLkr: number;
  estimatedGrossYieldPct: number;
  averageVacancyRatePct: number;
  sampleSize: number;
  dataCategory: "ASKING_PRICE" | "COMPLETED_TRANSACTION";
  freshnessAt: string;
}

export interface InvestmentScenarioInput {
  scenarioName: string;
  propertyId?: string;
  propertyTitle: string;
  purchasePriceLkr: number;
  closingCostsLkr: number;
  renovationCapexLkr: number;
  monthlyRentLkr: number;
  annualRentGrowthPct: number;
  annualAppreciationPct: number;
  holdingYears: number;
  vacancyRatePct: number;
  annualMaintenancePctOfValue: number;
  annualPropertyTaxAndInsuranceLkr: number;
  managementFeePctOfRent: number;
  useFinancing: boolean;
  downPaymentPct: number;
  annualInterestRatePct: number;
  loanTermYears: number;
  discountRatePct: number;
}

export interface InvestmentCashFlowYear {
  year: number;
  grossPotentialRentLkr: number;
  vacancyLossLkr: number;
  effectiveGrossIncomeLkr: number;
  maintenanceAndOpexLkr: number;
  netOperatingIncomeLkr: number;
  annualDebtServiceLkr: number;
  principalPaidLkr: number;
  interestPaidLkr: number;
  netCashFlowAfterDebtLkr: number;
  projectedPropertyValueLkr: number;
  remainingLoanBalanceLkr: number;
}

export interface InvestmentCalculationResult {
  id: number;
  scenarioId: number;
  totalCashInvestedLkr: number;
  loanAmountLkr: number;
  monthlyLoanInstalmentLkr: number;
  grossRentalYieldPct: number;
  netRentalYieldPct: number;
  capRatePct: number;
  cashOnCashYear1Pct: number;
  totalRoiPct: number;
  npvLkr: number;
  irrPct: number | null;
  yearlyCashFlows: InvestmentCashFlowYear[];
  vacancySensitivity: Array<{
    vacancyRatePct: number;
    year1NetCashFlowLkr: number;
    netYieldPct: number;
    npvLkr: number;
    irrPct: number | null;
  }>;
  maintenanceScenarios: Array<{
    label: string;
    annualMaintenancePct: number;
    annualMaintenanceCostLkr: number;
    netYieldPct: number;
    npvLkr: number;
  }>;
  assumptionsUsed: Record<string, number | string | boolean>;
  confidenceLimitations: string;
  dataFreshnessAt: string;
  nonGuaranteeDisclaimer: string;
  calculatedAt: string;
}

export interface InvestmentScenarioRecord extends InvestmentScenarioInput {
  id: number;
  scenarioCode: string;
  ownerUserId: number | null;
  ownerEmail: string;
  createdAt: string;
  updatedAt: string;
}

export interface ValuationAdminConfig {
  defaultDiscountRatePct: number;
  defaultVacancyRatePct: number;
  defaultMaintenancePctOfValue: number;
  defaultManagementFeePct: number;
  defaultClosingCostPct: number;
  requireCertifiedValuerForMortgageReports: boolean;
  showConfidenceBandsOnAllEstimates: boolean;
  maxDataStalenessDays: number;
  reportTemplateHeader: string;
  nonGuaranteeNotice: string;
  updatedAt: string;
  updatedBy: string;
}

export const DEFAULT_VALUATION_METHODS: ValuationMethodRecord[] = [
  {
    id: 1,
    methodKey: "COMPARABLE_SALES",
    title: "Comparable Sales Method (Market Comparison)",
    description: "Weighted comparison against recent verified deeds and asking benchmarks adjusted for extent, access, and condition.",
    applicablePropertyTypes: ["RESIDENTIAL", "LAND", "APARTMENT"],
    requiresPhysicalInspection: true,
    defaultFeeLkr: 35_000,
    estimatedTurnaroundHours: 72,
    isActive: true,
  },
  {
    id: 2,
    methodKey: "INCOME_CAPITALIZATION",
    title: "Income Capitalization Valuation",
    description: "Capitalizes stabilized net operating rental income using market-derived cap rates for commercial and yield assets.",
    applicablePropertyTypes: ["COMMERCIAL", "APARTMENT"],
    requiresPhysicalInspection: true,
    defaultFeeLkr: 48_000,
    estimatedTurnaroundHours: 96,
    isActive: true,
  },
  {
    id: 3,
    methodKey: "CONTRACTORS_COST",
    title: "Depreciated Replacement Cost Method",
    description: "Combines land value per perch with depreciated reconstruction cost for specialized or low-turnover properties.",
    applicablePropertyTypes: ["RESIDENTIAL", "COMMERCIAL"],
    requiresPhysicalInspection: true,
    defaultFeeLkr: 42_000,
    estimatedTurnaroundHours: 96,
    isActive: true,
  },
  {
    id: 4,
    methodKey: "AUTOMATED_AVM",
    title: "Automated Indicative Market Estimate (AVM)",
    description: "Statistical non-certified desktop estimate showing range bounds and data limitations. Not valid for bank mortgages.",
    applicablePropertyTypes: ["RESIDENTIAL", "LAND", "APARTMENT", "COMMERCIAL"],
    requiresPhysicalInspection: false,
    defaultFeeLkr: 0,
    estimatedTurnaroundHours: 1,
    isActive: true,
  },
];

export const DEFAULT_VALUATION_ADMIN_CONFIG: ValuationAdminConfig = {
  defaultDiscountRatePct: 11.5,
  defaultVacancyRatePct: 8.0,
  defaultMaintenancePctOfValue: 1.0,
  defaultManagementFeePct: 6.0,
  defaultClosingCostPct: 5.0,
  requireCertifiedValuerForMortgageReports: true,
  showConfidenceBandsOnAllEstimates: true,
  maxDataStalenessDays: 90,
  reportTemplateHeader: "Affari Bridge Valuation & Market Intelligence Division (Sri Lanka)",
  nonGuaranteeNotice: INVESTMENT_NON_GUARANTEE_DISCLAIMER,
  updatedAt: "2026-01-01T00:00:00.000Z",
  updatedBy: "system",
};

export function computeMonthlyLoanPayment(principal: number, annualRatePct: number, years: number): number {
  if (principal <= 0 || years <= 0) return 0;
  const n = Math.round(years * 12);
  const r = annualRatePct / 100 / 12;
  if (r === 0) return principal / n;
  const factor = Math.pow(1 + r, n);
  return (principal * r * factor) / (factor - 1);
}

/**
 * Computes Internal Rate of Return (IRR) using bisection over [-0.95, 3.0] for numerical stability.
 */
export function computeIrr(cashFlows: number[]): number | null {
  if (cashFlows.length < 2) return null;
  const hasPos = cashFlows.some((c) => c > 0);
  const hasNeg = cashFlows.some((c) => c < 0);
  if (!hasPos || !hasNeg) return null;

  const npvAt = (rate: number) =>
    cashFlows.reduce((acc, cf, t) => acc + cf / Math.pow(1 + rate, t), 0);

  let low = -0.9;
  let high = 2.5;
  let fLow = npvAt(low);
  const fHigh = npvAt(high);
  if (fLow * fHigh > 0) return null;

  for (let i = 0; i < 80; i++) {
    const mid = (low + high) / 2;
    const fMid = npvAt(mid);
    if (Math.abs(fMid) < 1e-4) {
      return Number((mid * 100).toFixed(2));
    }
    if (fLow * fMid <= 0) {
      high = mid;
    } else {
      low = mid;
      fLow = fMid;
    }
  }
  return Number((((low + high) / 2) * 100).toFixed(2));
}

export function runInvestmentAnalysisCore(
  scenarioId: number,
  input: InvestmentScenarioInput,
  options?: { skipSensitivity?: boolean }
): Omit<InvestmentCalculationResult, "id" | "calculatedAt"> {
  const purchasePrice = Math.max(1, Number(input.purchasePriceLkr) || 1);
  const closingCosts = Math.max(0, Number(input.closingCostsLkr) || 0);
  const capex = Math.max(0, Number(input.renovationCapexLkr) || 0);
  const holdingYears = Math.max(1, Math.min(30, Math.round(Number(input.holdingYears) || 5)));

  const downPct = input.useFinancing ? Math.max(10, Math.min(95, Number(input.downPaymentPct) || 30)) : 100;
  const downPaymentLkr = Math.round((purchasePrice * downPct) / 100);
  const loanAmountLkr = input.useFinancing ? Math.max(0, purchasePrice - downPaymentLkr) : 0;
  const totalCashInvestedLkr = downPaymentLkr + closingCosts + capex;

  const monthlyLoanInstalmentLkr = input.useFinancing
    ? Math.round(computeMonthlyLoanPayment(loanAmountLkr, input.annualInterestRatePct, input.loanTermYears))
    : 0;
  const monthlyRate = (Number(input.annualInterestRatePct) || 0) / 100 / 12;

  const yearlyCashFlows: InvestmentCashFlowYear[] = [];
  let remainingBalance = loanAmountLkr;
  const irrSeries: number[] = [-totalCashInvestedLkr];

  for (let y = 1; y <= holdingYears; y++) {
    const rentGrowthFactor = Math.pow(1 + (Number(input.annualRentGrowthPct) || 0) / 100, y - 1);
    const valGrowthFactor = Math.pow(1 + (Number(input.annualAppreciationPct) || 0) / 100, y);

    const grossPotentialRentLkr = Math.round(input.monthlyRentLkr * 12 * rentGrowthFactor);
    const vacancyLossLkr = Math.round(grossPotentialRentLkr * ((Number(input.vacancyRatePct) || 0) / 100));
    const effectiveGrossIncomeLkr = grossPotentialRentLkr - vacancyLossLkr;

    const projectedPropertyValueLkr = Math.round(purchasePrice * valGrowthFactor);
    const maintenanceCost = Math.round(
      purchasePrice * ((Number(input.annualMaintenancePctOfValue) || 0) / 100) * Math.pow(1.03, y - 1)
    );
    const managementCost = Math.round(
      effectiveGrossIncomeLkr * ((Number(input.managementFeePctOfRent) || 0) / 100)
    );
    const maintenanceAndOpexLkr =
      maintenanceCost + managementCost + (Number(input.annualPropertyTaxAndInsuranceLkr) || 0);

    const netOperatingIncomeLkr = effectiveGrossIncomeLkr - maintenanceAndOpexLkr;

    let annualDebtServiceLkr = 0;
    let interestPaidLkr = 0;
    let principalPaidLkr = 0;
    if (input.useFinancing && remainingBalance > 0) {
      for (let m = 0; m < 12; m++) {
        if (remainingBalance <= 0) break;
        const interestM = remainingBalance * monthlyRate;
        const paymentM = Math.min(remainingBalance + interestM, monthlyLoanInstalmentLkr);
        const principalM = Math.max(0, paymentM - interestM);
        interestPaidLkr += interestM;
        principalPaidLkr += principalM;
        annualDebtServiceLkr += paymentM;
        remainingBalance = Math.max(0, remainingBalance - principalM);
      }
    }

    const netCashFlowAfterDebtLkr = Math.round(netOperatingIncomeLkr - annualDebtServiceLkr);

    yearlyCashFlows.push({
      year: y,
      grossPotentialRentLkr,
      vacancyLossLkr,
      effectiveGrossIncomeLkr,
      maintenanceAndOpexLkr,
      netOperatingIncomeLkr,
      annualDebtServiceLkr: Math.round(annualDebtServiceLkr),
      principalPaidLkr: Math.round(principalPaidLkr),
      interestPaidLkr: Math.round(interestPaidLkr),
      netCashFlowAfterDebtLkr,
      projectedPropertyValueLkr,
      remainingLoanBalanceLkr: Math.round(remainingBalance),
    });

    if (y < holdingYears) {
      irrSeries.push(netCashFlowAfterDebtLkr);
    } else {
      const terminalExitProceeds = Math.round(projectedPropertyValueLkr * 0.98 - remainingBalance);
      irrSeries.push(netCashFlowAfterDebtLkr + terminalExitProceeds);
    }
  }

  const discountRate = (Number(input.discountRatePct) || 10) / 100;
  const npvLkr = Math.round(
    irrSeries.reduce((acc, cf, t) => acc + cf / Math.pow(1 + discountRate, t), 0)
  );
  const irrPct = computeIrr(irrSeries);

  const year1 = yearlyCashFlows[0];
  const totalNetCashInflows = irrSeries.slice(1).reduce((s, v) => s + v, 0);
  const totalRoiPct = Number(
    (((totalNetCashInflows - totalCashInvestedLkr) / Math.max(1, totalCashInvestedLkr)) * 100).toFixed(2)
  );

  const grossRentalYieldPct = Number((((input.monthlyRentLkr * 12) / purchasePrice) * 100).toFixed(2));
  const netRentalYieldPct = Number(((year1.netOperatingIncomeLkr / purchasePrice) * 100).toFixed(2));
  const capRatePct = Number(
    ((year1.netOperatingIncomeLkr / (purchasePrice + closingCosts + capex)) * 100).toFixed(2)
  );
  const cashOnCashYear1Pct = Number(
    ((year1.netCashFlowAfterDebtLkr / Math.max(1, totalCashInvestedLkr)) * 100).toFixed(2)
  );

  const vacancySensitivity = options?.skipSensitivity
    ? []
    : [0, 5, 10, 15, 25].map((vacPct) => {
        const sub = runInvestmentAnalysisCore(
          scenarioId,
          { ...input, vacancyRatePct: vacPct },
          { skipSensitivity: true }
        );
        return {
          vacancyRatePct: vacPct,
          year1NetCashFlowLkr: sub.yearlyCashFlows[0].netCashFlowAfterDebtLkr,
          netYieldPct: sub.netRentalYieldPct,
          npvLkr: sub.npvLkr,
          irrPct: sub.irrPct,
        };
      });

  const baseMaint = Math.max(0.25, Number(input.annualMaintenancePctOfValue) || 1.0);
  const maintenanceScenarios = options?.skipSensitivity
    ? []
    : [
        { label: "Light Upkeep", pct: Number(Math.max(0.4, baseMaint * 0.6).toFixed(2)) },
        { label: "Baseline Scenario", pct: Number(baseMaint.toFixed(2)) },
        { label: "Major Capex Shock", pct: Number((baseMaint * 2.0).toFixed(2)) },
      ].map((ms) => {
        const sub = runInvestmentAnalysisCore(
          scenarioId,
          { ...input, annualMaintenancePctOfValue: ms.pct },
          { skipSensitivity: true }
        );
        return {
          label: ms.label,
          annualMaintenancePct: ms.pct,
          annualMaintenanceCostLkr: Math.round((purchasePrice * ms.pct) / 100),
          netYieldPct: sub.netRentalYieldPct,
          npvLkr: sub.npvLkr,
        };
      });

  return {
    scenarioId,
    totalCashInvestedLkr,
    loanAmountLkr,
    monthlyLoanInstalmentLkr,
    grossRentalYieldPct,
    netRentalYieldPct,
    capRatePct,
    cashOnCashYear1Pct,
    totalRoiPct,
    npvLkr,
    irrPct,
    yearlyCashFlows,
    vacancySensitivity,
    maintenanceScenarios,
    assumptionsUsed: {
      discountRatePct: input.discountRatePct,
      vacancyRatePct: input.vacancyRatePct,
      annualRentGrowthPct: input.annualRentGrowthPct,
      annualAppreciationPct: input.annualAppreciationPct,
      annualMaintenancePctOfValue: input.annualMaintenancePctOfValue,
      managementFeePctOfRent: input.managementFeePctOfRent,
      exitSellingFrictionPct: 2.0,
      holdingYears,
    },
    confidenceLimitations:
      "Sensitivity model assumes consistent rent escalation and exit friction of 2%. Local stamp duty, municipal taxes, and interest rate shifts in Sri Lanka can materially alter realized IRR.",
    dataFreshnessAt: new Date().toISOString(),
    nonGuaranteeDisclaimer: INVESTMENT_NON_GUARANTEE_DISCLAIMER,
  };
}
