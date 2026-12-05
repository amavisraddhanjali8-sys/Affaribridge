import { useCallback, useEffect, useState, type FormEvent } from "react";
import { App as AntdApp } from "antd";
import {
  FiAlertTriangle,
  FiBell,
  FiCalendar,
  FiCheck,
  FiClock,
  FiPlay,
  FiPlus,
  FiRefreshCw,
  FiSave,
  FiSliders,
  FiTrash2,
} from "react-icons/fi";
import AdminPortalShell from "../../components/AdminPortalShell";
import AxiosConfig from "../../Context/AxiosConfig";
import {
  formatCurrencyLkrValue,
  type AgentCalendarRecord,
  type AppointmentReminderRecord,
  type AppointmentTypeConfig,
  type AvailabilitySlotRecord,
  type InspectionReportRecord,
  type InspectionRequestRecord,
  type NotificationChannel,
  type PropertyAppointmentRecord,
  type PropertyAvailabilityRecord,
  type SchedulingAdminConfig,
  type TriggeredEscalation,
} from "../../../../shared/appointmentDomain";

const CHANNELS: NotificationChannel[] = ["EMAIL", "SMS", "WHATSAPP", "IN_APP"];

export default function AppointmentsAdmin() {
  const { message } = AntdApp.useApp();

  const [tab, setTab] = useState<"queue" | "types" | "hours" | "escalations">("queue");
  const [loading, setLoading] = useState(true);

  const [appointments, setAppointments] = useState<PropertyAppointmentRecord[]>([]);
  const [types, setTypes] = useState<AppointmentTypeConfig[]>([]);
  const [config, setConfig] = useState<SchedulingAdminConfig | null>(null);
  const [propertyWindows, setPropertyWindows] = useState<PropertyAvailabilityRecord[]>([]);
  const [blockedSlots, setBlockedSlots] = useState<AvailabilitySlotRecord[]>([]);
  const [agents, setAgents] = useState<AgentCalendarRecord[]>([]);
  const [inspections, setInspections] = useState<
    Array<InspectionRequestRecord & { report?: InspectionReportRecord | null }>
  >([]);
  const [reminders, setReminders] = useState<AppointmentReminderRecord[]>([]);
  const [escalations, setEscalations] = useState<TriggeredEscalation[]>([]);

  // New Holiday form
  const [newHolidayDate, setNewHolidayDate] = useState("");
  const [newHolidayName, setNewHolidayName] = useState("");

  // New Block Slot form
  const [blkDate, setBlkDate] = useState("");
  const [blkStart, setBlkStart] = useState("12:00");
  const [blkEnd, setBlkEnd] = useState("13:00");
  const [blkAgentId, setBlkAgentId] = useState<string>("");
  const [blkReason, setBlkReason] = useState("");

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [cfgRes, apptsRes, agentsRes, inspRes, remRes] = await Promise.all([
        AxiosConfig.get("/v1/availability/config"),
        AxiosConfig.get("/v1/appointments"),
        AxiosConfig.get("/v1/calendars/agents"),
        AxiosConfig.get("/v1/inspections/requests"),
        AxiosConfig.get("/v1/calendars/reminders"),
      ]);
      setConfig(cfgRes.data?.config || null);
      setTypes(cfgRes.data?.appointmentTypes || []);
      setPropertyWindows(cfgRes.data?.propertyWindows || []);
      setBlockedSlots(cfgRes.data?.blockedSlots || []);
      setAppointments(apptsRes.data?.appointments || []);
      setAgents(agentsRes.data?.agents || []);
      setInspections(inspRes.data?.requests || []);
      setReminders(remRes.data?.reminders || []);
    } catch {
      message.error("Failed to load administrative scheduling settings.");
    } finally {
      setLoading(false);
    }
  }, [message]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleSaveType = async (t: AppointmentTypeConfig) => {
    try {
      await AxiosConfig.put(`/v1/appointments/types/${t.typeKey}`, t);
      message.success(`Saved policy for ${t.name}.`);
      await loadAll();
    } catch {
      message.error(`Could not save ${t.name}.`);
    }
  };

  const handleSaveAdminConfig = async (nextConfig: SchedulingAdminConfig) => {
    try {
      const res = await AxiosConfig.put("/v1/availability/config", nextConfig);
      setConfig(res.data?.config || nextConfig);
      message.success("Working hours, holidays, reminders, and escalation rules saved.");
    } catch {
      message.error("Could not update scheduling configuration.");
    }
  };

  const handleAddHoliday = async (e: FormEvent) => {
    e.preventDefault();
    if (!config || !newHolidayDate || !newHolidayName.trim()) return;
    const nextConfig: SchedulingAdminConfig = {
      ...config,
      holidays: [
        ...config.holidays,
        {
          id: `hol-${newHolidayDate}-${Date.now().toString(36)}`,
          date: newHolidayDate,
          name: newHolidayName.trim(),
          scope: "COMPANY",
          blocksAllAppointments: true,
        },
      ],
    };
    await handleSaveAdminConfig(nextConfig);
    setNewHolidayDate("");
    setNewHolidayName("");
  };

  const handleCreateBlockSlot = async (e: FormEvent) => {
    e.preventDefault();
    if (!blkDate || !blkStart || !blkEnd) return;
    try {
      await AxiosConfig.post("/v1/availability/blocks", {
        scopeType: blkAgentId ? "AGENT" : "GLOBAL",
        agentCalendarId: blkAgentId ? Number(blkAgentId) : null,
        specificDate: blkDate,
        startTime: blkStart,
        endTime: blkEnd,
        blockReason: blkReason || "Administrative Blockout",
      });
      message.success("Slot blockout added.");
      setBlkReason("");
      await loadAll();
    } catch {
      message.error("Failed to create slot blockout.");
    }
  };

  const handleDeleteBlock = async (id: number) => {
    try {
      await AxiosConfig.delete(`/v1/availability/blocks/${id}`);
      message.success("Blockout removed.");
      await loadAll();
    } catch {
      message.error("Failed to delete blockout.");
    }
  };

  const handleAppointmentAction = async (
    id: number,
    action: "confirm" | "complete" | "no-show" | "cancel"
  ) => {
    try {
      await AxiosConfig.post(`/v1/appointments/${id}/${action}`, {});
      message.success(`Updated appointment #${id}.`);
      await loadAll();
    } catch {
      message.error("Action failed.");
    }
  };

  const handleVerifyReport = async (reportId: number, status: "VERIFIED" | "REVISION_REQUIRED") => {
    try {
      await AxiosConfig.patch(`/v1/inspections/reports/${reportId}`, { status });
      message.success(`Report marked ${status}.`);
      await loadAll();
    } catch {
      message.error("Could not update report status.");
    }
  };

  const handleRunEscalations = async () => {
    try {
      const res = await AxiosConfig.post("/v1/calendars/escalations/run");
      setEscalations(res.data?.escalations || []);
      message.info(`Escalation sweep completed: ${res.data?.triggeredCount || 0} alert(s).`);
      await loadAll();
    } catch {
      message.error("Escalation sweep failed.");
    }
  };

  const handleTogglePropertyViewing = async (p: PropertyAvailabilityRecord) => {
    try {
      await AxiosConfig.put(`/v1/availability/properties/${p.propertyId}`, {
        isAvailableForViewing: !p.isAvailableForViewing,
      });
      message.success(`${p.propertyCode} viewing state updated.`);
      await loadAll();
    } catch {
      message.error("Could not update property availability.");
    }
  };

  const confirmedCount = appointments.filter((a) => a.status === "CONFIRMED").length;
  const pendingCount = appointments.filter((a) => a.status === "PENDING").length;

  return (
    <AdminPortalShell
      sectionTitle="Appointments & Inspection Scheduling"
      stats={[
        { label: "Total Appointments", value: appointments.length },
        { label: "Confirmed", value: confirmedCount, tone: "green" },
        { label: "Pending SLA", value: pendingCount, tone: pendingCount > 0 ? "red" : "default" },
        { label: "Inspections", value: inspections.length, tone: "navy" },
      ]}
      actions={[
        {
          label: "Refresh",
          icon: <FiRefreshCw className="w-3.5 h-3.5" />,
          onClick: () => void loadAll(),
        },
        {
          label: "Run Escalation Sweep",
          icon: <FiPlay className="w-3.5 h-3.5" />,
          onClick: () => void handleRunEscalations(),
        },
      ]}
    >
      {/* Interactive Section Switcher */}
      <div className="flex flex-wrap gap-2 mb-5">
        {[
          { id: "queue", label: "Appointments & Inspection Queue", icon: FiCalendar },
          { id: "types", label: "7 Appointment Categories & Fees", icon: FiSliders },
          { id: "hours", label: "Working Hours, Holidays & Blackouts", icon: FiClock },
          { id: "escalations", label: "Reminders & Escalation Rules", icon: FiBell },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as typeof tab)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition ${
                active
                  ? "bg-[#1D4ED8] text-white"
                  : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-xs text-slate-500">
          Loading scheduling governance console...
        </div>
      ) : (
        <>
          {/* TAB 1: APPOINTMENTS & INSPECTIONS QUEUE */}
          {tab === "queue" && (
            <div className="space-y-6">
              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <h3 className="text-sm font-bold text-slate-900 mb-3">
                  Active Bookings & Lifecycle Queue
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                        <th className="py-2 pr-3">Code</th>
                        <th className="py-2 pr-3">Type & Property</th>
                        <th className="py-2 pr-3">Schedule</th>
                        <th className="py-2 pr-3">Specialist / Client</th>
                        <th className="py-2 pr-3">Status</th>
                        <th className="py-2 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {appointments.map((a) => (
                        <tr key={a.id}>
                          <td className="py-3 pr-3 font-mono font-bold text-slate-900 tabular-nums">
                            {a.bookingCode}
                          </td>
                          <td className="py-3 pr-3">
                            <div className="font-semibold text-slate-900">{a.appointmentTypeName}</div>
                            <div className="text-[11px] text-slate-500">
                              {a.propertyTitle || a.locationName} · {a.meetingMode}
                            </div>
                          </td>
                          <td className="py-3 pr-3 font-mono tabular-nums text-slate-700">
                            <div>{a.visitDate}</div>
                            <div className="text-[11px] text-slate-500">{a.slotLabel}</div>
                          </td>
                          <td className="py-3 pr-3 text-slate-700">
                            <div className="font-medium">{a.agentName}</div>
                            <div className="text-[11px] text-slate-500">
                              {a.visitorName} · {a.visitorEmail}
                            </div>
                          </td>
                          <td className="py-3 pr-3 font-mono font-semibold">
                            {a.status}
                            {a.escalationState && a.escalationState !== "NONE" && (
                              <div className="text-[10px] text-rose-600">{a.escalationState}</div>
                            )}
                          </td>
                          <td className="py-3 text-right space-x-1.5 whitespace-nowrap">
                            {a.status === "PENDING" && (
                              <button
                                type="button"
                                onClick={() => void handleAppointmentAction(a.id, "confirm")}
                                className="px-2.5 py-1 rounded bg-emerald-600 text-white text-[11px] font-semibold"
                              >
                                Confirm
                              </button>
                            )}
                            {a.status === "CONFIRMED" && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => void handleAppointmentAction(a.id, "complete")}
                                  className="px-2.5 py-1 rounded bg-[#1D4ED8] text-white text-[11px] font-semibold"
                                >
                                  Complete
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleAppointmentAction(a.id, "no-show")}
                                  className="px-2.5 py-1 rounded border border-amber-300 text-amber-800 text-[11px] font-semibold"
                                >
                                  No-Show
                                </button>
                              </>
                            )}
                            {(a.status === "PENDING" || a.status === "CONFIRMED") && (
                              <button
                                type="button"
                                onClick={() => void handleAppointmentAction(a.id, "cancel")}
                                className="px-2.5 py-1 rounded border border-rose-200 text-rose-700 text-[11px] font-semibold"
                              >
                                Cancel
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Inspection Reports Verification */}
              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <h3 className="text-sm font-bold text-slate-900 mb-3">
                  Inspection Requests & Compliance Report Review
                </h3>
                <div className="space-y-3">
                  {inspections.map((reqItem) => (
                    <div
                      key={reqItem.id}
                      className="p-3.5 rounded-lg border border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                    >
                      <div className="space-y-1 text-xs">
                        <div className="font-semibold text-slate-900">
                          {reqItem.requestCode} · {reqItem.propertyTitle}
                        </div>
                        <div className="text-slate-600">
                          {reqItem.inspectionCategory} · Specialist: {reqItem.assignedInspectorName} ·
                          Target {reqItem.targetDate} · Status <strong>{reqItem.status}</strong>
                        </div>
                        {reqItem.report && (
                          <div className="text-emerald-800 font-medium">
                            Report {reqItem.report.reportCode}: Score{" "}
                            {reqItem.report.structuralIntegrityScore}/100 ({reqItem.report.status})
                          </div>
                        )}
                      </div>
                      {reqItem.report && reqItem.report.status !== "VERIFIED" && (
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => void handleVerifyReport(reqItem.report!.id, "VERIFIED")}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold inline-flex items-center gap-1"
                          >
                            <FiCheck className="w-3.5 h-3.5" />
                            Verify Report
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void handleVerifyReport(reqItem.report!.id, "REVISION_REQUIRED")
                            }
                            className="px-3 py-1.5 rounded-lg border border-amber-300 text-amber-800 text-xs font-semibold"
                          >
                            Request Revision
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: 7 APPOINTMENT TYPES CONFIG */}
          {tab === "types" && (
            <div className="space-y-4">
              {types.map((t) => (
                <div
                  key={t.typeKey}
                  className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                    <div>
                      <span className="text-xs font-mono text-slate-500">
                        {t.typeKey} · {t.category} · Role: {t.requiresInspectorRole}
                      </span>
                      <h3 className="text-sm font-bold text-slate-900">{t.name}</h3>
                    </div>
                    <label className="inline-flex items-center gap-2 text-xs font-semibold">
                      <input
                        type="checkbox"
                        checked={t.isActive}
                        onChange={(e) =>
                          setTypes((prev) =>
                            prev.map((x) =>
                              x.typeKey === t.typeKey ? { ...x, isActive: e.target.checked } : x
                            )
                          )
                        }
                      />
                      Active Category
                    </label>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Duration (mins)</label>
                      <input
                        type="number"
                        value={t.defaultDurationMinutes}
                        onChange={(e) =>
                          setTypes((prev) =>
                            prev.map((x) =>
                              x.typeKey === t.typeKey
                                ? { ...x, defaultDurationMinutes: Number(e.target.value) }
                                : x
                            )
                          )
                        }
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Buffer Before</label>
                      <input
                        type="number"
                        value={t.bufferBeforeMinutes}
                        onChange={(e) =>
                          setTypes((prev) =>
                            prev.map((x) =>
                              x.typeKey === t.typeKey
                                ? { ...x, bufferBeforeMinutes: Number(e.target.value) }
                                : x
                            )
                          )
                        }
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Buffer After</label>
                      <input
                        type="number"
                        value={t.bufferAfterMinutes}
                        onChange={(e) =>
                          setTypes((prev) =>
                            prev.map((x) =>
                              x.typeKey === t.typeKey
                                ? { ...x, bufferAfterMinutes: Number(e.target.value) }
                                : x
                            )
                          )
                        }
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Cancel Cutoff (h)</label>
                      <input
                        type="number"
                        value={t.cancellationCutoffHours}
                        onChange={(e) =>
                          setTypes((prev) =>
                            prev.map((x) =>
                              x.typeKey === t.typeKey
                                ? { ...x, cancellationCutoffHours: Number(e.target.value) }
                                : x
                            )
                          )
                        }
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Booking Fee (LKR)</label>
                      <input
                        type="number"
                        value={t.bookingFeeLkr}
                        onChange={(e) =>
                          setTypes((prev) =>
                            prev.map((x) =>
                              x.typeKey === t.typeKey
                                ? { ...x, bookingFeeLkr: Number(e.target.value) }
                                : x
                            )
                          )
                        }
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg tabular-nums"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <div className="flex flex-wrap items-center gap-3 text-xs">
                      <span className="font-semibold text-slate-700">Channels:</span>
                      {CHANNELS.map((ch) => {
                        const checked = t.enabledChannels.includes(ch);
                        return (
                          <label key={ch} className="inline-flex items-center gap-1">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                const nextChannels = e.target.checked
                                  ? [...t.enabledChannels, ch]
                                  : t.enabledChannels.filter((c) => c !== ch);
                                setTypes((prev) =>
                                  prev.map((x) =>
                                    x.typeKey === t.typeKey
                                      ? { ...x, enabledChannels: nextChannels }
                                      : x
                                  )
                                );
                              }}
                            />
                            {ch}
                          </label>
                        );
                      })}
                      <span className="text-slate-500 font-mono">
                        Late Penalty: {formatCurrencyLkrValue(t.lateCancellationFeeLkr)}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleSaveType(t)}
                      className="px-4 py-1.5 rounded-lg bg-[#1D4ED8] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <FiSave className="w-3.5 h-3.5" />
                      Save Policy
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* TAB 3: WORKING HOURS, HOLIDAYS & SLOT BLACKOUTS */}
          {tab === "hours" && config && (
            <div className="space-y-6">
              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900">
                    Global Working Hours ({config.timezone})
                  </h3>
                  <button
                    type="button"
                    onClick={() => void handleSaveAdminConfig(config)}
                    className="px-4 py-1.5 rounded-lg bg-[#1D4ED8] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <FiSave className="w-3.5 h-3.5" />
                    Save Working Hours
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {config.workingHours.map((wh) => (
                    <div
                      key={wh.dayOfWeek}
                      className="p-3 rounded-lg border border-slate-200 flex items-center justify-between gap-2 text-xs"
                    >
                      <label className="inline-flex items-center gap-2 font-semibold w-28">
                        <input
                          type="checkbox"
                          checked={wh.enabled}
                          onChange={(e) =>
                            setConfig({
                              ...config,
                              workingHours: config.workingHours.map((d) =>
                                d.dayOfWeek === wh.dayOfWeek
                                  ? { ...d, enabled: e.target.checked }
                                  : d
                              ),
                            })
                          }
                        />
                        {wh.label}
                      </label>
                      <div className="flex items-center gap-1.5 font-mono tabular-nums">
                        <input
                          type="time"
                          value={wh.startTime}
                          disabled={!wh.enabled}
                          onChange={(e) =>
                            setConfig({
                              ...config,
                              workingHours: config.workingHours.map((d) =>
                                d.dayOfWeek === wh.dayOfWeek
                                  ? { ...d, startTime: e.target.value }
                                  : d
                              ),
                            })
                          }
                          className="px-2 py-1 border border-slate-300 rounded"
                        />
                        <span>to</span>
                        <input
                          type="time"
                          value={wh.endTime}
                          disabled={!wh.enabled}
                          onChange={(e) =>
                            setConfig({
                              ...config,
                              workingHours: config.workingHours.map((d) =>
                                d.dayOfWeek === wh.dayOfWeek
                                  ? { ...d, endTime: e.target.value }
                                  : d
                              ),
                            })
                          }
                          className="px-2 py-1 border border-slate-300 rounded"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Holidays */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                  <h3 className="text-sm font-bold text-slate-900">Holidays & Closure Dates</h3>
                  <form onSubmit={handleAddHoliday} className="flex gap-2 text-xs">
                    <input
                      type="date"
                      value={newHolidayDate}
                      onChange={(e) => setNewHolidayDate(e.target.value)}
                      required
                      className="px-2.5 py-1.5 border border-slate-300 rounded-lg tabular-nums"
                    />
                    <input
                      type="text"
                      value={newHolidayName}
                      onChange={(e) => setNewHolidayName(e.target.value)}
                      required
                      placeholder="Holiday name (e.g. Poya Day)"
                      className="flex-1 px-2.5 py-1.5 border border-slate-300 rounded-lg"
                    />
                    <button
                      type="submit"
                      className="px-3 py-1.5 rounded-lg bg-[#1D4ED8] text-white font-semibold inline-flex items-center gap-1"
                    >
                      <FiPlus className="w-3.5 h-3.5" />
                      Add
                    </button>
                  </form>
                  <div className="space-y-2 text-xs">
                    {config.holidays.map((h) => (
                      <div
                        key={h.id}
                        className="p-2.5 rounded-lg border border-slate-200 flex items-center justify-between"
                      >
                        <div>
                          <span className="font-mono font-bold tabular-nums">{h.date}</span> ·{" "}
                          {h.name} ({h.scope})
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            void handleSaveAdminConfig({
                              ...config,
                              holidays: config.holidays.filter((x) => x.id !== h.id),
                            })
                          }
                          className="text-rose-600 hover:text-rose-800 p-1"
                        >
                          <FiTrash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Slot Blockouts */}
                <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                  <h3 className="text-sm font-bold text-slate-900">Blocked Windows & Overrides</h3>
                  <form onSubmit={handleCreateBlockSlot} className="grid grid-cols-2 gap-2 text-xs">
                    <input
                      type="date"
                      value={blkDate}
                      onChange={(e) => setBlkDate(e.target.value)}
                      required
                      className="px-2.5 py-1.5 border border-slate-300 rounded-lg tabular-nums"
                    />
                    <select
                      value={blkAgentId}
                      onChange={(e) => setBlkAgentId(e.target.value)}
                      className="px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="">All Specialists (Global)</option>
                      {agents.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.fullName}
                        </option>
                      ))}
                    </select>
                    <input
                      type="time"
                      value={blkStart}
                      onChange={(e) => setBlkStart(e.target.value)}
                      className="px-2.5 py-1.5 border border-slate-300 rounded-lg tabular-nums"
                    />
                    <input
                      type="time"
                      value={blkEnd}
                      onChange={(e) => setBlkEnd(e.target.value)}
                      className="px-2.5 py-1.5 border border-slate-300 rounded-lg tabular-nums"
                    />
                    <input
                      type="text"
                      value={blkReason}
                      onChange={(e) => setBlkReason(e.target.value)}
                      placeholder="Block reason"
                      className="col-span-2 px-2.5 py-1.5 border border-slate-300 rounded-lg"
                    />
                    <button
                      type="submit"
                      className="col-span-2 py-2 rounded-lg bg-slate-900 text-white font-semibold"
                    >
                      Create Availability Blockout
                    </button>
                  </form>

                  <div className="space-y-2 text-xs">
                    {blockedSlots.map((blk) => (
                      <div
                        key={blk.id}
                        className="p-2.5 rounded-lg border border-slate-200 flex items-center justify-between"
                      >
                        <div>
                          <div className="font-mono font-bold tabular-nums">
                            {blk.specificDate || "Recurring"} · {blk.startTime}–{blk.endTime}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {blk.scopeType} · {blk.blockReason}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleDeleteBlock(blk.id)}
                          className="text-rose-600 hover:text-rose-800 p-1"
                        >
                          <FiTrash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Property Windows */}
              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                <h3 className="text-sm font-bold text-slate-900">Property Viewing Windows</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  {propertyWindows.map((p) => (
                    <div
                      key={p.propertyId}
                      className="p-3 rounded-lg border border-slate-200 flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="font-bold text-slate-900">
                          {p.propertyCode} · {p.propertyTitle}
                        </div>
                        <div className="text-[11px] text-slate-500 tabular-nums">
                          {p.district} · Window {p.windowStartTime}–{p.windowEndTime} ·{" "}
                          {p.isAvailableForViewing ? "Open for Booking" : "Viewing Paused"}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleTogglePropertyViewing(p)}
                        className={`px-3 py-1.5 rounded-lg border text-xs font-semibold ${
                          p.isAvailableForViewing
                            ? "border-rose-200 text-rose-700"
                            : "border-emerald-300 text-emerald-700"
                        }`}
                      >
                        {p.isAvailableForViewing ? "Pause" : "Enable"}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: REMINDER SCHEDULES, ESCALATION RULES & DELIVERY LOG */}
          {tab === "escalations" && config && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-slate-900">Automated Reminder Rules</h3>
                    <button
                      type="button"
                      onClick={() => void handleSaveAdminConfig(config)}
                      className="px-3 py-1.5 rounded-lg bg-[#1D4ED8] text-white text-xs font-semibold"
                    >
                      Save Reminders
                    </button>
                  </div>
                  <div className="space-y-2 text-xs">
                    {config.reminderSchedules.map((rem) => (
                      <div
                        key={rem.id}
                        className="p-3 rounded-lg border border-slate-200 flex items-center justify-between"
                      >
                        <div>
                          <div className="font-bold text-slate-900">
                            {rem.channel} · {rem.label}
                          </div>
                          <div className="text-[11px] text-slate-500 tabular-nums">
                            Lead time: {rem.offsetMinutesBefore} minutes before slot
                          </div>
                        </div>
                        <input
                          type="checkbox"
                          checked={rem.enabled}
                          onChange={(e) =>
                            setConfig({
                              ...config,
                              reminderSchedules: config.reminderSchedules.map((r) =>
                                r.id === rem.id ? { ...r, enabled: e.target.checked } : r
                              ),
                            })
                          }
                        />
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-slate-900">SLA Escalation Rules</h3>
                    <button
                      type="button"
                      onClick={() => void handleRunEscalations()}
                      className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold inline-flex items-center gap-1"
                    >
                      <FiAlertTriangle className="w-3.5 h-3.5" />
                      Evaluate Now
                    </button>
                  </div>
                  <div className="space-y-2 text-xs">
                    {config.escalationRules.map((rule) => (
                      <div
                        key={rule.id}
                        className="p-3 rounded-lg border border-slate-200 flex items-start justify-between gap-2"
                      >
                        <div>
                          <div className="font-bold text-slate-900">{rule.name}</div>
                          <div className="text-[11px] text-slate-600">{rule.actionDescription}</div>
                          <div className="text-[11px] font-mono text-slate-500 mt-1 tabular-nums">
                            Escalate to {rule.escalateToRole} after {rule.thresholdMinutes}m
                          </div>
                        </div>
                        <input
                          type="checkbox"
                          checked={rule.enabled}
                          onChange={(e) =>
                            setConfig({
                              ...config,
                              escalationRules: config.escalationRules.map((r) =>
                                r.id === rule.id ? { ...r, enabled: e.target.checked } : r
                              ),
                            })
                          }
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {escalations.length > 0 && (
                <div className="bg-white border border-amber-300 rounded-xl p-5 space-y-2">
                  <h3 className="text-sm font-bold text-amber-900">
                    Triggered Escalations ({escalations.length})
                  </h3>
                  {escalations.map((esc, idx) => (
                    <div key={`${esc.entityCode}-${idx}`} className="text-xs text-slate-800">
                      <strong>
                        [{esc.severity}] {esc.entityCode}
                      </strong>{" "}
                      · {esc.message} (Routed to {esc.escalateToRole})
                    </div>
                  ))}
                </div>
              )}

              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <h3 className="text-sm font-bold text-slate-900 mb-3">
                  Multi-Channel Dispatch Log ({reminders.length})
                </h3>
                <div className="space-y-2 text-xs">
                  {reminders.slice(0, 12).map((r) => (
                    <div
                      key={r.id}
                      className="p-2.5 rounded-lg border border-slate-200 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div>
                        <span className="font-mono font-bold">{r.channel}</span> · {r.recipient} ·{" "}
                        <span className="text-slate-600">{r.subject}</span>
                      </div>
                      <span className="font-mono text-[11px] text-emerald-700 font-semibold">
                        {r.status} · {r.providerResponse}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </AdminPortalShell>
  );
}
