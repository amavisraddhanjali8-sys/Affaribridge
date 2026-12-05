import React, { useCallback, useEffect, useState } from "react";
import { App as AntdApp, Empty, Modal, Skeleton } from "antd";
import {
  FiCheckCircle,
  FiClipboard,
  FiCreditCard,
  FiDollarSign,
  FiHome,
  FiKey,
  FiRefreshCw,
  FiShield,
  FiTool,
} from "react-icons/fi";
import AxiosConfig from "../../Context/AxiosConfig";
import { useAuth } from "../../Context/AuthContext";
import {
  TENANCY_FAIR_LAWFUL_NOTICE,
  type DepositAdjustmentRecord,
  type MoveInspectionRecord,
  type RentReviewRecord,
  type RentalApplicationRecord,
  type RentalDepositRecord,
  type RentalInvoiceRecord,
  type RentalPaymentRecord,
  type RentalReceiptRecord,
  type RentalUnitRecord,
  type TenancyAgreementRecord,
  type TenancyNoticeRecord,
} from "../../../../shared/rentalTenancyDomain";

type RentalTab = "units" | "landlord" | "tenant";

interface TenancyWorkspaceBundle {
  tenancy: TenancyAgreementRecord;
  invoices: RentalInvoiceRecord[];
  totalOutstandingLkr: number;
  payments: RentalPaymentRecord[];
  receipts: RentalReceiptRecord[];
  deposit: RentalDepositRecord | null;
  depositAdjustments: DepositAdjustmentRecord[];
  rentReviews: RentReviewRecord[];
  notices: TenancyNoticeRecord[];
  moveInInspections: MoveInspectionRecord[];
  moveOutInspections: MoveInspectionRecord[];
}

function formatLkr(amount: number) {
  return `LKR ${new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(Math.round(amount || 0))}`;
}

export default function RentalsPage() {
  const { message } = AntdApp.useApp();
  const { user } = useAuth();

  const [tab, setTab] = useState<RentalTab>("units");
  const [loading, setLoading] = useState(true);
  const [units, setUnits] = useState<RentalUnitRecord[]>([]);
  const [applications, setApplications] = useState<RentalApplicationRecord[]>([]);
  const [tenancies, setTenancies] = useState<TenancyAgreementRecord[]>([]);
  const [selectedTenancyId, setSelectedTenancyId] = useState<number | null>(null);
  const [workspace, setWorkspace] = useState<TenancyWorkspaceBundle | null>(null);

  // Application Modal
  const [applyUnit, setApplyUnit] = useState<RentalUnitRecord | null>(null);
  const [appForm, setAppForm] = useState({
    intendedMoveInDate: "2027-01-15",
    leaseDurationMonths: 12,
    monthlyIncomeLkr: 950_000,
    occupantsCount: 2,
    occupation: "Software Engineering Manager",
    employerName: "Colombo Tech Systems",
    screeningConsentGranted: false,
  });

  // Payment & Maintenance Forms
  const [billingPeriod, setBillingPeriod] = useState("2027-01");
  const [maintenanceForm, setMaintenanceForm] = useState({
    title: "",
    message: "",
    priority: "MEDIUM" as TenancyNoticeRecord["priority"],
  });

  const loadWorkspace = useCallback(
    async (tenancyId: number) => {
      try {
        const res = await AxiosConfig.get<TenancyWorkspaceBundle>(`/v1/tenancies/${tenancyId}`);
        setWorkspace(res.data);
      } catch {
        setWorkspace(null);
      }
    },
    []
  );

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const unitRes = await AxiosConfig.get<{ units: RentalUnitRecord[] }>("/v1/rentals/units");
      setUnits(unitRes.data.units || []);

      if (user) {
        const [appRes, tenRes] = await Promise.all([
          AxiosConfig.get<{ applications: RentalApplicationRecord[] }>("/v1/rentals/applications").catch(() => ({
            data: { applications: [] },
          })),
          AxiosConfig.get<{ tenancies: TenancyAgreementRecord[] }>("/v1/tenancies").catch(() => ({
            data: { tenancies: [] },
          })),
        ]);
        setApplications(appRes.data.applications || []);
        const tList = tenRes.data.tenancies || [];
        setTenancies(tList);
        if (tList.length > 0) {
          const targetId = selectedTenancyId || tList[0].id;
          setSelectedTenancyId(targetId);
          await loadWorkspace(targetId);
        }
      }
    } catch {
      message.error("Unable to load rental & tenancy data.");
    } finally {
      setLoading(false);
    }
  }, [user, selectedTenancyId, loadWorkspace, message]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleSubmitApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !applyUnit) {
      message.warning("Sign in to submit a rental application.");
      return;
    }
    try {
      await AxiosConfig.post("/v1/rentals/applications", {
        rentalUnitId: applyUnit.id,
        ...appForm,
      });
      message.success("Rental application submitted.");
      setApplyUnit(null);
      await loadAll();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      message.error(msg || "Unable to submit application.");
    }
  };

  const handleRunInvoiceJob = async () => {
    try {
      const res = await AxiosConfig.post<{
        createdCount: number;
        skippedExistingCount: number;
        billingPeriod: string;
      }>("/v1/rentals/jobs/generate-invoices", { billingPeriod });
      message.success(
        `Period ${res.data.billingPeriod}: ${res.data.createdCount} invoice(s) generated, ${res.data.skippedExistingCount} existing skipped (idempotent).`
      );
      if (selectedTenancyId) await loadWorkspace(selectedTenancyId);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      message.error(msg || "Failed to run invoice generation.");
    }
  };

  const handlePayInvoice = async (invoice: RentalInvoiceRecord) => {
    try {
      await AxiosConfig.post(`/v1/rental-payments/invoices/${invoice.id}/pay`, {
        amountLkr: invoice.outstandingBalanceLkr,
        paymentMethod: "ONLINE_SLIPS",
        referenceNumber: `SLIPS-${Date.now().toString().slice(-6)}`,
      });
      message.success(`Invoice ${invoice.invoiceCode} paid and digital receipt issued.`);
      if (selectedTenancyId) await loadWorkspace(selectedTenancyId);
    } catch {
      message.error("Payment recording failed.");
    }
  };

  const handleReviewApplication = async (appId: number, decision: "APPROVED" | "DECLINED") => {
    try {
      await AxiosConfig.patch(`/v1/rentals/applications/${appId}/review`, { decision });
      message.success(`Application ${decision.toLowerCase()}.`);
      await loadAll();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      message.error(msg || "Review failed.");
    }
  };

  const handleSubmitMaintenance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTenancyId) return;
    try {
      await AxiosConfig.post(`/v1/tenancies/${selectedTenancyId}/notices`, {
        noticeType: "MAINTENANCE_REQUEST",
        ...maintenanceForm,
      });
      message.success("Maintenance ticket logged.");
      setMaintenanceForm({ title: "", message: "", priority: "MEDIUM" });
      await loadWorkspace(selectedTenancyId);
    } catch {
      message.error("Failed to log maintenance ticket.");
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F7FA] text-[#0F1E3D]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-24 pb-16 space-y-6">
        {/* Header */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#0D9488]">
            <FiKey />
            <span>Rental, Leasing &amp; Tenancy Lifecycle</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F1E3D] m-0">
            Rental Applications, Tenancy Dashboards, Receipts &amp; Deposit Settlement
          </h1>
          <p className="text-sm text-slate-600 m-0 max-w-3xl">
            Manage consent-based fair tenant screening, monthly rental schedules, idempotent recurring invoices, digital
            receipts, move-in/move-out inspections, rent reviews, and transparent deposit settlements.
          </p>
        </div>

        {/* Fair Housing & Lawful Notice */}
        <div className="bg-emerald-50/80 border border-emerald-200 rounded-xl px-4 py-3 flex items-start gap-3 text-xs text-emerald-950">
          <FiShield className="text-emerald-700 text-base shrink-0 mt-0.5" />
          <div>
            <strong className="font-semibold">Fair-Housing &amp; Tenant Safeguards: </strong>
            {TENANCY_FAIR_LAWFUL_NOTICE}
          </div>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
          {(
            [
              { key: "units", label: "Available Rental Units & Applications", icon: <FiHome /> },
              { key: "landlord", label: "Landlord & Operations Dashboard", icon: <FiClipboard /> },
              { key: "tenant", label: "Tenant Payments, Receipts & Maintenance", icon: <FiCreditCard /> },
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
            {/* TAB 1: UNITS & APPLICATIONS */}
            {tab === "units" && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {units.map((unit) => (
                    <div
                      key={unit.id}
                      className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-[#0D9488]">
                            {unit.unitCode} · {unit.district}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded font-semibold ${
                              unit.occupancyStatus === "VACANT"
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {unit.occupancyStatus}
                          </span>
                        </div>
                        <h2 className="text-base font-bold text-[#0F1E3D] m-0">{unit.title}</h2>
                        <div className="text-xl font-bold tabular-nums text-[#1D4ED8]">
                          {formatLkr(unit.monthlyRentLkr)} / month
                        </div>
                        <div className="grid grid-cols-3 gap-2 text-xs text-slate-600 border-t border-slate-100 pt-2">
                          <div>
                            <div className="text-slate-400">Type</div>
                            <div className="font-semibold">{unit.unitType}</div>
                          </div>
                          <div>
                            <div className="text-slate-400">Area</div>
                            <div className="font-semibold tabular-nums">{unit.floorAreaSqft} sqft</div>
                          </div>
                          <div>
                            <div className="text-slate-400">Security Deposit</div>
                            <div className="font-semibold tabular-nums">{formatLkr(unit.securityDepositLkr)}</div>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setApplyUnit(unit)}
                        className="w-full h-10 rounded-xl bg-[#0F1E3D] hover:bg-[#1D4ED8] text-white text-xs font-semibold border-0 cursor-pointer"
                      >
                        Apply for Tenancy (Consent Screened)
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 2 & 3 SHARED AUTH CHECK + WORKSPACE */}
            {(tab === "landlord" || tab === "tenant") && (
              <>
                {!user ? (
                  <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-xs text-slate-600">
                    Sign in to access your Landlord or Tenant tenancy records, invoices, receipts, and deposit custody.
                  </div>
                ) : (
                  <div className="space-y-5">
                    {/* Tenancy Selector + Invoice Job Bar */}
                    <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <label className="text-xs font-semibold text-slate-700">Active Tenancy:</label>
                        {tenancies.length > 0 ? (
                          <select
                            value={selectedTenancyId ?? ""}
                            onChange={(e) => {
                              const id = Number(e.target.value);
                              setSelectedTenancyId(id);
                              void loadWorkspace(id);
                            }}
                            className="h-9 px-3 rounded-lg border border-slate-200 text-xs font-medium bg-white"
                          >
                            {tenancies.map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.tenancyCode} — {t.unitTitle} ({t.status})
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="text-xs text-slate-500">No active tenancies linked to your account</span>
                        )}
                      </div>

                      {tab === "landlord" && (
                        <div className="flex items-center gap-2">
                          <input
                            type="month"
                            value={billingPeriod}
                            onChange={(e) => setBillingPeriod(e.target.value)}
                            className="h-9 px-2.5 rounded-lg border border-slate-200 text-xs"
                          />
                          <button
                            type="button"
                            onClick={handleRunInvoiceJob}
                            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#1D4ED8] text-white text-xs font-semibold border-0 cursor-pointer"
                          >
                            <FiRefreshCw />
                            <span>Run Monthly Invoice Job</span>
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Landlord Pending Applications Review */}
                    {tab === "landlord" && applications.length > 0 && (
                      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
                        <h2 className="text-base font-bold text-[#0F1E3D] m-0">
                          Rental Applications ({applications.length})
                        </h2>
                        <div className="divide-y divide-slate-100">
                          {applications.map((app) => (
                            <div
                              key={app.id}
                              className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                            >
                              <div>
                                <div className="font-bold text-slate-900">
                                  {app.applicantName} ({app.applicationCode}) — {app.unitTitle}
                                </div>
                                <div className="text-slate-500">
                                  Move-in: {app.intendedMoveInDate} · Lease: {app.leaseDurationMonths} mos · Consent
                                  Verified: {app.screeningConsentGranted ? "Yes" : "No"} · Status:{" "}
                                  <strong>{app.status}</strong>
                                </div>
                              </div>
                              {app.status !== "APPROVED" && app.status !== "DECLINED" && (
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => handleReviewApplication(app.id, "APPROVED")}
                                    className="h-8 px-3 rounded-lg bg-emerald-600 text-white font-semibold border-0 cursor-pointer"
                                  >
                                    Approve &amp; Initialize Lease
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleReviewApplication(app.id, "DECLINED")}
                                    className="h-8 px-3 rounded-lg bg-white border border-slate-200 text-slate-700 font-semibold cursor-pointer"
                                  >
                                    Decline
                                  </button>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Workspace Details */}
                    {!workspace ? (
                      <div className="bg-white border border-slate-200 rounded-2xl p-6">
                        <Empty description="Select a tenancy to manage invoices, receipts, inspections, and deposits." />
                      </div>
                    ) : (
                      <div className="space-y-5">
                        {/* Key Figures Strip */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                          <div className="bg-white border border-slate-200 rounded-xl p-4">
                            <div className="text-[11px] text-slate-500">Monthly Contract Rent</div>
                            <div className="text-lg font-bold tabular-nums text-[#0F1E3D]">
                              {formatLkr(workspace.tenancy.monthlyRentLkr)}
                            </div>
                          </div>
                          <div className="bg-white border border-slate-200 rounded-xl p-4">
                            <div className="text-[11px] text-slate-500">Outstanding Balance</div>
                            <div className="text-lg font-bold tabular-nums text-amber-700">
                              {formatLkr(workspace.totalOutstandingLkr)}
                            </div>
                          </div>
                          <div className="bg-white border border-slate-200 rounded-xl p-4">
                            <div className="text-[11px] text-slate-500">Security Deposit Held</div>
                            <div className="text-lg font-bold tabular-nums text-[#0D9488]">
                              {workspace.deposit ? formatLkr(workspace.deposit.heldAmountLkr) : "LKR 0"}
                            </div>
                          </div>
                          <div className="bg-white border border-slate-200 rounded-xl p-4">
                            <div className="text-[11px] text-slate-500">Lease Period</div>
                            <div className="text-xs font-bold tabular-nums text-slate-800 mt-1">
                              {workspace.tenancy.startDate} to {workspace.tenancy.endDate}
                            </div>
                          </div>
                        </div>

                        {/* Invoices & Receipts */}
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
                            <h3 className="text-sm font-bold text-[#0F1E3D] m-0 flex items-center gap-2">
                              <FiDollarSign className="text-[#1D4ED8]" />
                              <span>Rental Invoices ({workspace.invoices.length})</span>
                            </h3>
                            <div className="divide-y divide-slate-100">
                              {workspace.invoices.map((inv) => (
                                <div key={inv.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                                  <div>
                                    <div className="font-semibold text-slate-900">
                                      {inv.invoiceCode} ({inv.billingPeriod})
                                    </div>
                                    <div className="text-[11px] text-slate-500 tabular-nums">
                                      Due {inv.dueDate} · Total {formatLkr(inv.totalDueLkr)} · Balance{" "}
                                      {formatLkr(inv.outstandingBalanceLkr)}
                                    </div>
                                  </div>
                                  {inv.outstandingBalanceLkr > 0 ? (
                                    <button
                                      type="button"
                                      onClick={() => handlePayInvoice(inv)}
                                      className="h-8 px-3 rounded-lg bg-[#0D9488] text-white font-semibold border-0 cursor-pointer"
                                    >
                                      Pay Now
                                    </button>
                                  ) : (
                                    <span className="text-emerald-700 font-semibold inline-flex items-center gap-1">
                                      <FiCheckCircle />
                                      <span>PAID</span>
                                    </span>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>

                          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
                            <h3 className="text-sm font-bold text-[#0F1E3D] m-0">
                              Digital Receipts &amp; Deposit Custody ({workspace.receipts.length})
                            </h3>
                            <div className="divide-y divide-slate-100 text-xs">
                              {workspace.receipts.map((rc) => (
                                <div key={rc.id} className="py-2 flex items-center justify-between">
                                  <div>
                                    <div className="font-semibold text-slate-900">{rc.receiptCode}</div>
                                    <div className="text-[11px] text-slate-500">
                                      Period {rc.billingPeriod} · Issued {rc.issuedAt.slice(0, 10)}
                                    </div>
                                  </div>
                                  <div className="font-bold tabular-nums text-emerald-700">
                                    {formatLkr(rc.amountLkr)}
                                  </div>
                                </div>
                              ))}
                            </div>
                            {workspace.deposit && (
                              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs space-y-1">
                                <div className="font-semibold text-slate-800">
                                  Security Deposit: {workspace.deposit.depositCode} ({workspace.deposit.status})
                                </div>
                                <div className="tabular-nums text-slate-600">
                                  Held: {formatLkr(workspace.deposit.heldAmountLkr)} · Deductions:{" "}
                                  {formatLkr(workspace.deposit.totalDeductionsLkr)} · Refundable:{" "}
                                  <strong>{formatLkr(workspace.deposit.refundableBalanceLkr)}</strong>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Maintenance & Move Inspections */}
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
                            <h3 className="text-sm font-bold text-[#0F1E3D] m-0 flex items-center gap-2">
                              <FiTool className="text-[#1D4ED8]" />
                              <span>Maintenance Requests &amp; Tenancy Notices</span>
                            </h3>
                            <form onSubmit={handleSubmitMaintenance} className="space-y-2">
                              <input
                                type="text"
                                placeholder="Maintenance issue or notice title"
                                value={maintenanceForm.title}
                                onChange={(e) => setMaintenanceForm({ ...maintenanceForm, title: e.target.value })}
                                className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs"
                                required
                              />
                              <textarea
                                placeholder="Describe location and access availability..."
                                value={maintenanceForm.message}
                                onChange={(e) => setMaintenanceForm({ ...maintenanceForm, message: e.target.value })}
                                rows={2}
                                className="w-full p-2.5 rounded-lg border border-slate-200 text-xs"
                                required
                              />
                              <button
                                type="submit"
                                className="h-9 px-4 rounded-lg bg-[#0F1E3D] text-white text-xs font-semibold border-0 cursor-pointer"
                              >
                                Submit Notice / Request
                              </button>
                            </form>
                            <div className="divide-y divide-slate-100 text-xs pt-2">
                              {workspace.notices.map((n) => (
                                <div key={n.id} className="py-2">
                                  <div className="font-semibold text-slate-900">
                                    {n.title} <span className="text-[11px] text-slate-500">[{n.noticeType}]</span>
                                  </div>
                                  <div className="text-slate-600">{n.message}</div>
                                </div>
                              ))}
                            </div>
                          </div>

                          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
                            <h3 className="text-sm font-bold text-[#0F1E3D] m-0">
                              Move-In &amp; Move-Out Inspections
                            </h3>
                            {[...workspace.moveInInspections, ...workspace.moveOutInspections].map((ins) => (
                              <div key={`${ins.inspectionType}-${ins.id}`} className="border border-slate-200 rounded-xl p-3 text-xs space-y-1">
                                <div className="flex items-center justify-between font-bold text-[#0F1E3D]">
                                  <span>
                                    {ins.inspectionType} Inspection ({ins.inspectedDate})
                                  </span>
                                  <span>{ins.overallCondition}</span>
                                </div>
                                <div className="text-slate-600">
                                  Electricity: {ins.meterReadings.electricity || "N/A"} · Water:{" "}
                                  {ins.meterReadings.water || "N/A"}
                                </div>
                                <div className="text-slate-500">{ins.notes}</div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </>
        )}
      </div>

      {/* Rental Application Modal */}
      <Modal
        title={applyUnit ? `Apply for ${applyUnit.title}` : "Rental Application"}
        open={Boolean(applyUnit)}
        onCancel={() => setApplyUnit(null)}
        footer={null}
        centered
      >
        <form onSubmit={handleSubmitApplication} className="space-y-3 pt-2">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Intended Move-In</label>
              <input
                type="date"
                value={appForm.intendedMoveInDate}
                onChange={(e) => setAppForm({ ...appForm, intendedMoveInDate: e.target.value })}
                className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Lease Term (Months)</label>
              <input
                type="number"
                value={appForm.leaseDurationMonths}
                onChange={(e) => setAppForm({ ...appForm, leaseDurationMonths: Number(e.target.value) })}
                className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Monthly Income (LKR)</label>
              <input
                type="number"
                value={appForm.monthlyIncomeLkr}
                onChange={(e) => setAppForm({ ...appForm, monthlyIncomeLkr: Number(e.target.value) })}
                className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs tabular-nums"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Occupation</label>
              <input
                type="text"
                value={appForm.occupation}
                onChange={(e) => setAppForm({ ...appForm, occupation: e.target.value })}
                className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs"
              />
            </div>
          </div>

          <label className="flex items-start gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={appForm.screeningConsentGranted}
              onChange={(e) => setAppForm({ ...appForm, screeningConsentGranted: e.target.checked })}
              className="mt-0.5"
            />
            <span>
              I give explicit consent for identity &amp; income verification solely for this tenancy application under
              non-discriminatory fair-housing criteria.
            </span>
          </label>

          <button
            type="submit"
            className="w-full h-10 rounded-xl bg-[#1D4ED8] text-white text-xs font-semibold border-0 cursor-pointer"
          >
            Submit Tenancy Application
          </button>
        </form>
      </Modal>
    </div>
  );
}
