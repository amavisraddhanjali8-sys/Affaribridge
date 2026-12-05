import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_APPOINTMENT_TYPES,
  DEFAULT_SCHEDULING_ADMIN_CONFIG,
  DEFAULT_WORKING_HOURS,
  buildAppointmentNotificationMessage,
  buildIcsContent,
  checkAppointmentWindowConflict,
  computeBufferAwareSlots,
  evaluateCancellationPolicy,
  evaluateEscalations,
  type AgentCalendarRecord,
  type PropertyAppointmentRecord,
} from "./appointmentDomain.ts";

const MONDAY_DATE = "2026-12-07"; // Known Monday

const SAMPLE_AGENT: AgentCalendarRecord = {
  id: 1,
  agentCode: "AGT-TEST",
  fullName: "Kavindu Perera",
  email: "kavindu@affaribridge.lk",
  phone: "+94 77 000 0001",
  roleKey: "real_estate_agent",
  specialization: "Colombo 07",
  districts: ["Colombo 07"],
  workingHours: DEFAULT_WORKING_HOURS,
  timezone: "Asia/Colombo",
  defaultBufferMinutes: 15,
  maxDailyAppointments: 6,
  externalCalendarConnected: false,
  externalProvider: "",
  externalCalendarEmail: "",
  syncEnabled: false,
  isActive: true,
};

test("All 7 required appointment disciplines are defined with valid defaults", () => {
  const keys = DEFAULT_APPOINTMENT_TYPES.map((t) => t.typeKey);
  assert.deepEqual(keys, [
    "PHYSICAL_VIEWING",
    "VIRTUAL_VIEWING",
    "AGENT_CONSULTATION",
    "LEGAL_CONSULTATION",
    "VALUATION_APPOINTMENT",
    "ENGINEERING_INSPECTION",
    "PROPERTY_HANDOVER",
  ]);
  for (const t of DEFAULT_APPOINTMENT_TYPES) {
    assert.ok(t.defaultDurationMinutes >= 30);
    assert.ok(t.enabledChannels.length >= 2);
  }
});

test("Buffer-aware conflict check prevents overlapping buffers and allows non-overlapping windows", () => {
  const existing: PropertyAppointmentRecord = {
    id: 10,
    bookingCode: "APT-1010",
    appointmentTypeKey: "PHYSICAL_VIEWING",
    appointmentTypeName: "Physical Property Viewing",
    visitDate: MONDAY_DATE,
    slotTime: "10:00",
    endTime: "10:45",
    slotLabel: "10:00 AM – 10:45 AM",
    durationMinutes: 45,
    bufferBeforeMinutes: 15,
    bufferAfterMinutes: 15,
    propertyId: "prop-01",
    propertyTitle: "Cinnamon Gardens Manor",
    locationName: "Colombo 07",
    agentId: 1,
    agentName: "Kavindu Perera",
    agentEmail: "kavindu@affaribridge.lk",
    visitorName: "Client A",
    visitorEmail: "a@example.com",
    visitorPhone: "+94770001111",
    meetingMode: "IN_PERSON",
    meetingLink: "",
    notes: "",
    status: "CONFIRMED",
    bookingFeeLkr: 0,
    cancellationFeeLkr: 0,
    paymentStatus: "NOT_REQUIRED",
    cancellationReason: "",
    escalationState: "NONE",
    externalCalendarProvider: "",
    externalCalendarEventId: "",
    emailSent: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  // Existing covers 09:45..11:00 with buffers.
  // Attempt at 10:50 (with 15m before buffer -> starts at 10:35) overlaps!
  const conflictRes = checkAppointmentWindowConflict({
    visitDate: MONDAY_DATE,
    startTime: "10:50",
    durationMinutes: 45,
    bufferBeforeMinutes: 15,
    bufferAfterMinutes: 15,
    propertyId: "prop-01",
    agentId: 2,
    existingAppointments: [existing],
    adminConfig: DEFAULT_SCHEDULING_ADMIN_CONFIG,
  });
  assert.equal(conflictRes.conflict, true);
  assert.equal(conflictRes.code, "PROPERTY_DOUBLE_BOOKED");

  // Attempt at 11:30 (with 15m before buffer -> 11:15..12:30) does NOT overlap 09:45..11:00
  const clearRes = checkAppointmentWindowConflict({
    visitDate: MONDAY_DATE,
    startTime: "11:30",
    durationMinutes: 45,
    bufferBeforeMinutes: 15,
    bufferAfterMinutes: 15,
    propertyId: "prop-01",
    agentId: 2,
    existingAppointments: [existing],
    agentCalendar: SAMPLE_AGENT,
    adminConfig: DEFAULT_SCHEDULING_ADMIN_CONFIG,
  });
  assert.equal(clearRes.conflict, false);

  // Holiday blocks all appointments
  const holidayRes = checkAppointmentWindowConflict({
    visitDate: "2026-12-25",
    startTime: "10:00",
    durationMinutes: 45,
    bufferBeforeMinutes: 15,
    bufferAfterMinutes: 15,
    propertyId: "prop-01",
    existingAppointments: [],
    adminConfig: DEFAULT_SCHEDULING_ADMIN_CONFIG,
  });
  assert.equal(holidayRes.conflict, true);
  assert.equal(holidayRes.code, "HOLIDAY_CLOSED");
});

test("computeBufferAwareSlots marks booked and break slots as unavailable", () => {
  const physical = DEFAULT_APPOINTMENT_TYPES[0];
  const slots = computeBufferAwareSlots({
    visitDate: MONDAY_DATE,
    appointmentType: physical,
    existingAppointments: [],
    agentCalendar: SAMPLE_AGENT,
    adminConfig: DEFAULT_SCHEDULING_ADMIN_CONFIG,
  });
  assert.ok(slots.length > 5);
  const lunchSlot = slots.find((s) => s.startTime === "12:30");
  assert.equal(lunchSlot?.available, false);
});

test("evaluateCancellationPolicy charges late fee only inside cutoff window", () => {
  const engType = DEFAULT_APPOINTMENT_TYPES.find((t) => t.typeKey === "ENGINEERING_INSPECTION")!;
  const now = new Date(2026, 11, 6, 10, 0, 0); // 2026-12-06 10:00

  // 12 hours away (cutoff is 48h -> late fee 7500 LKR applies, refund 25000 - 7500 = 17500)
  const late = evaluateCancellationPolicy({
    appointment: {
      visitDate: "2026-12-06",
      slotTime: "22:00",
      bookingFeeLkr: 25000,
      paymentStatus: "PAID",
    },
    appointmentType: engType,
    now,
  });
  assert.equal(late.withinFreeWindow, false);
  assert.equal(late.cancellationFeeLkr, 7500);
  assert.equal(late.refundAmountLkr, 17500);

  // 72 hours away -> free cancellation, full refund
  const free = evaluateCancellationPolicy({
    appointment: {
      visitDate: "2026-12-09",
      slotTime: "10:00",
      bookingFeeLkr: 25000,
      paymentStatus: "PAID",
    },
    appointmentType: engType,
    now,
  });
  assert.equal(free.withinFreeWindow, true);
  assert.equal(free.cancellationFeeLkr, 0);
  assert.equal(free.refundAmountLkr, 25000);
});

test("evaluateEscalations detects pending timeout and builds valid ICS & notification text", () => {
  const oldCreated = new Date(Date.now() - 5 * 3_600_000).toISOString();
  const pendingAppt: PropertyAppointmentRecord = {
    id: 99,
    bookingCode: "APT-9999",
    appointmentTypeKey: "LEGAL_CONSULTATION",
    appointmentTypeName: "Legal Consultation",
    visitDate: MONDAY_DATE,
    slotTime: "14:00",
    endTime: "15:00",
    slotLabel: "02:00 PM – 03:00 PM",
    durationMinutes: 60,
    bufferBeforeMinutes: 15,
    bufferAfterMinutes: 15,
    propertyId: "prop-01",
    propertyTitle: "Cinnamon Gardens Manor",
    locationName: "Colombo 07",
    agentId: 3,
    agentName: "Atty. Nalin Jayasuriya",
    agentEmail: "nalin@affaribridge.lk",
    visitorName: "Test Buyer",
    visitorEmail: "buyer@example.com",
    visitorPhone: "+94771112222",
    meetingMode: "IN_PERSON",
    meetingLink: "",
    notes: "Review deed extract",
    status: "PENDING",
    bookingFeeLkr: 7500,
    cancellationFeeLkr: 0,
    paymentStatus: "PENDING",
    cancellationReason: "",
    escalationState: "NONE",
    externalCalendarProvider: "",
    externalCalendarEventId: "",
    emailSent: false,
    createdAt: oldCreated,
    updatedAt: oldCreated,
  };

  const alerts = evaluateEscalations({
    appointments: [pendingAppt],
    inspectionRequests: [],
    config: DEFAULT_SCHEDULING_ADMIN_CONFIG,
    now: new Date(),
  });
  assert.ok(alerts.some((a) => a.ruleKey === "PENDING_CONFIRMATION_SLA" && a.entityCode === "APT-9999"));

  const ics = buildIcsContent(pendingAppt);
  assert.ok(ics.includes("BEGIN:VCALENDAR"));
  assert.ok(ics.includes("UID:APT-9999@affaribridge.lk"));
  assert.ok(ics.includes("END:VCALENDAR"));

  const msg = buildAppointmentNotificationMessage("WHATSAPP", "CONFIRMED", pendingAppt);
  assert.ok(msg.body.includes("APT-9999"));
  assert.ok(msg.body.includes("Atty. Nalin Jayasuriya"));
});
