/**
 * AFFARI BRIDGE - VALUATION, MARKET INTELLIGENCE & INVESTMENT ANALYSIS STORE
 * Backed by Drizzle PostgreSQL schema metadata + deterministic in-memory store.
 */

import { getCmsDoc, setCmsDoc } from "./repositories.ts";
import { db, isMemoryFallbackActive } from "./index.ts";
import {
  valuationRequests,
  valuationMethods,
  valuationReports,
  comparableProperties,
  marketObservations,
  marketPriceIndices,
  rentalMarketObservations,
  investmentScenarios,
  investmentCalculations,
  valuationAdjustments,
  marketDataSources,
} from "./schema.ts";
import {
  DEFAULT_VALUATION_ADMIN_CONFIG,
  DEFAULT_VALUATION_METHODS,
  INVESTMENT_NON_GUARANTEE_DISCLAIMER,
  runInvestmentAnalysisCore,
  type ComparablePropertyRecord,
  type InvestmentCalculationResult,
  type InvestmentScenarioInput,
  type InvestmentScenarioRecord,
  type MarketDataSourceRecord,
  type MarketObservationRecord,
  type MarketPriceIndexRecord,
  type RentalMarketObservationRecord,
  type ValuationAdjustmentRecord,
  type ValuationAdminConfig,
  type ValuationDataCategory,
  type ValuationMethodKey,
  type ValuationMethodRecord,
  type ValuationReportRecord,
  type ValuationRequestRecord,
  type ValuationRequestStatus,
} from "../../shared/valuationInvestmentDomain.ts";

export class ValuationValidationError extends Error {
  statusCode: number;
  code: string;
  constructor(message: string, statusCode = 400, code = "VALUATION_VALIDATION_ERROR") {
    super(message);
    this.name = "ValuationValidationError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

export function _getValuationSchemaTables() {
  return {
    db,
    isMemoryFallbackActive,
    valuationRequests,
    valuationMethods,
    valuationReports,
    comparableProperties,
    marketObservations,
    marketPriceIndices,
    rentalMarketObservations,
    investmentScenarios,
    investmentCalculations,
    valuationAdjustments,
    marketDataSources,
  };
}

const VALUATION_ADMIN_CONFIG_KEY = "valuation_investment_admin_config";

interface ValuationMemoryState {
  nextIds: {
    request: number;
    report: number;
    comparable: number;
    adjustment: number;
    scenario: number;
    calculation: number;
    observation: number;
    index: number;
    rentalObs: number;
    source: number;
  };
  methods: ValuationMethodRecord[];
  sources: MarketDataSourceRecord[];
  requests: ValuationRequestRecord[];
  reports: ValuationReportRecord[];
  comparables: ComparablePropertyRecord[];
  adjustments: ValuationAdjustmentRecord[];
  marketObservations: MarketObservationRecord[];
  priceIndices: MarketPriceIndexRecord[];
  rentalObservations: RentalMarketObservationRecord[];
  scenarios: InvestmentScenarioRecord[];
  calculations: InvestmentCalculationResult[];
  adminConfig: ValuationAdminConfig;
}

function seedValuationState(): ValuationMemoryState {
  const nowIso = new Date().toISOString();

  const sources: MarketDataSourceRecord[] = [
    {
      id: 1,
      sourceCode: "SRC-LR-DEEDS",
      name: "District Land Registry Executed Deed Extracts",
      dataCategory: "COMPLETED_TRANSACTION",
      reliabilityGrade: "HIGH_VERIFIED",
      coverageDistricts: ["Colombo", "Gampaha", "Kandy", "Galle"],
      lastRefreshedAt: nowIso,
      freshnessSlaHours: 720,
      limitationsNote: "Declared deed consideration may trail market date by 30-60 days.",
      isActive: true,
    },
    {
      id: 2,
      sourceCode: "SRC-AFFARI-ASK",
      name: "Affari Bridge Verified Listing Asking Feed",
      dataCategory: "ASKING_PRICE",
      reliabilityGrade: "MODERATE_ASKING",
      coverageDistricts: ["Colombo", "Gampaha", "Kandy", "Galle", "Kurunegala"],
      lastRefreshedAt: nowIso,
      freshnessSlaHours: 24,
      limitationsNote: "Reflects vendor asking prices prior to negotiation discounts (typically 4%-9%).",
      isActive: true,
    },
    {
      id: 3,
      sourceCode: "SRC-IVSL-CHARTERED",
      name: "IVSL / RICS Panel Chartered Valuer Appraisals",
      dataCategory: "CERTIFIED_VALUATION",
      reliabilityGrade: "HIGH_VERIFIED",
      coverageDistricts: ["Colombo", "Gampaha", "Kandy", "Galle"],
      lastRefreshedAt: nowIso,
      freshnessSlaHours: 168,
      limitationsNote: "Site-specific inspection reports valid for 90 days subject to unchanged physical condition.",
      isActive: true,
    },
    {
      id: 4,
      sourceCode: "SRC-AVM-INDEX",
      name: "Affari Statistical AVM Hedonic Model",
      dataCategory: "AUTOMATED_ESTIMATE",
      reliabilityGrade: "STATISTICAL_MODEL",
      coverageDistricts: ["Colombo", "Gampaha", "Kandy"],
      lastRefreshedAt: nowIso,
      freshnessSlaHours: 48,
      limitationsNote: "Automated estimate cannot inspect structural defects, road width bottlenecks, or encroachments.",
      isActive: true,
    },
  ];

  const requests: ValuationRequestRecord[] = [
    {
      id: 1,
      requestCode: "VAL-2026-001",
      propertyId: "prop-01",
      propertyTitle: "Cinnamon Gardens Colonial Manor Residence",
      district: "Colombo",
      propertyType: "RESIDENTIAL",
      landExtentPerches: 28,
      floorAreaSqft: 6400,
      requestedByUserId: 101,
      requestedByEmail: "asela.guna@healthmail.lk",
      requestedByName: "Dr. Asela Gunasekera",
      purpose: "MORTGAGE_SECURITY",
      methodKey: "COMPARABLE_SALES",
      assignedValuerEmail: "valuer.senanayake@ivslpanel.lk",
      assignedValuerName: "K. Senanayake, FRICS / FIVSL",
      valuerLicenseNo: "IVSL-F-0942",
      feeLkr: 35_000,
      status: "CERTIFIED",
      requestedAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 2,
      requestCode: "VAL-2026-002",
      propertyId: "prop-03",
      propertyTitle: "Rajagiriya Waterfront Commercial Tower Floor",
      district: "Colombo",
      propertyType: "COMMERCIAL",
      landExtentPerches: 40,
      floorAreaSqft: 8500,
      requestedByUserId: 103,
      requestedByEmail: "procurement@ceylonagrotech.lk",
      requestedByName: "Ceylon Agro-Tech Logistics",
      purpose: "PORTFOLIO_AUDIT",
      methodKey: "INCOME_CAPITALIZATION",
      assignedValuerEmail: "valuer.senanayake@ivslpanel.lk",
      assignedValuerName: "K. Senanayake, FRICS / FIVSL",
      valuerLicenseNo: "IVSL-F-0942",
      feeLkr: 48_000,
      status: "ASSIGNED_TO_VALUER",
      requestedAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const reports: ValuationReportRecord[] = [
    {
      id: 1,
      reportCode: "VREP-2026-001",
      valuationRequestId: 1,
      propertyId: "prop-01",
      propertyTitle: "Cinnamon Gardens Colonial Manor Residence",
      dataCategory: "CERTIFIED_VALUATION",
      methodKey: "COMPARABLE_SALES",
      assessedMarketValueLkr: 285_000_000,
      forcedSaleValueLkr: 242_250_000,
      pricePerSqftLkr: 44_531,
      pricePerPerchLkr: 10_178_571,
      confidenceLevel: "HIGH",
      confidenceIntervalLowLkr: 278_000_000,
      confidenceIntervalHighLkr: 292_000_000,
      assumptions: [
        "Marketable freehold title verified free of road-widening lines.",
        "28-perch regular rectangular plot with 20ft municipal road frontage.",
        "Forced Sale Value calculated at 85% of open-market value.",
      ],
      confidenceLimitations:
        "Subject to structural dampness remediation noted on boundary parapet wall; valid for 90 days from inspection.",
      dataFreshnessAt: nowIso,
      valuerName: "K. Senanayake, FRICS / FIVSL",
      valuerLicenseNo: "IVSL-F-0942",
      isCertifiedByHumanValuer: true,
      disclaimer: INVESTMENT_NON_GUARANTEE_DISCLAIMER,
      issuedAt: nowIso,
    },
  ];

  const comparables: ComparablePropertyRecord[] = [
    {
      id: 1,
      valuationReportId: 1,
      propertyTitle: "Ward Place Heritage Residence (Sold Deed #8812)",
      district: "Colombo",
      locality: "Colombo 07",
      propertyType: "RESIDENTIAL",
      dataCategory: "COMPLETED_TRANSACTION",
      sourceName: "District Land Registry Executed Deed Extracts",
      observedDate: "2026-09-18",
      totalPriceLkr: 274_000_000,
      floorAreaSqft: 6100,
      landExtentPerches: 26.5,
      pricePerSqftLkr: 44_918,
      pricePerPerchLkr: 10_339_623,
      distanceKm: 0.45,
      similarityScore: 93,
      notes: "Verified executed transfer deed consideration.",
    },
    {
      id: 2,
      valuationReportId: 1,
      propertyTitle: "Rosmead Place Luxury Villa (Active Asking)",
      district: "Colombo",
      locality: "Colombo 07",
      propertyType: "RESIDENTIAL",
      dataCategory: "ASKING_PRICE",
      sourceName: "Affari Bridge Verified Listing Asking Feed",
      observedDate: "2026-11-22",
      totalPriceLkr: 310_000_000,
      floorAreaSqft: 6600,
      landExtentPerches: 29,
      pricePerSqftLkr: 46_970,
      pricePerPerchLkr: 10_689_655,
      distanceKm: 0.7,
      similarityScore: 88,
      notes: "Active asking price prior to negotiation discount.",
    },
    {
      id: 3,
      valuationReportId: 1,
      propertyTitle: "Gregory's Road Modern Residence (Sold Deed #9041)",
      district: "Colombo",
      locality: "Colombo 07",
      propertyType: "RESIDENTIAL",
      dataCategory: "COMPLETED_TRANSACTION",
      sourceName: "District Land Registry Executed Deed Extracts",
      observedDate: "2026-10-05",
      totalPriceLkr: 262_000_000,
      floorAreaSqft: 5900,
      landExtentPerches: 25,
      pricePerSqftLkr: 44_407,
      pricePerPerchLkr: 10_480_000,
      distanceKm: 0.85,
      similarityScore: 90,
      notes: "Completed bank-financed residential transfer.",
    },
  ];

  const adjustments: ValuationAdjustmentRecord[] = [
    {
      id: 1,
      valuationReportId: 1,
      comparableId: 2,
      factorName: "Asking-to-Transacted Market Discount",
      adjustmentPct: -6.5,
      adjustmentAmountLkr: -20_150_000,
      rationale: "Reconciles active asking price on Rosmead Place to executed deed averages in Colombo 07.",
      createdByEmail: "valuer.senanayake@ivslpanel.lk",
      createdAt: nowIso,
    },
    {
      id: 2,
      valuationReportId: 1,
      comparableId: 1,
      factorName: "Corner Road Frontage & Plot Depth Bonus",
      adjustmentPct: 2.5,
      adjustmentAmountLkr: 6_850_000,
      rationale: "Subject property benefits from dual 20ft road access.",
      createdByEmail: "valuer.senanayake@ivslpanel.lk",
      createdAt: nowIso,
    },
  ];

  const marketObservations: MarketObservationRecord[] = [
    {
      id: 1,
      district: "Colombo",
      locality: "Colombo 07",
      propertyType: "RESIDENTIAL",
      dataCategory: "ASKING_PRICE",
      periodMonth: "2026-09",
      medianPricePerSqftLkr: 46_200,
      medianPricePerPerchLkr: 10_650_000,
      sampleSize: 38,
      sourceId: 2,
      sourceName: "Affari Bridge Verified Listing Asking Feed",
      freshnessAt: nowIso,
    },
    {
      id: 2,
      district: "Colombo",
      locality: "Colombo 07",
      propertyType: "RESIDENTIAL",
      dataCategory: "COMPLETED_TRANSACTION",
      periodMonth: "2026-09",
      medianPricePerSqftLkr: 43_400,
      medianPricePerPerchLkr: 10_100_000,
      sampleSize: 14,
      sourceId: 1,
      sourceName: "District Land Registry Executed Deed Extracts",
      freshnessAt: nowIso,
    },
    {
      id: 3,
      district: "Colombo",
      locality: "Colombo 07",
      propertyType: "RESIDENTIAL",
      dataCategory: "ASKING_PRICE",
      periodMonth: "2026-10",
      medianPricePerSqftLkr: 46_850,
      medianPricePerPerchLkr: 10_800_000,
      sampleSize: 41,
      sourceId: 2,
      sourceName: "Affari Bridge Verified Listing Asking Feed",
      freshnessAt: nowIso,
    },
    {
      id: 4,
      district: "Colombo",
      locality: "Colombo 07",
      propertyType: "RESIDENTIAL",
      dataCategory: "COMPLETED_TRANSACTION",
      periodMonth: "2026-10",
      medianPricePerSqftLkr: 44_100,
      medianPricePerPerchLkr: 10_250_000,
      sampleSize: 16,
      sourceId: 1,
      sourceName: "District Land Registry Executed Deed Extracts",
      freshnessAt: nowIso,
    },
    {
      id: 5,
      district: "Colombo",
      locality: "Colombo 03 & Marine Drive",
      propertyType: "APARTMENT",
      dataCategory: "ASKING_PRICE",
      periodMonth: "2026-11",
      medianPricePerSqftLkr: 48_500,
      medianPricePerPerchLkr: 12_200_000,
      sampleSize: 64,
      sourceId: 2,
      sourceName: "Affari Bridge Verified Listing Asking Feed",
      freshnessAt: nowIso,
    },
    {
      id: 6,
      district: "Colombo",
      locality: "Colombo 03 & Marine Drive",
      propertyType: "APARTMENT",
      dataCategory: "COMPLETED_TRANSACTION",
      periodMonth: "2026-11",
      medianPricePerSqftLkr: 45_100,
      medianPricePerPerchLkr: 11_400_000,
      sampleSize: 22,
      sourceId: 1,
      sourceName: "District Land Registry Executed Deed Extracts",
      freshnessAt: nowIso,
    },
  ];

  const priceIndices: MarketPriceIndexRecord[] = [
    {
      id: 1,
      indexCode: "AB-CMB-ASK-RES",
      district: "Colombo",
      propertyType: "RESIDENTIAL",
      dataCategory: "ASKING_PRICE",
      periodQuarter: "2026-Q3",
      indexValue: 118.4,
      yoyChangePct: 7.2,
      qoqChangePct: 1.8,
      confidenceNote: "Asking index compiled from verified Affari listings; subject to negotiation spread.",
      publishedAt: nowIso,
    },
    {
      id: 2,
      indexCode: "AB-CMB-TXN-RES",
      district: "Colombo",
      propertyType: "RESIDENTIAL",
      dataCategory: "COMPLETED_TRANSACTION",
      periodQuarter: "2026-Q3",
      indexValue: 112.1,
      yoyChangePct: 5.4,
      qoqChangePct: 1.1,
      confidenceNote: "Transaction index derived from available registered deed transfers.",
      publishedAt: nowIso,
    },
  ];

  const rentalObservations: RentalMarketObservationRecord[] = [
    {
      id: 1,
      district: "Colombo",
      locality: "Colombo 03 & Marine Drive",
      propertyType: "APARTMENT",
      bedrooms: 3,
      periodMonth: "2026-11",
      medianMonthlyRentLkr: 485_000,
      rentPerSqftLkr: 245,
      estimatedGrossYieldPct: 5.8,
      averageVacancyRatePct: 6.5,
      sampleSize: 47,
      dataCategory: "COMPLETED_TRANSACTION",
      freshnessAt: nowIso,
    },
    {
      id: 2,
      district: "Colombo",
      locality: "Colombo 05 Havelock / Thimbirigasyaya",
      propertyType: "RESIDENTIAL",
      bedrooms: 4,
      periodMonth: "2026-11",
      medianMonthlyRentLkr: 560_000,
      rentPerSqftLkr: 175,
      estimatedGrossYieldPct: 4.9,
      averageVacancyRatePct: 7.2,
      sampleSize: 29,
      dataCategory: "ASKING_PRICE",
      freshnessAt: nowIso,
    },
    {
      id: 3,
      district: "Kandy",
      locality: "Kandy City & Peradeniya",
      propertyType: "COMMERCIAL",
      bedrooms: 0,
      periodMonth: "2026-11",
      medianMonthlyRentLkr: 720_000,
      rentPerSqftLkr: 180,
      estimatedGrossYieldPct: 6.9,
      averageVacancyRatePct: 8.5,
      sampleSize: 18,
      dataCategory: "ASKING_PRICE",
      freshnessAt: nowIso,
    },
  ];

  const baseScenarioInput: InvestmentScenarioInput = {
    scenarioName: "Colombo 03 Sea-View Apartment Yield Case",
    propertyId: "prop-02",
    propertyTitle: "Marine Drive Oceanfront Penthouse Sky Suite",
    purchasePriceLkr: 85_000_000,
    closingCostsLkr: 4_250_000,
    renovationCapexLkr: 2_500_000,
    monthlyRentLkr: 520_000,
    annualRentGrowthPct: 4.5,
    annualAppreciationPct: 5.0,
    holdingYears: 7,
    vacancyRatePct: 8.0,
    annualMaintenancePctOfValue: 0.9,
    annualPropertyTaxAndInsuranceLkr: 180_000,
    managementFeePctOfRent: 6.0,
    useFinancing: true,
    downPaymentPct: 35,
    annualInterestRatePct: 11.5,
    loanTermYears: 15,
    discountRatePct: 11.5,
  };

  const scenario1: InvestmentScenarioRecord = {
    id: 1,
    scenarioCode: "INV-2026-001",
    ownerUserId: 102,
    ownerEmail: "malik.investments@cassimholdings.com",
    ...baseScenarioInput,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const calc1Core = runInvestmentAnalysisCore(1, baseScenarioInput);
  const calc1: InvestmentCalculationResult = {
    id: 1,
    ...calc1Core,
    calculatedAt: nowIso,
  };

  return {
    nextIds: {
      request: 3,
      report: 2,
      comparable: 4,
      adjustment: 3,
      scenario: 2,
      calculation: 2,
      observation: 7,
      index: 3,
      rentalObs: 4,
      source: 5,
    },
    methods: DEFAULT_VALUATION_METHODS.map((m) => ({ ...m })),
    sources,
    requests,
    reports,
    comparables,
    adjustments,
    marketObservations,
    priceIndices,
    rentalObservations,
    scenarios: [scenario1],
    calculations: [calc1],
    adminConfig: { ...DEFAULT_VALUATION_ADMIN_CONFIG },
  };
}

let valState: ValuationMemoryState | null = null;
function getValState(): ValuationMemoryState {
  if (!valState) valState = seedValuationState();
  return valState;
}

export const ValuationInvestmentStore = {
  async getAdminConfig(): Promise<ValuationAdminConfig> {
    const s = getValState();
    try {
      const saved = await getCmsDoc<ValuationAdminConfig>(VALUATION_ADMIN_CONFIG_KEY, s.adminConfig);
      if (saved && typeof saved.defaultDiscountRatePct === "number") {
        s.adminConfig = saved;
      }
    } catch {
      // memory fallback
    }
    return s.adminConfig;
  },

  async updateAdminConfig(patch: Partial<ValuationAdminConfig>, actorEmail: string): Promise<ValuationAdminConfig> {
    const s = getValState();
    s.adminConfig = {
      ...s.adminConfig,
      ...patch,
      nonGuaranteeNotice: INVESTMENT_NON_GUARANTEE_DISCLAIMER,
      updatedAt: new Date().toISOString(),
      updatedBy: actorEmail,
    };
    await setCmsDoc(VALUATION_ADMIN_CONFIG_KEY, s.adminConfig as unknown as Record<string, unknown>).catch(() => null);
    return s.adminConfig;
  },

  listMethods(): ValuationMethodRecord[] {
    return [...getValState().methods];
  },

  updateMethodFee(methodKey: ValuationMethodKey, patch: Partial<ValuationMethodRecord>): ValuationMethodRecord {
    const s = getValState();
    const m = s.methods.find((item) => item.methodKey === methodKey);
    if (!m) throw new ValuationValidationError(`Valuation method "${methodKey}" not found.`, 404);
    Object.assign(m, patch, { methodKey: m.methodKey, id: m.id });
    return m;
  },

  listDataSources(): MarketDataSourceRecord[] {
    return [...getValState().sources];
  },

  listValuationRequests(filters?: { propertyId?: string; status?: string }): ValuationRequestRecord[] {
    let list = [...getValState().requests];
    if (filters?.propertyId) list = list.filter((r) => r.propertyId === filters.propertyId);
    if (filters?.status && filters.status !== "ALL") list = list.filter((r) => r.status === filters.status);
    return list.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  },

  createValuationRequest(input: {
    propertyId: string;
    propertyTitle: string;
    district: string;
    propertyType: ValuationRequestRecord["propertyType"];
    landExtentPerches: number;
    floorAreaSqft: number;
    purpose: ValuationRequestRecord["purpose"];
    methodKey: ValuationMethodKey;
    requestedByUserId?: number | null;
    requestedByEmail: string;
    requestedByName: string;
  }): ValuationRequestRecord {
    const s = getValState();
    const method = s.methods.find((m) => m.methodKey === input.methodKey);
    if (!method) throw new ValuationValidationError(`Unknown valuation method ${input.methodKey}`);
    const nowIso = new Date().toISOString();
    const id = s.nextIds.request++;
    const reqRec: ValuationRequestRecord = {
      id,
      requestCode: `VAL-${new Date().getFullYear()}-${String(id).padStart(3, "0")}`,
      propertyId: input.propertyId || `prop-${id}`,
      propertyTitle: input.propertyTitle,
      district: input.district || "Colombo",
      propertyType: input.propertyType || "RESIDENTIAL",
      landExtentPerches: Number(input.landExtentPerches || 0),
      floorAreaSqft: Number(input.floorAreaSqft || 0),
      requestedByUserId: input.requestedByUserId ?? null,
      requestedByEmail: input.requestedByEmail,
      requestedByName: input.requestedByName,
      purpose: input.purpose || "SALE_PRICING",
      methodKey: input.methodKey,
      assignedValuerEmail: method.requiresPhysicalInspection ? "valuer.senanayake@ivslpanel.lk" : "",
      assignedValuerName: method.requiresPhysicalInspection ? "K. Senanayake, FRICS / FIVSL" : "Automated Desktop Engine",
      valuerLicenseNo: method.requiresPhysicalInspection ? "IVSL-F-0942" : "",
      feeLkr: method.defaultFeeLkr,
      status: method.requiresPhysicalInspection ? "REQUESTED" : "DRAFT_REPORT",
      requestedAt: nowIso,
      updatedAt: nowIso,
    };
    s.requests.push(reqRec);
    return reqRec;
  },

  updateRequestStatus(requestId: number, status: ValuationRequestStatus): ValuationRequestRecord {
    const s = getValState();
    const req = s.requests.find((r) => r.id === requestId);
    if (!req) throw new ValuationValidationError(`Valuation request #${requestId} not found.`, 404);
    req.status = status;
    req.updatedAt = new Date().toISOString();
    return req;
  },

  issueValuationReport(input: {
    valuationRequestId: number;
    dataCategory: ValuationDataCategory;
    assessedMarketValueLkr: number;
    forcedSaleValueLkr?: number;
    confidenceLevel?: ValuationReportRecord["confidenceLevel"];
    assumptions: string[];
    confidenceLimitations: string;
    valuerName: string;
    valuerLicenseNo: string;
    isCertifiedByHumanValuer: boolean;
  }): ValuationReportRecord {
    const s = getValState();
    const req = s.requests.find((r) => r.id === input.valuationRequestId);
    if (!req) throw new ValuationValidationError(`Valuation request #${input.valuationRequestId} not found.`, 404);

    if (
      input.dataCategory === "CERTIFIED_VALUATION" &&
      (!input.isCertifiedByHumanValuer || !input.valuerLicenseNo.trim())
    ) {
      throw new ValuationValidationError(
        "CERTIFIED_VALUER_REQUIRED: Automated models cannot issue a CERTIFIED_VALUATION. An IVSL/RICS licensed valuer must inspect and sign.",
        400,
        "CERTIFIED_VALUER_REQUIRED"
      );
    }

    const nowIso = new Date().toISOString();
    const id = s.nextIds.report++;
    const assessed = Math.max(1, Number(input.assessedMarketValueLkr));
    const report: ValuationReportRecord = {
      id,
      reportCode: `VREP-${new Date().getFullYear()}-${String(id).padStart(3, "0")}`,
      valuationRequestId: req.id,
      propertyId: req.propertyId,
      propertyTitle: req.propertyTitle,
      dataCategory: input.dataCategory,
      methodKey: req.methodKey,
      assessedMarketValueLkr: assessed,
      forcedSaleValueLkr: input.forcedSaleValueLkr ?? Math.round(assessed * 0.85),
      pricePerSqftLkr: req.floorAreaSqft > 0 ? Math.round(assessed / req.floorAreaSqft) : 0,
      pricePerPerchLkr: req.landExtentPerches > 0 ? Math.round(assessed / req.landExtentPerches) : 0,
      confidenceLevel: input.confidenceLevel || (input.isCertifiedByHumanValuer ? "HIGH" : "INDICATIVE"),
      confidenceIntervalLowLkr: Math.round(assessed * 0.94),
      confidenceIntervalHighLkr: Math.round(assessed * 1.06),
      assumptions: input.assumptions.length > 0 ? input.assumptions : ["Standard open-market willing-buyer willing-seller premise."],
      confidenceLimitations: input.confidenceLimitations || "Market liquidity and unverified latent structural defects may affect realization.",
      dataFreshnessAt: nowIso,
      valuerName: input.valuerName || req.assignedValuerName,
      valuerLicenseNo: input.valuerLicenseNo || req.valuerLicenseNo,
      isCertifiedByHumanValuer: Boolean(input.isCertifiedByHumanValuer),
      disclaimer: INVESTMENT_NON_GUARANTEE_DISCLAIMER,
      issuedAt: nowIso,
    };
    s.reports.push(report);
    req.status = input.isCertifiedByHumanValuer ? "CERTIFIED" : "DRAFT_REPORT";
    req.updatedAt = nowIso;
    return report;
  },

  generateAutomatedEstimate(input: {
    propertyTitle: string;
    district: string;
    propertyType: "RESIDENTIAL" | "COMMERCIAL" | "LAND" | "APARTMENT";
    floorAreaSqft: number;
    landExtentPerches: number;
  }) {
    const s = getValState();
    const relevantObs = s.marketObservations.filter(
      (o) => o.district.toLowerCase() === (input.district || "Colombo").toLowerCase()
    );
    const txnObs = relevantObs.filter((o) => o.dataCategory === "COMPLETED_TRANSACTION");
    const askObs = relevantObs.filter((o) => o.dataCategory === "ASKING_PRICE");

    const baseSqftRate =
      txnObs.length > 0
        ? txnObs.reduce((sum, o) => sum + o.medianPricePerSqftLkr, 0) / txnObs.length
        : askObs.length > 0
        ? (askObs.reduce((sum, o) => sum + o.medianPricePerSqftLkr, 0) / askObs.length) * 0.93
        : 38_000;

    const basePerchRate =
      txnObs.length > 0
        ? txnObs.reduce((sum, o) => sum + o.medianPricePerPerchLkr, 0) / txnObs.length
        : 6_500_000;

    const sqftVal = Number(input.floorAreaSqft || 0) * baseSqftRate;
    const landVal = Number(input.landExtentPerches || 0) * basePerchRate;
    const estimatedMidLkr = Math.round(sqftVal > 0 ? sqftVal : Math.max(10_000_000, landVal));

    return {
      classification: "AUTOMATED_ESTIMATE" as const,
      isCertifiedValuation: false,
      propertyTitle: input.propertyTitle || "Subject Property",
      district: input.district || "Colombo",
      estimatedMarketValueLkr: estimatedMidLkr,
      confidenceIntervalLowLkr: Math.round(estimatedMidLkr * 0.88),
      confidenceIntervalHighLkr: Math.round(estimatedMidLkr * 1.12),
      pricePerSqftLkr: Math.round(baseSqftRate),
      pricePerPerchLkr: Math.round(basePerchRate),
      assumptions: [
        `Derived from ${txnObs.length} verified deed trend series and ${askObs.length} asking price benchmarks.`,
        "Assumes standard road access and clear marketable title.",
      ],
      confidenceLimitations:
        "Indicative automated estimate (+/- 12% band). Does NOT replace a physical inspection by a Chartered Valuer.",
      dataFreshnessAt: new Date().toISOString(),
      disclaimer: INVESTMENT_NON_GUARANTEE_DISCLAIMER,
    };
  },

  listReports() {
    const s = getValState();
    return s.reports.map((rep) => ({
      ...rep,
      comparables: s.comparables.filter((c) => c.valuationReportId === rep.id),
      adjustments: s.adjustments.filter((a) => a.valuationReportId === rep.id),
    }));
  },

  addComparableProperty(input: Omit<ComparablePropertyRecord, "id" | "pricePerSqftLkr" | "pricePerPerchLkr">) {
    const s = getValState();
    const id = s.nextIds.comparable++;
    const rec: ComparablePropertyRecord = {
      ...input,
      id,
      pricePerSqftLkr: input.floorAreaSqft > 0 ? Math.round(input.totalPriceLkr / input.floorAreaSqft) : 0,
      pricePerPerchLkr: input.landExtentPerches > 0 ? Math.round(input.totalPriceLkr / input.landExtentPerches) : 0,
    };
    s.comparables.push(rec);
    return rec;
  },

  addValuationAdjustment(input: {
    valuationReportId: number;
    comparableId?: number | null;
    factorName: string;
    adjustmentPct: number;
    adjustmentAmountLkr: number;
    rationale: string;
    createdByEmail: string;
  }): ValuationAdjustmentRecord {
    const s = getValState();
    const adj: ValuationAdjustmentRecord = {
      id: s.nextIds.adjustment++,
      valuationReportId: input.valuationReportId,
      comparableId: input.comparableId ?? null,
      factorName: input.factorName,
      adjustmentPct: Number(input.adjustmentPct),
      adjustmentAmountLkr: Number(input.adjustmentAmountLkr),
      rationale: input.rationale,
      createdByEmail: input.createdByEmail,
      createdAt: new Date().toISOString(),
    };
    s.adjustments.push(adj);
    return adj;
  },

  getMarketIntelligence(filters?: { district?: string; propertyType?: string }) {
    const s = getValState();
    const matchDistrict = (d: string) =>
      !filters?.district || filters.district === "ALL" || d.toLowerCase() === filters.district.toLowerCase();
    const matchType = (t: string) =>
      !filters?.propertyType || filters.propertyType === "ALL" || t.toLowerCase() === filters.propertyType.toLowerCase();

    return {
      askingPriceTrends: s.marketObservations.filter(
        (o) => o.dataCategory === "ASKING_PRICE" && matchDistrict(o.district) && matchType(o.propertyType)
      ),
      verifiedTransactionTrends: s.marketObservations.filter(
        (o) => o.dataCategory === "COMPLETED_TRANSACTION" && matchDistrict(o.district) && matchType(o.propertyType)
      ),
      priceIndices: s.priceIndices.filter((i) => matchDistrict(i.district) && matchType(i.propertyType)),
      rentalComparisons: s.rentalObservations.filter((r) => matchDistrict(r.district) && matchType(r.propertyType)),
      comparables: s.comparables.filter((c) => matchDistrict(c.district)),
      dataSources: s.sources,
      dataFreshnessAt: new Date().toISOString(),
      disclaimer: INVESTMENT_NON_GUARANTEE_DISCLAIMER,
    };
  },

  listInvestmentScenarios() {
    const s = getValState();
    return s.scenarios.map((sc) => ({
      scenario: sc,
      calculation: s.calculations.find((c) => c.scenarioId === sc.id) || null,
    }));
  },

  createAndAnalyzeInvestmentScenario(
    input: InvestmentScenarioInput,
    owner: { userId: number | null; email: string }
  ): { scenario: InvestmentScenarioRecord; calculation: InvestmentCalculationResult } {
    const s = getValState();
    if (!Number.isFinite(input.purchasePriceLkr) || input.purchasePriceLkr <= 0) {
      throw new ValuationValidationError("purchasePriceLkr must be positive.");
    }
    const nowIso = new Date().toISOString();
    const id = s.nextIds.scenario++;
    const scenario: InvestmentScenarioRecord = {
      ...input,
      id,
      scenarioCode: `INV-${new Date().getFullYear()}-${String(id).padStart(3, "0")}`,
      ownerUserId: owner.userId,
      ownerEmail: owner.email,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    s.scenarios.push(scenario);

    const core = runInvestmentAnalysisCore(scenario.id, input);
    const calc: InvestmentCalculationResult = {
      id: s.nextIds.calculation++,
      ...core,
      calculatedAt: nowIso,
    };
    s.calculations.push(calc);
    return { scenario, calculation: calc };
  },
};
