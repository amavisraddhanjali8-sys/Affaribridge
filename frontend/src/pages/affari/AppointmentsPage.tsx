import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { App as AntdApp, Modal } from "antd";
import {
  FiCalendar,
  FiCheck,
  FiCheckCircle,
  FiChevronLeft,
  FiChevronRight,
  FiClock,
  FiClipboard,
  FiDownload,
  FiEdit3,
  FiMail,
  FiMapPin,
  FiPlus,
  FiRefreshCw,
  FiSend,
  FiShield,
  FiStar,
  FiUser,
  FiUsers,
  FiVideo,
} from "react-icons/fi";
import AxiosConfig from "../../Context/AxiosConfig";
import { useAuth } from "../../Context/AuthContext";
import PageMetadata from "../../components/PageMetadata";
import {
  createGoogleCalendarEvent,
  getWorkspaceAccessToken,
  getWorkspaceUser,
  signInWithGoogleWorkspace,
} from "../../services/googleWorkspaceService";
import {
  buildIcsContent,
  formatCurrencyLkrValue,
  type AgentCalendarRecord,
  type AppointmentTypeConfig,
  type AppointmentTypeKey,
  type ComputedSlotOption,
  type InspectionReportRecord,
  type InspectionRequestRecord,
  type MeetingMode,
  type NotificationChannel,
  type PropertyAppointmentRecord,
  type PropertyAvailabilityRecord,
} from "../../../../shared/appointmentDomain";

function tomorrowIso(): string {
  const d = new Date(Date.now() + 86_400_000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function monthKeyFromDate(isoDate: string): string {
  return isoDate.slice(0, 7);
}

function shiftMonthKey(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split("-").map(Number);
  const d = new Date(y, (m || 1) - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function buildMonthGrid(monthKey: string): Array<{ isoDate: string; dayNum: number } | null> {
  const [y, m] = monthKey.split("-").map(Number);
  if (!y || !m) return [];
  const firstDay = new Date(y, m - 1, 1).getDay();
  const daysInMonth = new Date(y, m, 0).getDate();
  const cells: Array<{ isoDate: string; dayNum: number } | null> = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let day = 1; day <= daysInMonth; day++) {
    cells.push({
      isoDate: `${y}-${String(m).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
      dayNum: day,
    });
  }
  return cells;
}

const STATUS_DOT_COLOR: Record<string, string> = {
  CONFIRMED: "bg-emerald-500",
  PENDING: "bg-amber-500",
  COMPLETED: "bg-blue-600",
  CANCELLED: "bg-slate-400",
  NO_SHOW: "bg-rose-500",
};

export default function AppointmentsPage() {
  const { message } = AntdApp.useApp();
  const { user, isLoggedIn } = useAuth();

  const [activeTab, setActiveTab] = useState<
    "book" | "customer-calendar" | "agent-calendar" | "inspections"
  >("book");

  // Catalog & scheduling reference data
  const [appointmentTypes, setAppointmentTypes] = useState<AppointmentTypeConfig[]>([]);
  const [agents, setAgents] = useState<AgentCalendarRecord[]>([]);
  const [properties, setProperties] = useState<PropertyAvailabilityRecord[]>([]);
  const [loadingInit, setLoadingInit] = useState(true);

  // Booking wizard state
  const [selectedTypeKey, setSelectedTypeKey] = useState<AppointmentTypeKey>("PHYSICAL_VIEWING");
  const [selectedPropertyId, setSelectedPropertyId] = useState<string>("prop-01");
  const [selectedAgentId, setSelectedAgentId] = useState<number>(1);
  const [visitDate, setVisitDate] = useState<string>(tomorrowIso);
  const [slotOptions, setSlotOptions] = useState<ComputedSlotOption[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedSlotTime, setSelectedSlotTime] = useState<string>("");
  const [meetingMode, setMeetingMode] = useState<MeetingMode>("IN_PERSON");
  const [visitorName, setVisitorName] = useState<string>(user?.name || "");
  const [visitorEmail, setVisitorEmail] = useState<string>(user?.email || "");
  const [visitorPhone, setVisitorPhone] = useState<string>(user?.phone || "+94 77 000 0000");
  const [notes, setNotes] = useState<string>("");
  const [coParticipantName, setCoParticipantName] = useState<string>("");
  const [coParticipantEmail, setCoParticipantEmail] = useState<string>("");
  const [bookingSubmitting, setBookingSubmitting] = useState(false);
  const [recentTicket, setRecentTicket] = useState<PropertyAppointmentRecord | null>(null);

  // Calendar data
  const [calendarMonth, setCalendarMonth] = useState<string>(() => monthKeyFromDate(tomorrowIso()));
  const [customerAppointments, setCustomerAppointments] = useState<PropertyAppointmentRecord[]>([]);
  const [agentCalendarIdFilter, setAgentCalendarIdFilter] = useState<number>(1);
  const [agentEvents, setAgentEvents] = useState<PropertyAppointmentRecord[]>([]);
  const [selectedAppt, setSelectedAppt] = useState<PropertyAppointmentRecord | null>(null);

  // Lifecycle modals
  const [rescheduleModalOpen, setRescheduleModalOpen] = useState(false);
  const [rescheduleDate, setRescheduleDate] = useState(tomorrowIso);
  const [rescheduleTime, setRescheduleTime] = useState("");
  const [rescheduleReason, setRescheduleReason] = useState("");
  const [rescheduleSlots, setRescheduleSlots] = useState<ComputedSlotOption[]>([]);

  const [feedbackModalOpen, setFeedbackModalOpen] = useState(false);
  const [fbRating, setFbRating] = useState(5);
  const [fbCondition, setFbCondition] = useState(5);
  const [fbPricing, setFbPricing] = useState<"FAIR" | "OVERPRICED" | "UNDERVALUED" | "UNDECIDED">("FAIR");
  const [fbInterest, setFbInterest] = useState<"HIGH" | "MEDIUM" | "LOW" | "NOT_INTERESTED">("HIGH");
  const [fbFollowUp, setFbFollowUp] = useState(true);
  const [fbPros, setFbPros] = useState("");
  const [fbConcerns, setFbConcerns] = useState("");

  // Google Calendar confirmation state (explicit user confirmation before mutating Google Calendar)
  const [gcalConfirmAppt, setGcalConfirmAppt] = useState<PropertyAppointmentRecord | null>(null);
  const [gcalSyncing, setGcalSyncing] = useState(false);
  const [googleEmail, setGoogleEmail] = useState<string | null>(() => getWorkspaceUser()?.email || null);

  // Inspections & Reports state
  const [inspectionRequests, setInspectionRequests] = useState<
    Array<InspectionRequestRecord & { report?: InspectionReportRecord | null }>
  >([]);
  const [reqPropertyId, setReqPropertyId] = useState("prop-01");
  const [reqCategory, setReqCategory] =
    useState<InspectionRequestRecord["inspectionCategory"]>("ENGINEERING");
  const [reqPriority, setReqPriority] = useState<"STANDARD" | "URGENT">("STANDARD");
  const [reqTargetDate, setReqTargetDate] = useState(tomorrowIso);
  const [reqScopeNotes, setReqScopeNotes] = useState("");
  const [submittingInspReq, setSubmittingInspReq] = useState(false);

  const [reportModalReq, setReportModalReq] = useState<InspectionRequestRecord | null>(null);
  const [repCondition, setRepCondition] = useState<InspectionReportRecord["overallCondition"]>("GOOD");
  const [repScore, setRepScore] = useState(88);
  const [repValuation, setRepValuation] = useState("");
  const [repFindings, setRepFindings] = useState("");
  const [repRecommendations, setRepRecommendations] = useState("");

  const activeTypeConfig = useMemo(
    () => appointmentTypes.find((t) => t.typeKey === selectedTypeKey) || appointmentTypes[0],
    [appointmentTypes, selectedTypeKey]
  );

  useEffect(() => {
    if (user) {
      if (!visitorName) setVisitorName(user.name || "");
      if (!visitorEmail) setVisitorEmail(user.email || "");
      if (user.phone && visitorPhone === "+94 77 000 0000") setVisitorPhone(user.phone);
    }
  }, [user, visitorName, visitorEmail, visitorPhone]);

  const loadReferenceData = useCallback(async () => {
    setLoadingInit(true);
    try {
      const [typesRes, agentsRes, propsRes] = await Promise.all([
        AxiosConfig.get("/v1/appointments/types"),
        AxiosConfig.get("/v1/calendars/agents"),
        AxiosConfig.get("/v1/availability/properties"),
      ]);
      const typesList = typesRes.data?.types || [];
      const agentsList = agentsRes.data?.agents || [];
      const propsList = propsRes.data?.properties || [];
      setAppointmentTypes(typesList);
      setAgents(agentsList);
      setProperties(propsList);
    } catch {
      message.error("Unable to load scheduling configuration.");
    } finally {
      setLoadingInit(false);
    }
  }, [message]);

  const loadSlots = useCallback(async () => {
    if (!visitDate || !selectedTypeKey) return;
    setLoadingSlots(true);
    try {
      const res = await AxiosConfig.get("/v1/availability/slots", {
        params: {
          date: visitDate,
          typeKey: selectedTypeKey,
          propertyId: activeTypeConfig?.requiresProperty ? selectedPropertyId : undefined,
          agentId: selectedAgentId || undefined,
        },
      });
      const list: ComputedSlotOption[] = res.data?.slots || [];
      setSlotOptions(list);
      const firstOpen = list.find((s) => s.available);
      setSelectedSlotTime((prev) =>
        list.some((s) => s.startTime === prev && s.available)
          ? prev
          : firstOpen?.startTime || ""
      );
    } catch {
      setSlotOptions([]);
    } finally {
      setLoadingSlots(false);
    }
  }, [visitDate, selectedTypeKey, selectedPropertyId, selectedAgentId, activeTypeConfig?.requiresProperty]);

  const loadCalendarsAndInspections = useCallback(async () => {
    try {
      const agentPromise = AxiosConfig.get("/v1/calendars/agent", {
        params: { agentId: agentCalendarIdFilter, month: calendarMonth },
      });
      const custPromise = isLoggedIn
        ? AxiosConfig.get("/v1/calendars/customer", { params: { month: calendarMonth } })
        : Promise.resolve({ data: { events: [] } });
      const inspPromise = isLoggedIn
        ? AxiosConfig.get("/v1/inspections/requests")
        : Promise.resolve({ data: { requests: [] } });

      const [agentRes, custRes, inspRes] = await Promise.all([
        agentPromise,
        custPromise,
        inspPromise,
      ]);

      setAgentEvents(agentRes.data?.events || []);
      const serverCust = custRes.data?.events || [];
      setCustomerAppointments(serverCust);
      setInspectionRequests(inspRes.data?.requests || []);
    } catch {
      // silent secondary refresh
    }
  }, [agentCalendarIdFilter, calendarMonth, isLoggedIn]);

  useEffect(() => {
    void loadReferenceData();
  }, [loadReferenceData]);

  useEffect(() => {
    void loadSlots();
  }, [loadSlots]);

  useEffect(() => {
    void loadCalendarsAndInspections();
  }, [loadCalendarsAndInspections]);

  // Auto-match recommended agent & meeting mode when type changes
  const handleSelectType = (t: AppointmentTypeConfig) => {
    setSelectedTypeKey(t.typeKey);
    setMeetingMode(t.meetingModeDefault);
    const matchingAgent = agents.find((a) => a.roleKey === t.requiresInspectorRole);
    if (matchingAgent) setSelectedAgentId(matchingAgent.id);
  };

  const handleBookAppointment = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedSlotTime) {
      message.warning("Please select an available time window.");
      return;
    }
    if (!visitorName.trim() || !visitorEmail.trim()) {
      message.warning("Visitor name and email are required.");
      return;
    }

    setBookingSubmitting(true);
    try {
      const prop = properties.find((p) => p.propertyId === selectedPropertyId);
      const participants =
        coParticipantName.trim() && coParticipantEmail.trim()
          ? [
              {
                participantType: "GUEST",
                name: coParticipantName.trim(),
                email: coParticipantEmail.trim(),
                roleLabel: "Co-Attendee",
              },
            ]
          : undefined;

      const res = await AxiosConfig.post("/v1/appointments", {
        appointmentTypeKey: selectedTypeKey,
        visitDate,
        slotTime: selectedSlotTime,
        propertyId: activeTypeConfig?.requiresProperty ? selectedPropertyId : "",
        propertyTitle: activeTypeConfig?.requiresProperty ? prop?.propertyTitle || "" : "",
        locationName: activeTypeConfig?.requiresProperty ? prop?.district || "Colombo" : "Advisory Desk",
        agentId: selectedAgentId,
        visitorName: visitorName.trim(),
        visitorEmail: visitorEmail.trim(),
        visitorPhone: visitorPhone.trim(),
        meetingMode,
        notes: notes.trim(),
        participants,
      });

      const created: PropertyAppointmentRecord = res.data?.appointment;
      setRecentTicket(created);
      setCustomerAppointments((prev) => [created, ...prev.filter((a) => a.id !== created.id)]);
      setNotes("");
      setCoParticipantName("");
      setCoParticipantEmail("");
      message.success(res.data?.message || `Booked ${created.bookingCode}`);
      await Promise.all([loadSlots(), loadCalendarsAndInspections()]);
    } catch (err: unknown) {
      const errMsg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        "Booking failed. Please pick another available slot.";
      message.error(errMsg);
    } finally {
      setBookingSubmitting(false);
    }
  };

  const handleLifecycleAction = async (
    appt: PropertyAppointmentRecord,
    action: "confirm" | "cancel" | "no-show" | "complete"
  ) => {
    try {
      const res = await AxiosConfig.post(`/v1/appointments/${appt.id}/${action}`, {
        reason: action === "cancel" ? "Cancelled via scheduling calendar" : undefined,
      });
      const updated: PropertyAppointmentRecord = res.data?.appointment;
      if (updated) {
        setSelectedAppt(updated);
        setCustomerAppointments((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
      }
      message.success(res.data?.message || "Appointment updated.");
      await Promise.all([loadSlots(), loadCalendarsAndInspections()]);
    } catch (err: unknown) {
      const errMsg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        "Could not update appointment status.";
      message.error(errMsg);
    }
  };

  const openReschedule = async (appt: PropertyAppointmentRecord) => {
    setSelectedAppt(appt);
    setRescheduleDate(appt.visitDate);
    setRescheduleTime("");
    setRescheduleReason("");
    setRescheduleModalOpen(true);
    try {
      const res = await AxiosConfig.get("/v1/availability/slots", {
        params: {
          date: appt.visitDate,
          typeKey: appt.appointmentTypeKey,
          propertyId: appt.propertyId || undefined,
          agentId: appt.agentId || undefined,
        },
      });
      setRescheduleSlots(res.data?.slots || []);
    } catch {
      setRescheduleSlots([]);
    }
  };

  const handleConfirmReschedule = async () => {
    if (!selectedAppt || !rescheduleDate || !rescheduleTime) {
      message.warning("Select a new date and open slot.");
      return;
    }
    try {
      const res = await AxiosConfig.post(`/v1/appointments/${selectedAppt.id}/reschedule`, {
        visitDate: rescheduleDate,
        slotTime: rescheduleTime,
        reason: rescheduleReason || "Customer requested new time window",
      });
      const updated: PropertyAppointmentRecord = res.data?.appointment;
      setSelectedAppt(updated);
      setRescheduleModalOpen(false);
      message.success(res.data?.message || "Rescheduled successfully.");
      await Promise.all([loadSlots(), loadCalendarsAndInspections()]);
    } catch (err: unknown) {
      const errMsg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        "Reschedule conflicted with an existing booking.";
      message.error(errMsg);
    }
  };

  const handleSendRemindersNow = async (
    appt: PropertyAppointmentRecord,
    channels: NotificationChannel[]
  ) => {
    try {
      const res = await AxiosConfig.post(`/v1/appointments/${appt.id}/reminders/send`, {
        channels,
      });
      message.success(res.data?.message || "Reminders sent.");
      const detailRes = await AxiosConfig.get(`/v1/appointments/${appt.id}`);
      if (detailRes.data?.appointment) setSelectedAppt(detailRes.data.appointment);
    } catch {
      message.error("Sign in to dispatch appointment reminders.");
    }
  };

  const handleDownloadIcs = (appt: PropertyAppointmentRecord) => {
    const ics = buildIcsContent(appt);
    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${appt.bookingCode.toLowerCase()}.ics`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    message.success(`Downloaded ${appt.bookingCode.toLowerCase()}.ics`);
  };

  const handleExecuteGoogleCalendarSync = async () => {
    if (!gcalConfirmAppt) return;
    setGcalSyncing(true);
    try {
      let token = getWorkspaceAccessToken();
      if (!token) {
        const res = await signInWithGoogleWorkspace();
        token = res.accessToken;
        setGoogleEmail(res.user.email || "Google Account Connected");
      }
      if (!token) {
        throw new Error("Google authorization declined.");
      }

      const gcalRes = await createGoogleCalendarEvent({
        date: gcalConfirmAppt.visitDate,
        slotTime: gcalConfirmAppt.slotTime,
        visitorName: gcalConfirmAppt.visitorName,
        visitorEmail: gcalConfirmAppt.visitorEmail,
        visitorPhone: gcalConfirmAppt.visitorPhone,
        locationName:
          gcalConfirmAppt.meetingMode === "VIRTUAL"
            ? gcalConfirmAppt.meetingLink || "Affari Virtual Tour"
            : `${gcalConfirmAppt.propertyTitle || "Affari Appointment"} (${gcalConfirmAppt.locationName})`,
        notes: `${gcalConfirmAppt.appointmentTypeName} · Code ${gcalConfirmAppt.bookingCode}\n${gcalConfirmAppt.notes}`,
        companyEmail: gcalConfirmAppt.agentEmail,
      });

      if (isLoggedIn) {
        const syncRes = await AxiosConfig.post(
          `/v1/appointments/${gcalConfirmAppt.id}/calendar-sync`,
          {
            provider: "GOOGLE_CALENDAR",
            externalCalendarEventId: gcalRes.id,
          }
        );
        if (syncRes.data?.appointment) {
          setSelectedAppt(syncRes.data.appointment);
        }
      }

      message.success("Synced event to your authorized Google Calendar.");
      setGcalConfirmAppt(null);
      await loadCalendarsAndInspections();
    } catch (err: unknown) {
      message.error((err as Error)?.message || "Google Calendar authorization cancelled.");
    } finally {
      setGcalSyncing(false);
    }
  };

  const handleSubmitViewingFeedback = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedAppt) return;
    try {
      await AxiosConfig.post(`/v1/appointments/${selectedAppt.id}/feedback`, {
        overallRating: fbRating,
        conditionRating: fbCondition,
        pricingFeedback: fbPricing,
        interestLevel: fbInterest,
        followUpRequested: fbFollowUp,
        pros: fbPros,
        concerns: fbConcerns,
      });
      message.success("Viewing feedback recorded.");
      setFeedbackModalOpen(false);
      const detailRes = await AxiosConfig.get(`/v1/appointments/${selectedAppt.id}`);
      if (detailRes.data?.appointment) setSelectedAppt(detailRes.data.appointment);
      await loadCalendarsAndInspections();
    } catch {
      message.error("Could not save viewing feedback.");
    }
  };

  const handleCreateInspectionRequest = async (e: FormEvent) => {
    e.preventDefault();
    if (!isLoggedIn) {
      message.warning("Please sign in to submit formal inspection requests.");
      return;
    }
    setSubmittingInspReq(true);
    try {
      const prop = properties.find((p) => p.propertyId === reqPropertyId);
      const res = await AxiosConfig.post("/v1/inspections/requests", {
        propertyId: reqPropertyId,
        propertyTitle: prop?.propertyTitle || reqPropertyId,
        inspectionCategory: reqCategory,
        priority: reqPriority,
        targetDate: reqTargetDate,
        scopeNotes: reqScopeNotes,
      });
      message.success(res.data?.message || "Inspection request created.");
      setReqScopeNotes("");
      await loadCalendarsAndInspections();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        "Failed to submit inspection request.";
      message.error(msg);
    } finally {
      setSubmittingInspReq(false);
    }
  };

  const handleSubmitInspectionReport = async (e: FormEvent) => {
    e.preventDefault();
    if (!reportModalReq) return;
    try {
      const res = await AxiosConfig.post("/v1/inspections/reports", {
        inspectionRequestId: reportModalReq.id,
        overallCondition: repCondition,
        structuralIntegrityScore: repScore,
        valuationEstimateLkr: repValuation ? Number(repValuation) : null,
        summaryFindings: repFindings,
        recommendations: repRecommendations,
      });
      message.success(res.data?.message || "Inspection report filed.");
      setReportModalReq(null);
      setRepFindings("");
      setRepRecommendations("");
      await loadCalendarsAndInspections();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        "Only assigned specialists or admins can file reports.";
      message.error(msg);
    }
  };

  const monthCells = useMemo(() => buildMonthGrid(calendarMonth), [calendarMonth]);
  const isStaffOrSpecialist = user?.role === "admin" || user?.activeRole === "real_estate_agent" || user?.activeRole === "lawyer" || user?.activeRole === "valuer" || user?.activeRole === "engineer";

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900">
      <PageMetadata
        title="Property Viewings, Consultations & Inspections | Affari Bridge"
        description="Schedule physical and virtual property viewings, legal and valuation consultations, engineering inspections, and sync with customer and specialist calendars."
      />

      {/* Top Workspace Header */}
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#0D9488] mb-1">
                Affari Scheduling & Inspection Desk · Asia/Colombo
              </p>
              <h1
                className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900"
                style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
              >
                Property Viewings & Specialist Appointments
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                Buffer-protected slot booking · 7 appointment disciplines · Google Calendar & multi-channel reminders
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="text-right pr-3 border-r border-slate-200 tabular-nums">
                <div className="text-[11px] uppercase tracking-wider text-slate-500">
                  Open Slots ({visitDate})
                </div>
                <div className="text-lg font-bold text-slate-900">
                  {slotOptions.filter((s) => s.available).length} / {slotOptions.length}
                </div>
              </div>
              {user?.role === "admin" && (
                <Link
                  to="/admin/appointments"
                  className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5"
                >
                  <FiShield className="w-3.5 h-3.5 text-[#1D4ED8]" />
                  Admin Scheduling Rules
                </Link>
              )}
            </div>
          </div>

          {/* Interactive View Switcher Tabs */}
          <div className="flex flex-wrap items-center gap-1.5 mt-5 pt-4 border-t border-slate-100">
            {[
              { id: "book", label: "Schedule Appointment", icon: FiPlus },
              {
                id: "customer-calendar",
                label: `Customer Calendar (${customerAppointments.length})`,
                icon: FiCalendar,
              },
              {
                id: "agent-calendar",
                label: `Agent & Specialist Schedule (${agentEvents.length})`,
                icon: FiUsers,
              },
              {
                id: "inspections",
                label: `Inspections & Reports (${inspectionRequests.length})`,
                icon: FiClipboard,
              },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id as typeof activeTab)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition ${
                    active
                      ? "bg-[#1D4ED8] text-white"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {loadingInit ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
            Loading scheduling configuration and specialist availability...
          </div>
        ) : (
          <>
            {/* ============================================================== */}
            {/* TAB 1: BOOK APPOINTMENT (7 TYPES + BUFFER-AWARE SLOTS) */}
            {/* ============================================================== */}
            {activeTab === "book" && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Left Column: Appointment Type & Details */}
                <div className="lg:col-span-7 space-y-5">
                  <div className="bg-white border border-slate-200 rounded-xl p-5">
                    <h2 className="text-sm font-bold text-slate-900 mb-3">
                      1. Select Appointment Type
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {appointmentTypes.map((t) => {
                        const isSelected = t.typeKey === selectedTypeKey;
                        return (
                          <button
                            key={t.typeKey}
                            type="button"
                            onClick={() => handleSelectType(t)}
                            className={`text-left p-3.5 rounded-lg border transition ${
                              isSelected
                                ? "border-[#1D4ED8] bg-blue-50/40 ring-1 ring-[#1D4ED8]"
                                : "border-slate-200 hover:border-slate-300 bg-white"
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <span className="text-xs font-bold text-slate-900">{t.name}</span>
                              <span className="text-[11px] font-mono font-semibold text-[#1D4ED8] tabular-nums shrink-0">
                                {t.defaultDurationMinutes}m
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-600 mt-1 line-clamp-2">
                              {t.description}
                            </p>
                            <div className="text-[11px] text-slate-500 mt-2 font-mono tabular-nums">
                              {t.bookingFeeLkr > 0
                                ? formatCurrencyLkrValue(t.bookingFeeLkr)
                                : "Complimentary"}{" "}
                              · {t.bufferBeforeMinutes}m/{t.bufferAfterMinutes}m buffer ·{" "}
                              {t.cancellationCutoffHours}h cancel notice
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Property, Specialist & Mode Selection */}
                  <form
                    onSubmit={handleBookAppointment}
                    className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
                  >
                    <h2 className="text-sm font-bold text-slate-900">
                      2. Property, Specialist & Attendee Details
                    </h2>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Property{" "}
                          {activeTypeConfig?.requiresProperty ? "*" : "(Optional for Consultation)"}
                        </label>
                        <select
                          value={selectedPropertyId}
                          onChange={(e) => setSelectedPropertyId(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white"
                        >
                          {!activeTypeConfig?.requiresProperty && (
                            <option value="">General Advisory / Portfolio Review</option>
                          )}
                          {properties.map((p) => (
                            <option key={p.propertyId} value={p.propertyId}>
                              {p.propertyCode} · {p.propertyTitle} ({p.district})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Assigned Specialist / Agent
                        </label>
                        <select
                          value={selectedAgentId}
                          onChange={(e) => setSelectedAgentId(Number(e.target.value))}
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white"
                        >
                          {agents.map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.fullName} · {a.roleKey.replace(/_/g, " ")}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Preferred Date *
                        </label>
                        <input
                          type="date"
                          value={visitDate}
                          onChange={(e) => setVisitDate(e.target.value)}
                          required
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs tabular-nums"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Attendance Channel
                        </label>
                        <div className="flex gap-2">
                          {(["IN_PERSON", "VIRTUAL"] as MeetingMode[]).map((mode) => (
                            <button
                              key={mode}
                              type="button"
                              onClick={() => setMeetingMode(mode)}
                              className={`flex-1 py-2 px-3 rounded-lg border text-xs font-semibold inline-flex items-center justify-center gap-1.5 ${
                                meetingMode === mode
                                  ? "border-[#1D4ED8] bg-blue-50 text-[#1D4ED8]"
                                  : "border-slate-300 bg-white text-slate-700"
                              }`}
                            >
                              {mode === "VIRTUAL" ? (
                                <FiVideo className="w-3.5 h-3.5" />
                              ) : (
                                <FiMapPin className="w-3.5 h-3.5" />
                              )}
                              {mode === "IN_PERSON" ? "In-Person Visit" : "Virtual Video Tour"}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Your Full Name *
                        </label>
                        <input
                          type="text"
                          value={visitorName}
                          onChange={(e) => setVisitorName(e.target.value)}
                          required
                          placeholder="Amali Wickramasinghe"
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Email Address *
                        </label>
                        <input
                          type="email"
                          value={visitorEmail}
                          onChange={(e) => setVisitorEmail(e.target.value)}
                          required
                          placeholder="client@example.lk"
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Mobile / WhatsApp
                        </label>
                        <input
                          type="text"
                          value={visitorPhone}
                          onChange={(e) => setVisitorPhone(e.target.value)}
                          placeholder="+94 77 123 4567"
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs tabular-nums"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Co-Participant Name (Optional Lawyer / Partner)
                        </label>
                        <input
                          type="text"
                          value={coParticipantName}
                          onChange={(e) => setCoParticipantName(e.target.value)}
                          placeholder="Co-buyer or counsel name"
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Co-Participant Email (Optional)
                        </label>
                        <input
                          type="email"
                          value={coParticipantEmail}
                          onChange={(e) => setCoParticipantEmail(e.target.value)}
                          placeholder="counsel@lawfirm.lk"
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Inspection Scope or Viewing Notes
                      </label>
                      <textarea
                        rows={2}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Access instructions, focus rooms, survey boundaries, or legal questions..."
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                      />
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-3 border-t border-slate-100">
                      <div className="text-xs text-slate-600 tabular-nums">
                        {selectedSlotTime ? (
                          <span>
                            Selected: <strong>{visitDate}</strong> at{" "}
                            <strong>{selectedSlotTime}</strong> · Fee:{" "}
                            <strong>
                              {activeTypeConfig?.bookingFeeLkr
                                ? formatCurrencyLkrValue(activeTypeConfig.bookingFeeLkr)
                                : "LKR 0"}
                            </strong>
                          </span>
                        ) : (
                          <span>Select an available slot on the right to continue</span>
                        )}
                      </div>
                      <button
                        type="submit"
                        disabled={bookingSubmitting || !selectedSlotTime}
                        className="px-5 py-2.5 rounded-lg bg-[#1D4ED8] hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center justify-center gap-2"
                      >
                        <FiCheckCircle className="w-4 h-4" />
                        {bookingSubmitting ? "Locking Slot..." : "Confirm Appointment Request"}
                      </button>
                    </div>
                  </form>
                </div>

                {/* Right Column: Live Buffer-Aware Slots & Confirmation Card */}
                <div className="lg:col-span-5 space-y-5">
                  <div className="bg-white border border-slate-200 rounded-xl p-5">
                    <div className="flex items-center justify-between mb-3">
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">
                          Available Slots · {visitDate}
                        </h3>
                        <p className="text-[11px] text-slate-500">
                          Duration {activeTypeConfig?.defaultDurationMinutes || 45}m +{" "}
                          {activeTypeConfig?.bufferBeforeMinutes || 15}m/
                          {activeTypeConfig?.bufferAfterMinutes || 15}m buffer
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void loadSlots()}
                        className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600"
                        title="Refresh availability"
                      >
                        <FiRefreshCw className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {loadingSlots ? (
                      <div className="py-8 text-center text-xs text-slate-500">
                        Checking property & specialist calendar conflicts...
                      </div>
                    ) : slotOptions.length === 0 ? (
                      <div className="py-8 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-lg">
                        No working hours open on {visitDate}. Try another weekday.
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-2 max-h-[420px] overflow-y-auto pr-1">
                        {slotOptions.map((slot) => {
                          const chosen = selectedSlotTime === slot.startTime && slot.available;
                          return (
                            <button
                              key={slot.startTime}
                              type="button"
                              disabled={!slot.available}
                              onClick={() => setSelectedSlotTime(slot.startTime)}
                              className={`p-2.5 rounded-lg border text-left transition ${
                                !slot.available
                                  ? "border-slate-200 bg-slate-50 text-slate-400 cursor-not-allowed"
                                  : chosen
                                    ? "border-[#1D4ED8] bg-[#1D4ED8] text-white"
                                    : "border-slate-200 bg-white hover:border-[#1D4ED8] text-slate-800"
                              }`}
                            >
                              <div className="text-xs font-mono font-bold tabular-nums">
                                {slot.label}
                              </div>
                              <div
                                className={`text-[10px] mt-0.5 ${
                                  !slot.available
                                    ? "text-rose-600 font-medium"
                                    : chosen
                                      ? "text-blue-100"
                                      : "text-emerald-700 font-medium"
                                }`}
                              >
                                {slot.available ? "Open · Buffer Clear" : slot.reason || "Unavailable"}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {recentTicket && (
                    <div className="bg-white border border-emerald-300 rounded-xl p-5 space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="text-xs font-bold text-emerald-800 uppercase tracking-wider">
                          Booking Recorded · {recentTicket.bookingCode}
                        </div>
                        <span className="text-xs font-semibold text-emerald-700">
                          {recentTicket.status}
                        </span>
                      </div>
                      <div className="text-xs text-slate-700 space-y-1">
                        <div>
                          <strong>{recentTicket.appointmentTypeName}</strong>
                        </div>
                        <div className="tabular-nums">
                          {recentTicket.visitDate} · {recentTicket.slotLabel}
                        </div>
                        <div>Specialist: {recentTicket.agentName}</div>
                        {recentTicket.meetingLink && (
                          <div>
                            Virtual Link:{" "}
                            <span className="font-mono text-[#1D4ED8]">
                              {recentTicket.meetingLink}
                            </span>
                          </div>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                        <button
                          type="button"
                          onClick={() => handleDownloadIcs(recentTicket)}
                          className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5"
                        >
                          <FiDownload className="w-3.5 h-3.5" />
                          Download .ICS
                        </button>
                        <button
                          type="button"
                          onClick={() => setGcalConfirmAppt(recentTicket)}
                          className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 inline-flex items-center gap-1.5"
                        >
                          <FiCalendar className="w-3.5 h-3.5" />
                          Add to Google Calendar
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ============================================================== */}
            {/* TAB 2 & TAB 3: CUSTOMER CALENDAR & AGENT SCHEDULE */}
            {/* ============================================================== */}
            {(activeTab === "customer-calendar" || activeTab === "agent-calendar") && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Calendar Grid */}
                <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-5">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
                    <div>
                      <h2 className="text-base font-bold text-slate-900">
                        {activeTab === "customer-calendar"
                          ? "Customer Appointment Calendar"
                          : "Agent & Specialist Schedule"}
                      </h2>
                      <p className="text-xs text-slate-500">
                        {activeTab === "customer-calendar"
                          ? "Click an appointment to confirm, reschedule, cancel, record feedback, or sync Google Calendar."
                          : "Live schedule across agents, lawyers, valuers, and chartered engineers."}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      {activeTab === "agent-calendar" && (
                        <select
                          value={agentCalendarIdFilter}
                          onChange={(e) => setAgentCalendarIdFilter(Number(e.target.value))}
                          className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs bg-white"
                        >
                          {agents.map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.fullName}
                            </option>
                          ))}
                        </select>
                      )}
                      <button
                        type="button"
                        onClick={() => setCalendarMonth((m) => shiftMonthKey(m, -1))}
                        className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50"
                      >
                        <FiChevronLeft className="w-4 h-4" />
                      </button>
                      <span className="text-xs font-mono font-bold px-2 tabular-nums">
                        {calendarMonth}
                      </span>
                      <button
                        type="button"
                        onClick={() => setCalendarMonth((m) => shiftMonthKey(m, 1))}
                        className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50"
                      >
                        <FiChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {activeTab === "customer-calendar" && !isLoggedIn && customerAppointments.length === 0 ? (
                    <div className="py-12 text-center border border-dashed border-slate-200 rounded-xl space-y-3">
                      <p className="text-sm font-semibold text-slate-700">
                        Sign in to view all of your past and upcoming appointments
                      </p>
                      <Link
                        to="/profile-login"
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1D4ED8] text-white text-xs font-bold"
                      >
                        <FiUser className="w-3.5 h-3.5" />
                        Sign In to Your Account
                      </Link>
                    </div>
                  ) : (
                    <>
                      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-slate-500 pb-2">
                        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
                          <div key={d}>{d}</div>
                        ))}
                      </div>
                      <div className="grid grid-cols-7 gap-1.5">
                        {monthCells.map((cell, idx) => {
                          if (!cell) {
                            return <div key={`empty-${idx}`} className="min-h-[84px] bg-slate-50/50 rounded-lg" />;
                          }
                          const sourceList =
                            activeTab === "customer-calendar" ? customerAppointments : agentEvents;
                          const dayItems = sourceList.filter((ev) => ev.visitDate === cell.isoDate);
                          return (
                            <div
                              key={cell.isoDate}
                              className="min-h-[84px] p-1.5 rounded-lg border border-slate-200 bg-white flex flex-col gap-1"
                            >
                              <div className="text-[11px] font-mono font-bold text-slate-700 tabular-nums">
                                {cell.dayNum}
                              </div>
                              {dayItems.slice(0, 2).map((ev) => (
                                <button
                                  key={ev.id}
                                  type="button"
                                  onClick={() => setSelectedAppt(ev)}
                                  className="text-left px-1.5 py-1 rounded border border-slate-200 hover:border-[#1D4ED8] bg-slate-50 text-[10px] leading-tight"
                                >
                                  <div className="flex items-center gap-1">
                                    <span
                                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                        STATUS_DOT_COLOR[ev.status] || "bg-slate-400"
                                      }`}
                                    />
                                    <span className="font-mono font-bold tabular-nums">
                                      {ev.slotTime}
                                    </span>
                                  </div>
                                  <div className="truncate font-medium text-slate-800">
                                    {ev.appointmentTypeName}
                                  </div>
                                </button>
                              ))}
                              {dayItems.length > 2 && (
                                <span className="text-[10px] text-slate-500 px-1">
                                  +{dayItems.length - 2} more
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>

                {/* Right Detail & Actions Drawer */}
                <div className="lg:col-span-4 space-y-4">
                  <div className="bg-white border border-slate-200 rounded-xl p-5">
                    {selectedAppt ? (
                      <div className="space-y-4">
                        <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-100">
                          <div>
                            <div className="text-[11px] font-mono text-slate-500">
                              {selectedAppt.bookingCode} · {selectedAppt.status}
                            </div>
                            <h3 className="text-sm font-bold text-slate-900 mt-0.5">
                              {selectedAppt.appointmentTypeName}
                            </h3>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDownloadIcs(selectedAppt)}
                            className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700"
                            title="Download .ics calendar file"
                          >
                            <FiDownload className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="text-xs text-slate-700 space-y-1.5 tabular-nums">
                          <div className="flex items-center gap-2">
                            <FiClock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span>
                              {selectedAppt.visitDate} · {selectedAppt.slotLabel} (
                              {selectedAppt.durationMinutes}m)
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <FiMapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span>
                              {selectedAppt.propertyTitle || selectedAppt.locationName}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <FiUser className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span>Specialist: {selectedAppt.agentName}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <FiMail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span>
                              Client: {selectedAppt.visitorName}
                            </span>
                          </div>
                          {selectedAppt.externalCalendarEventId && (
                            <div className="text-[11px] text-emerald-700 font-medium">
                              Synced to {selectedAppt.externalCalendarProvider} ({selectedAppt.externalCalendarEventId})
                            </div>
                          )}
                        </div>

                        {/* Actions */}
                        {isLoggedIn && (
                          <div className="grid grid-cols-2 gap-2 pt-3 border-t border-slate-100">
                            {isStaffOrSpecialist && selectedAppt.status === "PENDING" && (
                              <button
                                type="button"
                                onClick={() => void handleLifecycleAction(selectedAppt, "confirm")}
                                className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                              >
                                Confirm
                              </button>
                            )}
                            {(selectedAppt.status === "PENDING" || selectedAppt.status === "CONFIRMED") && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => void openReschedule(selectedAppt)}
                                  className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                                >
                                  Reschedule
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleLifecycleAction(selectedAppt, "cancel")}
                                  className="px-3 py-1.5 rounded-lg border border-rose-200 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                                >
                                  Cancel Booking
                                </button>
                              </>
                            )}
                            {isStaffOrSpecialist && selectedAppt.status === "CONFIRMED" && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => void handleLifecycleAction(selectedAppt, "complete")}
                                  className="px-3 py-1.5 rounded-lg bg-[#1D4ED8] text-white text-xs font-semibold"
                                >
                                  Mark Completed
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleLifecycleAction(selectedAppt, "no-show")}
                                  className="px-3 py-1.5 rounded-lg border border-amber-300 text-xs font-semibold text-amber-800"
                                >
                                  Record No-Show
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => setGcalConfirmAppt(selectedAppt)}
                              className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold inline-flex items-center justify-center gap-1"
                            >
                              <FiCalendar className="w-3 h-3" />
                              Google Sync
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void handleSendRemindersNow(selectedAppt, ["EMAIL", "WHATSAPP"])
                              }
                              className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 inline-flex items-center justify-center gap-1"
                            >
                              <FiSend className="w-3 h-3" />
                              Send Reminder
                            </button>
                            {selectedAppt.status === "COMPLETED" && (
                              <button
                                type="button"
                                onClick={() => setFeedbackModalOpen(true)}
                                className="col-span-2 px-3 py-1.5 rounded-lg bg-[#0D9488] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                              >
                                <FiStar className="w-3.5 h-3.5" />
                                {selectedAppt.feedback ? "Update Viewing Feedback" : "Submit Viewing Feedback"}
                              </button>
                            )}
                          </div>
                        )}

                        {selectedAppt.feedback && (
                          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1">
                            <div className="font-bold text-slate-900">
                              Viewing Feedback · {selectedAppt.feedback.overallRating}/5 ★ · Interest:{" "}
                              {selectedAppt.feedback.interestLevel}
                            </div>
                            <p className="text-slate-600">{selectedAppt.feedback.pros}</p>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="py-10 text-center text-xs text-slate-500">
                        Select any appointment on the calendar grid to manage confirmations,
                        rescheduling, Google Calendar sync, or viewing feedback.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* ============================================================== */}
            {/* TAB 4: INSPECTION REQUESTS & REPORTS */}
            {/* ============================================================== */}
            {activeTab === "inspections" && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-5">
                  <form
                    onSubmit={handleCreateInspectionRequest}
                    className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
                  >
                    <h2 className="text-sm font-bold text-slate-900">
                      Request Engineering, Valuation or Handover Inspection
                    </h2>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Property
                      </label>
                      <select
                        value={reqPropertyId}
                        onChange={(e) => setReqPropertyId(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white"
                      >
                        {properties.map((p) => (
                          <option key={p.propertyId} value={p.propertyId}>
                            {p.propertyCode} · {p.propertyTitle}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Category
                        </label>
                        <select
                          value={reqCategory}
                          onChange={(e) =>
                            setReqCategory(
                              e.target.value as InspectionRequestRecord["inspectionCategory"]
                            )
                          }
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white"
                        >
                          <option value="ENGINEERING">Engineering Inspection</option>
                          <option value="STRUCTURAL">Structural Audit</option>
                          <option value="VALUATION">RICS Valuation</option>
                          <option value="LEGAL_TITLE">Legal Title Review</option>
                          <option value="HANDOVER_SNAG">Handover Snag Check</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Target Date
                        </label>
                        <input
                          type="date"
                          value={reqTargetDate}
                          onChange={(e) => setReqTargetDate(e.target.value)}
                          required
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs tabular-nums"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Priority
                      </label>
                      <div className="flex gap-2">
                        {(["STANDARD", "URGENT"] as const).map((p) => (
                          <button
                            key={p}
                            type="button"
                            onClick={() => setReqPriority(p)}
                            className={`flex-1 py-1.5 rounded-lg border text-xs font-semibold ${
                              reqPriority === p
                                ? "border-[#1D4ED8] bg-blue-50 text-[#1D4ED8]"
                                : "border-slate-300 text-slate-700"
                            }`}
                          >
                            {p}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Inspection Scope Notes
                      </label>
                      <textarea
                        rows={3}
                        value={reqScopeNotes}
                        onChange={(e) => setReqScopeNotes(e.target.value)}
                        required
                        placeholder="Specify structural elements, boundary pegs, valuation purpose, or handover checks..."
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={submittingInspReq}
                      className="w-full py-2.5 rounded-lg bg-[#1D4ED8] text-white text-xs font-bold hover:bg-blue-700"
                    >
                      {submittingInspReq ? "Submitting Request..." : "Submit Inspection Request"}
                    </button>
                  </form>
                </div>

                <div className="lg:col-span-7 space-y-4">
                  <div className="bg-white border border-slate-200 rounded-xl p-5">
                    <h3 className="text-sm font-bold text-slate-900 mb-3">
                      Inspection Queue & Submitted Reports
                    </h3>
                    {!isLoggedIn ? (
                      <div className="py-8 text-center text-xs text-slate-500">
                        Sign in to view your confidential inspection requests and engineering reports.
                      </div>
                    ) : inspectionRequests.length === 0 ? (
                      <div className="py-8 text-center text-xs text-slate-500">
                        No inspection requests recorded yet.
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {inspectionRequests.map((reqItem) => (
                          <div
                            key={reqItem.id}
                            className="p-4 rounded-lg border border-slate-200 space-y-2"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <span className="text-xs font-mono font-bold text-slate-900">
                                  {reqItem.requestCode}
                                </span>{" "}
                                <span className="text-xs text-slate-500">
                                  · {reqItem.inspectionCategory} · {reqItem.status} · Due{" "}
                                  <span className="tabular-nums">{reqItem.targetDate}</span>
                                </span>
                              </div>
                              <span className="text-xs font-mono font-semibold text-slate-700 tabular-nums">
                                {formatCurrencyLkrValue(reqItem.feeLkr)}
                              </span>
                            </div>
                            <div className="text-sm font-semibold text-slate-900">
                              {reqItem.propertyTitle}
                            </div>
                            <div className="text-xs text-slate-600">
                              Inspector: {reqItem.assignedInspectorName} · {reqItem.scopeNotes}
                            </div>

                            {reqItem.report ? (
                              <div className="mt-2 p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1">
                                <div className="flex items-center justify-between">
                                  <strong className="text-slate-900">
                                    Report {reqItem.report.reportCode} · Score{" "}
                                    <span className="tabular-nums">
                                      {reqItem.report.structuralIntegrityScore}/100
                                    </span>{" "}
                                    · Condition {reqItem.report.overallCondition}
                                  </strong>
                                  <span className="font-mono text-[11px] text-emerald-700 font-bold">
                                    {reqItem.report.status}
                                  </span>
                                </div>
                                <p className="text-slate-700">{reqItem.report.summaryFindings}</p>
                                {reqItem.report.valuationEstimateLkr && (
                                  <div className="font-mono text-[#1D4ED8] font-semibold tabular-nums">
                                    Assessed Valuation:{" "}
                                    {formatCurrencyLkrValue(reqItem.report.valuationEstimateLkr)}
                                  </div>
                                )}
                              </div>
                            ) : (
                              isStaffOrSpecialist && (
                                <button
                                  type="button"
                                  onClick={() => setReportModalReq(reqItem)}
                                  className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-800 hover:bg-slate-50 inline-flex items-center gap-1.5"
                                >
                                  <FiEdit3 className="w-3.5 h-3.5" />
                                  File Inspection Report
                                </button>
                              )
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Explicit Confirmation Modal Before Syncing to Google Calendar */}
      <Modal
        open={Boolean(gcalConfirmAppt)}
        onCancel={() => !gcalSyncing && setGcalConfirmAppt(null)}
        onOk={() => void handleExecuteGoogleCalendarSync()}
        okText={gcalSyncing ? "Syncing..." : "Authorize & Add Event"}
        confirmLoading={gcalSyncing}
        title="Confirm External Google Calendar Sync"
      >
        {gcalConfirmAppt && (
          <div className="space-y-3 text-xs text-slate-700">
            <p>
              You are authorizing Affari Bridge to create an event in your{" "}
              <strong>Google Calendar</strong> ({googleEmail || "will prompt Google OAuth consent"}
              ). No changes are made without this confirmation.
            </p>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1 tabular-nums">
              <div>
                <strong>Event:</strong> {gcalConfirmAppt.appointmentTypeName} (
                {gcalConfirmAppt.bookingCode})
              </div>
              <div>
                <strong>When:</strong> {gcalConfirmAppt.visitDate} · {gcalConfirmAppt.slotLabel}
              </div>
              <div>
                <strong>Location:</strong>{" "}
                {gcalConfirmAppt.meetingMode === "VIRTUAL"
                  ? gcalConfirmAppt.meetingLink || "Virtual Video Tour"
                  : gcalConfirmAppt.propertyTitle || gcalConfirmAppt.locationName}
              </div>
              <div>
                <strong>Attendee Invite:</strong> {gcalConfirmAppt.agentEmail}
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Reschedule Modal */}
      <Modal
        open={rescheduleModalOpen}
        onCancel={() => setRescheduleModalOpen(false)}
        onOk={() => void handleConfirmReschedule()}
        okText="Save New Schedule"
        title={`Reschedule ${selectedAppt?.bookingCode || "Appointment"}`}
      >
        <div className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">New Date</label>
            <input
              type="date"
              value={rescheduleDate}
              onChange={async (e) => {
                const nextDate = e.target.value;
                setRescheduleDate(nextDate);
                if (!selectedAppt) return;
                const res = await AxiosConfig.get("/v1/availability/slots", {
                  params: {
                    date: nextDate,
                    typeKey: selectedAppt.appointmentTypeKey,
                    propertyId: selectedAppt.propertyId || undefined,
                    agentId: selectedAppt.agentId || undefined,
                  },
                });
                setRescheduleSlots(res.data?.slots || []);
              }}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg tabular-nums"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Available Time Window</label>
            <div className="grid grid-cols-2 gap-1.5 max-h-48 overflow-y-auto">
              {rescheduleSlots
                .filter((s) => s.available)
                .map((s) => (
                  <button
                    key={s.startTime}
                    type="button"
                    onClick={() => setRescheduleTime(s.startTime)}
                    className={`p-2 rounded border text-left font-mono ${
                      rescheduleTime === s.startTime
                        ? "border-[#1D4ED8] bg-[#1D4ED8] text-white"
                        : "border-slate-200"
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
            </div>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Reason (Optional)</label>
            <input
              type="text"
              value={rescheduleReason}
              onChange={(e) => setRescheduleReason(e.target.value)}
              placeholder="Flight schedule update / buyer request"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
        </div>
      </Modal>

      {/* Viewing Feedback Modal */}
      <Modal
        open={feedbackModalOpen}
        onCancel={() => setFeedbackModalOpen(false)}
        footer={null}
        title={`Viewing Feedback · ${selectedAppt?.bookingCode || ""}`}
      >
        <form onSubmit={handleSubmitViewingFeedback} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Overall Rating (1-5)</label>
              <input
                type="number"
                min={1}
                max={5}
                value={fbRating}
                onChange={(e) => setFbRating(Number(e.target.value))}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Condition Rating (1-5)</label>
              <input
                type="number"
                min={1}
                max={5}
                value={fbCondition}
                onChange={(e) => setFbCondition(Number(e.target.value))}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Pricing Impression</label>
              <select
                value={fbPricing}
                onChange={(e) => setFbPricing(e.target.value as typeof fbPricing)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              >
                <option value="FAIR">Fair Market Value</option>
                <option value="UNDERVALUED">Strong Value</option>
                <option value="OVERPRICED">Above Market</option>
                <option value="UNDECIDED">Undecided</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Buyer Interest</label>
              <select
                value={fbInterest}
                onChange={(e) => setFbInterest(e.target.value as typeof fbInterest)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              >
                <option value="HIGH">High — Next Step Ready</option>
                <option value="MEDIUM">Medium — Comparing Options</option>
                <option value="LOW">Low</option>
                <option value="NOT_INTERESTED">Not Interested</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Strengths / Pros</label>
            <textarea
              rows={2}
              required
              value={fbPros}
              onChange={(e) => setFbPros(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Concerns / Follow-ups</label>
            <textarea
              rows={2}
              value={fbConcerns}
              onChange={(e) => setFbConcerns(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <label className="flex items-center gap-2 font-medium text-slate-700">
            <input
              type="checkbox"
              checked={fbFollowUp}
              onChange={(e) => setFbFollowUp(e.target.checked)}
            />
            Request agent follow-up or inspection scheduling
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setFeedbackModalOpen(false)}
              className="px-4 py-2 border border-slate-300 rounded-lg font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-[#1D4ED8] text-white rounded-lg font-bold inline-flex items-center gap-1"
            >
              <FiCheck className="w-3.5 h-3.5" />
              Submit Feedback
            </button>
          </div>
        </form>
      </Modal>

      {/* File Inspection Report Modal */}
      <Modal
        open={Boolean(reportModalReq)}
        onCancel={() => setReportModalReq(null)}
        footer={null}
        title={`File Inspection Report · ${reportModalReq?.requestCode || ""}`}
      >
        <form onSubmit={handleSubmitInspectionReport} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Overall Condition</label>
              <select
                value={repCondition}
                onChange={(e) => setRepCondition(e.target.value as typeof repCondition)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              >
                <option value="EXCELLENT">EXCELLENT</option>
                <option value="GOOD">GOOD</option>
                <option value="FAIR">FAIR</option>
                <option value="POOR">POOR</option>
                <option value="CRITICAL">CRITICAL</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Structural / Quality Score (0-100)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                value={repScore}
                onChange={(e) => setRepScore(Number(e.target.value))}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg tabular-nums"
              />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Valuation Estimate LKR (Optional)
            </label>
            <input
              type="number"
              value={repValuation}
              onChange={(e) => setRepValuation(e.target.value)}
              placeholder="e.g. 145000000"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg tabular-nums"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Summary Findings *</label>
            <textarea
              rows={3}
              required
              value={repFindings}
              onChange={(e) => setRepFindings(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Recommendations</label>
            <textarea
              rows={2}
              value={repRecommendations}
              onChange={(e) => setRepRecommendations(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setReportModalReq(null)}
              className="px-4 py-2 border border-slate-300 rounded-lg font-semibold"
            >
              Close
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-[#1D4ED8] text-white rounded-lg font-bold inline-flex items-center gap-1"
            >
              Submit Report
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
