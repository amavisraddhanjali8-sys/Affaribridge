import { Router, type NextFunction, type Request, type Response } from "express";
import { optionalAuth, type AuthRequest } from "../middleware/auth.ts";
import { verifySignedToken } from "../utils/securityHelpers.ts";
import { iamStore } from "../db/iamStore.ts";
import type { IamTokenPayload } from "../middleware/iamAuth.ts";
import {
  DoubleBookingError,
  SchedulingValidationError,
  addAppointmentParticipant,
  cancelAppointmentById,
  completeAppointmentById,
  confirmAppointmentById,
  createAvailabilitySlot,
  createInspectionRequestRecord,
  createPropertyAppointment,
  deleteAvailabilitySlot,
  getAppointmentByIdOrCode,
  getAvailableSlotsForQuery,
  getSchedulingAdminConfig,
  linkExternalCalendarEvent,
  listAgentCalendars,
  listAppointmentsV1,
  listAvailabilitySlots,
  listInspectionReports,
  listInspectionRequests,
  listPropertyAvailability,
  listRemindersLog,
  recordNoShowById,
  rescheduleAppointmentById,
  runSchedulingEscalationSweep,
  submitInspectionReportRecord,
  submitViewingFeedback,
  toggleAvailabilitySlotBlock,
  triggerRemindersForAppointment,
  updateAppointmentType,
  updateInspectionRequestRecord,
  updateSchedulingAdminConfig,
  upsertAgentCalendar,
  upsertPropertyAvailability,
  verifyInspectionReportRecord,
  listAppointmentTypes,
} from "../db/appointmentStore.ts";
import {
  buildIcsContent,
  type AppointmentTypeKey,
  type MeetingMode,
  type NotificationChannel,
  type PropertyAppointmentRecord,
} from "../../shared/appointmentDomain.ts";

const router = Router();

export interface SchedulingActor {
  authenticated: boolean;
  userId: number | null;
  email: string;
  name: string;
  role: string;
  approvedRoles: string[];
  isAdminOrStaff: boolean;
  isSpecialist: boolean;
}

const ADMIN_ROLE_KEYS = new Set([
  "admin",
  "super_admin",
  "staff",
  "customer_service_officer",
  "compliance_officer",
]);

const SPECIALIST_ROLE_KEYS = new Set([
  "real_estate_agent",
  "lawyer",
  "notary",
  "valuer",
  "surveyor",
  "architect",
  "engineer",
  "contractor",
]);

async function resolveSchedulingActor(req: Request): Promise<SchedulingActor> {
  // 1. Check standard AuthRequest principal populated by optionalAuth
  const authReq = req as AuthRequest;
  if (authReq.user) {
    const r = String(authReq.user.role || "customer").toLowerCase();
    const isAdminOrStaff = r === "admin" || r === "staff";
    return {
      authenticated: true,
      userId: authReq.user.userId ?? null,
      email: authReq.user.email.toLowerCase(),
      name: authReq.user.name || authReq.user.email,
      role: r,
      approvedRoles: [r],
      isAdminOrStaff,
      isSpecialist: isAdminOrStaff || SPECIALIST_ROLE_KEYS.has(r),
    };
  }

  // 2. Check IAM Bearer token if standard optionalAuth did not match it
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim();
    const iamPayload = verifySignedToken<IamTokenPayload>(token);
    if (iamPayload && iamPayload.tokenType === "access") {
      const iamUser = await iamStore.findUserById(iamPayload.sub).catch(() => null);
      if (iamUser && iamUser.status === "ACTIVE") {
        const approved = await iamStore.listApprovedRolesForUser(iamUser.id).catch(() => []);
        const roleKeys =
          approved.length > 0
            ? approved.map((r) => r.roleKey)
            : iamPayload.approvedRoleKeys || [];
        const isAdminOrStaff = roleKeys.some((k) => ADMIN_ROLE_KEYS.has(k));
        const isSpecialist =
          isAdminOrStaff || roleKeys.some((k) => SPECIALIST_ROLE_KEYS.has(k));
        return {
          authenticated: true,
          userId: iamUser.id,
          email: iamUser.email.toLowerCase(),
          name: iamUser.name,
          role: iamPayload.activeRoleKey || roleKeys[0] || "buyer",
          approvedRoles: roleKeys,
          isAdminOrStaff,
          isSpecialist,
        };
      }
    }
  }

  return {
    authenticated: false,
    userId: null,
    email: "",
    name: "",
    role: "guest",
    approvedRoles: [],
    isAdminOrStaff: false,
    isSpecialist: false,
  };
}

async function attachActor(req: Request, _res: Response, next: NextFunction) {
  await new Promise<void>((resolve) => optionalAuth(req as AuthRequest, _res, () => resolve()));
  (req as Request & { schedulingActor?: SchedulingActor }).schedulingActor =
    await resolveSchedulingActor(req);
  next();
}

function getActor(req: Request): SchedulingActor {
  return (
    (req as Request & { schedulingActor?: SchedulingActor }).schedulingActor || {
      authenticated: false,
      userId: null,
      email: "",
      name: "",
      role: "guest",
      approvedRoles: [],
      isAdminOrStaff: false,
      isSpecialist: false,
    }
  );
}

function requireActorAuth(req: Request, res: Response, next: NextFunction) {
  const actor = getActor(req);
  if (!actor.authenticated) {
    return res.status(401).json({
      error: "UNAUTHORIZED",
      message: "Sign-in is required to access or modify appointment records.",
    });
  }
  return next();
}

function requireAdminActor(req: Request, res: Response, next: NextFunction) {
  const actor = getActor(req);
  if (!actor.authenticated) {
    return res.status(401).json({
      error: "UNAUTHORIZED",
      message: "Administrator authentication required.",
    });
  }
  if (!actor.isAdminOrStaff) {
    return res.status(403).json({
      error: "FORBIDDEN",
      message: "Administrator or scheduling coordinator privileges required.",
    });
  }
  return next();
}

function canAccessAppointment(actor: SchedulingActor, appt: PropertyAppointmentRecord): boolean {
  if (!actor.authenticated) return false;
  if (actor.isAdminOrStaff) return true;
  if (
    actor.email &&
    (appt.visitorEmail.toLowerCase() === actor.email ||
      appt.agentEmail.toLowerCase() === actor.email ||
      appt.participants?.some((p) => p.email.toLowerCase() === actor.email))
  ) {
    return true;
  }
  if (actor.userId && Number(appt.customerUserId) === Number(actor.userId)) {
    return true;
  }
  return false;
}

function handleError(res: Response, err: unknown) {
  if (err instanceof DoubleBookingError) {
    return res.status(409).json({
      error: err.code,
      message: err.message,
    });
  }
  if (err instanceof SchedulingValidationError) {
    return res.status(err.statusCode).json({
      error: err.code,
      message: err.message,
    });
  }
  return res.status(500).json({
    error: "INTERNAL_ERROR",
    message: (err as Error)?.message || "Unexpected scheduling error.",
  });
}

router.use(attachActor);

// ============================================================================
// 1. /api/v1/appointments/types & /api/v1/appointments CRUD
// ============================================================================

router.get("/appointments/types", async (req: Request, res: Response) => {
  try {
    const actor = getActor(req);
    const includeInactive = actor.isAdminOrStaff && req.query.includeInactive === "true";
    const types = await listAppointmentTypes(includeInactive);
    return res.json({ types, count: types.length });
  } catch (err) {
    return handleError(res, err);
  }
});

router.put("/appointments/types/:typeKey", requireAdminActor, async (req: Request, res: Response) => {
  try {
    const updated = await updateAppointmentType(req.params.typeKey, req.body || {});
    if (!updated) {
      return res.status(404).json({ error: "NOT_FOUND", message: "Appointment type not found." });
    }
    return res.json({ message: "Appointment type updated.", type: updated });
  } catch (err) {
    return handleError(res, err);
  }
});

router.get("/appointments", requireActorAuth, async (req: Request, res: Response) => {
  try {
    const actor = getActor(req);
    const status = typeof req.query.status === "string" ? req.query.status : undefined;
    const typeKey = typeof req.query.typeKey === "string" ? req.query.typeKey : undefined;
    const propertyId = typeof req.query.propertyId === "string" ? req.query.propertyId : undefined;
    const visitDate = typeof req.query.visitDate === "string" ? req.query.visitDate : undefined;
    const monthKey = typeof req.query.month === "string" ? req.query.month : undefined;
    const agentId = req.query.agentId ? Number(req.query.agentId) : undefined;

    const all = await listAppointmentsV1({
      status,
      typeKey,
      propertyId,
      visitDate,
      monthKey,
      agentId,
    });

    const scoped = actor.isAdminOrStaff
      ? all
      : all.filter((a) => canAccessAppointment(actor, a));

    return res.json({ appointments: scoped, count: scoped.length });
  } catch (err) {
    return handleError(res, err);
  }
});

router.post("/appointments", async (req: Request, res: Response) => {
  try {
    const actor = getActor(req);
    const body = req.body || {};

    const visitorName = String(body.visitorName || actor.name || "").trim();
    const visitorEmail = String(
      actor.authenticated && !actor.isAdminOrStaff ? actor.email : body.visitorEmail || actor.email || ""
    ).trim();

    if (!visitorName || !visitorEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(visitorEmail)) {
      return res.status(400).json({
        error: "VALIDATION_ERROR",
        message: "Valid visitorName and visitorEmail are required.",
      });
    }

    const created = await createPropertyAppointment({
      appointmentTypeKey: (body.appointmentTypeKey || "PHYSICAL_VIEWING") as AppointmentTypeKey,
      visitDate: String(body.visitDate || ""),
      slotTime: String(body.slotTime || ""),
      propertyId: typeof body.propertyId === "string" ? body.propertyId : "",
      propertyTitle: typeof body.propertyTitle === "string" ? body.propertyTitle : "",
      locationName: typeof body.locationName === "string" ? body.locationName : "",
      agentId: body.agentId ? Number(body.agentId) : null,
      customerUserId: actor.authenticated ? actor.userId : null,
      visitorName,
      visitorEmail,
      visitorPhone: String(body.visitorPhone || ""),
      meetingMode: body.meetingMode as MeetingMode | undefined,
      notes: String(body.notes || ""),
      participants: Array.isArray(body.participants) ? body.participants : undefined,
      sendReminders: body.sendReminders !== false,
    });

    return res.status(201).json({
      message: `Appointment ${created.bookingCode} scheduled cleanly.`,
      appointment: created,
    });
  } catch (err) {
    return handleError(res, err);
  }
});

router.get("/appointments/:id", requireActorAuth, async (req: Request, res: Response) => {
  try {
    const actor = getActor(req);
    const appt = await getAppointmentByIdOrCode(req.params.id);
    if (!appt) {
      return res.status(404).json({ error: "NOT_FOUND", message: "Appointment not found." });
    }
    if (!canAccessAppointment(actor, appt)) {
      return res.status(403).json({
        error: "FORBIDDEN",
        message: "You do not have permission to view this appointment.",
      });
    }
    return res.json({ appointment: appt });
  } catch (err) {
    return handleError(res, err);
  }
});

router.get("/appointments/:id/ics", requireActorAuth, async (req: Request, res: Response) => {
  try {
    const actor = getActor(req);
    const appt = await getAppointmentByIdOrCode(req.params.id);
    if (!appt) {
      return res.status(404).json({ error: "NOT_FOUND", message: "Appointment not found." });
    }
    if (!canAccessAppointment(actor, appt)) {
      return res.status(403).json({ error: "FORBIDDEN", message: "Access denied." });
    }
    const ics = buildIcsContent(appt);
    res.setHeader("Content-Type", "text/calendar; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${appt.bookingCode.toLowerCase()}.ics"`
    );
    return res.send(ics);
  } catch (err) {
    return handleError(res, err);
  }
});

router.patch("/appointments/:id", requireActorAuth, async (req: Request, res: Response) => {
  try {
    const actor = getActor(req);
    const existing = await getAppointmentByIdOrCode(req.params.id);
    if (!existing) {
      return res.status(404).json({ error: "NOT_FOUND", message: "Appointment not found." });
    }
    if (!canAccessAppointment(actor, existing)) {
      return res.status(403).json({ error: "FORBIDDEN", message: "Access denied." });
    }

    const action = String(req.body?.action || "").toUpperCase();
    const actorMeta = { userId: actor.userId, email: actor.email, role: actor.role };

    if (action === "CONFIRM") {
      if (!actor.isAdminOrStaff && !actor.isSpecialist) {
        return res.status(403).json({
          error: "FORBIDDEN",
          message: "Only assigned specialists or administrators can confirm bookings.",
        });
      }
      const updated = await confirmAppointmentById(existing.id, actorMeta);
      return res.json({ message: "Appointment confirmed.", appointment: updated });
    }

    if (action === "RESCHEDULE") {
      const updated = await rescheduleAppointmentById(
        existing.id,
        {
          visitDate: String(req.body?.visitDate || ""),
          slotTime: String(req.body?.slotTime || ""),
          agentId: req.body?.agentId !== undefined ? Number(req.body.agentId) : undefined,
          reason: typeof req.body?.reason === "string" ? req.body.reason : undefined,
        },
        actorMeta
      );
      return res.json({ message: "Appointment rescheduled.", appointment: updated });
    }

    if (action === "CANCEL") {
      const cancelled = await cancelAppointmentById(
        existing.id,
        { reason: typeof req.body?.reason === "string" ? req.body.reason : undefined },
        actorMeta
      );
      return res.json({
        message: "Appointment cancelled.",
        appointment: cancelled?.appointment,
        cancellationPolicy: cancelled?.policy,
      });
    }

    if (action === "NO_SHOW") {
      if (!actor.isAdminOrStaff && !actor.isSpecialist) {
        return res.status(403).json({
          error: "FORBIDDEN",
          message: "Only assigned specialists or administrators can record no-show outcomes.",
        });
      }
      const updated = await recordNoShowById(
        existing.id,
        { reason: typeof req.body?.reason === "string" ? req.body.reason : undefined },
        actorMeta
      );
      return res.json({ message: "No-show recorded.", appointment: updated });
    }

    if (action === "COMPLETE") {
      if (!actor.isAdminOrStaff && !actor.isSpecialist) {
        return res.status(403).json({
          error: "FORBIDDEN",
          message: "Only assigned specialists or administrators can mark completion.",
        });
      }
      const updated = await completeAppointmentById(
        existing.id,
        { notes: typeof req.body?.notes === "string" ? req.body.notes : undefined },
        actorMeta
      );
      return res.json({ message: "Appointment marked completed.", appointment: updated });
    }

    return res.status(400).json({
      error: "INVALID_ACTION",
      message: "Provide action: CONFIRM | RESCHEDULE | CANCEL | NO_SHOW | COMPLETE.",
    });
  } catch (err) {
    return handleError(res, err);
  }
});

router.post("/appointments/:id/confirm", requireActorAuth, async (req: Request, res: Response) => {
  req.body = { ...(req.body || {}), action: "CONFIRM" };
  try {
    const actor = getActor(req);
    const existing = await getAppointmentByIdOrCode(req.params.id);
    if (!existing) return res.status(404).json({ error: "NOT_FOUND", message: "Appointment not found." });
    if (!actor.isAdminOrStaff && !actor.isSpecialist) {
      return res.status(403).json({ error: "FORBIDDEN", message: "Specialist or admin role required." });
    }
    const updated = await confirmAppointmentById(existing.id, {
      userId: actor.userId,
      email: actor.email,
      role: actor.role,
    });
    return res.json({ message: "Appointment confirmed.", appointment: updated });
  } catch (err) {
    return handleError(res, err);
  }
});

router.post("/appointments/:id/reschedule", requireActorAuth, async (req: Request, res: Response) => {
  try {
    const actor = getActor(req);
    const existing = await getAppointmentByIdOrCode(req.params.id);
    if (!existing) return res.status(404).json({ error: "NOT_FOUND", message: "Appointment not found." });
    if (!canAccessAppointment(actor, existing)) {
      return res.status(403).json({ error: "FORBIDDEN", message: "Access denied." });
    }
    const updated = await rescheduleAppointmentById(
      existing.id,
      {
        visitDate: String(req.body?.visitDate || ""),
        slotTime: String(req.body?.slotTime || ""),
        agentId: req.body?.agentId !== undefined ? Number(req.body.agentId) : undefined,
        reason: typeof req.body?.reason === "string" ? req.body.reason : undefined,
      },
      { userId: actor.userId, email: actor.email, role: actor.role }
    );
    return res.json({ message: "Appointment rescheduled.", appointment: updated });
  } catch (err) {
    return handleError(res, err);
  }
});

router.post("/appointments/:id/cancel", requireActorAuth, async (req: Request, res: Response) => {
  try {
    const actor = getActor(req);
    const existing = await getAppointmentByIdOrCode(req.params.id);
    if (!existing) return res.status(404).json({ error: "NOT_FOUND", message: "Appointment not found." });
    if (!canAccessAppointment(actor, existing)) {
      return res.status(403).json({ error: "FORBIDDEN", message: "Access denied." });
    }
    const resCancel = await cancelAppointmentById(
      existing.id,
      { reason: typeof req.body?.reason === "string" ? req.body.reason : undefined },
      { userId: actor.userId, email: actor.email, role: actor.role }
    );
    return res.json({
      message: "Appointment cancelled.",
      appointment: resCancel?.appointment,
      cancellationPolicy: resCancel?.policy,
    });
  } catch (err) {
    return handleError(res, err);
  }
});

router.post("/appointments/:id/no-show", requireActorAuth, async (req: Request, res: Response) => {
  try {
    const actor = getActor(req);
    const existing = await getAppointmentByIdOrCode(req.params.id);
    if (!existing) return res.status(404).json({ error: "NOT_FOUND", message: "Appointment not found." });
    if (!actor.isAdminOrStaff && !actor.isSpecialist) {
      return res.status(403).json({ error: "FORBIDDEN", message: "Specialist or admin role required." });
    }
    const updated = await recordNoShowById(
      existing.id,
      { reason: typeof req.body?.reason === "string" ? req.body.reason : undefined },
      { userId: actor.userId, email: actor.email, role: actor.role }
    );
    return res.json({ message: "No-show recorded.", appointment: updated });
  } catch (err) {
    return handleError(res, err);
  }
});

router.post("/appointments/:id/complete", requireActorAuth, async (req: Request, res: Response) => {
  try {
    const actor = getActor(req);
    const existing = await getAppointmentByIdOrCode(req.params.id);
    if (!existing) return res.status(404).json({ error: "NOT_FOUND", message: "Appointment not found." });
    if (!actor.isAdminOrStaff && !actor.isSpecialist) {
      return res.status(403).json({ error: "FORBIDDEN", message: "Specialist or admin role required." });
    }
    const updated = await completeAppointmentById(
      existing.id,
      { notes: typeof req.body?.notes === "string" ? req.body.notes : undefined },
      { userId: actor.userId, email: actor.email, role: actor.role }
    );
    return res.json({ message: "Appointment completed.", appointment: updated });
  } catch (err) {
    return handleError(res, err);
  }
});

router.post("/appointments/:id/participants", requireActorAuth, async (req: Request, res: Response) => {
  try {
    const actor = getActor(req);
    const existing = await getAppointmentByIdOrCode(req.params.id);
    if (!existing) return res.status(404).json({ error: "NOT_FOUND", message: "Appointment not found." });
    if (!canAccessAppointment(actor, existing)) {
      return res.status(403).json({ error: "FORBIDDEN", message: "Access denied." });
    }
    const p = await addAppointmentParticipant(existing.id, req.body || {});
    return res.status(201).json({ message: "Participant added.", participant: p });
  } catch (err) {
    return handleError(res, err);
  }
});

router.post("/appointments/:id/feedback", requireActorAuth, async (req: Request, res: Response) => {
  try {
    const actor = getActor(req);
    const existing = await getAppointmentByIdOrCode(req.params.id);
    if (!existing) return res.status(404).json({ error: "NOT_FOUND", message: "Appointment not found." });
    if (!canAccessAppointment(actor, existing)) {
      return res.status(403).json({ error: "FORBIDDEN", message: "Access denied." });
    }
    const fb = await submitViewingFeedback(existing.id, req.body || {}, {
      userId: actor.userId,
      email: actor.email,
      name: actor.name,
    });
    return res.status(201).json({ message: "Viewing feedback recorded.", feedback: fb });
  } catch (err) {
    return handleError(res, err);
  }
});

router.post("/appointments/:id/reminders/send", requireActorAuth, async (req: Request, res: Response) => {
  try {
    const actor = getActor(req);
    const existing = await getAppointmentByIdOrCode(req.params.id);
    if (!existing) return res.status(404).json({ error: "NOT_FOUND", message: "Appointment not found." });
    if (!canAccessAppointment(actor, existing)) {
      return res.status(403).json({ error: "FORBIDDEN", message: "Access denied." });
    }
    const channels = Array.isArray(req.body?.channels)
      ? (req.body.channels as NotificationChannel[])
      : (["EMAIL", "WHATSAPP", "IN_APP"] as NotificationChannel[]);
    const reminders = await triggerRemindersForAppointment(existing.id, channels);
    return res.json({
      message: `Dispatched ${reminders?.length || 0} channel reminder(s).`,
      reminders,
    });
  } catch (err) {
    return handleError(res, err);
  }
});

router.post("/appointments/:id/calendar-sync", requireActorAuth, async (req: Request, res: Response) => {
  try {
    const actor = getActor(req);
    const existing = await getAppointmentByIdOrCode(req.params.id);
    if (!existing) return res.status(404).json({ error: "NOT_FOUND", message: "Appointment not found." });
    if (!canAccessAppointment(actor, existing)) {
      return res.status(403).json({ error: "FORBIDDEN", message: "Access denied." });
    }
    const updated = await linkExternalCalendarEvent(existing.id, {
      provider: String(req.body?.provider || "GOOGLE_CALENDAR"),
      externalCalendarEventId: String(req.body?.externalCalendarEventId || `gcal_${Date.now()}`),
    });
    return res.json({ message: "External calendar synced.", appointment: updated });
  } catch (err) {
    return handleError(res, err);
  }
});

// ============================================================================
// 2. /api/v1/availability ROUTES
// ============================================================================

router.get("/availability/slots", async (req: Request, res: Response) => {
  try {
    const today = new Date();
    const tomorrow = new Date(today.getTime() + 86_400_000);
    const defaultDate = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, "0")}-${String(tomorrow.getDate()).padStart(2, "0")}`;

    const visitDate =
      typeof req.query.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(req.query.date)
        ? req.query.date
        : defaultDate;
    const appointmentTypeKey =
      typeof req.query.typeKey === "string" ? req.query.typeKey : "PHYSICAL_VIEWING";
    const propertyId = typeof req.query.propertyId === "string" ? req.query.propertyId : undefined;
    const agentId = req.query.agentId ? Number(req.query.agentId) : undefined;

    const result = await getAvailableSlotsForQuery({
      visitDate,
      appointmentTypeKey,
      propertyId,
      agentId,
    });
    return res.json(result);
  } catch (err) {
    return handleError(res, err);
  }
});

router.get("/availability/config", async (_req: Request, res: Response) => {
  try {
    const [config, types, propertyWindows, blockedSlots] = await Promise.all([
      getSchedulingAdminConfig(),
      listAppointmentTypes(true),
      listPropertyAvailability(),
      listAvailabilitySlots(),
    ]);
    return res.json({ config, appointmentTypes: types, propertyWindows, blockedSlots });
  } catch (err) {
    return handleError(res, err);
  }
});

router.put("/availability/config", requireAdminActor, async (req: Request, res: Response) => {
  try {
    const actor = getActor(req);
    const config = await updateSchedulingAdminConfig(req.body || {}, actor.userId);
    return res.json({ message: "Scheduling policies & working hours updated.", config });
  } catch (err) {
    return handleError(res, err);
  }
});

router.get("/availability/properties", async (_req: Request, res: Response) => {
  try {
    const properties = await listPropertyAvailability();
    return res.json({ properties, count: properties.length });
  } catch (err) {
    return handleError(res, err);
  }
});

router.put("/availability/properties/:propertyId", requireAdminActor, async (req: Request, res: Response) => {
  try {
    const updated = await upsertPropertyAvailability(req.params.propertyId, req.body || {});
    return res.json({ message: "Property availability window updated.", propertyAvailability: updated });
  } catch (err) {
    return handleError(res, err);
  }
});

router.get("/availability/blocks", async (req: Request, res: Response) => {
  try {
    const slots = await listAvailabilitySlots({
      scopeType: typeof req.query.scopeType === "string" ? req.query.scopeType : undefined,
      agentCalendarId: req.query.agentId ? Number(req.query.agentId) : undefined,
      propertyId: typeof req.query.propertyId === "string" ? req.query.propertyId : undefined,
      specificDate: typeof req.query.date === "string" ? req.query.date : undefined,
    });
    return res.json({ slots, count: slots.length });
  } catch (err) {
    return handleError(res, err);
  }
});

router.post("/availability/blocks", requireAdminActor, async (req: Request, res: Response) => {
  try {
    const body = req.body || {};
    const slot = await createAvailabilitySlot({
      scopeType: body.scopeType || "GLOBAL",
      agentCalendarId: body.agentCalendarId ? Number(body.agentCalendarId) : null,
      propertyId: String(body.propertyId || ""),
      dayOfWeek: body.dayOfWeek !== undefined ? Number(body.dayOfWeek) : null,
      specificDate: body.specificDate || null,
      startTime: String(body.startTime || "12:00"),
      endTime: String(body.endTime || "13:00"),
      slotLabel: String(body.slotLabel || ""),
      isBlocked: body.isBlocked !== false,
      blockReason: String(body.blockReason || "Blocked by Administrator"),
      capacity: Number(body.capacity) || 1,
      timezone: "Asia/Colombo",
      isActive: true,
    });
    return res.status(201).json({ message: "Availability block created.", slot });
  } catch (err) {
    return handleError(res, err);
  }
});

router.patch("/availability/blocks/:id", requireAdminActor, async (req: Request, res: Response) => {
  try {
    const slot = await toggleAvailabilitySlotBlock(
      Number(req.params.id),
      Boolean(req.body?.isBlocked),
      typeof req.body?.blockReason === "string" ? req.body.blockReason : ""
    );
    if (!slot) return res.status(404).json({ error: "NOT_FOUND", message: "Slot not found." });
    return res.json({ message: "Slot block updated.", slot });
  } catch (err) {
    return handleError(res, err);
  }
});

router.delete("/availability/blocks/:id", requireAdminActor, async (req: Request, res: Response) => {
  try {
    const removed = await deleteAvailabilitySlot(Number(req.params.id));
    if (!removed) return res.status(404).json({ error: "NOT_FOUND", message: "Slot not found." });
    return res.json({ message: "Availability block removed." });
  } catch (err) {
    return handleError(res, err);
  }
});

// ============================================================================
// 3. /api/v1/calendars ROUTES
// ============================================================================

router.get("/calendars/customer", requireActorAuth, async (req: Request, res: Response) => {
  try {
    const actor = getActor(req);
    const monthKey = typeof req.query.month === "string" ? req.query.month : undefined;
    const events = await listAppointmentsV1({
      monthKey,
      visitorEmail: actor.email,
      customerUserId: actor.userId ?? undefined,
    });
    return res.json({ events, monthKey: monthKey || null, count: events.length });
  } catch (err) {
    return handleError(res, err);
  }
});

router.get("/calendars/agent", async (req: Request, res: Response) => {
  try {
    const actor = getActor(req);
    const agentId = req.query.agentId ? Number(req.query.agentId) : undefined;
    const monthKey = typeof req.query.month === "string" ? req.query.month : undefined;
    const [agents, rawEvents, blockedSlots] = await Promise.all([
      listAgentCalendars(),
      listAppointmentsV1({ agentId, monthKey }),
      listAvailabilitySlots({ scopeType: "AGENT", agentCalendarId: agentId }),
    ]);

    // Redact visitor personal contact details unless signed in as admin/specialist
    const events =
      actor.isAdminOrStaff || actor.isSpecialist
        ? rawEvents
        : rawEvents.map((ev) => ({
            id: ev.id,
            bookingCode: ev.bookingCode,
            appointmentTypeKey: ev.appointmentTypeKey,
            appointmentTypeName: ev.appointmentTypeName,
            visitDate: ev.visitDate,
            slotTime: ev.slotTime,
            endTime: ev.endTime,
            slotLabel: ev.slotLabel,
            durationMinutes: ev.durationMinutes,
            propertyId: ev.propertyId,
            propertyTitle: ev.propertyTitle,
            agentId: ev.agentId,
            agentName: ev.agentName,
            status: ev.status,
            meetingMode: ev.meetingMode,
            visitorName:
              actor.authenticated && ev.visitorEmail.toLowerCase() === actor.email
                ? ev.visitorName
                : "Reserved Time Window",
          }));

    return res.json({ agents, events, blockedSlots, count: events.length });
  } catch (err) {
    return handleError(res, err);
  }
});

router.get("/calendars/agents", async (req: Request, res: Response) => {
  try {
    const roleFilter = typeof req.query.role === "string" ? req.query.role : undefined;
    const agents = await listAgentCalendars(roleFilter);
    return res.json({ agents, count: agents.length });
  } catch (err) {
    return handleError(res, err);
  }
});

router.post("/calendars/agents", requireAdminActor, async (req: Request, res: Response) => {
  try {
    const saved = await upsertAgentCalendar(req.body || {});
    return res.status(201).json({ message: "Agent calendar saved.", agent: saved });
  } catch (err) {
    return handleError(res, err);
  }
});

router.post("/calendars/escalations/run", requireAdminActor, async (_req: Request, res: Response) => {
  try {
    const result = await runSchedulingEscalationSweep();
    return res.json(result);
  } catch (err) {
    return handleError(res, err);
  }
});

router.get("/calendars/reminders", requireAdminActor, async (_req: Request, res: Response) => {
  try {
    const reminders = await listRemindersLog();
    return res.json({ reminders, count: reminders.length });
  } catch (err) {
    return handleError(res, err);
  }
});

// ============================================================================
// 4. /api/v1/inspections ROUTES
// ============================================================================

router.get("/inspections/requests", requireActorAuth, async (req: Request, res: Response) => {
  try {
    const actor = getActor(req);
    const list = await listInspectionRequests({
      status: typeof req.query.status === "string" ? req.query.status : undefined,
      propertyId: typeof req.query.propertyId === "string" ? req.query.propertyId : undefined,
      inspectorId: req.query.inspectorId ? Number(req.query.inspectorId) : undefined,
    });

    const scoped =
      actor.isAdminOrStaff || actor.isSpecialist
        ? list
        : list.filter((r) => r.requestedByEmail.toLowerCase() === actor.email);

    return res.json({ requests: scoped, count: scoped.length });
  } catch (err) {
    return handleError(res, err);
  }
});

router.post("/inspections/requests", requireActorAuth, async (req: Request, res: Response) => {
  try {
    const actor = getActor(req);
    const body = req.body || {};
    if (!body.propertyId || !body.targetDate) {
      return res.status(400).json({
        error: "VALIDATION_ERROR",
        message: "propertyId and targetDate are required.",
      });
    }
    const created = await createInspectionRequestRecord({
      propertyId: String(body.propertyId),
      propertyTitle: typeof body.propertyTitle === "string" ? body.propertyTitle : undefined,
      inspectionCategory: body.inspectionCategory || "ENGINEERING",
      priority: body.priority || "STANDARD",
      scopeNotes: String(body.scopeNotes || ""),
      targetDate: String(body.targetDate),
      appointmentId: body.appointmentId ? Number(body.appointmentId) : null,
      assignedInspectorId: body.assignedInspectorId ? Number(body.assignedInspectorId) : null,
      requestedByUserId: actor.userId,
      requestedByEmail: actor.email,
      requestedByName: actor.name,
    });
    return res.status(201).json({ message: `Inspection request ${created.requestCode} logged.`, request: created });
  } catch (err) {
    return handleError(res, err);
  }
});

router.patch("/inspections/requests/:id", requireActorAuth, async (req: Request, res: Response) => {
  try {
    const actor = getActor(req);
    if (!actor.isAdminOrStaff && !actor.isSpecialist) {
      return res.status(403).json({
        error: "FORBIDDEN",
        message: "Only administrators or assigned specialists can update inspection requests.",
      });
    }
    const updated = await updateInspectionRequestRecord(req.params.id, req.body || {});
    if (!updated) return res.status(404).json({ error: "NOT_FOUND", message: "Inspection request not found." });
    return res.json({ message: "Inspection request updated.", request: updated });
  } catch (err) {
    return handleError(res, err);
  }
});

router.get("/inspections/reports", requireActorAuth, async (req: Request, res: Response) => {
  try {
    const actor = getActor(req);
    const [reports, requests] = await Promise.all([
      listInspectionReports({
        propertyId: typeof req.query.propertyId === "string" ? req.query.propertyId : undefined,
        status: typeof req.query.status === "string" ? req.query.status : undefined,
      }),
      listInspectionRequests(),
    ]);

    const scoped =
      actor.isAdminOrStaff || actor.isSpecialist
        ? reports
        : reports.filter((rep) => {
            const linkedReq = requests.find((r) => r.id === rep.inspectionRequestId);
            return linkedReq?.requestedByEmail.toLowerCase() === actor.email;
          });

    return res.json({ reports: scoped, count: scoped.length });
  } catch (err) {
    return handleError(res, err);
  }
});

router.post("/inspections/reports", requireActorAuth, async (req: Request, res: Response) => {
  try {
    const actor = getActor(req);
    if (!actor.isAdminOrStaff && !actor.isSpecialist) {
      return res.status(403).json({
        error: "FORBIDDEN",
        message: "Only engineers, valuers, specialists, or administrators can file inspection reports.",
      });
    }
    const body = req.body || {};
    if (!body.inspectionRequestId || !body.summaryFindings) {
      return res.status(400).json({
        error: "VALIDATION_ERROR",
        message: "inspectionRequestId and summaryFindings are required.",
      });
    }
    const created = await submitInspectionReportRecord(body, {
      userId: actor.userId,
      email: actor.email,
      name: actor.name,
      role: actor.role,
    });
    if (!created) {
      return res.status(404).json({ error: "NOT_FOUND", message: "Inspection request not found." });
    }
    return res.status(201).json({ message: `Inspection report ${created.reportCode} submitted.`, report: created });
  } catch (err) {
    return handleError(res, err);
  }
});

router.patch("/inspections/reports/:id", requireAdminActor, async (req: Request, res: Response) => {
  try {
    const actor = getActor(req);
    const status =
      req.body?.status === "REVISION_REQUIRED" ? "REVISION_REQUIRED" : "VERIFIED";
    const updated = await verifyInspectionReportRecord(req.params.id, status, actor.email);
    if (!updated) return res.status(404).json({ error: "NOT_FOUND", message: "Report not found." });
    return res.json({ message: `Inspection report marked ${status}.`, report: updated });
  } catch (err) {
    return handleError(res, err);
  }
});

export default router;
