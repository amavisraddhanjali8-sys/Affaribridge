import React, { useCallback, useEffect, useState } from "react";
import { App as AntdApp, Empty, Skeleton } from "antd";
import {
  FiAlertCircle,
  FiCalendar,
  FiCheckCircle,
  FiDollarSign,
  FiFileText,
  FiLock,
  FiPercent,
  FiShield,
} from "react-icons/fi";
import AxiosConfig from "../../Context/AxiosConfig";
import { useAuth } from "../../Context/AuthContext";
import {
  FINANCING_REGULATORY_DISCLAIMER,
  type AcquisitionCostEstimate,
  type AffordabilityCalculationRecord,
  type FinancialPartnerRecord,
  type FinancingRequestRecord,
  type LoanEligibilityRuleRecord,
  type LoanInterestRateRecord,
  type LoanProductRecord,
} from "../../../../shared/financingDomain";

type FinTab = "products" | "calculators" | "referrals";

interface EnrichedLoanProduct extends LoanProductRecord {
  partner: FinancialPartnerRecord | null;
  rates: LoanInterestRateRecord[];
  eligibilityRules: LoanEligibilityRuleRecord[];
}

function formatLkr(amount: number) {
  return `LKR ${new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(Math.round(amount || 0))}`;
}

export default function FinancingPage() {
  const { message } = AntdApp.useApp();
  const { user } = useAuth();

  const [tab, setTab] = useState<FinTab>("products");
  const [loading, setLoading] = useState(true);
  const [products, setProducts] = useState<EnrichedLoanProduct[]>([]);
  const [requests, setRequests] = useState<FinancingRequestRecord[]>([]);

  // Acquisition Cost + EMI Calculator state
  const [acqForm, setAcqForm] = useState({
    propertyPriceLkr: 85_000_000,
    dealType: "PURCHASE" as "PURCHASE" | "COMMERCIAL_LEASE" | "RENTAL",
    downPaymentPct: 25,
    annualInterestRatePct: 11.25,
    loanTermYears: 15,
    asOfDate: new Date().toISOString().slice(0, 10),
  });
  const [acqResult, setAcqResult] = useState<AcquisitionCostEstimate | null>(null);

  // Affordability Calculator state
  const [affForm, setAffForm] = useState({
    monthlyNetIncomeLkr: 1_450_000,
    existingMonthlyDebtLkr: 120_000,
    targetPropertyPriceLkr: 75_000_000,
    requestedTenureYears: 15,
    assumedRatePct: 11.25,
  });
  const [affResult, setAffResult] = useState<AffordabilityCalculationRecord | null>(null);

  // Consented Bank Referral Form (Strictly no bank passwords/PINs/cards collected)
  const [refForm, setRefForm] = useState({
    propertyId: "prop-02",
    propertyTitle: "Marine Drive Oceanfront Penthouse Sky Suite",
    propertyValueLkr: 85_000_000,
    requestedLoanAmountLkr: 60_000_000,
    requestedTenureYears: 15,
    monthlyNetIncomeLkr: 1_800_000,
    loanProductId: 1,
    customerConsentGranted: false,
    appointmentRequestedDate: "2026-12-18",
    appointmentRequestedTime: "10:30",
    notes: "",
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const prodRes = await AxiosConfig.get<{ loanProducts: EnrichedLoanProduct[] }>("/v1/loan-products");
      const list = prodRes.data.loanProducts || [];
      setProducts(list);
      if (list.length > 0) {
        setRefForm((prev) => ({ ...prev, loanProductId: prev.loanProductId || list[0].id }));
      }
      if (user) {
        try {
          const reqRes = await AxiosConfig.get<{ requests: FinancingRequestRecord[] }>("/v1/financing/requests");
          setRequests(reqRes.data.requests || []);
        } catch {
          setRequests([]);
        }
      }
    } catch {
      message.error("Unable to load financial partner loan catalog.");
    } finally {
      setLoading(false);
    }
  }, [user, message]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleCalculateAcquisition = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await AxiosConfig.post<{ estimate: AcquisitionCostEstimate }>(
        "/v1/calculators/acquisition-cost",
        acqForm
      );
      setAcqResult(res.data.estimate);
      message.success("Acquisition, stamp duty & EMI breakdown calculated.");
    } catch {
      message.error("Unable to compute acquisition costs.");
    }
  };

  const handleCalculateAffordability = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await AxiosConfig.post<{ calculation: AffordabilityCalculationRecord }>(
        "/v1/calculators/affordability",
        affForm
      );
      setAffResult(res.data.calculation);
      message.success("Estimated loan eligibility computed (indicative only).");
    } catch {
      message.error("Unable to compute affordability estimate.");
    }
  };

  const handleSubmitReferral = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      message.warning("Please sign in to submit a consented financing referral.");
      return;
    }
    if (!refForm.customerConsentGranted) {
      message.error("Explicit customer consent is required before referring your inquiry to a bank officer.");
      return;
    }
    try {
      await AxiosConfig.post("/v1/financing/requests", refForm);
      message.success("Consented financing referral transmitted exclusively to the assigned bank representative.");
      setRefForm((p) => ({ ...p, customerConsentGranted: false, notes: "" }));
      await loadAll();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      message.error(msg || "Unable to create financing referral.");
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F7FA] text-[#0F1E3D]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-24 pb-16 space-y-6">
        {/* Header */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#1D4ED8]">
            <FiDollarSign />
            <span>Property Financing Assistance &amp; Bank Partner Desk</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F1E3D] m-0">
            Housing Loan Comparison, Stamp Duty &amp; Consented Bank Referrals
          </h1>
          <p className="text-sm text-slate-600 m-0 max-w-3xl">
            Compare licensed commercial bank mortgage packages, estimate acquisition taxes using versioned Sri Lankan
            statutory rules, and submit consent-scoped bank referrals without sharing banking credentials.
          </p>
        </div>

        {/* Non-Regulated Lending & Consent Safeguard Notice */}
        <div className="bg-blue-50/80 border border-blue-200 rounded-xl px-4 py-3 flex items-start gap-3 text-xs text-[#0F1E3D]">
          <FiShield className="text-[#1D4ED8] text-base shrink-0 mt-0.5" />
          <div>
            <strong className="font-semibold">Regulatory &amp; Privacy Notice: </strong>
            {FINANCING_REGULATORY_DISCLAIMER}
          </div>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
          {(
            [
              { key: "products", label: "Loan Product Comparison & Eligibility", icon: <FiPercent /> },
              { key: "calculators", label: "Acquisition Cost, Stamp Duty & EMI Stress Test", icon: <FiFileText /> },
              { key: "referrals", label: "Consented Financing Referrals & Bank Desk", icon: <FiLock /> },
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

        {loading ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-6">
            <Skeleton active paragraph={{ rows: 5 }} />
          </div>
        ) : (
          <>
            {/* TAB 1: LOAN COMPARISON */}
            {tab === "products" && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {products.map((prod) => {
                  const primaryRate = prod.rates[0];
                  const rule = prod.eligibilityRules[0];
                  return (
                    <div
                      key={prod.id}
                      className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-2">
                        <div className="text-[11px] font-semibold text-[#0D9488] uppercase tracking-wide">
                          {prod.partnerName}
                        </div>
                        <h2 className="text-base font-bold text-[#0F1E3D] m-0">{prod.productName}</h2>
                        <div className="text-2xl font-bold tabular-nums text-[#1D4ED8]">
                          {primaryRate ? `${primaryRate.annualRatePct}% p.a.` : "Variable"}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {primaryRate?.notes} (Valid {prod.validFrom} to {prod.validTo})
                        </div>

                        <div className="border-t border-slate-100 pt-3 grid grid-cols-2 gap-2 text-xs">
                          <div>
                            <div className="text-slate-400">Max LTV</div>
                            <div className="font-semibold tabular-nums">{prod.maxLtvPct}%</div>
                          </div>
                          <div>
                            <div className="text-slate-400">Max Tenure</div>
                            <div className="font-semibold tabular-nums">{prod.maxTenureYears} Years</div>
                          </div>
                          <div>
                            <div className="text-slate-400">Min Income</div>
                            <div className="font-semibold tabular-nums">
                              {rule ? formatLkr(rule.minMonthlyIncomeLkr) : "Case basis"}
                            </div>
                          </div>
                          <div>
                            <div className="text-slate-400">Max DSR</div>
                            <div className="font-semibold tabular-nums">
                              {rule ? `${rule.maxDebtServiceRatioPct}%` : "45%"}
                            </div>
                          </div>
                        </div>

                        {prod.partner && (
                          <div className="text-[11px] text-slate-500 bg-slate-50 rounded-lg p-2.5">
                            Assigned Officer: <strong>{prod.partner.assignedOfficerName}</strong> · Avg turnaround:{" "}
                            {prod.partner.avgProcessingDays} days
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setRefForm((p) => ({ ...p, loanProductId: prod.id }));
                          setTab("referrals");
                        }}
                        className="w-full h-10 rounded-xl bg-[#0F1E3D] hover:bg-[#1D4ED8] text-white text-xs font-semibold border-0 cursor-pointer transition-colors"
                      >
                        Prepare Consented Referral
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {/* TAB 2: CALCULATORS */}
            {tab === "calculators" && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Acquisition Cost & Stamp Duty */}
                <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                  <h2 className="text-base font-bold text-[#0F1E3D] m-0">
                    Property Acquisition Cost, Versioned Stamp Duty &amp; EMI Calculator
                  </h2>
                  <form onSubmit={handleCalculateAcquisition} className="space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Property Price (LKR)
                        </label>
                        <input
                          type="number"
                          value={acqForm.propertyPriceLkr}
                          onChange={(e) => setAcqForm({ ...acqForm, propertyPriceLkr: Number(e.target.value) })}
                          className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs tabular-nums"
                          required
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">Down Payment (%)</label>
                        <input
                          type="number"
                          value={acqForm.downPaymentPct}
                          onChange={(e) => setAcqForm({ ...acqForm, downPaymentPct: Number(e.target.value) })}
                          className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">Interest Rate (%)</label>
                        <input
                          type="number"
                          step="0.25"
                          value={acqForm.annualInterestRatePct}
                          onChange={(e) =>
                            setAcqForm({ ...acqForm, annualInterestRatePct: Number(e.target.value) })
                          }
                          className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">Tenure (Years)</label>
                        <input
                          type="number"
                          value={acqForm.loanTermYears}
                          onChange={(e) => setAcqForm({ ...acqForm, loanTermYears: Number(e.target.value) })}
                          className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">Effective Date</label>
                        <input
                          type="date"
                          value={acqForm.asOfDate}
                          onChange={(e) => setAcqForm({ ...acqForm, asOfDate: e.target.value })}
                          className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">Transaction Type</label>
                        <select
                          value={acqForm.dealType}
                          onChange={(e) =>
                            setAcqForm({
                              ...acqForm,
                              dealType: e.target.value as "PURCHASE" | "COMMERCIAL_LEASE" | "RENTAL",
                            })
                          }
                          className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs bg-white"
                        >
                          <option value="PURCHASE">Property Purchase</option>
                          <option value="COMMERCIAL_LEASE">Commercial Lease</option>
                          <option value="RENTAL">Residential Rental</option>
                        </select>
                      </div>
                    </div>
                    <button
                      type="submit"
                      className="w-full h-10 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold border-0 cursor-pointer"
                    >
                      Calculate Acquisition Breakdown &amp; Rate Scenarios
                    </button>
                  </form>

                  {acqResult && (
                    <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/70 space-y-3 text-xs">
                      <div className="flex items-center justify-between text-[11px] font-semibold text-[#0D9488]">
                        <span>Rule Version: {acqResult.ruleVersionCode}</span>
                        <span>Effective from {acqResult.ruleEffectiveFrom}</span>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <div className="text-slate-500">Down Payment</div>
                          <div className="font-bold tabular-nums">{formatLkr(acqResult.downPaymentLkr)}</div>
                        </div>
                        <div>
                          <div className="text-slate-500">Loan Principal</div>
                          <div className="font-bold tabular-nums">{formatLkr(acqResult.loanAmountLkr)}</div>
                        </div>
                        <div>
                          <div className="text-slate-500">Monthly EMI</div>
                          <div className="font-bold tabular-nums text-[#1D4ED8]">
                            {formatLkr(acqResult.monthlyInstalmentLkr)}
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-500">Total Borrowing Cost (Interest+Principal)</div>
                          <div className="font-bold tabular-nums">{formatLkr(acqResult.totalBorrowingCostLkr)}</div>
                        </div>
                        <div>
                          <div className="text-slate-500">Estimated Stamp Duty</div>
                          <div className="font-bold tabular-nums">{formatLkr(acqResult.estimatedStampDutyLkr)}</div>
                        </div>
                        <div>
                          <div className="text-slate-500">Estimated Legal &amp; Notary Fees</div>
                          <div className="font-bold tabular-nums">{formatLkr(acqResult.estimatedLegalFeeLkr)}</div>
                        </div>
                      </div>
                      <div className="border-t border-slate-200 pt-2 flex items-center justify-between font-bold text-sm">
                        <span>Total Upfront Cash Needed</span>
                        <span className="tabular-nums text-[#0F1E3D]">
                          {formatLkr(acqResult.totalUpfrontCashRequiredLkr)}
                        </span>
                      </div>

                      <div className="space-y-1">
                        <div className="font-semibold text-slate-700">Interest Rate Stress Scenarios:</div>
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="border-b border-slate-200 text-slate-500 text-[11px]">
                              <th className="py-1">Rate</th>
                              <th className="py-1 text-right">Monthly EMI</th>
                              <th className="py-1 text-right">Total Borrowing Cost</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200/60">
                            {acqResult.interestRateScenarios.map((sc) => (
                              <tr key={sc.annualRatePct}>
                                <td className="py-1 font-semibold tabular-nums">{sc.annualRatePct}%</td>
                                <td className="py-1 text-right tabular-nums">{formatLkr(sc.monthlyInstalmentLkr)}</td>
                                <td className="py-1 text-right tabular-nums">{formatLkr(sc.totalBorrowingCostLkr)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>

                {/* Loan Eligibility / Affordability Estimator */}
                <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="text-base font-bold text-[#0F1E3D] m-0">
                      Loan Eligibility &amp; Affordability Estimator
                    </h2>
                    <span className="text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">
                      Estimate Only
                    </span>
                  </div>
                  <form onSubmit={handleCalculateAffordability} className="space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Monthly Net Income (LKR)
                        </label>
                        <input
                          type="number"
                          value={affForm.monthlyNetIncomeLkr}
                          onChange={(e) => setAffForm({ ...affForm, monthlyNetIncomeLkr: Number(e.target.value) })}
                          className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs tabular-nums"
                          required
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Existing Monthly Debt (LKR)
                        </label>
                        <input
                          type="number"
                          value={affForm.existingMonthlyDebtLkr}
                          onChange={(e) =>
                            setAffForm({ ...affForm, existingMonthlyDebtLkr: Number(e.target.value) })
                          }
                          className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Target Property Price (LKR)
                        </label>
                        <input
                          type="number"
                          value={affForm.targetPropertyPriceLkr}
                          onChange={(e) =>
                            setAffForm({ ...affForm, targetPropertyPriceLkr: Number(e.target.value) })
                          }
                          className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Tenure / Rate (%)
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="number"
                            value={affForm.requestedTenureYears}
                            onChange={(e) =>
                              setAffForm({ ...affForm, requestedTenureYears: Number(e.target.value) })
                            }
                            className="w-full h-9 px-2 rounded-lg border border-slate-200 text-xs tabular-nums"
                          />
                          <input
                            type="number"
                            step="0.25"
                            value={affForm.assumedRatePct}
                            onChange={(e) => setAffForm({ ...affForm, assumedRatePct: Number(e.target.value) })}
                            className="w-full h-9 px-2 rounded-lg border border-slate-200 text-xs tabular-nums"
                          />
                        </div>
                      </div>
                    </div>
                    <button
                      type="submit"
                      className="w-full h-10 rounded-xl bg-[#0F1E3D] hover:bg-[#1D4ED8] text-white text-xs font-semibold border-0 cursor-pointer"
                    >
                      Estimate Indicative Borrowing Capacity
                    </button>
                  </form>

                  {affResult && (
                    <div className="border border-blue-200 bg-blue-50/40 rounded-xl p-4 space-y-2 text-xs">
                      <div className="flex items-center justify-between font-semibold">
                        <span className="text-[#1D4ED8]">{affResult.eligibilityLabel}</span>
                        <span className="text-amber-700">Formal Bank Approval: No</span>
                      </div>
                      <div className="grid grid-cols-2 gap-3 pt-1">
                        <div>
                          <div className="text-slate-500">Est. Max Loan Amount</div>
                          <div className="text-lg font-bold tabular-nums text-[#0F1E3D]">
                            {formatLkr(affResult.estimatedMaxLoanLkr)}
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-500">Max Affordable Instalment</div>
                          <div className="text-lg font-bold tabular-nums text-[#0D9488]">
                            {formatLkr(affResult.maxAffordableMonthlyInstalmentLkr)} / mo
                          </div>
                        </div>
                      </div>
                      <div>
                        Estimated Down Payment Gap:{" "}
                        <strong className="tabular-nums">{formatLkr(affResult.estimatedRequiredDownPaymentLkr)}</strong>
                      </div>
                      <div className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded p-2">
                        {affResult.disclaimer}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 3: CONSENTED BANK REFERRALS */}
            {tab === "referrals" && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <form
                  onSubmit={handleSubmitReferral}
                  className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 space-y-3 h-fit"
                >
                  <h2 className="text-base font-bold text-[#0F1E3D] m-0">
                    Submit Consented Bank Financing Referral
                  </h2>
                  <p className="text-xs text-slate-600 m-0">
                    Your inquiry is routed exclusively to the selected partner bank&apos;s assigned credit officer only
                    after your explicit consent. We never ask for bank passwords, PINs, OTPs, or card numbers.
                  </p>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Loan Product &amp; Bank</label>
                    <select
                      value={refForm.loanProductId}
                      onChange={(e) => setRefForm({ ...refForm, loanProductId: Number(e.target.value) })}
                      className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs bg-white"
                    >
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.productName} ({p.partnerName})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Property Title</label>
                    <input
                      type="text"
                      value={refForm.propertyTitle}
                      onChange={(e) => setRefForm({ ...refForm, propertyTitle: e.target.value })}
                      className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs"
                      required
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Requested Loan (LKR)
                      </label>
                      <input
                        type="number"
                        value={refForm.requestedLoanAmountLkr}
                        onChange={(e) =>
                          setRefForm({ ...refForm, requestedLoanAmountLkr: Number(e.target.value) })
                        }
                        className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs tabular-nums"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Net Monthly Income (LKR)
                      </label>
                      <input
                        type="number"
                        value={refForm.monthlyNetIncomeLkr}
                        onChange={(e) =>
                          setRefForm({ ...refForm, monthlyNetIncomeLkr: Number(e.target.value) })
                        }
                        className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs tabular-nums"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Bank Appointment Date</label>
                      <input
                        type="date"
                        value={refForm.appointmentRequestedDate}
                        onChange={(e) => setRefForm({ ...refForm, appointmentRequestedDate: e.target.value })}
                        className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Preferred Time</label>
                      <input
                        type="time"
                        value={refForm.appointmentRequestedTime}
                        onChange={(e) => setRefForm({ ...refForm, appointmentRequestedTime: e.target.value })}
                        className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs"
                      />
                    </div>
                  </div>

                  <label className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={refForm.customerConsentGranted}
                      onChange={(e) => setRefForm({ ...refForm, customerConsentGranted: e.target.checked })}
                      className="mt-0.5"
                    />
                    <span>
                      I explicitly authorize Affari Bridge to share my financing application details and income summary
                      with the selected licensed bank&apos;s assigned representative. I understand this referral is not
                      a loan approval.
                    </span>
                  </label>

                  <button
                    type="submit"
                    className="w-full h-10 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold border-0 cursor-pointer"
                  >
                    Transmit Consented Bank Referral
                  </button>
                </form>

                <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-bold text-[#0F1E3D] m-0">
                      Scoped Financing Requests &amp; Referrals
                    </h2>
                    <span className="text-xs text-slate-500">
                      {user ? `${requests.length} accessible records` : "Sign in to view your referrals"}
                    </span>
                  </div>

                  {!user ? (
                    <div className="border border-slate-200 rounded-xl p-6 text-center text-xs text-slate-600 space-y-2">
                      <FiAlertCircle className="text-2xl text-slate-400 mx-auto" />
                      <div>
                        Sign in as an applicant, assigned bank representative, or administrator to view consent-scoped
                        financing applications.
                      </div>
                    </div>
                  ) : requests.length === 0 ? (
                    <Empty description="No consented financing referrals assigned to your account." />
                  ) : (
                    <div className="space-y-3">
                      {requests.map((req) => (
                        <div key={req.id} className="border border-slate-200 rounded-xl p-4 space-y-2 text-xs">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <div className="font-semibold text-[#1D4ED8]">
                                {req.requestCode} · {req.partnerName}
                              </div>
                              <div className="text-sm font-bold text-[#0F1E3D]">{req.propertyTitle}</div>
                              <div className="text-[11px] text-slate-500">
                                Applicant: {req.applicantName} · Officer: {req.assignedBankOfficerEmail}
                              </div>
                            </div>
                            <div className="text-right">
                              <div className="font-bold tabular-nums text-sm">
                                {formatLkr(req.requestedLoanAmountLkr)}
                              </div>
                              <div className="text-[11px] font-semibold text-emerald-700 flex items-center justify-end gap-1">
                                <FiCheckCircle />
                                <span>{req.status}</span>
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-[11px] text-slate-600">
                            <span>
                              Classification: <strong>{req.approvalClassification}</strong>
                            </span>
                            {req.appointmentRequestedDate && (
                              <span className="inline-flex items-center gap-1">
                                <FiCalendar />
                                <span>
                                  Bank Meeting: {req.appointmentRequestedDate} {req.appointmentRequestedTime}
                                </span>
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
