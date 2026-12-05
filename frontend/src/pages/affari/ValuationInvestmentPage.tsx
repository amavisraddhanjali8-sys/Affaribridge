import React, { useCallback, useEffect, useState } from "react";
import { App as AntdApp, Empty, Modal, Skeleton } from "antd";
import {
  FiActivity,
  FiAlertTriangle,
  FiBarChart2,
  FiCheckCircle,
  FiCompass,
  FiDatabase,
  FiFileText,
  FiPlus,
  FiSliders,
  FiTrendingUp,
} from "react-icons/fi";
import AxiosConfig from "../../Context/AxiosConfig";
import { useAuth } from "../../Context/AuthContext";
import {
  INVESTMENT_NON_GUARANTEE_DISCLAIMER,
  type ComparablePropertyRecord,
  type InvestmentCalculationResult,
  type InvestmentScenarioInput,
  type InvestmentScenarioRecord,
  type MarketDataSourceRecord,
  type MarketObservationRecord,
  type MarketPriceIndexRecord,
  type RentalMarketObservationRecord,
  type ValuationAdjustmentRecord,
  type ValuationMethodKey,
  type ValuationMethodRecord,
  type ValuationReportRecord,
  type ValuationRequestRecord,
} from "../../../../shared/valuationInvestmentDomain";

type ValTab = "intelligence" | "valuations" | "investment";

interface AutomatedEstimateOutput {
  classification: "AUTOMATED_ESTIMATE";
  isCertifiedValuation: boolean;
  propertyTitle: string;
  district: string;
  estimatedMarketValueLkr: number;
  confidenceIntervalLowLkr: number;
  confidenceIntervalHighLkr: number;
  pricePerSqftLkr: number;
  pricePerPerchLkr: number;
  assumptions: string[];
  confidenceLimitations: string;
  dataFreshnessAt: string;
  disclaimer: string;
}

interface ValuationReportBundle extends ValuationReportRecord {
  comparables: ComparablePropertyRecord[];
  adjustments: ValuationAdjustmentRecord[];
}

function formatLkr(amount: number) {
  return `LKR ${new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(Math.round(amount || 0))}`;
}

export default function ValuationInvestmentPage() {
  const { message } = AntdApp.useApp();
  const { user } = useAuth();

  const [tab, setTab] = useState<ValTab>("intelligence");
  const [loading, setLoading] = useState(true);
  const [districtFilter, setDistrictFilter] = useState("ALL");

  // Market Intelligence state
  const [askingTrends, setAskingTrends] = useState<MarketObservationRecord[]>([]);
  const [verifiedTrends, setVerifiedTrends] = useState<MarketObservationRecord[]>([]);
  const [priceIndices, setPriceIndices] = useState<MarketPriceIndexRecord[]>([]);
  const [rentalComps, setRentalComps] = useState<RentalMarketObservationRecord[]>([]);
  const [dataSources, setDataSources] = useState<MarketDataSourceRecord[]>([]);

  // Valuation state
  const [methods, setMethods] = useState<ValuationMethodRecord[]>([]);
  const [requests, setRequests] = useState<ValuationRequestRecord[]>([]);
  const [reports, setReports] = useState<ValuationReportBundle[]>([]);
  const [reqModalOpen, setReqModalOpen] = useState(false);
  const [newReqForm, setNewReqForm] = useState({
    propertyId: "prop-01",
    propertyTitle: "Colombo 05 Townhouse Residence",
    district: "Colombo",
    propertyType: "RESIDENTIAL" as ValuationRequestRecord["propertyType"],
    landExtentPerches: 14,
    floorAreaSqft: 3200,
    purpose: "SALE_PRICING" as ValuationRequestRecord["purpose"],
    methodKey: "COMPARABLE_SALES" as ValuationMethodKey,
  });

  // Automated estimator state
  const [avmInput, setAvmInput] = useState({
    propertyTitle: "Colombo 07 Urban Residence",
    district: "Colombo",
    propertyType: "RESIDENTIAL" as "RESIDENTIAL" | "COMMERCIAL" | "LAND" | "APARTMENT",
    floorAreaSqft: 3400,
    landExtentPerches: 16,
  });
  const [avmResult, setAvmResult] = useState<AutomatedEstimateOutput | null>(null);

  // Investment Analyzer state
  const [scenarios, setScenarios] = useState<
    Array<{ scenario: InvestmentScenarioRecord; calculation: InvestmentCalculationResult | null }>
  >([]);
  const [invInput, setInvInput] = useState<InvestmentScenarioInput>({
    scenarioName: "Colombo 03 Apartment Yield & IRR Projection",
    propertyId: "prop-02",
    propertyTitle: "Marine Drive 3-Bedroom Residence",
    purchasePriceLkr: 78_000_000,
    closingCostsLkr: 3_500_000,
    renovationCapexLkr: 2_000_000,
    monthlyRentLkr: 480_000,
    annualRentGrowthPct: 4.5,
    annualAppreciationPct: 5.0,
    holdingYears: 7,
    vacancyRatePct: 8.0,
    annualMaintenancePctOfValue: 0.9,
    annualPropertyTaxAndInsuranceLkr: 165_000,
    managementFeePctOfRent: 6.0,
    useFinancing: true,
    downPaymentPct: 35,
    annualInterestRatePct: 11.25,
    loanTermYears: 15,
    discountRatePct: 11.5,
  });
  const [activeCalc, setActiveCalc] = useState<InvestmentCalculationResult | null>(null);
  const [analyzing, setAnalyzing] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [intelRes, methRes, reqRes, repRes, invRes] = await Promise.all([
        AxiosConfig.get<{
          askingPriceTrends: MarketObservationRecord[];
          verifiedTransactionTrends: MarketObservationRecord[];
          priceIndices: MarketPriceIndexRecord[];
          rentalComparisons: RentalMarketObservationRecord[];
          dataSources: MarketDataSourceRecord[];
        }>(`/v1/market-intelligence?district=${encodeURIComponent(districtFilter)}`),
        AxiosConfig.get<{ methods: ValuationMethodRecord[] }>("/v1/valuations/methods"),
        AxiosConfig.get<{ requests: ValuationRequestRecord[] }>("/v1/valuations/requests"),
        AxiosConfig.get<{ reports: ValuationReportBundle[] }>("/v1/valuations/reports"),
        AxiosConfig.get<{
          scenarios: Array<{ scenario: InvestmentScenarioRecord; calculation: InvestmentCalculationResult | null }>;
        }>("/v1/investment/scenarios"),
      ]);

      setAskingTrends(intelRes.data.askingPriceTrends || []);
      setVerifiedTrends(intelRes.data.verifiedTransactionTrends || []);
      setPriceIndices(intelRes.data.priceIndices || []);
      setRentalComps(intelRes.data.rentalComparisons || []);
      setDataSources(intelRes.data.dataSources || []);
      setMethods(methRes.data.methods || []);
      setRequests(reqRes.data.requests || []);
      setReports(repRes.data.reports || []);
      const scList = invRes.data.scenarios || [];
      setScenarios(scList);
      if (scList.length > 0 && scList[0].calculation && !activeCalc) {
        setActiveCalc(scList[0].calculation);
      }
    } catch {
      message.error("Unable to load market intelligence & valuation data.");
    } finally {
      setLoading(false);
    }
  }, [districtFilter, message, activeCalc]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleRunAvm = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await AxiosConfig.post<{ estimate: AutomatedEstimateOutput }>(
        "/v1/valuations/automated-estimate",
        avmInput
      );
      setAvmResult(res.data.estimate);
      message.success("Indicative automated estimate generated (not a certified valuation).");
    } catch {
      message.error("Unable to compute automated estimate.");
    }
  };

  const handleCreateValuationRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      message.warning("Please sign in to submit a professional valuation request.");
      return;
    }
    try {
      await AxiosConfig.post("/v1/valuations/requests", newReqForm);
      message.success("Valuation request assigned to valuer queue.");
      setReqModalOpen(false);
      await loadAll();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      message.error(msg || "Unable to submit valuation request.");
    }
  };

  const handleAnalyzeInvestment = async (e: React.FormEvent) => {
    e.preventDefault();
    setAnalyzing(true);
    try {
      const res = await AxiosConfig.post<{
        scenario: InvestmentScenarioRecord;
        calculation: InvestmentCalculationResult;
      }>("/v1/investment/analyze", invInput);
      setActiveCalc(res.data.calculation);
      message.success("Investment cash flow, NPV, IRR & sensitivity scenario calculated.");
      await loadAll();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      message.error(msg || "Failed to run investment scenario.");
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F7FA] text-[#0F1E3D]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-24 pb-16 space-y-6">
        {/* Page Header */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#0D9488]">
              <FiBarChart2 />
              <span>Valuation, Market Intelligence &amp; Investment Desk</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F1E3D] m-0">
              Property Valuation, Price Indices &amp; Yield Analytics
            </h1>
            <p className="text-sm text-slate-600 m-0 max-w-3xl">
              Compare asking trends against verified Land Registry deed transfers, commission IVSL Chartered Valuations,
              or model multi-year cash flow, NPV, IRR, vacancy &amp; maintenance scenarios.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setTab("valuations");
                setReqModalOpen(true);
              }}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold border-0 cursor-pointer transition-colors"
            >
              <FiPlus />
              <span>Request Certified Valuation</span>
            </button>
          </div>
        </div>

        {/* Mandatory Non-Guarantee Regulatory Disclaimer */}
        <div className="bg-amber-50/90 border border-amber-200 rounded-xl px-4 py-3 flex items-start gap-3 text-xs text-amber-900">
          <FiAlertTriangle className="text-amber-600 text-base shrink-0 mt-0.5" />
          <div>
            <strong className="font-semibold">Market &amp; Investment Disclaimer: </strong>
            {INVESTMENT_NON_GUARANTEE_DISCLAIMER} Asking prices, verified transaction deeds, automated statistical
            estimates, and certified IVSL appraisals are explicitly separated across every dataset.
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div className="flex flex-wrap gap-2">
            {(
              [
                { key: "intelligence", label: "Market Intelligence & Data Provenance", icon: <FiDatabase /> },
                { key: "valuations", label: "Valuations, Comparables & AVM Estimator", icon: <FiFileText /> },
                { key: "investment", label: "Cash Flow, NPV, IRR & Sensitivity Lab", icon: <FiTrendingUp /> },
              ] as const
            ).map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key)}
                className={`inline-flex items-center gap-2 h-10 px-4 rounded-xl text-xs font-semibold cursor-pointer transition-colors border ${
                  tab === item.key
                    ? "bg-[#0F1E3D] text-white border-[#0F1E3D]"
                    : "bg-white text-slate-700 border-slate-200 hover:border-[#1D4ED8]"
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="intel-district" className="text-xs font-medium text-slate-600">
              District:
            </label>
            <select
              id="intel-district"
              value={districtFilter}
              onChange={(e) => setDistrictFilter(e.target.value)}
              className="h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-800"
            >
              <option value="ALL">All Districts</option>
              <option value="Colombo">Colombo</option>
              <option value="Kandy">Kandy</option>
              <option value="Gampaha">Gampaha</option>
              <option value="Galle">Galle</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-6">
            <Skeleton active paragraph={{ rows: 6 }} />
          </div>
        ) : (
          <>
            {/* TAB 1: MARKET INTELLIGENCE */}
            {tab === "intelligence" && (
              <div className="space-y-6">
                {/* Summary Index Strip */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {priceIndices.map((idx) => (
                    <div
                      key={idx.id}
                      className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between gap-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                            {idx.dataCategory === "COMPLETED_TRANSACTION"
                              ? "Verified Executed Deed Index"
                              : "Active Vendor Asking Price Index"}
                          </div>
                          <h3 className="text-base font-bold text-[#0F1E3D] mt-0.5 mb-0">
                            {idx.district} {idx.propertyType} ({idx.periodQuarter})
                          </h3>
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded-md text-[11px] font-semibold ${
                            idx.dataCategory === "COMPLETED_TRANSACTION"
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : "bg-blue-50 text-blue-700 border border-blue-200"
                          }`}
                        >
                          {idx.dataCategory}
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-3 border-t border-slate-100 pt-3">
                        <div>
                          <div className="text-[11px] text-slate-500">Index Level</div>
                          <div className="text-lg font-bold tabular-nums text-[#0F1E3D]">{idx.indexValue}</div>
                        </div>
                        <div>
                          <div className="text-[11px] text-slate-500">YoY Change</div>
                          <div className="text-lg font-bold tabular-nums text-[#0D9488]">
                            +{idx.yoyChangePct}%
                          </div>
                        </div>
                        <div>
                          <div className="text-[11px] text-slate-500">QoQ Change</div>
                          <div className="text-lg font-bold tabular-nums text-slate-700">+{idx.qoqChangePct}%</div>
                        </div>
                      </div>
                      <p className="text-xs text-slate-500 m-0">{idx.confidenceNote}</p>
                    </div>
                  ))}
                </div>

                {/* Asking vs Verified Deed Trends Table */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="text-base font-bold text-[#0F1E3D] m-0">
                        Verified Completed Transaction Benchmarks
                      </h2>
                      <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                        COMPLETED_TRANSACTION
                      </span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="border-b border-slate-200 text-slate-500">
                            <th className="py-2 pr-2 font-semibold">Locality / Month</th>
                            <th className="py-2 pr-2 font-semibold text-right">Per Sq.Ft</th>
                            <th className="py-2 pr-2 font-semibold text-right">Per Perch</th>
                            <th className="py-2 font-semibold text-right">Deeds</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {verifiedTrends.map((row) => (
                            <tr key={row.id}>
                              <td className="py-2.5 pr-2">
                                <div className="font-semibold text-slate-900">{row.locality}</div>
                                <div className="text-[11px] text-slate-500">
                                  {row.propertyType} · {row.periodMonth}
                                </div>
                              </td>
                              <td className="py-2.5 pr-2 text-right font-semibold tabular-nums">
                                {formatLkr(row.medianPricePerSqftLkr)}
                              </td>
                              <td className="py-2.5 pr-2 text-right font-semibold tabular-nums">
                                {formatLkr(row.medianPricePerPerchLkr)}
                              </td>
                              <td className="py-2.5 text-right tabular-nums text-slate-600">{row.sampleSize}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="text-base font-bold text-[#0F1E3D] m-0">
                        Historical Listing Asking-Price Trends
                      </h2>
                      <span className="text-[11px] font-semibold text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded">
                        ASKING_PRICE
                      </span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="border-b border-slate-200 text-slate-500">
                            <th className="py-2 pr-2 font-semibold">Locality / Month</th>
                            <th className="py-2 pr-2 font-semibold text-right">Per Sq.Ft</th>
                            <th className="py-2 pr-2 font-semibold text-right">Per Perch</th>
                            <th className="py-2 font-semibold text-right">Listings</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {askingTrends.map((row) => (
                            <tr key={row.id}>
                              <td className="py-2.5 pr-2">
                                <div className="font-semibold text-slate-900">{row.locality}</div>
                                <div className="text-[11px] text-slate-500">
                                  {row.propertyType} · {row.periodMonth}
                                </div>
                              </td>
                              <td className="py-2.5 pr-2 text-right font-semibold tabular-nums">
                                {formatLkr(row.medianPricePerSqftLkr)}
                              </td>
                              <td className="py-2.5 pr-2 text-right font-semibold tabular-nums">
                                {formatLkr(row.medianPricePerPerchLkr)}
                              </td>
                              <td className="py-2.5 text-right tabular-nums text-slate-600">{row.sampleSize}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>

                {/* Rental Market Comparisons & Estimated Gross Yields */}
                <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
                  <h2 className="text-base font-bold text-[#0F1E3D] m-0">
                    Rental Market Comparisons &amp; Estimated Yields
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {rentalComps.map((rc) => (
                      <div key={rc.id} className="border border-slate-200 rounded-xl p-4 space-y-2 bg-slate-50/50">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#0F1E3D]">{rc.locality}</span>
                          <span className="text-[11px] font-semibold text-slate-600">{rc.dataCategory}</span>
                        </div>
                        <div className="text-lg font-bold tabular-nums text-[#1D4ED8]">
                          {formatLkr(rc.medianMonthlyRentLkr)} / mo
                        </div>
                        <div className="grid grid-cols-3 gap-2 text-[11px] text-slate-600 border-t border-slate-200 pt-2">
                          <div>
                            <div className="text-slate-400">Est. Yield</div>
                            <div className="font-semibold tabular-nums text-[#0D9488]">
                              {rc.estimatedGrossYieldPct}%
                            </div>
                          </div>
                          <div>
                            <div className="text-slate-400">Vacancy Avg</div>
                            <div className="font-semibold tabular-nums">{rc.averageVacancyRatePct}%</div>
                          </div>
                          <div>
                            <div className="text-slate-400">Rent / SqFt</div>
                            <div className="font-semibold tabular-nums">LKR {rc.rentPerSqftLkr}</div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Data Sources & Freshness Provenance */}
                <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
                  <h2 className="text-base font-bold text-[#0F1E3D] m-0">
                    Market Data Sources, Reliability &amp; Freshness SLA
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {dataSources.map((src) => (
                      <div key={src.id} className="border border-slate-200 rounded-xl p-4 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-slate-900">{src.name}</span>
                          <span className="text-[11px] font-semibold text-slate-600">{src.dataCategory}</span>
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Reliability: <strong>{src.reliabilityGrade}</strong> · Freshness SLA:{" "}
                          <span className="tabular-nums">{src.freshnessSlaHours}h</span> · Refreshed:{" "}
                          {src.lastRefreshedAt.slice(0, 10)}
                        </div>
                        <p className="text-xs text-slate-600 m-0">{src.limitationsNote}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: VALUATIONS, COMPARABLES & AVM */}
            {tab === "valuations" && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  {/* Left: Instant Automated Estimate (Clearly non-certified) */}
                  <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[11px] font-semibold uppercase tracking-wide text-[#0D9488]">
                          Indicative Statistical Tool
                        </span>
                        <h2 className="text-base font-bold text-[#0F1E3D] m-0">
                          Automated Market Estimate (Non-Certified)
                        </h2>
                      </div>
                      <FiCompass className="text-[#1D4ED8] text-xl shrink-0" />
                    </div>

                    <form onSubmit={handleRunAvm} className="space-y-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">Property Label</label>
                        <input
                          type="text"
                          value={avmInput.propertyTitle}
                          onChange={(e) => setAvmInput({ ...avmInput, propertyTitle: e.target.value })}
                          className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs"
                          required
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1">District</label>
                          <select
                            value={avmInput.district}
                            onChange={(e) => setAvmInput({ ...avmInput, district: e.target.value })}
                            className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs bg-white"
                          >
                            <option value="Colombo">Colombo</option>
                            <option value="Gampaha">Gampaha</option>
                            <option value="Kandy">Kandy</option>
                            <option value="Galle">Galle</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1">Property Type</label>
                          <select
                            value={avmInput.propertyType}
                            onChange={(e) =>
                              setAvmInput({
                                ...avmInput,
                                propertyType: e.target.value as typeof avmInput.propertyType,
                              })
                            }
                            className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs bg-white"
                          >
                            <option value="RESIDENTIAL">Residential House</option>
                            <option value="APARTMENT">Apartment</option>
                            <option value="COMMERCIAL">Commercial</option>
                            <option value="LAND">Bare Land</option>
                          </select>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1">Floor Area (Sq.Ft)</label>
                          <input
                            type="number"
                            value={avmInput.floorAreaSqft}
                            onChange={(e) => setAvmInput({ ...avmInput, floorAreaSqft: Number(e.target.value) })}
                            className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1">Land (Perches)</label>
                          <input
                            type="number"
                            value={avmInput.landExtentPerches}
                            onChange={(e) =>
                              setAvmInput({ ...avmInput, landExtentPerches: Number(e.target.value) })
                            }
                            className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs tabular-nums"
                          />
                        </div>
                      </div>
                      <button
                        type="submit"
                        className="w-full h-10 rounded-xl bg-[#0F1E3D] hover:bg-[#1D4ED8] text-white text-xs font-semibold border-0 cursor-pointer transition-colors"
                      >
                        Compute Indicative Estimate
                      </button>
                    </form>

                    {avmResult && (
                      <div className="border border-blue-200 bg-blue-50/50 rounded-xl p-4 space-y-2">
                        <div className="flex items-center justify-between text-[11px] font-semibold text-blue-800">
                          <span>{avmResult.classification}</span>
                          <span>Not Certified by Valuer</span>
                        </div>
                        <div className="text-xl font-bold tabular-nums text-[#0F1E3D]">
                          {formatLkr(avmResult.estimatedMarketValueLkr)}
                        </div>
                        <div className="text-xs text-slate-600 tabular-nums">
                          Confidence Band: {formatLkr(avmResult.confidenceIntervalLowLkr)} –{" "}
                          {formatLkr(avmResult.confidenceIntervalHighLkr)}
                        </div>
                        <div className="text-xs text-slate-600 tabular-nums">
                          Implied: {formatLkr(avmResult.pricePerSqftLkr)} / sq.ft ·{" "}
                          {formatLkr(avmResult.pricePerPerchLkr)} / perch
                        </div>
                        <p className="text-[11px] text-amber-800 m-0 pt-1 border-t border-blue-200/60">
                          {avmResult.confidenceLimitations}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Right: Certified Reports & Valuation Requests */}
                  <div className="lg:col-span-7 space-y-4">
                    <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
                      <div className="flex items-center justify-between">
                        <h2 className="text-base font-bold text-[#0F1E3D] m-0">
                          Certified Appraisal Reports &amp; Comparable Adjustments
                        </h2>
                        <span className="text-xs text-slate-500">{reports.length} issued</span>
                      </div>
                      {reports.length === 0 ? (
                        <Empty description="No valuation reports issued yet." />
                      ) : (
                        <div className="space-y-4">
                          {reports.map((rep) => (
                            <div key={rep.id} className="border border-slate-200 rounded-xl p-4 space-y-3">
                              <div className="flex flex-wrap items-start justify-between gap-2">
                                <div>
                                  <div className="text-xs font-semibold text-emerald-700 flex items-center gap-1.5">
                                    <FiCheckCircle />
                                    <span>
                                      {rep.reportCode} · {rep.dataCategory} ({rep.valuerLicenseNo})
                                    </span>
                                  </div>
                                  <h3 className="text-sm font-bold text-[#0F1E3D] mt-0.5 mb-0">
                                    {rep.propertyTitle}
                                  </h3>
                                  <div className="text-[11px] text-slate-500">
                                    Assessed by {rep.valuerName} · Freshness: {rep.dataFreshnessAt.slice(0, 10)}
                                  </div>
                                </div>
                                <div className="text-right">
                                  <div className="text-lg font-bold tabular-nums text-[#0F1E3D]">
                                    {formatLkr(rep.assessedMarketValueLkr)}
                                  </div>
                                  <div className="text-[11px] text-slate-500 tabular-nums">
                                    Forced Sale Value: {formatLkr(rep.forcedSaleValueLkr)}
                                  </div>
                                </div>
                              </div>

                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-slate-50 rounded-lg p-3 text-xs">
                                <div>
                                  <div className="text-slate-500 text-[11px]">Per Sq.Ft</div>
                                  <div className="font-semibold tabular-nums">{formatLkr(rep.pricePerSqftLkr)}</div>
                                </div>
                                <div>
                                  <div className="text-slate-500 text-[11px]">Per Perch</div>
                                  <div className="font-semibold tabular-nums">{formatLkr(rep.pricePerPerchLkr)}</div>
                                </div>
                                <div>
                                  <div className="text-slate-500 text-[11px]">Confidence Range</div>
                                  <div className="font-semibold tabular-nums">
                                    {formatLkr(rep.confidenceIntervalLowLkr)} – {formatLkr(rep.confidenceIntervalHighLkr)}
                                  </div>
                                </div>
                                <div>
                                  <div className="text-slate-500 text-[11px]">Human Certified</div>
                                  <div className="font-semibold text-emerald-700">
                                    {rep.isCertifiedByHumanValuer ? "Yes (IVSL)" : "Indicative"}
                                  </div>
                                </div>
                              </div>

                              {/* Comparables */}
                              {rep.comparables.length > 0 && (
                                <div className="space-y-1.5">
                                  <div className="text-xs font-semibold text-slate-700">
                                    Comparable Property Evidence ({rep.comparables.length})
                                  </div>
                                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                                    {rep.comparables.map((c) => (
                                      <div
                                        key={c.id}
                                        className="px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                                      >
                                        <div>
                                          <span className="font-semibold text-slate-800">{c.propertyTitle}</span>
                                          <span className="ml-2 text-[11px] font-medium text-slate-500">
                                            [{c.dataCategory}] · {c.distanceKm}km away · {c.similarityScore}% match
                                          </span>
                                        </div>
                                        <div className="font-semibold tabular-nums text-slate-900">
                                          {formatLkr(c.totalPriceLkr)} ({formatLkr(c.pricePerSqftLkr)}/sqft)
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}

                              {/* Adjustments */}
                              {rep.adjustments.length > 0 && (
                                <div className="text-xs text-slate-600 bg-slate-50 rounded-lg p-2.5 space-y-1">
                                  <div className="font-semibold text-slate-700">Valuation Adjustments Applied:</div>
                                  {rep.adjustments.map((adj) => (
                                    <div key={adj.id} className="flex items-center justify-between gap-2">
                                      <span>
                                        {adj.factorName} — <em className="not-italic text-slate-500">{adj.rationale}</em>
                                      </span>
                                      <span className="font-semibold tabular-nums">
                                        {adj.adjustmentPct > 0 ? "+" : ""}
                                        {adj.adjustmentPct}% ({formatLkr(adj.adjustmentAmountLkr)})
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              )}

                              <div className="text-[11px] text-slate-500">
                                <strong>Assumptions &amp; Limitations:</strong> {rep.assumptions.join(" ")}{" "}
                                {rep.confidenceLimitations}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Valuation Requests Table */}
                    <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
                      <h2 className="text-base font-bold text-[#0F1E3D] m-0">
                        Active Valuation Requests ({requests.length})
                      </h2>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead>
                            <tr className="border-b border-slate-200 text-slate-500">
                              <th className="py-2 pr-3">Code / Property</th>
                              <th className="py-2 pr-3">Method</th>
                              <th className="py-2 pr-3">Assigned Valuer</th>
                              <th className="py-2 pr-3 text-right">Fee</th>
                              <th className="py-2 text-right">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {requests.map((req) => (
                              <tr key={req.id}>
                                <td className="py-2.5 pr-3">
                                  <div className="font-semibold text-slate-900">{req.propertyTitle}</div>
                                  <div className="text-[11px] text-slate-500">
                                    {req.requestCode} · {req.district} · {req.floorAreaSqft} sqft / {req.landExtentPerches}{" "}
                                    perches
                                  </div>
                                </td>
                                <td className="py-2.5 pr-3 text-slate-700">{req.methodKey}</td>
                                <td className="py-2.5 pr-3 text-slate-700">{req.assignedValuerName}</td>
                                <td className="py-2.5 pr-3 text-right font-semibold tabular-nums">
                                  {formatLkr(req.feeLkr)}
                                </td>
                                <td className="py-2.5 text-right font-semibold text-[#1D4ED8]">{req.status}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: INVESTMENT CASH FLOW, NPV, IRR & SENSITIVITY */}
            {tab === "investment" && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Left Input Panel */}
                <form
                  onSubmit={handleAnalyzeInvestment}
                  className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-5 space-y-3 h-fit"
                >
                  <div className="flex items-center gap-2 text-sm font-bold text-[#0F1E3D]">
                    <FiSliders className="text-[#1D4ED8]" />
                    <span>Investment Scenario Assumptions</span>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Scenario Name</label>
                    <input
                      type="text"
                      value={invInput.scenarioName}
                      onChange={(e) => setInvInput({ ...invInput, scenarioName: e.target.value })}
                      className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs"
                      required
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        Purchase Price (LKR)
                      </label>
                      <input
                        type="number"
                        value={invInput.purchasePriceLkr}
                        onChange={(e) => setInvInput({ ...invInput, purchasePriceLkr: Number(e.target.value) })}
                        className="w-full h-9 px-2.5 rounded-lg border border-slate-200 text-xs tabular-nums"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        Monthly Rent (LKR)
                      </label>
                      <input
                        type="number"
                        value={invInput.monthlyRentLkr}
                        onChange={(e) => setInvInput({ ...invInput, monthlyRentLkr: Number(e.target.value) })}
                        className="w-full h-9 px-2.5 rounded-lg border border-slate-200 text-xs tabular-nums"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        Holding Years
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={30}
                        value={invInput.holdingYears}
                        onChange={(e) => setInvInput({ ...invInput, holdingYears: Number(e.target.value) })}
                        className="w-full h-9 px-2.5 rounded-lg border border-slate-200 text-xs tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        Vacancy Rate (%)
                      </label>
                      <input
                        type="number"
                        step="0.5"
                        value={invInput.vacancyRatePct}
                        onChange={(e) => setInvInput({ ...invInput, vacancyRatePct: Number(e.target.value) })}
                        className="w-full h-9 px-2.5 rounded-lg border border-slate-200 text-xs tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        Annual Maintenance (% Val)
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        value={invInput.annualMaintenancePctOfValue}
                        onChange={(e) =>
                          setInvInput({ ...invInput, annualMaintenancePctOfValue: Number(e.target.value) })
                        }
                        className="w-full h-9 px-2.5 rounded-lg border border-slate-200 text-xs tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        Discount Rate (NPV %)
                      </label>
                      <input
                        type="number"
                        step="0.25"
                        value={invInput.discountRatePct}
                        onChange={(e) => setInvInput({ ...invInput, discountRatePct: Number(e.target.value) })}
                        className="w-full h-9 px-2.5 rounded-lg border border-slate-200 text-xs tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        Rent Escalation (% / yr)
                      </label>
                      <input
                        type="number"
                        step="0.25"
                        value={invInput.annualRentGrowthPct}
                        onChange={(e) => setInvInput({ ...invInput, annualRentGrowthPct: Number(e.target.value) })}
                        className="w-full h-9 px-2.5 rounded-lg border border-slate-200 text-xs tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        Assumed Growth (% / yr)
                      </label>
                      <input
                        type="number"
                        step="0.25"
                        value={invInput.annualAppreciationPct}
                        onChange={(e) =>
                          setInvInput({ ...invInput, annualAppreciationPct: Number(e.target.value) })
                        }
                        className="w-full h-9 px-2.5 rounded-lg border border-slate-200 text-xs tabular-nums"
                      />
                    </div>
                  </div>

                  <div className="border-t border-slate-200 pt-3 space-y-2.5">
                    <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={invInput.useFinancing}
                        onChange={(e) => setInvInput({ ...invInput, useFinancing: e.target.checked })}
                      />
                      <span>Include Mortgage Financing Scenario</span>
                    </label>
                    {invInput.useFinancing && (
                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className="block text-[11px] text-slate-600 mb-1">Down %</label>
                          <input
                            type="number"
                            value={invInput.downPaymentPct}
                            onChange={(e) => setInvInput({ ...invInput, downPaymentPct: Number(e.target.value) })}
                            className="w-full h-8 px-2 rounded border border-slate-200 text-xs tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-slate-600 mb-1">Rate %</label>
                          <input
                            type="number"
                            step="0.25"
                            value={invInput.annualInterestRatePct}
                            onChange={(e) =>
                              setInvInput({ ...invInput, annualInterestRatePct: Number(e.target.value) })
                            }
                            className="w-full h-8 px-2 rounded border border-slate-200 text-xs tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-slate-600 mb-1">Tenure (Yrs)</label>
                          <input
                            type="number"
                            value={invInput.loanTermYears}
                            onChange={(e) => setInvInput({ ...invInput, loanTermYears: Number(e.target.value) })}
                            className="w-full h-8 px-2 rounded border border-slate-200 text-xs tabular-nums"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={analyzing}
                    className="w-full h-10 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold border-0 cursor-pointer transition-colors disabled:opacity-60"
                  >
                    {analyzing ? "Computing Projections..." : "Run Cash Flow, NPV & IRR Analysis"}
                  </button>

                  {scenarios.length > 0 && (
                    <div className="pt-2 border-t border-slate-200 space-y-1.5">
                      <div className="text-[11px] font-semibold text-slate-500">Saved Scenarios ({scenarios.length})</div>
                      {scenarios.slice(0, 4).map((item) => (
                        <button
                          key={item.scenario.id}
                          type="button"
                          onClick={() => {
                            if (item.calculation) setActiveCalc(item.calculation);
                          }}
                          className="w-full text-left px-2.5 py-2 rounded-lg border border-slate-200 hover:border-[#1D4ED8] bg-slate-50/60 text-xs cursor-pointer"
                        >
                          <div className="font-semibold text-slate-900 truncate">{item.scenario.scenarioName}</div>
                          <div className="text-[11px] text-slate-500 tabular-nums">
                            {item.calculation ? `IRR ${item.calculation.irrPct ?? "N/A"}% · ROI ${item.calculation.totalRoiPct}%` : ""}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </form>

                {/* Right Output Panel */}
                <div className="lg:col-span-8 space-y-5">
                  {!activeCalc ? (
                    <div className="bg-white border border-slate-200 rounded-2xl p-8">
                      <Empty description="Run an investment scenario to inspect cash flow, NPV, IRR, and sensitivity grids." />
                    </div>
                  ) : (
                    <>
                      {/* Primary Metrics Strip */}
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                        {[
                          { label: "Gross Yield", val: `${activeCalc.grossRentalYieldPct}%`, accent: "text-[#0F1E3D]" },
                          { label: "Net Yield", val: `${activeCalc.netRentalYieldPct}%`, accent: "text-[#0D9488]" },
                          {
                            label: "Cash-on-Cash Y1",
                            val: `${activeCalc.cashOnCashYear1Pct}%`,
                            accent: "text-[#1D4ED8]",
                          },
                          { label: "Total ROI", val: `${activeCalc.totalRoiPct}%`, accent: "text-[#0F1E3D]" },
                          {
                            label: "NPV (LKR)",
                            val: formatLkr(activeCalc.npvLkr),
                            accent: activeCalc.npvLkr >= 0 ? "text-emerald-700" : "text-rose-700",
                          },
                          {
                            label: "Projected IRR",
                            val: activeCalc.irrPct !== null ? `${activeCalc.irrPct}%` : "N/A",
                            accent: "text-[#1D4ED8]",
                          },
                        ].map((m) => (
                          <div key={m.label} className="bg-white border border-slate-200 rounded-xl p-3.5">
                            <div className="text-[11px] font-medium text-slate-500">{m.label}</div>
                            <div className={`text-base font-bold tabular-nums mt-0.5 ${m.accent}`}>{m.val}</div>
                          </div>
                        ))}
                      </div>

                      {/* Loan & Equity Summary */}
                      <div className="bg-white border border-slate-200 rounded-2xl p-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                        <div>
                          <div className="text-slate-500">Initial Equity Invested</div>
                          <div className="font-bold tabular-nums text-slate-900">
                            {formatLkr(activeCalc.totalCashInvestedLkr)}
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-500">Loan Principal</div>
                          <div className="font-bold tabular-nums text-slate-900">
                            {formatLkr(activeCalc.loanAmountLkr)}
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-500">Monthly Loan Instalment</div>
                          <div className="font-bold tabular-nums text-[#1D4ED8]">
                            {formatLkr(activeCalc.monthlyLoanInstalmentLkr)}
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-500">Projected Exit Value</div>
                          <div className="font-bold tabular-nums text-slate-900">
                            {formatLkr(
                              activeCalc.yearlyCashFlows[activeCalc.yearlyCashFlows.length - 1]
                                ?.projectedPropertyValueLkr || 0
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Multi-year Cash Flow Table */}
                      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
                        <div className="flex items-center justify-between">
                          <h3 className="text-sm font-bold text-[#0F1E3D] m-0 flex items-center gap-2">
                            <FiActivity className="text-[#1D4ED8]" />
                            <span>Multi-Year Cash Flow Forecast</span>
                          </h3>
                          <span className="text-[11px] text-slate-500">Figures in LKR (Hypothetical)</span>
                        </div>
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs border-collapse">
                            <thead>
                              <tr className="border-b border-slate-200 text-slate-500">
                                <th className="py-2 pr-2">Yr</th>
                                <th className="py-2 pr-2 text-right">Eff. Rent</th>
                                <th className="py-2 pr-2 text-right">OpEx + Maint.</th>
                                <th className="py-2 pr-2 text-right">NOI</th>
                                <th className="py-2 pr-2 text-right">Debt Service</th>
                                <th className="py-2 text-right">Net Cash Flow</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {activeCalc.yearlyCashFlows.map((yr) => (
                                <tr key={yr.year}>
                                  <td className="py-2 pr-2 font-semibold tabular-nums">Y{yr.year}</td>
                                  <td className="py-2 pr-2 text-right tabular-nums">
                                    {formatLkr(yr.effectiveGrossIncomeLkr)}
                                  </td>
                                  <td className="py-2 pr-2 text-right tabular-nums text-slate-600">
                                    {formatLkr(yr.maintenanceAndOpexLkr)}
                                  </td>
                                  <td className="py-2 pr-2 text-right tabular-nums font-semibold">
                                    {formatLkr(yr.netOperatingIncomeLkr)}
                                  </td>
                                  <td className="py-2 pr-2 text-right tabular-nums text-slate-600">
                                    {formatLkr(yr.annualDebtServiceLkr)}
                                  </td>
                                  <td
                                    className={`py-2 text-right tabular-nums font-bold ${
                                      yr.netCashFlowAfterDebtLkr >= 0 ? "text-emerald-700" : "text-rose-700"
                                    }`}
                                  >
                                    {formatLkr(yr.netCashFlowAfterDebtLkr)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>

                      {/* Vacancy Sensitivity & Maintenance Scenarios */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2.5">
                          <h3 className="text-sm font-bold text-[#0F1E3D] m-0">Vacancy Sensitivity Analysis</h3>
                          <table className="w-full text-left text-xs border-collapse">
                            <thead>
                              <tr className="border-b border-slate-200 text-slate-500">
                                <th className="py-1.5">Vacancy %</th>
                                <th className="py-1.5 text-right">Annual CF (Y1)</th>
                                <th className="py-1.5 text-right">NPV</th>
                                <th className="py-1.5 text-right">IRR</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {activeCalc.vacancySensitivity.map((vs) => (
                                <tr key={vs.vacancyRatePct}>
                                  <td className="py-1.5 font-semibold tabular-nums">{vs.vacancyRatePct}%</td>
                                  <td className="py-1.5 text-right tabular-nums">
                                    {formatLkr(vs.year1NetCashFlowLkr)}
                                  </td>
                                  <td className="py-1.5 text-right tabular-nums">{formatLkr(vs.npvLkr)}</td>
                                  <td className="py-1.5 text-right tabular-nums font-semibold">
                                    {vs.irrPct !== null ? `${vs.irrPct}%` : "N/A"}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>

                        <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2.5">
                          <h3 className="text-sm font-bold text-[#0F1E3D] m-0">Maintenance Cost Scenarios</h3>
                          <table className="w-full text-left text-xs border-collapse">
                            <thead>
                              <tr className="border-b border-slate-200 text-slate-500">
                                <th className="py-1.5">Scenario</th>
                                <th className="py-1.5 text-right">Annual Cost</th>
                                <th className="py-1.5 text-right">Net Yield</th>
                                <th className="py-1.5 text-right">NPV</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {activeCalc.maintenanceScenarios.map((ms) => (
                                <tr key={ms.label}>
                                  <td className="py-1.5 font-semibold">{ms.label}</td>
                                  <td className="py-1.5 text-right tabular-nums">
                                    {formatLkr(ms.annualMaintenanceCostLkr)}
                                  </td>
                                  <td className="py-1.5 text-right tabular-nums">{ms.netYieldPct}%</td>
                                  <td className="py-1.5 text-right tabular-nums">{formatLkr(ms.npvLkr)}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>

                      {/* Assumptions & Limitations */}
                      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-xs text-slate-600 space-y-1">
                        <div className="font-semibold text-slate-800">
                          Calculation Assumptions &amp; Confidence Limitations
                        </div>
                        <div className="text-[11px] text-slate-600">
                          Discount rate {String(activeCalc.assumptionsUsed.discountRatePct)}% · Vacancy{" "}
                          {String(activeCalc.assumptionsUsed.vacancyRatePct)}% · Appreciation{" "}
                          {String(activeCalc.assumptionsUsed.annualAppreciationPct)}%/yr ·{" "}
                          {activeCalc.confidenceLimitations}
                        </div>
                        <p className="m-0 pt-1 text-amber-800 font-medium">{activeCalc.nonGuaranteeDisclaimer}</p>
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Request Valuation Modal */}
      <Modal
        title="Commission Property Valuation"
        open={reqModalOpen}
        onCancel={() => setReqModalOpen(false)}
        footer={null}
        centered
      >
        <form onSubmit={handleCreateValuationRequest} className="space-y-3 pt-2">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Property Title</label>
            <input
              type="text"
              value={newReqForm.propertyTitle}
              onChange={(e) => setNewReqForm({ ...newReqForm, propertyTitle: e.target.value })}
              className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">District</label>
              <input
                type="text"
                value={newReqForm.district}
                onChange={(e) => setNewReqForm({ ...newReqForm, district: e.target.value })}
                className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Method</label>
              <select
                value={newReqForm.methodKey}
                onChange={(e) =>
                  setNewReqForm({ ...newReqForm, methodKey: e.target.value as ValuationMethodKey })
                }
                className="w-full h-9 px-2 rounded-lg border border-slate-200 text-xs bg-white"
              >
                {methods.map((m) => (
                  <option key={m.methodKey} value={m.methodKey}>
                    {m.title} ({formatLkr(m.defaultFeeLkr)})
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Floor Area (Sq.Ft)</label>
              <input
                type="number"
                value={newReqForm.floorAreaSqft}
                onChange={(e) => setNewReqForm({ ...newReqForm, floorAreaSqft: Number(e.target.value) })}
                className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Land Extent (Perches)</label>
              <input
                type="number"
                value={newReqForm.landExtentPerches}
                onChange={(e) => setNewReqForm({ ...newReqForm, landExtentPerches: Number(e.target.value) })}
                className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs tabular-nums"
              />
            </div>
          </div>
          <button
            type="submit"
            className="w-full h-10 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold border-0 cursor-pointer"
          >
            Submit Valuation Request
          </button>
        </form>
      </Modal>
    </div>
  );
}
