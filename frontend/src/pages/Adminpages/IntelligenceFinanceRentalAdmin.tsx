import { useCallback, useEffect, useState } from "react";
import { App as AntdApp, Skeleton } from "antd";
import { FiBarChart2, FiDollarSign, FiKey, FiRefreshCw, FiSave } from "react-icons/fi";
import AdminPortalShell from "../../components/AdminPortalShell";
import AxiosConfig from "../../Context/AxiosConfig";
import {
  type ValuationAdminConfig,
  type ValuationMethodRecord,
} from "../../../../shared/valuationInvestmentDomain";
import {
  type FinancialPartnerRecord,
  type FinancingAdminConfig,
  type LoanProductRecord,
} from "../../../../shared/financingDomain";
import { type RentalAdminConfig } from "../../../../shared/rentalTenancyDomain";

type GovTab = "valuation" | "financing" | "rentals";

export default function IntelligenceFinanceRentalAdmin() {
  const { message } = AntdApp.useApp();
  const [tab, setTab] = useState<GovTab>("valuation");
  const [loading, setLoading] = useState(true);

  const [valConfig, setValConfig] = useState<ValuationAdminConfig | null>(null);
  const [valMethods, setValMethods] = useState<ValuationMethodRecord[]>([]);

  const [finConfig, setFinConfig] = useState<FinancingAdminConfig | null>(null);
  const [partners, setPartners] = useState<FinancialPartnerRecord[]>([]);
  const [loanProducts, setLoanProducts] = useState<LoanProductRecord[]>([]);

  const [rentalConfig, setRentalConfig] = useState<RentalAdminConfig | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [valCfgRes, valMethRes, finCfgRes, partnerRes, prodRes, rentCfgRes] = await Promise.all([
        AxiosConfig.get<{ config: ValuationAdminConfig }>("/v1/valuations/admin/config"),
        AxiosConfig.get<{ methods: ValuationMethodRecord[] }>("/v1/valuations/methods"),
        AxiosConfig.get<{ config: FinancingAdminConfig }>("/v1/financing/admin/config"),
        AxiosConfig.get<{ partners: FinancialPartnerRecord[] }>("/v1/loan-products/partners?includeInactive=true"),
        AxiosConfig.get<{ loanProducts: LoanProductRecord[] }>("/v1/loan-products?includeInactive=true"),
        AxiosConfig.get<{ config: RentalAdminConfig }>("/v1/rentals/admin/config"),
      ]);
      setValConfig(valCfgRes.data.config);
      setValMethods(valMethRes.data.methods || []);
      setFinConfig(finCfgRes.data.config);
      setPartners(partnerRes.data.partners || []);
      setLoanProducts(prodRes.data.loanProducts || []);
      setRentalConfig(rentCfgRes.data.config);
    } catch {
      message.error("Unable to load Market, Finance & Rental governance configuration.");
    } finally {
      setLoading(false);
    }
  }, [message]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const saveValConfig = async () => {
    if (!valConfig) return;
    try {
      const res = await AxiosConfig.put<{ config: ValuationAdminConfig }>("/v1/valuations/admin/config", valConfig);
      setValConfig(res.data.config);
      message.success("Valuation & investment calculation rules saved.");
    } catch {
      message.error("Failed to save valuation config.");
    }
  };

  const saveFinConfig = async () => {
    if (!finConfig) return;
    try {
      const res = await AxiosConfig.put<{ config: FinancingAdminConfig }>("/v1/financing/admin/config", finConfig);
      setFinConfig(res.data.config);
      message.success("Financing partner & statutory rule configuration saved.");
    } catch {
      message.error("Failed to save financing config.");
    }
  };

  const saveRentalConfig = async () => {
    if (!rentalConfig) return;
    try {
      const res = await AxiosConfig.put<{ config: RentalAdminConfig }>("/v1/rentals/admin/config", rentalConfig);
      setRentalConfig(res.data.config);
      message.success("Rental cycle, grace period & fair-housing configuration saved.");
    } catch {
      message.error("Failed to save rental config.");
    }
  };

  return (
    <AdminPortalShell
      sectionTitle="Intelligence, Finance & Rentals"
      stats={[
        { label: "Valuation Methods", value: valMethods.length },
        { label: "Bank Partners", value: partners.length, tone: "navy" },
        { label: "Loan Products", value: loanProducts.length },
        {
          label: "Rental Grace Days",
          value: rentalConfig ? `${rentalConfig.defaultGracePeriodDays}d` : "--",
          tone: "green",
        },
      ]}
      actions={[{ label: "Refresh", icon: <FiRefreshCw />, onClick: () => void loadAll() }]}
    >
      <div className="space-y-6">
        <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
          {(
            [
              { key: "valuation", label: "Valuation Rules & Assumptions", icon: <FiBarChart2 /> },
              { key: "financing", label: "Bank Partners & Tax Rules", icon: <FiDollarSign /> },
              { key: "rentals", label: "Rental Billing & Tenancy Policies", icon: <FiKey /> },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={`inline-flex items-center gap-2 h-9 px-3.5 rounded-lg text-xs font-semibold cursor-pointer border ${
                tab === item.key
                  ? "bg-[#22577A] text-white border-[#22577A]"
                  : "bg-white text-slate-700 border-slate-200"
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </div>

        {loading ? (
          <Skeleton active paragraph={{ rows: 5 }} />
        ) : (
          <>
            {/* VALUATION ADMIN */}
            {tab === "valuation" && valConfig && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Default Discount Rate (%)</label>
                    <input
                      type="number"
                      step="0.25"
                      value={valConfig.defaultDiscountRatePct}
                      onChange={(e) =>
                        setValConfig({ ...valConfig, defaultDiscountRatePct: Number(e.target.value) })
                      }
                      className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Default Vacancy Cap (%)</label>
                    <input
                      type="number"
                      step="0.5"
                      value={valConfig.defaultVacancyRatePct}
                      onChange={(e) => setValConfig({ ...valConfig, defaultVacancyRatePct: Number(e.target.value) })}
                      className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Default Maintenance (%)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={valConfig.defaultMaintenancePctOfValue}
                      onChange={(e) =>
                        setValConfig({ ...valConfig, defaultMaintenancePctOfValue: Number(e.target.value) })
                      }
                      className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Data Staleness Limit (Days)</label>
                    <input
                      type="number"
                      value={valConfig.maxDataStalenessDays}
                      onChange={(e) => setValConfig({ ...valConfig, maxDataStalenessDays: Number(e.target.value) })}
                      className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs tabular-nums"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={saveValConfig}
                  className="inline-flex items-center gap-2 h-9 px-4 rounded-lg bg-[#22577A] text-white text-xs font-semibold border-0 cursor-pointer"
                >
                  <FiSave />
                  <span>Save Valuation Assumptions</span>
                </button>

                <div className="border-t border-slate-200 pt-4">
                  <h3 className="text-sm font-bold text-[#0F1E3D] mb-2">Valuation Methods &amp; Service Fees</h3>
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl">
                    {valMethods.map((m) => (
                      <div key={m.id} className="px-4 py-2.5 flex items-center justify-between text-xs">
                        <div>
                          <div className="font-semibold text-slate-900">{m.title}</div>
                          <div className="text-slate-500">{m.description}</div>
                        </div>
                        <div className="font-bold tabular-nums text-[#22577A]">
                          LKR {m.defaultFeeLkr.toLocaleString()}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* FINANCING ADMIN */}
            {tab === "financing" && finConfig && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Default Max DSR (%)</label>
                    <input
                      type="number"
                      value={finConfig.defaultMaxDebtServiceRatioPct}
                      onChange={(e) =>
                        setFinConfig({ ...finConfig, defaultMaxDebtServiceRatioPct: Number(e.target.value) })
                      }
                      className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs tabular-nums"
                    />
                  </div>
                  <div className="flex items-end pb-1">
                    <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={finConfig.requireExplicitConsentBeforeBankReferral}
                        onChange={(e) =>
                          setFinConfig({
                            ...finConfig,
                            requireExplicitConsentBeforeBankReferral: e.target.checked,
                          })
                        }
                      />
                      <span>Require Explicit Customer Consent Before Bank Referral</span>
                    </label>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={saveFinConfig}
                  className="inline-flex items-center gap-2 h-9 px-4 rounded-lg bg-[#22577A] text-white text-xs font-semibold border-0 cursor-pointer"
                >
                  <FiSave />
                  <span>Save Financing Governance</span>
                </button>

                <div className="border-t border-slate-200 pt-4 space-y-2">
                  <h3 className="text-sm font-bold text-[#0F1E3D] m-0">
                    Versioned Statutory &amp; Stamp Duty Rules ({finConfig.statutoryFeeRules.length})
                  </h3>
                  {finConfig.statutoryFeeRules.map((r) => (
                    <div key={r.versionCode} className="border border-slate-200 rounded-xl p-3 text-xs">
                      <div className="font-bold text-[#22577A]">
                        {r.versionCode} — {r.lawReference} (Effective {r.effectiveFrom} to{" "}
                        {r.effectiveTo || "Present"})
                      </div>
                      <div className="text-slate-600 mt-0.5">{r.notes}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* RENTAL ADMIN */}
            {tab === "rentals" && rentalConfig && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Default Grace Period (Days)</label>
                    <input
                      type="number"
                      value={rentalConfig.defaultGracePeriodDays}
                      onChange={(e) =>
                        setRentalConfig({ ...rentalConfig, defaultGracePeriodDays: Number(e.target.value) })
                      }
                      className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Management Fee (%)</label>
                    <input
                      type="number"
                      step="0.25"
                      value={rentalConfig.defaultManagementFeePct}
                      onChange={(e) =>
                        setRentalConfig({ ...rentalConfig, defaultManagementFeePct: Number(e.target.value) })
                      }
                      className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Default Billing Cycle</label>
                    <select
                      value={rentalConfig.defaultPaymentCycle}
                      onChange={(e) =>
                        setRentalConfig({
                          ...rentalConfig,
                          defaultPaymentCycle: e.target.value as "MONTHLY" | "QUARTERLY",
                        })
                      }
                      className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs bg-white"
                    >
                      <option value="MONTHLY">MONTHLY</option>
                      <option value="QUARTERLY">QUARTERLY</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Reminder Lead Days</label>
                    <input
                      type="text"
                      value={rentalConfig.reminderDaysBeforeDue.join(", ")}
                      onChange={(e) => {
                        const parsed = e.target.value
                          .split(",")
                          .map((v) => Number(v.trim()))
                          .filter((n) => Number.isFinite(n) && n >= 0);
                        setRentalConfig({
                          ...rentalConfig,
                          reminderDaysBeforeDue: parsed.length > 0 ? parsed : [3],
                        });
                      }}
                      className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs tabular-nums"
                    />
                  </div>
                </div>

                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-xs text-emerald-900">
                  Hard-Enforced Safeguards: Automatic punitive penalties prohibited · Automated evictions prohibited ·
                  Discriminatory screening blocked.
                </div>

                <button
                  type="button"
                  onClick={saveRentalConfig}
                  className="inline-flex items-center gap-2 h-9 px-4 rounded-lg bg-[#22577A] text-white text-xs font-semibold border-0 cursor-pointer"
                >
                  <FiSave />
                  <span>Save Rental Policies</span>
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </AdminPortalShell>
  );
}
