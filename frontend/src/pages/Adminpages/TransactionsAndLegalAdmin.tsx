import React, { useCallback, useEffect, useState } from "react";
import { App as AntdApp, Skeleton } from "antd";
import { FiCheck, FiFileText, FiRefreshCw, FiShield, FiSliders, FiX } from "react-icons/fi";
import AdminPortalShell from "../../components/AdminPortalShell";
import AxiosConfig from "../../Context/AxiosConfig";
import {
  type DealType,
  type TransactionAdminConfig,
  type TransactionRecord,
} from "../../../../shared/transactionDomain";
import {
  SRI_LANKA_LEGAL_COMPLIANCE_NOTICE,
  type CredentialVerificationStatus,
  type LegalAdminConfig,
  type LegalProviderRecord,
  type LegalServiceDefinition,
} from "../../../../shared/legalServiceDomain";

type AdminSection = "tx-templates" | "legal-providers" | "legal-services";

export default function TransactionsAndLegalAdmin() {
  const { message } = AntdApp.useApp();
  const [section, setSection] = useState<AdminSection>("tx-templates");
  const [loading, setLoading] = useState(true);

  const [txConfig, setTxConfig] = useState<TransactionAdminConfig | null>(null);
  const [txList, setTxList] = useState<TransactionRecord[]>([]);
  const [legalConfig, setLegalConfig] = useState<LegalAdminConfig | null>(null);
  const [legalServices, setLegalServices] = useState<LegalServiceDefinition[]>([]);
  const [legalProviders, setLegalProviders] = useState<LegalProviderRecord[]>([]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [txCfgRes, txListRes, legCfgRes, legSvcRes, legProvRes] = await Promise.all([
        AxiosConfig.get<{ config: TransactionAdminConfig }>("/v1/transactions/admin/config"),
        AxiosConfig.get<{ transactions: TransactionRecord[] }>("/v1/transactions"),
        AxiosConfig.get<{ config: LegalAdminConfig }>("/v1/legal/admin/config"),
        AxiosConfig.get<{ services: LegalServiceDefinition[] }>("/v1/legal/services"),
        AxiosConfig.get<{ providers: LegalProviderRecord[] }>("/v1/legal/providers?includeAll=true"),
      ]);
      setTxConfig(txCfgRes.data.config);
      setTxList(txListRes.data.transactions || []);
      setLegalConfig(legCfgRes.data.config);
      setLegalServices(legSvcRes.data.services || []);
      setLegalProviders(legProvRes.data.providers || []);
    } catch {
      message.error("Unable to load transaction and legal governance configuration.");
    } finally {
      setLoading(false);
    }
  }, [message]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleSaveTxConfig = async () => {
    if (!txConfig) return;
    try {
      const res = await AxiosConfig.put<{ config: TransactionAdminConfig }>(
        "/v1/transactions/admin/config",
        txConfig
      );
      setTxConfig(res.data.config);
      message.success("Transaction templates and fee configuration saved.");
    } catch {
      message.error("Failed to save transaction configuration.");
    }
  };

  const handleTemplateFieldChange = (
    dealType: DealType,
    field: "defaultTargetDays" | "reservationHoldHours" | "platformFeePct" | "minReservationFeeLkr",
    val: number
  ) => {
    if (!txConfig) return;
    setTxConfig({
      ...txConfig,
      templates: {
        ...txConfig.templates,
        [dealType]: {
          ...txConfig.templates[dealType],
          [field]: val,
        },
      },
    });
  };

  const handleReviewProvider = async (
    providerId: number,
    decision: CredentialVerificationStatus
  ) => {
    try {
      await AxiosConfig.patch(`/v1/legal/providers/${providerId}/credential-review`, {
        decision,
        reviewNotes: `Credential ${decision} by Legal Compliance Administrator`,
      });
      message.success(`Legal provider status updated to ${decision}.`);
      await loadAll();
    } catch {
      message.error("Failed to update provider credentials.");
    }
  };

  const handleSaveLegalConfig = async () => {
    if (!legalConfig) return;
    try {
      const res = await AxiosConfig.put<{ config: LegalAdminConfig }>(
        "/v1/legal/admin/config",
        legalConfig
      );
      setLegalConfig(res.data.config);
      message.success("Legal compliance & marketplace rules updated.");
    } catch {
      message.error("Failed to update legal configuration.");
    }
  };

  const handleUpdateServiceFee = async (
    svc: LegalServiceDefinition,
    nextFee: number,
    nextSla: number
  ) => {
    try {
      await AxiosConfig.patch(`/v1/legal/services/${svc.serviceKey}`, {
        defaultFeeLkr: nextFee,
        slaTargetHours: nextSla,
      });
      message.success(`Updated ${svc.title} fee & SLA target.`);
      await loadAll();
    } catch {
      message.error("Could not update legal service fee.");
    }
  };

  return (
    <AdminPortalShell
      sectionTitle="Transactions, Escrow Rules & Legal Governance"
      stats={[
        { label: "Active Deals", value: txList.length, tone: "navy" },
        { label: "Legal Services", value: legalServices.length, tone: "default" },
        {
          label: "Pending Counsel Review",
          value: legalProviders.filter((p) => p.credentialStatus === "PENDING").length,
          tone: "red",
        },
      ]}
      primaryAction={{
        label: "Refresh Data",
        onClick: () => void loadAll(),
        icon: <FiRefreshCw />,
      }}
    >
      <div className="space-y-6">
        {/* Privacy boundary notice */}
        <div className="bg-slate-900 text-slate-100 rounded-xl px-5 py-3.5 text-xs flex items-start gap-3">
          <FiShield className="text-base text-emerald-400 mt-0.5 shrink-0" />
          <div>
            <div className="font-semibold">
              Strict Privilege Isolation & Sri Lankan Law Governance
            </div>
            <div className="text-slate-300 mt-0.5">{SRI_LANKA_LEGAL_COMPLIANCE_NOTICE}</div>
          </div>
        </div>

        {/* Sub-navigation */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSection("tx-templates")}
            className={`px-4 py-2 text-xs font-medium rounded-lg border ${
              section === "tx-templates"
                ? "bg-slate-900 text-white border-slate-900"
                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
            }`}
          >
            <span className="flex items-center gap-1.5">
              <FiSliders />
              Transaction Templates & Fees
            </span>
          </button>
          <button
            type="button"
            onClick={() => setSection("legal-providers")}
            className={`px-4 py-2 text-xs font-medium rounded-lg border ${
              section === "legal-providers"
                ? "bg-slate-900 text-white border-slate-900"
                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
            }`}
          >
            <span className="flex items-center gap-1.5">
              <FiShield />
              Lawyer & Notary Credential Queue
            </span>
          </button>
          <button
            type="button"
            onClick={() => setSection("legal-services")}
            className={`px-4 py-2 text-xs font-medium rounded-lg border ${
              section === "legal-services"
                ? "bg-slate-900 text-white border-slate-900"
                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
            }`}
          >
            <span className="flex items-center gap-1.5">
              <FiFileText />
              Legal Service Categories & SLAs
            </span>
          </button>
        </div>

        {loading && (
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <Skeleton active paragraph={{ rows: 5 }} />
          </div>
        )}

        {/* SECTION 1: TRANSACTION TEMPLATES & SERVICE FEES */}
        {!loading && section === "tx-templates" && txConfig && (
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Transaction Workflow Templates, Deadlines & Fees
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Configure deadlines, minimum reservation holds, and service fee percentages per deal type.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleSaveTxConfig()}
                className="px-4 py-2 text-xs font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800"
              >
                Save Transaction Config
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Default Offer Expiry (Hours)</label>
                <input
                  type="number"
                  value={txConfig.offerDefaultExpiryHours}
                  onChange={(e) =>
                    setTxConfig({ ...txConfig, offerDefaultExpiryHours: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Counteroffer Expiry (Hours)</label>
                <input
                  type="number"
                  value={txConfig.counterofferDefaultExpiryHours}
                  onChange={(e) =>
                    setTxConfig({
                      ...txConfig,
                      counterofferDefaultExpiryHours: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Reservation Hold (Hours)</label>
                <input
                  type="number"
                  value={txConfig.reservationDefaultHoldHours}
                  onChange={(e) =>
                    setTxConfig({ ...txConfig, reservationDefaultHoldHours: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {(Object.keys(txConfig.templates) as DealType[]).map((dt) => {
                const tpl = txConfig.templates[dt];
                return (
                  <div key={dt} className="border border-slate-200 rounded-lg p-4 space-y-3 text-xs">
                    <div className="font-semibold text-slate-900 flex items-center justify-between">
                      <span>{tpl.displayName}</span>
                      <span className="font-mono text-slate-500">{tpl.stages.length} stages</span>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-slate-600 mb-1">Target Closing Days</label>
                        <input
                          type="number"
                          value={tpl.defaultTargetDays}
                          onChange={(e) =>
                            handleTemplateFieldChange(dt, "defaultTargetDays", Number(e.target.value))
                          }
                          className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-slate-600 mb-1">Platform Fee (%)</label>
                        <input
                          type="number"
                          step="0.1"
                          value={tpl.platformFeePct}
                          onChange={(e) =>
                            handleTemplateFieldChange(dt, "platformFeePct", Number(e.target.value))
                          }
                          className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono"
                        />
                      </div>
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Required Approvals: {tpl.requiredApprovals.join(", ")}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* SECTION 2: LEGAL PROVIDER CREDENTIALS & APPROVAL QUEUE */}
        {!loading && section === "legal-providers" && (
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  BASL Attorney & Notary Public Credential Verification
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Only approved practitioners can accept client instructions or issue formal legal opinions.
                </p>
              </div>
              {legalConfig && (
                <button
                  type="button"
                  onClick={() => void handleSaveLegalConfig()}
                  className="px-4 py-2 text-xs font-medium bg-slate-900 text-white rounded-lg"
                >
                  Save Legal Policy
                </button>
              )}
            </div>

            {legalConfig && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-slate-50 border border-slate-200 rounded-lg p-4 text-xs">
                <label className="flex items-center gap-2 font-medium text-slate-800">
                  <input
                    type="checkbox"
                    checked={legalConfig.requireCredentialApprovalBeforeAssignment}
                    onChange={(e) =>
                      setLegalConfig({
                        ...legalConfig,
                        requireCredentialApprovalBeforeAssignment: e.target.checked,
                      })
                    }
                  />
                  Require Credential Approval Before Assignment
                </label>
                <label className="flex items-center gap-2 font-medium text-slate-800">
                  <input
                    type="checkbox"
                    checked={legalConfig.requireCustomerConsentBeforeCaseSharing}
                    onChange={(e) =>
                      setLegalConfig({
                        ...legalConfig,
                        requireCustomerConsentBeforeCaseSharing: e.target.checked,
                      })
                    }
                  />
                  Require Customer Consent Before Document Sharing
                </label>
                <div className="flex items-center gap-2 font-medium text-emerald-800">
                  <FiShield />
                  AI Legal Substitution Permanently Blocked
                </div>
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="py-2.5 px-4 font-medium">Practitioner</th>
                    <th className="py-2.5 px-4 font-medium">Type & Roll No.</th>
                    <th className="py-2.5 px-4 font-medium">Credential Status</th>
                    <th className="py-2.5 px-4 font-medium text-right">Compliance Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {legalProviders.map((prov) => (
                    <tr key={prov.id}>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{prov.fullName}</div>
                        <div className="text-slate-500">
                          {prov.firmName} · {prov.email}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono">
                        {prov.providerType} · {prov.barEnrollmentNumber}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`font-semibold ${
                            prov.credentialStatus === "APPROVED"
                              ? "text-green-700"
                              : prov.credentialStatus === "PENDING"
                              ? "text-amber-700"
                              : "text-red-700"
                          }`}
                        >
                          {prov.credentialStatus}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right space-x-2">
                        {prov.credentialStatus !== "APPROVED" && (
                          <button
                            type="button"
                            onClick={() => void handleReviewProvider(prov.id, "APPROVED")}
                            className="px-2.5 py-1 bg-green-700 text-white rounded inline-flex items-center gap-1"
                          >
                            <FiCheck />
                            Approve
                          </button>
                        )}
                        {prov.credentialStatus !== "SUSPENDED" && (
                          <button
                            type="button"
                            onClick={() => void handleReviewProvider(prov.id, "SUSPENDED")}
                            className="px-2.5 py-1 border border-red-300 text-red-700 rounded inline-flex items-center gap-1"
                          >
                            <FiX />
                            Suspend
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* SECTION 3: 11 LEGAL SERVICE CATEGORIES, FEES & SLA TARGETS */}
        {!loading && section === "legal-services" && (
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="text-base font-semibold text-slate-900 mb-4">
              Legal Service Categories, Default Fees & SLA Targets
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="py-2.5 px-4 font-medium">Service Category</th>
                    <th className="py-2.5 px-4 font-medium">Required Docs</th>
                    <th className="py-2.5 px-4 font-medium text-right">SLA (Hours)</th>
                    <th className="py-2.5 px-4 font-medium text-right">Default Fee (LKR)</th>
                    <th className="py-2.5 px-4 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {legalServices.map((svc) => (
                    <tr key={svc.serviceKey}>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{svc.title}</div>
                        <div className="text-slate-500">{svc.serviceKey}</div>
                      </td>
                      <td className="py-3 px-4 text-slate-600">
                        {svc.requiredDocuments.join(", ")}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        {svc.slaTargetHours}h
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-medium">
                        {svc.defaultFeeLkr.toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            void handleUpdateServiceFee(
                              svc,
                              svc.defaultFeeLkr + 2500,
                              svc.slaTargetHours
                            )
                          }
                          className="text-blue-700 hover:underline font-medium"
                        >
                          +2,500 LKR
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </AdminPortalShell>
  );
}
