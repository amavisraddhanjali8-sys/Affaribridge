import { useCallback, useEffect, useState } from "react";
import { App as AntdApp, Empty, Skeleton } from "antd";
import { FiRefreshCw, FiShield, FiSliders, FiTool } from "react-icons/fi";
import AdminPortalShell from "../../components/AdminPortalShell";
import AxiosConfig from "../../Context/AxiosConfig";
import type {
  PartnerCategory,
  PartnerMarketplaceAdminConfig,
  PartnerProfile,
  PartnerSettlement,
} from "../../../../shared/partnerMarketplaceDomain";
import type {
  MaintenanceLifecycleAdminConfig,
  MaintenancePriorityRule,
  WarrantyClaim,
} from "../../../../shared/maintenanceLifecycleDomain";

type AdminTab = "partners" | "maintenance" | "policies";

function formatLkr(amount: number) {
  return `LKR ${new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(Math.round(amount || 0))}`;
}

export default function PartnersAndLifecycleAdmin() {
  const { message } = AntdApp.useApp();
  const [tab, setTab] = useState<AdminTab>("partners");
  const [loading, setLoading] = useState(true);

  const [partners, setPartners] = useState<PartnerProfile[]>([]);
  const [partnerCategories, setPartnerCategories] = useState<PartnerCategory[]>([]);
  const [settlements, setSettlements] = useState<PartnerSettlement[]>([]);
  const [partnerConfig, setPartnerConfig] = useState<PartnerMarketplaceAdminConfig | null>(null);

  const [priorityRules, setPriorityRules] = useState<MaintenancePriorityRule[]>([]);
  const [warrantyClaims, setWarrantyClaims] = useState<WarrantyClaim[]>([]);
  const [lifecycleConfig, setLifecycleConfig] = useState<MaintenanceLifecycleAdminConfig | null>(null);

  const loadAdminData = useCallback(async () => {
    setLoading(true);
    try {
      const [partRes, catRes, admPartRes, maintCfgRes, warRes] = await Promise.all([
        AxiosConfig.get<{ partners: PartnerProfile[] }>("/v1/partners", {
          params: { includeUnverified: "true" },
        }),
        AxiosConfig.get<{ categories: PartnerCategory[] }>("/v1/partners/categories", {
          params: { includeInactive: "true" },
        }),
        AxiosConfig.get<{
          config: PartnerMarketplaceAdminConfig;
          settlements: PartnerSettlement[];
        }>("/v1/partners/admin-config"),
        AxiosConfig.get<{
          priorities: MaintenancePriorityRule[];
          adminConfig: MaintenanceLifecycleAdminConfig;
        }>("/v1/maintenance/config"),
        AxiosConfig.get<{ claims: WarrantyClaim[] }>("/v1/warranties"),
      ]);

      setPartners(partRes.data?.partners || []);
      setPartnerCategories(catRes.data?.categories || []);
      setPartnerConfig(admPartRes.data?.config || null);
      setSettlements(admPartRes.data?.settlements || []);
      setPriorityRules(maintCfgRes.data?.priorities || []);
      setLifecycleConfig(maintCfgRes.data?.adminConfig || null);
      setWarrantyClaims(warRes.data?.claims || []);
    } catch {
      message.error("Unable to load partner & lifecycle governance controls.");
    } finally {
      setLoading(false);
    }
  }, [message]);

  useEffect(() => {
    void loadAdminData();
  }, [loadAdminData]);

  const handlePartnerStatus = async (partnerId: string, status: "VERIFIED" | "SUSPENDED") => {
    try {
      await AxiosConfig.patch(`/v1/partners/${partnerId}/status`, { status });
      message.success(`Partner updated to ${status}.`);
      await loadAdminData();
    } catch {
      message.error("Failed to update partner status.");
    }
  };

  const handleIssueSettlement = async (partnerId: string) => {
    try {
      await AxiosConfig.post("/v1/partners/settlements", {
        partnerId,
        periodLabel: `Settlement ${new Date().toISOString().slice(0, 7)}`,
      });
      message.success("Settlement batch generated and marked PAID.");
      await loadAdminData();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      message.error(msg || "No accrued payouts pending for this partner.");
    }
  };

  const handleApproveClaim = async (claimId: string) => {
    try {
      await AxiosConfig.patch(`/v1/warranties/claims/${claimId}`, {
        status: "APPROVED",
        resolutionNotes: "Approved by governance review and recorded in Digital Property Passport.",
      });
      message.success("Warranty claim approved & synced to Passport.");
      await loadAdminData();
    } catch {
      message.error("Unable to approve warranty claim.");
    }
  };

  const handleTogglePartnerPolicy = async (
    field: "requireCredentialBeforeListing" | "requireDualSidedConflictDisclosure" | "prohibitUndisclosedReferralCharges",
    value: boolean
  ) => {
    try {
      const res = await AxiosConfig.patch<{ config: PartnerMarketplaceAdminConfig }>(
        "/v1/partners/admin-config",
        { [field]: value }
      );
      setPartnerConfig(res.data.config);
      message.success("Partner marketplace policy saved.");
    } catch {
      message.error("Unable to save policy.");
    }
  };

  const handleToggleLifecyclePolicy = async (
    field: "requireCustomerConfirmationBeforeClose" | "autoSyncCompletedToPassport",
    value: boolean
  ) => {
    try {
      const res = await AxiosConfig.patch<{ config: MaintenanceLifecycleAdminConfig }>(
        "/v1/maintenance/admin-config",
        { [field]: value }
      );
      setLifecycleConfig(res.data.config);
      message.success("Lifecycle policy saved.");
    } catch {
      message.error("Unable to save lifecycle policy.");
    }
  };

  return (
    <AdminPortalShell
      sectionTitle="Partners & Lifecycle Governance"
      stats={[
        { label: "Registered Partners", value: partners.length, tone: "navy" },
        { label: "Active Categories", value: partnerCategories.length, tone: "green" },
        { label: "Settlements", value: settlements.length, tone: "default" },
        { label: "Warranty Claims", value: warrantyClaims.length, tone: "default" },
      ]}
      actions={[
        {
          label: "Refresh",
          icon: <FiRefreshCw />,
          onClick: () => void loadAdminData(),
        },
      ]}
    >
      <div className="space-y-6">
        <div className="flex flex-wrap gap-2">
          {[
            { id: "partners" as const, label: "Partners, Credentials & Settlements", icon: <FiShield /> },
            { id: "maintenance" as const, label: "SLA Priorities & Warranty Claims", icon: <FiTool /> },
            { id: "policies" as const, label: "Commercial & Passport Policies", icon: <FiSliders /> },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium ${
                tab === item.id
                  ? "bg-slate-900 text-white"
                  : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
              }`}
            >
              {item.icon}
              {item.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <Skeleton active paragraph={{ rows: 5 }} />
          </div>
        ) : null}

        {!loading && tab === "partners" ? (
          <div className="space-y-6">
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
                <h2 className="text-base font-semibold text-slate-900">Partner Access & Verification Queue</h2>
                <span className="text-xs text-slate-500 tabular-nums">{partners.length} firms</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600 uppercase">
                    <tr>
                      <th className="px-4 py-3">Partner</th>
                      <th className="px-4 py-3">Category</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Disclosed Fee</th>
                      <th className="px-4 py-3 text-right">Governance Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 tabular-nums">
                    {partners.map((p) => (
                      <tr key={p.id}>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900">{p.businessName}</div>
                          <div className="text-xs text-slate-500 font-mono">
                            {p.partnerCode} · {p.registrationNumber}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-slate-700">{p.categoryCode}</td>
                        <td className="px-4 py-3 font-semibold text-slate-800">{p.status}</td>
                        <td className="px-4 py-3 text-right">{p.disclosedDefaultCommissionPct}%</td>
                        <td className="px-4 py-3 text-right space-x-2">
                          {p.status !== "VERIFIED" ? (
                            <button
                              type="button"
                              onClick={() => void handlePartnerStatus(p.id, "VERIFIED")}
                              className="px-2.5 py-1 text-xs font-semibold bg-emerald-700 text-white rounded"
                            >
                              Verify
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => void handlePartnerStatus(p.id, "SUSPENDED")}
                              className="px-2.5 py-1 text-xs font-medium text-rose-700 border border-rose-200 rounded"
                            >
                              Suspend
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void handleIssueSettlement(p.id)}
                            className="px-2.5 py-1 text-xs font-semibold bg-slate-900 text-white rounded"
                          >
                            Settle Accrued
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
                <h2 className="text-base font-semibold text-slate-900">13 Category Commission Caps & Quality Standards</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600 uppercase">
                    <tr>
                      <th className="px-4 py-3">Category</th>
                      <th className="px-4 py-3">Licensing Authority</th>
                      <th className="px-4 py-3 text-right">Default %</th>
                      <th className="px-4 py-3 text-right">Max Cap %</th>
                      <th className="px-4 py-3 text-right">Min Quality</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 tabular-nums">
                    {partnerCategories.map((c) => (
                      <tr key={c.code}>
                        <td className="px-4 py-2.5 font-medium text-slate-900">{c.name}</td>
                        <td className="px-4 py-2.5 text-slate-600">{c.licensingBody}</td>
                        <td className="px-4 py-2.5 text-right">{c.defaultCommissionRatePct}%</td>
                        <td className="px-4 py-2.5 text-right font-semibold">{c.maxAllowedCommissionPct}%</td>
                        <td className="px-4 py-2.5 text-right">{c.minQualityRating.toFixed(1)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : null}

        {!loading && tab === "maintenance" ? (
          <div className="space-y-6">
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200">
                <h2 className="text-base font-semibold text-slate-900">Priority Response & Escalation SLAs</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left tabular-nums">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600 uppercase">
                    <tr>
                      <th className="px-4 py-3">Priority</th>
                      <th className="px-4 py-3 text-right">Response SLA</th>
                      <th className="px-4 py-3 text-right">Resolution SLA</th>
                      <th className="px-4 py-3 text-right">Escalate After</th>
                      <th className="px-4 py-3">Escalation Target</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {priorityRules.map((pr) => (
                      <tr key={pr.code}>
                        <td className="px-4 py-3 font-semibold text-slate-900">{pr.label}</td>
                        <td className="px-4 py-3 text-right">{pr.responseTargetHours} hrs</td>
                        <td className="px-4 py-3 text-right">{pr.resolutionTargetHours} hrs</td>
                        <td className="px-4 py-3 text-right">{pr.escalationAfterHours} hrs</td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-600">{pr.escalateToRole}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
                <h2 className="text-base font-semibold text-slate-900">Submitted Property Warranty Claims</h2>
                <span className="text-xs text-slate-500 tabular-nums">{warrantyClaims.length} claims</span>
              </div>
              {warrantyClaims.length === 0 ? (
                <div className="p-8">
                  <Empty description="No open property warranty claims." />
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {warrantyClaims.map((cl) => (
                    <div key={cl.id} className="p-4 flex items-center justify-between gap-4 tabular-nums">
                      <div>
                        <p className="text-xs font-mono text-slate-500">
                          {cl.claimCode} · Incident {cl.incidentDate} · {cl.status}
                        </p>
                        <p className="text-sm font-semibold text-slate-900">{cl.issueDescription}</p>
                        <p className="text-xs text-slate-600">
                          Claimant: {cl.claimantName} · Requested {formatLkr(cl.claimAmountLkr)}
                        </p>
                      </div>
                      {cl.status === "SUBMITTED" ? (
                        <button
                          type="button"
                          onClick={() => void handleApproveClaim(cl.id)}
                          className="px-3 py-1.5 text-xs font-semibold bg-emerald-700 text-white rounded"
                        >
                          Approve & Sync Passport
                        </button>
                      ) : (
                        <span className="text-xs font-semibold text-emerald-700">{cl.status}</span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : null}

        {!loading && tab === "policies" ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <h2 className="text-base font-semibold text-slate-900">Partner Marketplace Safeguards</h2>
              {partnerConfig ? (
                <div className="space-y-3 text-sm">
                  <label className="flex items-center justify-between gap-3">
                    <span>Require verified credential before service listing</span>
                    <input
                      type="checkbox"
                      checked={partnerConfig.requireCredentialBeforeListing}
                      onChange={(e) =>
                        void handleTogglePartnerPolicy(
                          "requireCredentialBeforeListing",
                          e.target.checked
                        )
                      }
                    />
                  </label>
                  <label className="flex items-center justify-between gap-3">
                    <span>Require dual-sided conflict of interest disclosure</span>
                    <input
                      type="checkbox"
                      checked={partnerConfig.requireDualSidedConflictDisclosure}
                      onChange={(e) =>
                        void handleTogglePartnerPolicy(
                          "requireDualSidedConflictDisclosure",
                          e.target.checked
                        )
                      }
                    />
                  </label>
                  <label className="flex items-center justify-between gap-3">
                    <span>Prohibit undisclosed referral charges</span>
                    <input
                      type="checkbox"
                      checked={partnerConfig.prohibitUndisclosedReferralCharges}
                      onChange={(e) =>
                        void handleTogglePartnerPolicy(
                          "prohibitUndisclosedReferralCharges",
                          e.target.checked
                        )
                      }
                    />
                  </label>
                </div>
              ) : null}
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <h2 className="text-base font-semibold text-slate-900">
                Lifecycle & Digital Property Passport Rules
              </h2>
              {lifecycleConfig ? (
                <div className="space-y-3 text-sm">
                  <label className="flex items-center justify-between gap-3">
                    <span>Require customer confirmation before closing maintenance ticket</span>
                    <input
                      type="checkbox"
                      checked={lifecycleConfig.requireCustomerConfirmationBeforeClose}
                      onChange={(e) =>
                        void handleToggleLifecyclePolicy(
                          "requireCustomerConfirmationBeforeClose",
                          e.target.checked
                        )
                      }
                    />
                  </label>
                  <label className="flex items-center justify-between gap-3">
                    <span>Auto-sync completed repairs, renovations & claims to Digital Property Passport</span>
                    <input
                      type="checkbox"
                      checked={lifecycleConfig.autoSyncCompletedToPassport}
                      onChange={(e) =>
                        void handleToggleLifecyclePolicy(
                          "autoSyncCompletedToPassport",
                          e.target.checked
                        )
                      }
                    />
                  </label>
                </div>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>
    </AdminPortalShell>
  );
}
