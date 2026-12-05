export type AppointmentTypeKey =
  | "PHYSICAL_VIEWING"
  | "VIRTUAL_VIEWING"
  | "AGENT_CONSULTATION"
  | "LEGAL_CONSULTATION"
  | "VALUATION_APPOINTMENT"
  | "ENGINEERING_INSPECTION"
  | "PROPERTY_HANDOVER";

export type AppointmentStatus =
  | "PENDING"
  | "CONFIRMED"
  | "CANCELLED"
  | "COMPLETED"
  | "NO_SHOW";

export type NotificationChannel = "EMAIL" | "SMS" | "WHATSAPP" | "IN_APP";
export type MeetingMode = "IN_PERSON" | "VIRTUAL";

export type AppointmentCategory =
  | "VIEWING"
  | "CONSULTATION"
  | "INSPECTION"
  | "HANDOVER";

export interface AppointmentTypeConfig {
  id: number;
  typeKey: AppointmentTypeKey;
  name: string;
  description: string;
  category: AppointmentCategory;
  meetingModeDefault: MeetingMode;
  defaultDurationMinutes: number;
  bufferBeforeMinutes: number;
  bufferAfterMinutes: number;
  cancellationCutoffHours: number;
  lateCancellationFeeLkr: number;
  bookingFeeLkr: number;
  requiresProperty: boolean;
  requiresInspectorRole: string;
  enabledChannels: NotificationChannel[];
  isActive: boolean;
  sortOrder: number;
}

export interface WorkingDayHours {
  dayOfWeek: number; // 0=Sun..6=Sat
  label: string;
  enabled: boolean;
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  breakStart?: string;
  breakEnd?: string;
}

export interface HolidayEntry {
  id: string;
  date: string; // YYYY-MM-DD
  name: string;
  scope: "NATIONAL" | "COMPANY" | "BRANCH";
  blocksAllAppointments: boolean;
}

export interface ReminderScheduleRule {
  id: string;
  channel: NotificationChannel;
  offsetMinutesBefore: number;
  label: string;
  enabled: boolean;
}

export type EscalationCondition =
  | "PENDING_CONFIRMATION_TIMEOUT"
  | "OVERDUE_COMPLETION"
  | "INSPECTION_REPORT_OVERDUE"
  | "REPEATED_NO_SHOW";

export interface EscalationRule {
  id: string;
  ruleKey: string;
  name: string;
  triggerCondition: EscalationCondition;
  thresholdMinutes: number;
  escalateToRole: string;
  notifyChannels: NotificationChannel[];
  enabled: boolean;
  actionDescription: string;
}

export interface SchedulingAdminConfig {
  timezone: string;
  slotIntervalMinutes: number;
  maxAdvanceBookingDays: number;
  allowSameDayBooking: boolean;
  autoConfirmViewings: boolean;
  workingHours: WorkingDayHours[];
  holidays: HolidayEntry[];
  reminderSchedules: ReminderScheduleRule[];
  escalationRules: EscalationRule[];
}

export interface AgentCalendarRecord {
  id: number;
  agentCode: string;
  userId?: number | null;
  fullName: string;
  email: string;
  phone: string;
  roleKey: string;
  specialization: string;
  districts: string[];
  workingHours: WorkingDayHours[];
  timezone: string;
  defaultBufferMinutes: number;
  maxDailyAppointments: number;
  externalCalendarConnected: boolean;
  externalProvider: string;
  externalCalendarEmail: string;
  syncEnabled: boolean;
  isActive: boolean;
}

export interface PropertyAvailabilityRecord {
  id: number;
  propertyId: string;
  propertyCode: string;
  propertyTitle: string;
  district: string;
  isAvailableForViewing: boolean;
  defaultDurationMinutes: number;
  bufferMinutes: number;
  requireOwnerApproval: boolean;
  accessInstructions: string;
  viewingDays: number[]; // 0..6
  windowStartTime: string;
  windowEndTime: string;
  blackoutDates: Array<{ date: string; reason: string }>;
}

export interface AvailabilitySlotRecord {
  id: number;
  slotCode: string;
  scopeType: "GLOBAL" | "AGENT" | "PROPERTY";
  agentCalendarId?: number | null;
  propertyId: string;
  dayOfWeek?: number | null;
  specificDate?: string | null;
  startTime: string;
  endTime: string;
  slotLabel: string;
  isBlocked: boolean;
  blockReason: string;
  capacity: number;
  timezone: string;
  isActive: boolean;
}

export interface AppointmentParticipantRecord {
  id: number;
  appointmentId: number;
  participantType:
    | "CUSTOMER"
    | "AGENT"
    | "OWNER"
    | "LAWYER"
    | "VALUER"
    | "ENGINEER"
    | "SURVEYOR"
    | "GUEST";
  userId?: number | null;
  name: string;
  email: string;
  phone: string;
  roleLabel: string;
  rsvpStatus: "INVITED" | "ACCEPTED" | "DECLINED" | "ATTENDED" | "NO_SHOW";
  notifiedAt?: string | null;
}

export interface AppointmentStatusHistoryRecord {
  id: number;
  appointmentId: number;
  previousStatus: string;
  newStatus: string;
  action: string;
  reason: string;
  changedByUserId?: number | null;
  changedByEmail: string;
  changedByRole: string;
  changedAt: string;
}

export interface AppointmentReminderRecord {
  id: number;
  appointmentId: number;
  reminderCode: string;
  channel: NotificationChannel;
  offsetMinutesBefore: number;
  scheduledFor: string;
  sentAt?: string | null;
  status: "SCHEDULED" | "SENT" | "FAILED" | "SKIPPED" | "CANCELLED";
  recipient: string;
  subject: string;
  messageBody: string;
  providerResponse: string;
  retryCount: number;
}

export interface ViewingFeedbackRecord {
  id: number;
  appointmentId: number;
  propertyId: string;
  submittedByUserId?: number | null;
  submittedByEmail: string;
  submittedByName: string;
  overallRating: number;
  conditionRating: number;
  pricingFeedback: "FAIR" | "OVERPRICED" | "UNDERVALUED" | "UNDECIDED";
  interestLevel: "HIGH" | "MEDIUM" | "LOW" | "NOT_INTERESTED";
  followUpRequested: boolean;
  pros: string;
  concerns: string;
  privateNotes: string;
  createdAt: string;
}

export interface InspectionDefectItem {
  id: string;
  area: string;
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  description: string;
  estimatedRepairLkr: number;
}

export interface InspectionChecklistResult {
  id: string;
  label: string;
  passed: boolean;
  notes: string;
}

export interface InspectionRequestRecord {
  id: number;
  requestCode: string;
  appointmentId?: number | null;
  propertyId: string;
  propertyTitle: string;
  inspectionCategory:
    | "ENGINEERING"
    | "STRUCTURAL"
    | "VALUATION"
    | "LEGAL_TITLE"
    | "HANDOVER_SNAG";
  requestedByUserId?: number | null;
  requestedByEmail: string;
  requestedByName: string;
  assignedInspectorId?: number | null;
  assignedInspectorName: string;
  assignedInspectorRole: string;
  priority: "STANDARD" | "URGENT";
  scopeNotes: string;
  checklistItems: Array<{ id: string; label: string; required: boolean }>;
  targetDate: string;
  status:
    | "REQUESTED"
    | "SCHEDULED"
    | "IN_PROGRESS"
    | "REPORT_SUBMITTED"
    | "APPROVED"
    | "REJECTED"
    | "CANCELLED";
  escalationFlag: boolean;
  feeLkr: number;
  createdAt: string;
  updatedAt: string;
}

export interface InspectionReportRecord {
  id: number;
  reportCode: string;
  inspectionRequestId: number;
  appointmentId?: number | null;
  propertyId: string;
  propertyTitle: string;
  inspectorUserId?: number | null;
  inspectorName: string;
  inspectorRole: string;
  overallCondition: "EXCELLENT" | "GOOD" | "FAIR" | "POOR" | "CRITICAL";
  structuralIntegrityScore: number;
  valuationEstimateLkr?: number | null;
  summaryFindings: string;
  defectsFound: InspectionDefectItem[];
  checklistResults: InspectionChecklistResult[];
  recommendations: string;
  attachments: Array<{ name: string; url: string; mimeType: string }>;
  status: "DRAFT" | "SUBMITTED" | "VERIFIED" | "REVISION_REQUIRED";
  verifiedByEmail: string;
  verifiedAt?: string | null;
  submittedAt: string;
}

export interface PropertyAppointmentRecord {
  id: number;
  bookingCode: string;
  appointmentTypeKey: AppointmentTypeKey;
  appointmentTypeName: string;
  visitDate: string; // YYYY-MM-DD
  slotTime: string; // HH:mm
  endTime: string; // HH:mm
  slotLabel: string;
  durationMinutes: number;
  bufferBeforeMinutes: number;
  bufferAfterMinutes: number;
  propertyId: string;
  propertyTitle: string;
  locationName: string;
  agentId?: number | null;
  agentName: string;
  agentEmail: string;
  customerUserId?: number | null;
  visitorName: string;
  visitorEmail: string;
  visitorPhone: string;
  meetingMode: MeetingMode;
  meetingLink: string;
  notes: string;
  status: AppointmentStatus;
  bookingFeeLkr: number;
  cancellationFeeLkr: number;
  paymentStatus: "NOT_REQUIRED" | "PENDING" | "PAID" | "REFUNDED" | "WAIVED";
  cancellationReason: string;
  rescheduledFromId?: number | null;
  escalationState: string;
  externalCalendarProvider: string;
  externalCalendarEventId: string;
  emailSent: boolean;
  createdAt: string;
  updatedAt: string;
  confirmedAt?: string | null;
  completedAt?: string | null;
  cancelledAt?: string | null;
  noShowRecordedAt?: string | null;
  participants?: AppointmentParticipantRecord[];
  history?: AppointmentStatusHistoryRecord[];
  reminders?: AppointmentReminderRecord[];
  feedback?: ViewingFeedbackRecord | null;
}

export interface ComputedSlotOption {
  startTime: string;
  endTime: string;
  label: string;
  available: boolean;
  reason?:
    | "Booked"
    | "Buffer Conflict"
    | "Agent Busy"
    | "Property Unavailable"
    | "Blocked Slot"
    | "Holiday"
    | "Outside Working Hours"
    | "Past Time";
}

export interface TriggeredEscalation {
  ruleKey: string;
  ruleName: string;
  severity: "WARNING" | "HIGH" | "CRITICAL";
  entityType: "APPOINTMENT" | "INSPECTION";
  entityId: number;
  entityCode: string;
  escalateToRole: string;
  message: string;
  channels: NotificationChannel[];
}

export const DEFAULT_APPOINTMENT_TYPES: AppointmentTypeConfig[] = [
  {
    id: 1,
    typeKey: "PHYSICAL_VIEWING",
    name: "Physical Property Viewing",
    description: "In-person guided walkthrough of residential, commercial, or land assets.",
    category: "VIEWING",
    meetingModeDefault: "IN_PERSON",
    defaultDurationMinutes: 45,
    bufferBeforeMinutes: 15,
    bufferAfterMinutes: 15,
    cancellationCutoffHours: 24,
    lateCancellationFeeLkr: 0,
    bookingFeeLkr: 0,
    requiresProperty: true,
    requiresInspectorRole: "real_estate_agent",
    enabledChannels: ["EMAIL", "SMS", "WHATSAPP", "IN_APP"],
    isActive: true,
    sortOrder: 1,
  },
  {
    id: 2,
    typeKey: "VIRTUAL_VIEWING",
    name: "Virtual Property Viewing",
    description: "Live HD video tour with floorplan walkthrough and diaspora Q&A.",
    category: "VIEWING",
    meetingModeDefault: "VIRTUAL",
    defaultDurationMinutes: 30,
    bufferBeforeMinutes: 10,
    bufferAfterMinutes: 10,
    cancellationCutoffHours: 4,
    lateCancellationFeeLkr: 0,
    bookingFeeLkr: 0,
    requiresProperty: true,
    requiresInspectorRole: "real_estate_agent",
    enabledChannels: ["EMAIL", "WHATSAPP", "IN_APP"],
    isActive: true,
    sortOrder: 2,
  },
  {
    id: 3,
    typeKey: "AGENT_CONSULTATION",
    name: "Agent Consultation",
    description: "Private portfolio strategy, neighbourhood shortlisting, or offer negotiation briefing.",
    category: "CONSULTATION",
    meetingModeDefault: "VIRTUAL",
    defaultDurationMinutes: 45,
    bufferBeforeMinutes: 10,
    bufferAfterMinutes: 15,
    cancellationCutoffHours: 12,
    lateCancellationFeeLkr: 0,
    bookingFeeLkr: 0,
    requiresProperty: false,
    requiresInspectorRole: "real_estate_agent",
    enabledChannels: ["EMAIL", "WHATSAPP", "IN_APP"],
    isActive: true,
    sortOrder: 3,
  },
  {
    id: 4,
    typeKey: "LEGAL_CONSULTATION",
    name: "Legal Consultation",
    description: "Title pedigree review, deed verification, BIM / condominium law, and escrow counsel.",
    category: "CONSULTATION",
    meetingModeDefault: "IN_PERSON",
    defaultDurationMinutes: 60,
    bufferBeforeMinutes: 15,
    bufferAfterMinutes: 15,
    cancellationCutoffHours: 24,
    lateCancellationFeeLkr: 2500,
    bookingFeeLkr: 7500,
    requiresProperty: false,
    requiresInspectorRole: "lawyer",
    enabledChannels: ["EMAIL", "SMS", "IN_APP"],
    isActive: true,
    sortOrder: 4,
  },
  {
    id: 5,
    typeKey: "VALUATION_APPOINTMENT",
    name: "Valuation Appointment",
    description: "RICS / bank-panel independent market valuation and comparables survey.",
    category: "INSPECTION",
    meetingModeDefault: "IN_PERSON",
    defaultDurationMinutes: 90,
    bufferBeforeMinutes: 15,
    bufferAfterMinutes: 30,
    cancellationCutoffHours: 48,
    lateCancellationFeeLkr: 5000,
    bookingFeeLkr: 15000,
    requiresProperty: true,
    requiresInspectorRole: "valuer",
    enabledChannels: ["EMAIL", "SMS", "WHATSAPP", "IN_APP"],
    isActive: true,
    sortOrder: 5,
  },
  {
    id: 6,
    typeKey: "ENGINEERING_INSPECTION",
    name: "Engineering Inspection",
    description: "Structural, MEP, moisture, roof, and glazing audit by chartered civil engineers.",
    category: "INSPECTION",
    meetingModeDefault: "IN_PERSON",
    defaultDurationMinutes: 120,
    bufferBeforeMinutes: 30,
    bufferAfterMinutes: 30,
    cancellationCutoffHours: 48,
    lateCancellationFeeLkr: 7500,
    bookingFeeLkr: 25000,
    requiresProperty: true,
    requiresInspectorRole: "engineer",
    enabledChannels: ["EMAIL", "SMS", "WHATSAPP", "IN_APP"],
    isActive: true,
    sortOrder: 6,
  },
  {
    id: 7,
    typeKey: "PROPERTY_HANDOVER",
    name: "Property Handover",
    description: "Final snag clearance, utility meter reading, key handover, and Property Passport sealing.",
    category: "HANDOVER",
    meetingModeDefault: "IN_PERSON",
    defaultDurationMinutes: 90,
    bufferBeforeMinutes: 15,
    bufferAfterMinutes: 30,
    cancellationCutoffHours: 48,
    lateCancellationFeeLkr: 3500,
    bookingFeeLkr: 0,
    requiresProperty: true,
    requiresInspectorRole: "real_estate_agent",
    enabledChannels: ["EMAIL", "SMS", "WHATSAPP", "IN_APP"],
    isActive: true,
    sortOrder: 7,
  },
];

export const DEFAULT_WORKING_HOURS: WorkingDayHours[] = [
  { dayOfWeek: 0, label: "Sunday", enabled: false, startTime: "10:00", endTime: "14:00" },
  { dayOfWeek: 1, label: "Monday", enabled: true, startTime: "08:30", endTime: "18:00", breakStart: "12:30", breakEnd: "13:30" },
  { dayOfWeek: 2, label: "Tuesday", enabled: true, startTime: "08:30", endTime: "18:00", breakStart: "12:30", breakEnd: "13:30" },
  { dayOfWeek: 3, label: "Wednesday", enabled: true, startTime: "08:30", endTime: "18:00", breakStart: "12:30", breakEnd: "13:30" },
  { dayOfWeek: 4, label: "Thursday", enabled: true, startTime: "08:30", endTime: "18:00", breakStart: "12:30", breakEnd: "13:30" },
  { dayOfWeek: 5, label: "Friday", enabled: true, startTime: "08:30", endTime: "18:00", breakStart: "12:30", breakEnd: "13:30" },
  { dayOfWeek: 6, label: "Saturday", enabled: true, startTime: "09:00", endTime: "16:30" },
];

export const DEFAULT_SCHEDULING_ADMIN_CONFIG: SchedulingAdminConfig = {
  timezone: "Asia/Colombo",
  slotIntervalMinutes: 30,
  maxAdvanceBookingDays: 60,
  allowSameDayBooking: true,
  autoConfirmViewings: false,
  workingHours: DEFAULT_WORKING_HOURS,
  holidays: [
    {
      id: "hol-2026-04-14",
      date: "2026-04-14",
      name: "Sinhala & Tamil New Year",
      scope: "NATIONAL",
      blocksAllAppointments: true,
    },
    {
      id: "hol-2026-05-01",
      date: "2026-05-01",
      name: "May Day / Vesak Holiday",
      scope: "NATIONAL",
      blocksAllAppointments: true,
    },
    {
      id: "hol-2026-12-25",
      date: "2026-12-25",
      name: "Christmas Day",
      scope: "NATIONAL",
      blocksAllAppointments: true,
    },
  ],
  reminderSchedules: [
    {
      id: "rem-24h-email",
      channel: "EMAIL",
      offsetMinutesBefore: 1440,
      label: "24 hours before via Email",
      enabled: true,
    },
    {
      id: "rem-2h-wa",
      channel: "WHATSAPP",
      offsetMinutesBefore: 120,
      label: "2 hours before via WhatsApp",
      enabled: true,
    },
    {
      id: "rem-1h-sms",
      channel: "SMS",
      offsetMinutesBefore: 60,
      label: "1 hour before via SMS",
      enabled: true,
    },
    {
      id: "rem-30m-app",
      channel: "IN_APP",
      offsetMinutesBefore: 30,
      label: "30 mins before In-App alert",
      enabled: true,
    },
  ],
  escalationRules: [
    {
      id: "esc-confirm-sla",
      ruleKey: "PENDING_CONFIRMATION_SLA",
      name: "Unconfirmed Booking SLA Breach",
      triggerCondition: "PENDING_CONFIRMATION_TIMEOUT",
      thresholdMinutes: 120,
      escalateToRole: "customer_service_officer",
      notifyChannels: ["EMAIL", "IN_APP"],
      enabled: true,
      actionDescription: "Alert Customer Service desk if a pending appointment stays unconfirmed beyond 2 hours.",
    },
    {
      id: "esc-overdue-completion",
      ruleKey: "OVERDUE_APPOINTMENT_OUTCOME",
      name: "Unclosed Appointment Outcome",
      triggerCondition: "OVERDUE_COMPLETION",
      thresholdMinutes: 60,
      escalateToRole: "admin",
      notifyChannels: ["IN_APP", "EMAIL"],
      enabled: true,
      actionDescription: "Prompt assigned specialist to record completion or no-show 60 mins after scheduled end.",
    },
    {
      id: "esc-inspection-sla",
      ruleKey: "INSPECTION_REPORT_SLA",
      name: "Overdue Engineering / Valuation Report",
      triggerCondition: "INSPECTION_REPORT_OVERDUE",
      thresholdMinutes: 1440,
      escalateToRole: "compliance_officer",
      notifyChannels: ["EMAIL", "WHATSAPP", "IN_APP"],
      enabled: true,
      actionDescription: "Escalate inspection requests whose target date passed by 24h without a submitted report.",
    },
    {
      id: "esc-no-show",
      ruleKey: "NO_SHOW_FOLLOW_UP",
      name: "Customer / Specialist No-Show Review",
      triggerCondition: "REPEATED_NO_SHOW",
      thresholdMinutes: 15,
      escalateToRole: "customer_service_officer",
      notifyChannels: ["EMAIL", "SMS", "IN_APP"],
      enabled: true,
      actionDescription: "Trigger automated rebooking outreach and late-fee ledger review after a recorded no-show.",
    },
  ],
};

export function timeToMinutes(hhmm: string): number {
  const match = /^(\d{1,2}):(\d{2})$/.exec((hhmm || "").trim());
  if (!match) return -1;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (!Number.isFinite(h) || !Number.isFinite(m) || h < 0 || h > 23 || m < 0 || m > 59) {
    return -1;
  }
  return h * 60 + m;
}

export function minutesToTime(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(totalMinutes)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function formatTimeLabel(hhmm: string): string {
  const mins = timeToMinutes(hhmm);
  if (mins < 0) return hhmm;
  const h24 = Math.floor(mins / 60);
  const m = mins % 60;
  const period = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${String(h12).padStart(2, "0")}:${String(m).padStart(2, "0")} ${period}`;
}

export function intervalsOverlap(
  startA: number,
  endA: number,
  startB: number,
  endB: number
): boolean {
  return startA < endB && startB < endA;
}

export function formatCurrencyLkrValue(amount: number): string {
  const n = Number(amount) || 0;
  return `LKR ${new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(n)}`;
}

export function getWeekdayFromIsoDate(isoDate: string): number {
  const parts = isoDate.split("-").map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return -1;
  return new Date(parts[0], parts[1] - 1, parts[2]).getDay();
}

export function checkAppointmentWindowConflict(params: {
  visitDate: string;
  startTime: string;
  durationMinutes: number;
  bufferBeforeMinutes: number;
  bufferAfterMinutes: number;
  propertyId?: string;
  agentId?: number | null;
  excludeAppointmentId?: number;
  existingAppointments: PropertyAppointmentRecord[];
  agentCalendar?: AgentCalendarRecord | null;
  propertyAvailability?: PropertyAvailabilityRecord | null;
  adminConfig: SchedulingAdminConfig;
  blockedSlots?: AvailabilitySlotRecord[];
}): { conflict: boolean; reason?: string; code?: string } {
  const {
    visitDate,
    startTime,
    durationMinutes,
    bufferBeforeMinutes,
    bufferAfterMinutes,
    propertyId,
    agentId,
    excludeAppointmentId,
    existingAppointments,
    agentCalendar,
    propertyAvailability,
    adminConfig,
    blockedSlots = [],
  } = params;

  const startMin = timeToMinutes(startTime);
  if (startMin < 0 || durationMinutes <= 0) {
    return { conflict: true, reason: "Invalid start time or duration.", code: "INVALID_TIME" };
  }
  const endMin = startMin + durationMinutes;
  const guardedStart = Math.max(0, startMin - Math.max(0, bufferBeforeMinutes));
  const guardedEnd = Math.min(24 * 60, endMin + Math.max(0, bufferAfterMinutes));

  // 1. Holidays check
  const holiday = adminConfig.holidays.find(
    (h) => h.date === visitDate && h.blocksAllAppointments
  );
  if (holiday) {
    return {
      conflict: true,
      reason: `Closed for holiday: ${holiday.name}`,
      code: "HOLIDAY_CLOSED",
    };
  }

  // 2. Working hours check (agent-specific or global)
  const weekday = getWeekdayFromIsoDate(visitDate);
  const scheduleDays =
    agentCalendar?.workingHours && agentCalendar.workingHours.length > 0
      ? agentCalendar.workingHours
      : adminConfig.workingHours;
  const dayRule = scheduleDays.find((d) => d.dayOfWeek === weekday);
  if (!dayRule || !dayRule.enabled) {
    return {
      conflict: true,
      reason: `${dayRule?.label || "Selected day"} is outside configured working days.`,
      code: "OUTSIDE_WORKING_DAYS",
    };
  }
  const workStart = timeToMinutes(dayRule.startTime);
  const workEnd = timeToMinutes(dayRule.endTime);
  if (startMin < workStart || endMin > workEnd) {
    return {
      conflict: true,
      reason: `Time falls outside working hours (${dayRule.startTime}–${dayRule.endTime}).`,
      code: "OUTSIDE_WORKING_HOURS",
    };
  }
  if (dayRule.breakStart && dayRule.breakEnd) {
    const bStart = timeToMinutes(dayRule.breakStart);
    const bEnd = timeToMinutes(dayRule.breakEnd);
    if (bStart >= 0 && bEnd > bStart && intervalsOverlap(startMin, endMin, bStart, bEnd)) {
      return {
        conflict: true,
        reason: `Overlaps scheduled midday break (${dayRule.breakStart}–${dayRule.breakEnd}).`,
        code: "BREAK_WINDOW",
      };
    }
  }

  // 3. Property availability & blackout dates
  if (propertyAvailability) {
    if (!propertyAvailability.isAvailableForViewing) {
      return {
        conflict: true,
        reason: "Viewing window is currently paused for this property.",
        code: "PROPERTY_PAUSED",
      };
    }
    if (
      Array.isArray(propertyAvailability.viewingDays) &&
      propertyAvailability.viewingDays.length > 0 &&
      !propertyAvailability.viewingDays.includes(weekday)
    ) {
      return {
        conflict: true,
        reason: "Property does not accept viewings on this weekday.",
        code: "PROPERTY_WEEKDAY_CLOSED",
      };
    }
    const pBlackout = propertyAvailability.blackoutDates?.find((b) => b.date === visitDate);
    if (pBlackout) {
      return {
        conflict: true,
        reason: `Property blackout date: ${pBlackout.reason || "Unavailable"}`,
        code: "PROPERTY_BLACKOUT",
      };
    }
    const propWinStart = timeToMinutes(propertyAvailability.windowStartTime);
    const propWinEnd = timeToMinutes(propertyAvailability.windowEndTime);
    if (propWinStart >= 0 && propWinEnd > propWinStart) {
      if (startMin < propWinStart || endMin > propWinEnd) {
        return {
          conflict: true,
          reason: `Outside property viewing hours (${propertyAvailability.windowStartTime}–${propertyAvailability.windowEndTime}).`,
          code: "OUTSIDE_PROPERTY_WINDOW",
        };
      }
    }
  }

  // 4. Explicit blocked slots
  for (const blk of blockedSlots) {
    if (!blk.isBlocked || !blk.isActive) continue;
    if (blk.specificDate && blk.specificDate !== visitDate) continue;
    if (blk.dayOfWeek !== undefined && blk.dayOfWeek !== null && blk.dayOfWeek !== weekday) {
      continue;
    }
    if (blk.scopeType === "AGENT" && agentId && blk.agentCalendarId !== agentId) continue;
    if (blk.scopeType === "PROPERTY" && propertyId && blk.propertyId !== propertyId) continue;

    const blkStart = timeToMinutes(blk.startTime);
    const blkEnd = timeToMinutes(blk.endTime);
    if (blkStart >= 0 && blkEnd > blkStart && intervalsOverlap(startMin, endMin, blkStart, blkEnd)) {
      return {
        conflict: true,
        reason: blk.blockReason || "Slot has been blocked by administrator.",
        code: "SLOT_BLOCKED",
      };
    }
  }

  // 5. Active bookings (Buffer-aware double-booking prevention)
  const sameDateActive = existingAppointments.filter(
    (appt) =>
      appt.id !== excludeAppointmentId &&
      appt.visitDate === visitDate &&
      (appt.status === "PENDING" || appt.status === "CONFIRMED")
  );

  // Max daily agent cap
  if (agentId && agentCalendar && agentCalendar.maxDailyAppointments > 0) {
    const agentDayCount = sameDateActive.filter((a) => a.agentId === agentId).length;
    if (agentDayCount >= agentCalendar.maxDailyAppointments) {
      return {
        conflict: true,
        reason: `${agentCalendar.fullName} has reached the daily cap (${agentCalendar.maxDailyAppointments} appointments).`,
        code: "AGENT_DAILY_CAP",
      };
    }
  }

  for (const existing of sameDateActive) {
    const exStart = timeToMinutes(existing.slotTime);
    const exDuration = existing.durationMinutes > 0 ? existing.durationMinutes : 60;
    const exEnd = existing.endTime ? timeToMinutes(existing.endTime) : exStart + exDuration;
    const exGuardedStart = Math.max(0, exStart - Math.max(0, existing.bufferBeforeMinutes || 0));
    const exGuardedEnd = Math.min(24 * 60, exEnd + Math.max(0, existing.bufferAfterMinutes || 0));

    // Check same property double-booking (including buffer)
    if (propertyId && existing.propertyId && existing.propertyId === propertyId) {
      if (intervalsOverlap(guardedStart, guardedEnd, exGuardedStart, exGuardedEnd)) {
        return {
          conflict: true,
          reason: `Double-booking prevented: Property already has an active appointment (${existing.slotTime}–${minutesToTime(exEnd)}, incl. buffer).`,
          code: "PROPERTY_DOUBLE_BOOKED",
        };
      }
    }

    // Check same agent double-booking (including buffer)
    if (agentId && existing.agentId && Number(existing.agentId) === Number(agentId)) {
      if (intervalsOverlap(guardedStart, guardedEnd, exGuardedStart, exGuardedEnd)) {
        return {
          conflict: true,
          reason: `Double-booking prevented: Specialist ${agentCalendar?.fullName || "assigned agent"} already has an appointment (${existing.slotTime}–${minutesToTime(exEnd)}, incl. buffer).`,
          code: "AGENT_DOUBLE_BOOKED",
        };
      }
    }

    // Check same customer double-booking? No hard block if different property? Actually prevent exact same visitor email overlapping if desired—keep focused on property & agent & explicit resource.
  }

  return { conflict: false };
}

export function computeBufferAwareSlots(params: {
  visitDate: string;
  appointmentType: AppointmentTypeConfig;
  propertyId?: string;
  agentId?: number | null;
  agentCalendar?: AgentCalendarRecord | null;
  propertyAvailability?: PropertyAvailabilityRecord | null;
  existingAppointments: PropertyAppointmentRecord[];
  adminConfig: SchedulingAdminConfig;
  blockedSlots?: AvailabilitySlotRecord[];
}): ComputedSlotOption[] {
  const {
    visitDate,
    appointmentType,
    propertyId,
    agentId,
    agentCalendar,
    propertyAvailability,
    existingAppointments,
    adminConfig,
    blockedSlots = [],
  } = params;

  const weekday = getWeekdayFromIsoDate(visitDate);
  if (weekday < 0) return [];

  const scheduleDays =
    agentCalendar?.workingHours && agentCalendar.workingHours.length > 0
      ? agentCalendar.workingHours
      : adminConfig.workingHours;
  const dayRule = scheduleDays.find((d) => d.dayOfWeek === weekday);

  const rangeStart = dayRule ? timeToMinutes(dayRule.startTime) : 9 * 60;
  const rangeEnd = dayRule ? timeToMinutes(dayRule.endTime) : 17 * 60;
  const step = Math.max(15, adminConfig.slotIntervalMinutes || 30);
  const duration = appointmentType.defaultDurationMinutes || 45;

  const slots: ComputedSlotOption[] = [];
  for (let m = rangeStart; m + duration <= rangeEnd; m += step) {
    const startTime = minutesToTime(m);
    const endTime = minutesToTime(m + duration);
    const check = checkAppointmentWindowConflict({
      visitDate,
      startTime,
      durationMinutes: duration,
      bufferBeforeMinutes: appointmentType.bufferBeforeMinutes,
      bufferAfterMinutes: appointmentType.bufferAfterMinutes,
      propertyId,
      agentId,
      existingAppointments,
      agentCalendar,
      propertyAvailability,
      adminConfig,
      blockedSlots,
    });

    let reason: ComputedSlotOption["reason"] | undefined;
    if (check.conflict) {
      if (check.code === "HOLIDAY_CLOSED") reason = "Holiday";
      else if (check.code === "SLOT_BLOCKED") reason = "Blocked Slot";
      else if (check.code === "AGENT_DOUBLE_BOOKED" || check.code === "AGENT_DAILY_CAP") {
        reason = "Agent Busy";
      } else if (check.code === "PROPERTY_DOUBLE_BOOKED") reason = "Booked";
      else if (
        check.code === "PROPERTY_PAUSED" ||
        check.code === "PROPERTY_BLACKOUT" ||
        check.code === "PROPERTY_WEEKDAY_CLOSED" ||
        check.code === "OUTSIDE_PROPERTY_WINDOW"
      ) {
        reason = "Property Unavailable";
      } else {
        reason = "Outside Working Hours";
      }
    }

    slots.push({
      startTime,
      endTime,
      label: `${formatTimeLabel(startTime)} – ${formatTimeLabel(endTime)}`,
      available: !check.conflict,
      reason,
    });
  }

  return slots;
}

export function evaluateCancellationPolicy(params: {
  appointment: Pick<
    PropertyAppointmentRecord,
    "visitDate" | "slotTime" | "bookingFeeLkr" | "paymentStatus"
  >;
  appointmentType: AppointmentTypeConfig;
  now?: Date;
}): {
  withinFreeWindow: boolean;
  hoursUntilAppointment: number;
  cancellationFeeLkr: number;
  refundAmountLkr: number;
  policySummary: string;
} {
  const { appointment, appointmentType, now = new Date() } = params;
  const [y, m, d] = appointment.visitDate.split("-").map(Number);
  const [hh, mm] = appointment.slotTime.split(":").map(Number);
  const apptDate = new Date(y, (m || 1) - 1, d || 1, hh || 9, mm || 0, 0);
  const hoursUntil = (apptDate.getTime() - now.getTime()) / 3_600_000;

  const cutoff = appointmentType.cancellationCutoffHours;
  const withinFreeWindow = hoursUntil >= cutoff;
  const cancellationFeeLkr = withinFreeWindow ? 0 : appointmentType.lateCancellationFeeLkr;
  const paidFee =
    appointment.paymentStatus === "PAID" ? Number(appointment.bookingFeeLkr || 0) : 0;
  const refundAmountLkr = Math.max(0, paidFee - cancellationFeeLkr);

  const policySummary = withinFreeWindow
    ? `Free cancellation (${cutoff}h notice met; ${Math.max(0, hoursUntil).toFixed(1)}h remaining).`
    : `Late cancellation penalty of ${formatCurrencyLkrValue(cancellationFeeLkr)} applies (under ${cutoff}h notice).`;

  return {
    withinFreeWindow,
    hoursUntilAppointment: Number(hoursUntil.toFixed(1)),
    cancellationFeeLkr,
    refundAmountLkr,
    policySummary,
  };
}

export function evaluateEscalations(params: {
  appointments: PropertyAppointmentRecord[];
  inspectionRequests: InspectionRequestRecord[];
  config: SchedulingAdminConfig;
  now?: Date;
}): TriggeredEscalation[] {
  const { appointments, inspectionRequests, config, now = new Date() } = params;
  const triggered: TriggeredEscalation[] = [];
  const enabledRules = config.escalationRules.filter((r) => r.enabled);

  for (const rule of enabledRules) {
    if (rule.triggerCondition === "PENDING_CONFIRMATION_TIMEOUT") {
      for (const appt of appointments) {
        if (appt.status !== "PENDING") continue;
        const createdMs = new Date(appt.createdAt).getTime();
        if (!Number.isFinite(createdMs)) continue;
        const elapsedMins = (now.getTime() - createdMs) / 60_000;
        if (elapsedMins >= rule.thresholdMinutes) {
          triggered.push({
            ruleKey: rule.ruleKey,
            ruleName: rule.name,
            severity: "WARNING",
            entityType: "APPOINTMENT",
            entityId: appt.id,
            entityCode: appt.bookingCode,
            escalateToRole: rule.escalateToRole,
            message: `${appt.bookingCode} (${appt.appointmentTypeName}) pending confirmation for ${Math.round(elapsedMins)} mins.`,
            channels: rule.notifyChannels,
          });
        }
      }
    } else if (rule.triggerCondition === "OVERDUE_COMPLETION") {
      for (const appt of appointments) {
        if (appt.status !== "CONFIRMED") continue;
        const [y, m, d] = appt.visitDate.split("-").map(Number);
        const endMins = timeToMinutes(appt.endTime || appt.slotTime);
        const apptEnd = new Date(y, (m || 1) - 1, d || 1, Math.floor(endMins / 60), endMins % 60);
        const overdueMins = (now.getTime() - apptEnd.getTime()) / 60_000;
        if (overdueMins >= rule.thresholdMinutes) {
          triggered.push({
            ruleKey: rule.ruleKey,
            ruleName: rule.name,
            severity: "HIGH",
            entityType: "APPOINTMENT",
            entityId: appt.id,
            entityCode: appt.bookingCode,
            escalateToRole: rule.escalateToRole,
            message: `${appt.bookingCode} ended ${Math.round(overdueMins)} mins ago without completion or no-show status.`,
            channels: rule.notifyChannels,
          });
        }
      }
    } else if (rule.triggerCondition === "INSPECTION_REPORT_OVERDUE") {
      for (const req of inspectionRequests) {
        if (req.status === "REPORT_SUBMITTED" || req.status === "APPROVED" || req.status === "CANCELLED") {
          continue;
        }
        const [y, m, d] = req.targetDate.split("-").map(Number);
        const targetEnd = new Date(y, (m || 1) - 1, d || 1, 18, 0, 0);
        const overdueMins = (now.getTime() - targetEnd.getTime()) / 60_000;
        if (overdueMins >= rule.thresholdMinutes) {
          triggered.push({
            ruleKey: rule.ruleKey,
            ruleName: rule.name,
            severity: "CRITICAL",
            entityType: "INSPECTION",
            entityId: req.id,
            entityCode: req.requestCode,
            escalateToRole: rule.escalateToRole,
            message: `Inspection ${req.requestCode} (${req.propertyTitle}) exceeded SLA by ${Math.round(overdueMins / 60)}h without report.`,
            channels: rule.notifyChannels,
          });
        }
      }
    } else if (rule.triggerCondition === "REPEATED_NO_SHOW") {
      for (const appt of appointments) {
        if (appt.status === "NO_SHOW" && appt.escalationState !== "NO_SHOW_REVIEWED") {
          triggered.push({
            ruleKey: rule.ruleKey,
            ruleName: rule.name,
            severity: "WARNING",
            entityType: "APPOINTMENT",
            entityId: appt.id,
            entityCode: appt.bookingCode,
            escalateToRole: rule.escalateToRole,
            message: `${appt.bookingCode} recorded as No-Show (${appt.visitorName}) — follow-up required.`,
            channels: rule.notifyChannels,
          });
        }
      }
    }
  }

  return triggered;
}

export function buildIcsContent(appointment: PropertyAppointmentRecord): string {
  const dateCompact = appointment.visitDate.replace(/-/g, "");
  const startCompact = `${appointment.slotTime.replace(":", "")}00`;
  const endCompact = `${(appointment.endTime || appointment.slotTime).replace(":", "")}00`;
  const nowStamp = new Date().toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
  const location =
    appointment.meetingMode === "VIRTUAL"
      ? appointment.meetingLink || "Affari Bridge Virtual Room"
      : appointment.locationName || appointment.propertyTitle || "Colombo Property Desk";

  const summary = `${appointment.appointmentTypeName} — ${appointment.propertyTitle || "Affari Bridge"}`.replace(
    /[\r\n]/g,
    " "
  );
  const desc = [
    `Booking Code: ${appointment.bookingCode}`,
    `Client: ${appointment.visitorName} (${appointment.visitorEmail})`,
    `Specialist: ${appointment.agentName}`,
    appointment.notes ? `Notes: ${appointment.notes}` : "",
  ]
    .filter(Boolean)
    .join("\\n");

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Affari Bridge//Property Scheduling//EN",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${appointment.bookingCode}@affaribridge.lk`,
    `DTSTAMP:${nowStamp}`,
    `DTSTART;TZID=Asia/Colombo:${dateCompact}T${startCompact}`,
    `DTEND;TZID=Asia/Colombo:${dateCompact}T${endCompact}`,
    `SUMMARY:${summary}`,
    `DESCRIPTION:${desc}`,
    `LOCATION:${location.replace(/[\r\n]/g, " ")}`,
    `STATUS:${appointment.status === "CANCELLED" ? "CANCELLED" : "CONFIRMED"}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}

export function buildAppointmentNotificationMessage(
  channel: NotificationChannel,
  eventType: "BOOKED" | "CONFIRMED" | "RESCHEDULED" | "CANCELLED" | "REMINDER" | "COMPLETED" | "NO_SHOW",
  appt: PropertyAppointmentRecord
): { subject: string; body: string } {
  const targetPlace =
    appt.meetingMode === "VIRTUAL"
      ? `Virtual Room (${appt.meetingLink || "Link provided in workspace"})`
      : appt.locationName || appt.propertyTitle || "Affari Advisory Office";

  const prefixMap: Record<typeof eventType, string> = {
    BOOKED: "Appointment Request Received",
    CONFIRMED: "Appointment Confirmed",
    RESCHEDULED: "Appointment Rescheduled",
    CANCELLED: "Appointment Cancelled",
    REMINDER: "Upcoming Appointment Reminder",
    COMPLETED: "Appointment Completed — Share Feedback",
    NO_SHOW: "Missed Appointment Notice",
  };

  const subject = `[${appt.bookingCode}] ${prefixMap[eventType]}: ${appt.appointmentTypeName}`;

  if (channel === "SMS" || channel === "WHATSAPP") {
    const body = `Affari Bridge ${appt.bookingCode}: ${prefixMap[eventType]} — ${appt.appointmentTypeName}${appt.propertyTitle ? ` at ${appt.propertyTitle}` : ""} on ${appt.visitDate} at ${appt.slotLabel} with ${appt.agentName}. Mode: ${appt.meetingMode}.`;
    return { subject, body };
  }

  const body = [
    `Dear ${appt.visitorName},`,
    "",
    `${prefixMap[eventType]} for your ${appt.appointmentTypeName}.`,
    `Booking Code: ${appt.bookingCode}`,
    appt.propertyTitle ? `Property: ${appt.propertyTitle} (${appt.propertyId})` : null,
    `Date & Time: ${appt.visitDate} | ${appt.slotLabel} (Asia/Colombo)`,
    `Duration: ${appt.durationMinutes} mins`,
    `Assigned Specialist: ${appt.agentName}`,
    `Location / Channel: ${targetPlace}`,
    appt.bookingFeeLkr > 0 ? `Fee: ${formatCurrencyLkrValue(appt.bookingFeeLkr)} (${appt.paymentStatus})` : null,
    appt.cancellationReason ? `Reason: ${appt.cancellationReason}` : null,
    "",
    "Manage or reschedule anytime inside your Affari Bridge Appointments Calendar.",
  ]
    .filter((line) => line !== null)
    .join("\n");

  return { subject, body };
}
