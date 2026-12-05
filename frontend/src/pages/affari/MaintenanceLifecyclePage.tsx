import { useCallback, useEffect, useState } from "react";
import { App as AntdApp, Empty, Modal, Skeleton } from "antd";
import {
  FiActivity,
  FiCalendar,
  FiCheckCircle,
  FiClock,
  FiLayers,
  FiPlus,
  FiShield,
  FiTool,
} from "react-icons/fi";
import AxiosConfig from "../../Context/AxiosConfig";
import { useAuth } from "../../Context/AuthContext";
import type {
  AfterSalesCase,
  AssetServiceHistoryEntry,
  MaintenanceAsset,
  MaintenanceCategory,
  MaintenancePriorityCode,
  MaintenancePriorityRule,
  MaintenanceQuote,
  MaintenanceRequest,
  MaintenanceSchedule,
  MaintenanceServiceType,
  PropertyWarranty,
  RenovationProject,
  WarrantyClaim,
} from "../../../../shared/maintenanceLifecycleDomain";

type LifecycleTab = "maintenance" | "renovations" | "assets-warranties";

function formatLkr(amount: number) {
  return `LKR ${new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(Math.round(amount || 0))}`;
}

export default function MaintenanceLifecyclePage() {
  const { message } = AntdApp.useApp();
  const { user } = useAuth();

  const [tab, setTab] = useState<LifecycleTab>("maintenance");
  const [loading, setLoading] = useState(true);
  const [categories, setCategories] = useState<MaintenanceCategory[]>([]);
  const [priorities, setPriorities] = useState<MaintenancePriorityRule[]>([]);
  const [requests, setRequests] = useState<Array<MaintenanceRequest & { quotes?: MaintenanceQuote[] }>>([]);
  const [schedules, setSchedules] = useState<MaintenanceSchedule[]>([]);
  const [assets, setAssets] = useState<Array<MaintenanceAsset & { serviceHistory?: AssetServiceHistoryEntry[] }>>([]);
  const [renovations, setRenovations] = useState<
    Array<
      RenovationProject & {
        financialSummary?: {
          approvedBudgetLkr: number;
          spentTotalLkr: number;
          remainingBudgetLkr: number;
          budgetUtilizationPct: number;
        };
      }
    >
  >([]);
  const [warranties, setWarranties] = useState<PropertyWarranty[]>([]);
  const [claims, setClaims] = useState<WarrantyClaim[]>([]);
  const [afterSalesCases, setAfterSalesCases] = useState<AfterSalesCase[]>([]);

  // Modals
  const [issueOpen, setIssueOpen] = useState(false);
  const [renovationOpen, setRenovationOpen] = useState(false);
  const [expenseProject, setExpenseProject] = useState<RenovationProject | null>(null);
  const [claimWarranty, setClaimWarranty] = useState<PropertyWarranty | null>(null);

  // Forms
  const [issuePropertyId, setIssuePropertyId] = useState("pass-001");
  const [issueServiceType, setIssueServiceType] = useState<MaintenanceServiceType>("EMERGENCY_REPAIR");
  const [issuePriority, setIssuePriority] = useState<MaintenancePriorityCode>("HIGH");
  const [issueTitle, setIssueTitle] = useState("");
  const [issueLocation, setIssueLocation] = useState("");
  const [issueDescription, setIssueDescription] = useState("");
  const [issuePhotoUrl, setIssuePhotoUrl] = useState("/assets/reference/reference_villa_main.jpg");
  const [issueVideoUrl, setIssueVideoUrl] = useState("");

  const [renTitle, setRenTitle] = useState("");
  const [renPropertyId, setRenPropertyId] = useState("pass-001");
  const [renBudget, setRenBudget] = useState(1250000);
  const [renTargetDate, setRenTargetDate] = useState("2026-12-30");
  const [renScope, setRenScope] = useState("");

  const [expCategory, setExpCategory] = useState<
    "MATERIALS" | "LABOR" | "PERMITS" | "DESIGN" | "FIXTURES"
  >("MATERIALS");
  const [expVendor, setExpVendor] = useState("");
  const [expDesc, setExpDesc] = useState("");
  const [expAmount, setExpAmount] = useState(85000);

  const [claimIncidentDate, setClaimIncidentDate] = useState(new Date().toISOString().slice(0, 10));
  const [claimAmount, setClaimAmount] = useState(95000);
  const [claimDesc, setClaimDesc] = useState("");

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [cfgRes, schRes, astRes, warRes] = await Promise.all([
        AxiosConfig.get<{ categories: MaintenanceCategory[]; priorities: MaintenancePriorityRule[] }>(
          "/v1/maintenance/config"
        ),
        AxiosConfig.get<{ schedules: MaintenanceSchedule[] }>("/v1/maintenance/schedules"),
        AxiosConfig.get<{ assets: Array<MaintenanceAsset & { serviceHistory?: AssetServiceHistoryEntry[] }> }>(
          "/v1/assets"
        ),
        AxiosConfig.get<{ warranties: PropertyWarranty[]; claims: WarrantyClaim[] }>("/v1/warranties"),
      ]);
      setCategories(cfgRes.data?.categories || []);
      setPriorities(cfgRes.data?.priorities || []);
      setSchedules(schRes.data?.schedules || []);
      setAssets(astRes.data?.assets || []);
      setWarranties(warRes.data?.warranties || []);
      setClaims(warRes.data?.claims || []);

      if (user) {
        const [reqRes, renRes, ascRes] = await Promise.all([
          AxiosConfig.get<{ requests: Array<MaintenanceRequest & { quotes?: MaintenanceQuote[] }> }>(
            "/v1/maintenance/requests"
          ).catch(() => ({ data: { requests: [] } })),
          AxiosConfig.get<{ renovations: RenovationProject[] }>("/v1/renovations").catch(() => ({
            data: { renovations: [] },
          })),
          AxiosConfig.get<{ cases: AfterSalesCase[] }>("/v1/after-sales").catch(() => ({
            data: { cases: [] },
          })),
        ]);
        setRequests(reqRes.data?.requests || []);
        setRenovations(renRes.data?.renovations || []);
        setAfterSalesCases(ascRes.data?.cases || []);
      }
    } catch {
      message.error("Failed to load maintenance & property lifecycle records.");
    } finally {
      setLoading(false);
    }
  }, [user, message]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleReportIssue = async () => {
    if (!user) {
      message.warning("Sign in to submit a maintenance or after-sales request.");
      return;
    }
    try {
      const res = await AxiosConfig.post<{ request: MaintenanceRequest }>("/v1/maintenance/requests", {
        propertyId: issuePropertyId,
        propertyTitle: `Property ${issuePropertyId}`,
        serviceType: issueServiceType,
        priorityCode: issuePriority,
        title: issueTitle,
        locationInProperty: issueLocation,
        description: issueDescription,
        photoUrls: issuePhotoUrl.trim() ? [issuePhotoUrl.trim()] : [],
        videoUrls: issueVideoUrl.trim() ? [issueVideoUrl.trim()] : [],
      });
      message.success(`Ticket ${res.data.request.ticketCode} created with SLA deadlines.`);
      setIssueOpen(false);
      setIssueTitle("");
      setIssueDescription("");
      await loadAll();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      message.error(msg || "Unable to submit issue.");
    }
  };

  const handleApproveQuote = async (quoteId: string) => {
    try {
      await AxiosConfig.post(`/v1/maintenance/quotes/${quoteId}/approve`, {});
      message.success("Maintenance quotation approved.");
      await loadAll();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      message.error(msg || "Could not approve quote.");
    }
  };

  const handleConfirmRequest = async (requestId: string) => {
    try {
      await AxiosConfig.post(`/v1/maintenance/requests/${requestId}/confirm`, {
        rating: 5,
        feedbackNote: "Verified complete and recorded into Digital Property Passport.",
      });
      message.success("Completion confirmed & synced to Digital Property Passport.");
      await loadAll();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      message.error(msg || "Confirmation failed.");
    }
  };

  const handleRunSchedule = async (scheduleId: string) => {
    if (!user) {
      message.warning("Sign in to trigger scheduled maintenance tasks.");
      return;
    }
    try {
      const res = await AxiosConfig.post<{ generatedRequest: MaintenanceRequest }>(
        `/v1/maintenance/schedules/${scheduleId}/execute`,
        {}
      );
      message.success(`Generated scheduled ticket ${res.data.generatedRequest.ticketCode}.`);
      await loadAll();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      message.error(msg || "Schedule execution failed.");
    }
  };

  const handleCreateRenovation = async () => {
    if (!user) {
      message.warning("Sign in required.");
      return;
    }
    try {
      await AxiosConfig.post("/v1/renovations", {
        propertyId: renPropertyId,
        propertyTitle: `Property ${renPropertyId}`,
        title: renTitle,
        approvedBudgetLkr: renBudget,
        targetCompletionDate: renTargetDate,
        scopeSummary: renScope,
        milestones: [
          { title: "Preparation & Permits", targetDate: renTargetDate, budgetAllocationLkr: renBudget * 0.4 },
          { title: "Execution & Final Handover", targetDate: renTargetDate, budgetAllocationLkr: renBudget * 0.6 },
        ],
      });
      message.success("Renovation project created.");
      setRenovationOpen(false);
      setRenTitle("");
      await loadAll();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      message.error(msg || "Could not create renovation project.");
    }
  };

  const handleAddExpense = async () => {
    if (!expenseProject) return;
    try {
      await AxiosConfig.post(`/v1/renovations/${expenseProject.id}/expenses`, {
        category: expCategory,
        vendorName: expVendor,
        description: expDesc,
        amountLkr: expAmount,
      });
      message.success("Renovation expense recorded.");
      setExpenseProject(null);
      setExpVendor("");
      setExpDesc("");
      await loadAll();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      message.error(msg || "Could not record expense.");
    }
  };

  const handleCompleteRenovation = async (projectId: string) => {
    try {
      await AxiosConfig.patch(`/v1/renovations/${projectId}`, { status: "COMPLETED" });
      message.success("Renovation closed & synced to Digital Property Passport.");
      await loadAll();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      message.error(msg || "Failed to update renovation status.");
    }
  };

  const handleSubmitClaim = async () => {
    if (!claimWarranty) return;
    try {
      await AxiosConfig.post("/v1/warranties/claims", {
        warrantyId: claimWarranty.id,
        incidentDate: claimIncidentDate,
        claimAmountLkr: claimAmount,
        issueDescription: claimDesc,
      });
      message.success("Warranty claim submitted.");
      setClaimWarranty(null);
      setClaimDesc("");
      await loadAll();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      message.error(msg || "Warranty claim failed.");
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-16">
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                Affari Bridge · Property Care & Digital Passport Ledger
              </p>
              <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
                Maintenance, Renovations & After-Sales Services
              </h1>
              <p className="text-sm text-slate-600 mt-1 max-w-3xl">
                Report emergency or scheduled issues with photo/video evidence, track SLA response
                targets, manage renovation budgets, monitor assets & warranties, and auto-sync
                completed records into your Digital Property Passport.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => setRenovationOpen(true)}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap"
              >
                New Renovation
              </button>
              <button
                type="button"
                onClick={() => setIssueOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 whitespace-nowrap"
              >
                <FiPlus />
                Report Maintenance Issue
              </button>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-2 border-t border-slate-200 pt-4">
            {[
              { id: "maintenance" as const, label: "Requests, SLAs & After-Sales", icon: <FiTool /> },
              { id: "renovations" as const, label: "Renovations & Expenses", icon: <FiLayers /> },
              { id: "assets-warranties" as const, label: "Schedules, Assets & Warranties", icon: <FiShield /> },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                  tab === item.id
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {item.icon}
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-6 space-y-6">
        {loading ? (
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <Skeleton active paragraph={{ rows: 5 }} />
          </div>
        ) : null}

        {!loading && tab === "maintenance" ? (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              {priorities.map((pr) => (
                <div key={pr.code} className="bg-white border border-slate-200 rounded-xl p-4 tabular-nums">
                  <p className="text-xs font-mono text-slate-500">{pr.code}</p>
                  <p className="text-sm font-semibold text-slate-900 mt-0.5">{pr.label}</p>
                  <p className="text-xs text-slate-600 mt-2 flex items-center gap-1.5">
                    <FiClock className="text-emerald-700" />
                    Response {pr.responseTargetHours}h · Resolution {pr.resolutionTargetHours}h
                  </p>
                </div>
              ))}
            </div>

            {!user ? (
              <div className="bg-white border border-slate-200 rounded-xl p-6 text-sm text-slate-600">
                Sign in to view your property maintenance tickets, approve partner quotes, or confirm
                repairs for Digital Property Passport logging.
              </div>
            ) : (
              <>
                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
                    <h2 className="text-base font-semibold text-slate-900">
                      Maintenance & Service Requests
                    </h2>
                    <span className="text-xs text-slate-500 tabular-nums">{requests.length} tickets</span>
                  </div>
                  {requests.length === 0 ? (
                    <div className="p-8">
                      <Empty description="No maintenance tickets logged yet." />
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {requests.map((r) => (
                        <div key={r.id} className="p-5 space-y-3">
                          <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-3">
                            <div>
                              <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-500">
                                <span>{r.ticketCode}</span>
                                <span>·</span>
                                <span className="font-semibold text-slate-800">{r.priorityCode}</span>
                                <span>·</span>
                                <span>{r.serviceType}</span>
                                <span>·</span>
                                <span className="text-slate-800 font-semibold">{r.status}</span>
                                {r.passportSyncedRecordId ? (
                                  <span className="text-emerald-700 font-semibold">
                                    · Passport Record {r.passportSyncedRecordId}
                                  </span>
                                ) : null}
                              </div>
                              <h3 className="text-base font-semibold text-slate-900 mt-1">{r.title}</h3>
                              <p className="text-sm text-slate-600 mt-0.5">{r.description}</p>
                              <p className="text-xs text-slate-500 mt-1 tabular-nums">
                                Property: {r.propertyTitle} ({r.locationInProperty}) · Est.{" "}
                                {formatLkr(r.estimatedCostLkr)} · Photos {r.photoUrls.length} · Videos{" "}
                                {r.videoUrls.length}
                              </p>
                            </div>
                            <div className="flex flex-wrap gap-2 shrink-0">
                              {r.status !== "COMPLETED" ? (
                                <button
                                  type="button"
                                  onClick={() => void handleConfirmRequest(r.id)}
                                  className="px-3 py-1.5 text-xs font-semibold bg-emerald-700 text-white rounded-md hover:bg-emerald-800"
                                >
                                  Confirm & Sync Passport
                                </button>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                                  <FiCheckCircle />
                                  Completed
                                </span>
                              )}
                            </div>
                          </div>

                          {r.quotes && r.quotes.length > 0 ? (
                            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-2">
                              <p className="text-xs font-semibold text-slate-700">Partner Quotations</p>
                              {r.quotes.map((q) => (
                                <div
                                  key={q.id}
                                  className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums"
                                >
                                  <div>
                                    <span className="font-semibold text-slate-900">
                                      {q.quoteCode} ({q.partnerName})
                                    </span>
                                    <span className="text-slate-600 ml-2">{q.scopeNotes}</span>
                                  </div>
                                  <div className="flex items-center gap-3">
                                    <span className="font-bold text-slate-900">{formatLkr(q.totalLkr)}</span>
                                    {q.status === "SUBMITTED" ? (
                                      <button
                                        type="button"
                                        onClick={() => void handleApproveQuote(q.id)}
                                        className="px-2.5 py-1 bg-slate-900 text-white rounded text-xs font-semibold"
                                      >
                                        Approve Quote
                                      </button>
                                    ) : (
                                      <span className="font-semibold text-emerald-700">{q.status}</span>
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
                    <h2 className="text-base font-semibold text-slate-900">After-Sales Handover & Support Cases</h2>
                    <span className="text-xs text-slate-500 tabular-nums">{afterSalesCases.length} cases</span>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {afterSalesCases.map((c) => (
                      <div key={c.id} className="p-4 flex items-center justify-between gap-4">
                        <div>
                          <p className="text-xs font-mono text-slate-500">
                            {c.caseCode} · {c.caseType} · {c.status}
                          </p>
                          <p className="text-sm font-semibold text-slate-900 mt-0.5">{c.subject}</p>
                          <p className="text-xs text-slate-600">{c.description}</p>
                        </div>
                        <span className="text-xs text-slate-500 shrink-0">{c.assignedCoordinator}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        ) : null}

        {!loading && tab === "renovations" ? (
          <div className="space-y-6">
            {!user ? (
              <div className="bg-white border border-slate-200 rounded-xl p-6 text-sm text-slate-600">
                Sign in to manage renovation milestones, itemized expenses, and Digital Property
                Passport synchronization.
              </div>
            ) : renovations.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-8">
                <Empty description="No renovation projects created yet." />
              </div>
            ) : (
              renovations.map((ren) => {
                const fin = ren.financialSummary || {
                  approvedBudgetLkr: ren.approvedBudgetLkr,
                  spentTotalLkr: ren.spentTotalLkr,
                  remainingBudgetLkr: ren.approvedBudgetLkr - ren.spentTotalLkr,
                  budgetUtilizationPct:
                    ren.approvedBudgetLkr > 0
                      ? Math.round((ren.spentTotalLkr / ren.approvedBudgetLkr) * 100)
                      : 0,
                };
                return (
                  <div key={ren.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                    <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-3">
                      <div>
                        <p className="text-xs font-mono text-slate-500">
                          {ren.projectCode} · {ren.status}
                          {ren.passportSyncedRecordId
                            ? ` · Passport Synced (${ren.passportSyncedRecordId})`
                            : ""}
                        </p>
                        <h3 className="text-lg font-semibold text-slate-900 mt-0.5">{ren.title}</h3>
                        <p className="text-sm text-slate-600">{ren.scopeSummary}</p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => setExpenseProject(ren)}
                          className="px-3 py-1.5 text-xs font-semibold border border-slate-300 rounded-md hover:bg-slate-50"
                        >
                          + Log Expense
                        </button>
                        {ren.status !== "COMPLETED" ? (
                          <button
                            type="button"
                            onClick={() => void handleCompleteRenovation(ren.id)}
                            className="px-3 py-1.5 text-xs font-semibold bg-emerald-700 text-white rounded-md hover:bg-emerald-800"
                          >
                            Mark Completed & Sync Passport
                          </button>
                        ) : null}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs tabular-nums">
                      <div>
                        <span className="text-slate-500 block">Approved Budget</span>
                        <span className="text-sm font-bold text-slate-900">
                          {formatLkr(fin.approvedBudgetLkr)}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Spent to Date ({fin.budgetUtilizationPct}%)</span>
                        <span className="text-sm font-bold text-slate-900">
                          {formatLkr(fin.spentTotalLkr)}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Remaining</span>
                        <span className="text-sm font-bold text-emerald-700">
                          {formatLkr(fin.remainingBudgetLkr)}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                      <div className="border border-slate-200 rounded-lg p-3">
                        <p className="font-semibold text-slate-800 mb-2">Milestones</p>
                        {ren.milestones.map((m) => (
                          <div key={m.id} className="flex items-center justify-between py-1 tabular-nums">
                            <span>
                              {m.sequence}. {m.title}
                            </span>
                            <span className="font-mono text-slate-600">{m.status}</span>
                          </div>
                        ))}
                      </div>
                      <div className="border border-slate-200 rounded-lg p-3">
                        <p className="font-semibold text-slate-800 mb-2">Itemized Expenses</p>
                        {ren.expenses.map((e) => (
                          <div key={e.id} className="flex items-center justify-between py-1 tabular-nums">
                            <span className="text-slate-700">
                              {e.vendorName} — {e.description}
                            </span>
                            <span className="font-semibold text-slate-900">{formatLkr(e.amountLkr)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        ) : null}

        {!loading && tab === "assets-warranties" ? (
          <div className="space-y-6">
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
                <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                  <FiCalendar className="text-emerald-700" />
                  Recurring Preventive Maintenance Plans
                </h2>
                <span className="text-xs text-slate-500 tabular-nums">{schedules.length} active plans</span>
              </div>
              <div className="divide-y divide-slate-100">
                {schedules.map((s) => (
                  <div key={s.id} className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div>
                      <p className="text-xs font-mono text-slate-500">
                        {s.scheduleCode} · {s.frequency} · Next Due {s.nextDueDate}
                      </p>
                      <p className="text-sm font-semibold text-slate-900 mt-0.5">{s.title}</p>
                      <p className="text-xs text-slate-600">
                        {s.propertyTitle} · Est. {formatLkr(s.estimatedCostLkr)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleRunSchedule(s.id)}
                      className="px-3 py-1.5 text-xs font-semibold bg-slate-900 text-white rounded-md hover:bg-slate-800 whitespace-nowrap"
                    >
                      Trigger Scheduled Service
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
                  <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                    <FiActivity className="text-emerald-700" />
                    Property Assets & Service History
                  </h2>
                  <span className="text-xs text-slate-500 tabular-nums">{assets.length} assets</span>
                </div>
                <div className="divide-y divide-slate-100">
                  {assets.map((a) => (
                    <div key={a.id} className="p-4 space-y-2">
                      <div className="flex items-start justify-between">
                        <div>
                          <p className="text-xs font-mono text-slate-500">
                            {a.assetCode} · {a.manufacturer} {a.modelNumber}
                          </p>
                          <p className="text-sm font-semibold text-slate-900">{a.name}</p>
                        </div>
                        <span className="text-xs font-semibold text-emerald-700">{a.conditionStatus}</span>
                      </div>
                      {a.serviceHistory && a.serviceHistory.length > 0 ? (
                        <div className="bg-slate-50 border border-slate-200 rounded p-2.5 text-xs space-y-1 tabular-nums">
                          {a.serviceHistory.map((h) => (
                            <div key={h.id} className="flex justify-between gap-2">
                              <span className="text-slate-700">
                                {h.serviceDate}: {h.summary}
                              </span>
                              <span className="font-semibold text-slate-900">{formatLkr(h.costLkr)}</span>
                            </div>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
                  <h2 className="text-base font-semibold text-slate-900">Property Warranties & Claims</h2>
                  <span className="text-xs text-slate-500 tabular-nums">
                    {warranties.length} policies · {claims.length} claims
                  </span>
                </div>
                <div className="divide-y divide-slate-100">
                  {warranties.map((w) => (
                    <div key={w.id} className="p-4 flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-mono text-slate-500">
                          {w.warrantyCode} · Expires {w.expiryDate} · {w.status}
                        </p>
                        <p className="text-sm font-semibold text-slate-900 mt-0.5">{w.title}</p>
                        <p className="text-xs text-slate-600">{w.coverageScope}</p>
                        <p className="text-xs text-slate-500 mt-1 tabular-nums">
                          Max Coverage {formatLkr(w.maxCoverageLkr)} · {w.providerName}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setClaimWarranty(w)}
                        className="px-3 py-1.5 text-xs font-semibold border border-slate-300 rounded-md hover:bg-slate-50 shrink-0"
                      >
                        File Claim
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </div>

      {/* Report Issue Modal */}
      <Modal
        open={issueOpen}
        title="Report Property Maintenance or Service Issue"
        onCancel={() => setIssueOpen(false)}
        onOk={() => void handleReportIssue()}
        okText="Submit Ticket"
      >
        <div className="space-y-3 pt-2">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-slate-700 block mb-1">Service Category</label>
              <select
                value={issueServiceType}
                onChange={(e) => setIssueServiceType(e.target.value as MaintenanceServiceType)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {categories.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-slate-700 block mb-1">Priority</label>
              <select
                value={issuePriority}
                onChange={(e) => setIssuePriority(e.target.value as MaintenancePriorityCode)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="EMERGENCY">EMERGENCY (2h SLA)</option>
                <option value="HIGH">HIGH (8h SLA)</option>
                <option value="MEDIUM">MEDIUM (24h SLA)</option>
                <option value="LOW">LOW (72h SLA)</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-slate-700 block mb-1">Property / Passport ID</label>
              <input
                value={issuePropertyId}
                onChange={(e) => setIssuePropertyId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-700 block mb-1">Room / Area</label>
              <input
                value={issueLocation}
                onChange={(e) => setIssueLocation(e.target.value)}
                placeholder="e.g. Rooftop, Kitchen"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>
          <div>
            <label className="text-xs font-medium text-slate-700 block mb-1">Issue Title</label>
            <input
              value={issueTitle}
              onChange={(e) => setIssueTitle(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-700 block mb-1">Description</label>
            <textarea
              rows={2}
              value={issueDescription}
              onChange={(e) => setIssueDescription(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-700 block mb-1">Photo Evidence URL</label>
            <input
              value={issuePhotoUrl}
              onChange={(e) => setIssuePhotoUrl(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-700 block mb-1">Video Evidence URL (Optional)</label>
            <input
              value={issueVideoUrl}
              onChange={(e) => setIssueVideoUrl(e.target.value)}
              placeholder="https://... or /uploads/clip.mp4"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
        </div>
      </Modal>

      {/* New Renovation Modal */}
      <Modal
        open={renovationOpen}
        title="Start Property Renovation Project"
        onCancel={() => setRenovationOpen(false)}
        onOk={() => void handleCreateRenovation()}
        okText="Create Project"
      >
        <div className="space-y-3 pt-2">
          <div>
            <label className="text-xs font-medium text-slate-700 block mb-1">Project Title</label>
            <input
              value={renTitle}
              onChange={(e) => setRenTitle(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-slate-700 block mb-1">Property ID</label>
              <input
                value={renPropertyId}
                onChange={(e) => setRenPropertyId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-700 block mb-1">Approved Budget (LKR)</label>
              <input
                type="number"
                value={renBudget}
                onChange={(e) => setRenBudget(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums"
              />
            </div>
          </div>
          <div>
            <label className="text-xs font-medium text-slate-700 block mb-1">Target Completion Date</label>
            <input
              type="date"
              value={renTargetDate}
              onChange={(e) => setRenTargetDate(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-700 block mb-1">Scope Summary</label>
            <textarea
              rows={2}
              value={renScope}
              onChange={(e) => setRenScope(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
        </div>
      </Modal>

      {/* Log Expense Modal */}
      <Modal
        open={Boolean(expenseProject)}
        title={`Log Renovation Expense · ${expenseProject?.projectCode || ""}`}
        onCancel={() => setExpenseProject(null)}
        onOk={() => void handleAddExpense()}
        okText="Record Expense"
      >
        <div className="space-y-3 pt-2">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-slate-700 block mb-1">Category</label>
              <select
                value={expCategory}
                onChange={(e) =>
                  setExpCategory(
                    e.target.value as "MATERIALS" | "LABOR" | "PERMITS" | "DESIGN" | "FIXTURES"
                  )
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="MATERIALS">Materials</option>
                <option value="LABOR">Labor</option>
                <option value="PERMITS">Permits</option>
                <option value="DESIGN">Design</option>
                <option value="FIXTURES">Fixtures</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-slate-700 block mb-1">Amount (LKR)</label>
              <input
                type="number"
                value={expAmount}
                onChange={(e) => setExpAmount(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums"
              />
            </div>
          </div>
          <div>
            <label className="text-xs font-medium text-slate-700 block mb-1">Vendor / Contractor</label>
            <input
              value={expVendor}
              onChange={(e) => setExpVendor(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-700 block mb-1">Description</label>
            <input
              value={expDesc}
              onChange={(e) => setExpDesc(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
        </div>
      </Modal>

      {/* Warranty Claim Modal */}
      <Modal
        open={Boolean(claimWarranty)}
        title={`Submit Warranty Claim · ${claimWarranty?.warrantyCode || ""}`}
        onCancel={() => setClaimWarranty(null)}
        onOk={() => void handleSubmitClaim()}
        okText="Submit Claim"
      >
        <div className="space-y-3 pt-2">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-slate-700 block mb-1">Incident Date</label>
              <input
                type="date"
                value={claimIncidentDate}
                onChange={(e) => setClaimIncidentDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-700 block mb-1">Claim Amount (LKR)</label>
              <input
                type="number"
                value={claimAmount}
                onChange={(e) => setClaimAmount(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums"
              />
            </div>
          </div>
          <div>
            <label className="text-xs font-medium text-slate-700 block mb-1">Defect / Issue Description</label>
            <textarea
              rows={3}
              value={claimDesc}
              onChange={(e) => setClaimDesc(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
        </div>
      </Modal>
    </div>
  );
}
