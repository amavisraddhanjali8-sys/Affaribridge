import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import type { AddressInfo } from "node:net";
import appointmentRoutes from "./appointmentRoutes.ts";
import { resetAppointmentStoreForTests } from "../db/appointmentStore.ts";
import { createUserAccount } from "../db/repositories.ts";
import { issueSignedToken } from "../utils/securityHelpers.ts";

async function startTestServer() {
  resetAppointmentStoreForTests();
  const app = express();
  app.use(express.json());
  app.use("/api/v1", appointmentRoutes);

  const server = app.listen(0);
  await new Promise<void>((resolve) => server.once("listening", () => resolve()));
  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}/api/v1`;
  return { server, baseUrl };
}

async function createTokenForRole(role: "admin" | "staff" | "customer", emailPrefix: string) {
  const email = `${emailPrefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}@test.lk`;
  const user = await createUserAccount({
    name: `${emailPrefix} User`,
    email,
    role,
    isVerified: true,
    emailVerified: true,
    totpEnabled: false,
  });
  const token = issueSignedToken(
    {
      sub: user.id,
      uid: user.uid,
      email: user.email,
      role,
      mfaVerified: true,
      tokenType: "access",
    },
    3600
  );
  return { user, token };
}

test("Concurrent bookings for the same property/agent/slot prevent double booking (1 wins 201, rivals fail 409)", async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    const targetDate = "2026-12-14"; // Monday
    const payloadA = {
      appointmentTypeKey: "PHYSICAL_VIEWING",
      visitDate: targetDate,
      slotTime: "10:00",
      propertyId: "prop-01",
      agentId: 1,
      visitorName: "Buyer One",
      visitorEmail: "buyer1@test.lk",
      visitorPhone: "+94771000001",
    };
    const payloadB = {
      ...payloadA,
      visitorName: "Buyer Two",
      visitorEmail: "buyer2@test.lk",
      visitorPhone: "+94771000002",
    };

    const [resA, resB] = await Promise.all([
      fetch(`${baseUrl}/appointments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payloadA),
      }),
      fetch(`${baseUrl}/appointments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payloadB),
      }),
    ]);

    const statuses = [resA.status, resB.status].sort((a, b) => a - b);
    assert.deepEqual(statuses, [201, 409]);

    const loserRes = resA.status === 409 ? resA : resB;
    const loserJson = await loserRes.json();
    assert.ok(loserJson.message.toLowerCase().includes("double-booking") || loserJson.error.includes("DOUBLE_BOOKED"));
  } finally {
    server.close();
  }
});

test("Full lifecycle (confirm, reschedule, no-show, complete, feedback, inspection request/report) and RBAC enforcement", async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    const custA = await createTokenForRole("customer", "custA");
    const custB = await createTokenForRole("customer", "custB");
    const admin = await createTokenForRole("admin", "adminA");

    // 1. Customer A books Engineering Inspection on prop-02
    const createRes = await fetch(`${baseUrl}/appointments`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${custA.token}`,
      },
      body: JSON.stringify({
        appointmentTypeKey: "ENGINEERING_INSPECTION",
        visitDate: "2026-12-15", // Tuesday
        slotTime: "10:00",
        propertyId: "prop-02",
        agentId: 5,
        visitorName: custA.user.name,
        visitorEmail: custA.user.email,
        visitorPhone: "+94772223333",
        notes: "Check slab & glazing",
      }),
    });
    assert.equal(createRes.status, 201);
    const createdJson = await createRes.json();
    const apptId = createdJson.appointment.id;
    assert.equal(createdJson.appointment.appointmentTypeKey, "ENGINEERING_INSPECTION");
    assert.equal(createdJson.appointment.bookingFeeLkr, 25000);

    // 2. Horizontal Escalation Protection: Customer B cannot access or cancel Customer A's appointment
    const illegalRead = await fetch(`${baseUrl}/appointments/${apptId}`, {
      headers: { Authorization: `Bearer ${custB.token}` },
    });
    assert.equal(illegalRead.status, 403);

    const illegalCancel = await fetch(`${baseUrl}/appointments/${apptId}/cancel`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${custB.token}`,
      },
      body: JSON.stringify({ reason: "Hostile cancel" }),
    });
    assert.equal(illegalCancel.status, 403);

    // 3. Vertical Escalation Protection: Customer cannot confirm appointment or modify admin config
    const custConfirmAttempt = await fetch(`${baseUrl}/appointments/${apptId}/confirm`, {
      method: "POST",
      headers: { Authorization: `Bearer ${custA.token}` },
    });
    assert.equal(custConfirmAttempt.status, 403);

    const custConfigAttempt = await fetch(`${baseUrl}/availability/config`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${custA.token}`,
      },
      body: JSON.stringify({ autoConfirmViewings: true }),
    });
    assert.equal(custConfigAttempt.status, 403);

    // 4. Admin confirms, reschedules, marks completed, and accepts Customer A feedback
    const adminConfirm = await fetch(`${baseUrl}/appointments/${apptId}/confirm`, {
      method: "POST",
      headers: { Authorization: `Bearer ${admin.token}` },
    });
    assert.equal(adminConfirm.status, 200);

    const rescheduleRes = await fetch(`${baseUrl}/appointments/${apptId}/reschedule`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${custA.token}`,
      },
      body: JSON.stringify({
        visitDate: "2026-12-16",
        slotTime: "10:00",
        reason: "Moved to Wednesday morning",
      }),
    });
    assert.equal(rescheduleRes.status, 200);
    const reschedJson = await rescheduleRes.json();
    assert.equal(reschedJson.appointment.visitDate, "2026-12-16");

    const completeRes = await fetch(`${baseUrl}/appointments/${apptId}/complete`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${admin.token}`,
      },
      body: JSON.stringify({ notes: "Inspection concluded cleanly" }),
    });
    assert.equal(completeRes.status, 200);

    const fbRes = await fetch(`${baseUrl}/appointments/${apptId}/feedback`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${custA.token}`,
      },
      body: JSON.stringify({
        overallRating: 5,
        conditionRating: 5,
        pricingFeedback: "FAIR",
        interestLevel: "HIGH",
        followUpRequested: true,
        pros: "Thorough chartered engineer walkthrough.",
        concerns: "",
      }),
    });
    assert.equal(fbRes.status, 201);

    // 5. No-Show recording flow on a second booking
    const secondRes = await fetch(`${baseUrl}/appointments`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${custA.token}`,
      },
      body: JSON.stringify({
        appointmentTypeKey: "VIRTUAL_VIEWING",
        visitDate: "2026-12-17",
        slotTime: "14:00",
        propertyId: "prop-03",
        agentId: 2,
        visitorName: custA.user.name,
        visitorEmail: custA.user.email,
      }),
    });
    assert.equal(secondRes.status, 201);
    const secondAppt = (await secondRes.json()).appointment;

    const noShowRes = await fetch(`${baseUrl}/appointments/${secondAppt.id}/no-show`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${admin.token}`,
      },
      body: JSON.stringify({ reason: "Did not join video call within 15m" }),
    });
    assert.equal(noShowRes.status, 200);
    assert.equal((await noShowRes.json()).appointment.status, "NO_SHOW");

    // 6. Auto-created Inspection Request + Report Submission + Verification + Escalation Sweep
    const inspListRes = await fetch(`${baseUrl}/inspections/requests`, {
      headers: { Authorization: `Bearer ${admin.token}` },
    });
    assert.equal(inspListRes.status, 200);
    const inspList = (await inspListRes.json()).requests;
    const autoReq = inspList.find((r: { appointmentId?: number }) => r.appointmentId === apptId);
    assert.ok(autoReq, "Engineering booking should auto-create an inspection request");

    const repRes = await fetch(`${baseUrl}/inspections/reports`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${admin.token}`,
      },
      body: JSON.stringify({
        inspectionRequestId: autoReq.id,
        overallCondition: "GOOD",
        structuralIntegrityScore: 91,
        summaryFindings: "Glazing anchors and structural beams pass BS standards.",
        recommendations: "Minor sealant reseal in 12 months.",
      }),
    });
    assert.equal(repRes.status, 201);
    const repId = (await repRes.json()).report.id;

    const verifyRes = await fetch(`${baseUrl}/inspections/reports/${repId}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${admin.token}`,
      },
      body: JSON.stringify({ status: "VERIFIED" }),
    });
    assert.equal(verifyRes.status, 200);
    assert.equal((await verifyRes.json()).report.status, "VERIFIED");

    const escRes = await fetch(`${baseUrl}/calendars/escalations/run`, {
      method: "POST",
      headers: { Authorization: `Bearer ${admin.token}` },
    });
    assert.equal(escRes.status, 200);
    const escJson = await escRes.json();
    assert.ok(escJson.triggeredCount >= 1);

    // 7. ICS export works for owner
    const icsRes = await fetch(`${baseUrl}/appointments/${apptId}/ics`, {
      headers: { Authorization: `Bearer ${custA.token}` },
    });
    assert.equal(icsRes.status, 200);
    const icsText = await icsRes.text();
    assert.ok(icsText.includes("BEGIN:VCALENDAR"));
  } finally {
    server.close();
  }
});
