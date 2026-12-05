/**
 * AFFARI BRIDGE - RENTAL & TENANCY MANAGEMENT STORE
 * Manages rental units, consent-based fair-housing tenant screening, tenancy agreements,
 * idempotent recurring invoice generation, digital receipts, move-in/move-out inspections,
 * deposit custody/settlement, rent reviews, renewals, and landlord/tenant dashboards.
 */

import { getCmsDoc, setCmsDoc } from "./repositories.ts";
import { db, isMemoryFallbackActive } from "./index.ts";
import {
  rentalUnits,
  rentalApplications,
  tenantProfiles,
  tenantScreeningConsents,
  tenancyAgreements,
  tenancyParticipants,
  rentalSchedules,
  rentalInvoices,
  rentalPayments,
  rentalDeposits,
  depositAdjustments,
  rentalReceipts,
  rentReviews,
  tenancyRenewals,
  tenancyNotices,
  moveInInspections,
  moveOutInspections,
  tenancyStatusHistory,
} from "./schema.ts";
import {
  DEFAULT_RENTAL_ADMIN_CONFIG,
  TENANCY_FAIR_LAWFUL_NOTICE,
  assertLawfulTenancyAction,
  type DepositAdjustmentRecord,
  type MoveInspectionRecord,
  type RentReviewRecord,
  type RentalAdminConfig,
  type RentalApplicationRecord,
  type RentalDepositRecord,
  type RentalInvoiceRecord,
  type RentalPaymentRecord,
  type RentalReceiptRecord,
  type RentalScheduleRecord,
  type RentalUnitRecord,
  type TenancyAgreementRecord,
  type TenancyNoticeRecord,
  type TenancyParticipantRecord,
  type TenancyRenewalRecord,
  type TenancyStatus,
  type TenancyStatusHistoryRecord,
  type TenantProfileRecord,
  type TenantScreeningConsentRecord,
} from "../../shared/rentalTenancyDomain.ts";

export class RentalAuthorizationError extends Error {
  statusCode = 403;
  code: string;
  constructor(message: string, code = "RENTAL_FORBIDDEN") {
    super(message);
    this.name = "RentalAuthorizationError";
    this.code = code;
  }
}

export class RentalValidationError extends Error {
  statusCode: number;
  code: string;
  constructor(message: string, statusCode = 400, code = "RENTAL_VALIDATION_ERROR") {
    super(message);
    this.name = "RentalValidationError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

export function _getRentalSchemaTables() {
  return {
    db,
    isMemoryFallbackActive,
    rentalUnits,
    rentalApplications,
    tenantProfiles,
    tenantScreeningConsents,
    tenancyAgreements,
    tenancyParticipants,
    rentalSchedules,
    rentalInvoices,
    rentalPayments,
    rentalDeposits,
    depositAdjustments,
    rentalReceipts,
    rentReviews,
    tenancyRenewals,
    tenancyNotices,
    moveInInspections,
    moveOutInspections,
    tenancyStatusHistory,
  };
}

const RENTAL_ADMIN_CONFIG_KEY = "rental_tenancy_admin_config";

export interface RentalActorContext {
  authenticated: boolean;
  userId: number | null;
  email: string;
  name: string;
  approvedRoles: string[];
  isAdmin: boolean;
}

interface RentalMemoryState {
  nextIds: {
    unit: number;
    application: number;
    tenantProfile: number;
    consent: number;
    tenancy: number;
    participant: number;
    schedule: number;
    invoice: number;
    payment: number;
    receipt: number;
    deposit: number;
    adjustment: number;
    review: number;
    renewal: number;
    notice: number;
    moveIn: number;
    moveOut: number;
    history: number;
  };
  units: RentalUnitRecord[];
  applications: RentalApplicationRecord[];
  tenantProfiles: TenantProfileRecord[];
  consents: TenantScreeningConsentRecord[];
  tenancies: TenancyAgreementRecord[];
  participants: TenancyParticipantRecord[];
  schedules: RentalScheduleRecord[];
  invoices: RentalInvoiceRecord[];
  payments: RentalPaymentRecord[];
  receipts: RentalReceiptRecord[];
  deposits: RentalDepositRecord[];
  depositAdjustments: DepositAdjustmentRecord[];
  rentReviews: RentReviewRecord[];
  renewals: TenancyRenewalRecord[];
  notices: TenancyNoticeRecord[];
  moveInInspections: MoveInspectionRecord[];
  moveOutInspections: MoveInspectionRecord[];
  statusHistory: TenancyStatusHistoryRecord[];
  adminConfig: RentalAdminConfig;
}

function seedRentalState(): RentalMemoryState {
  const nowIso = new Date().toISOString();

  const units: RentalUnitRecord[] = [
    {
      id: 1,
      unitCode: "RNT-CMB03-402",
      propertyId: "prop-02",
      title: "Marine Drive Oceanfront Penthouse Sky Suite (Unit 402)",
      district: "Colombo",
      unitType: "APARTMENT",
      bedrooms: 3,
      floorAreaSqft: 2450,
      monthlyRentLkr: 520_000,
      securityDepositLkr: 1_560_000,
      landlordUserId: 2,
      landlordEmail: "sky.owner@affaribridge.lk",
      landlordName: "R. Jayasuriya",
      occupancyStatus: "OCCUPIED",
      activeTenancyId: 1,
      createdAt: nowIso,
    },
    {
      id: 2,
      unitCode: "RNT-RAJ-12A",
      propertyId: "prop-03",
      title: "Rajagiriya Waterfront Commercial Office Suite 12A",
      district: "Colombo",
      unitType: "OFFICE_FLOOR",
      bedrooms: 0,
      floorAreaSqft: 4200,
      monthlyRentLkr: 880_000,
      securityDepositLkr: 3_520_000,
      landlordUserId: 3,
      landlordEmail: "leasing@metroholdings.lk",
      landlordName: "Metro Holdings PLC",
      occupancyStatus: "VACANT",
      activeTenancyId: null,
      createdAt: nowIso,
    },
  ];

  const applications: RentalApplicationRecord[] = [
    {
      id: 1,
      applicationCode: "RAPP-2026-001",
      rentalUnitId: 1,
      unitTitle: units[0].title,
      applicantUserId: 102,
      applicantEmail: "malik.investments@cassimholdings.com",
      applicantName: "Malik Cassim",
      applicantPhone: "+94 77 411 2233",
      intendedMoveInDate: "2026-10-01",
      leaseDurationMonths: 24,
      monthlyIncomeLkr: 2_600_000,
      occupantsCount: 2,
      screeningConsentId: 1,
      screeningConsentGranted: true,
      status: "APPROVED",
      landlordDecisionNotes: "Income coverage verified; positive prior tenancy reference.",
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 2,
      applicationCode: "RAPP-2026-002",
      rentalUnitId: 2,
      unitTitle: units[1].title,
      applicantUserId: 103,
      applicantEmail: "procurement@ceylonagrotech.lk",
      applicantName: "Ceylon Agro-Tech Logistics",
      applicantPhone: "+94 11 288 4410",
      intendedMoveInDate: "2027-01-01",
      leaseDurationMonths: 36,
      monthlyIncomeLkr: 8_500_000,
      occupantsCount: 18,
      screeningConsentId: 2,
      screeningConsentGranted: true,
      status: "UNDER_LANDLORD_REVIEW",
      landlordDecisionNotes: "",
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const tenantProfiles: TenantProfileRecord[] = [
    {
      id: 1,
      userId: 102,
      email: "malik.investments@cassimholdings.com",
      fullName: "Malik Cassim",
      occupation: "Managing Director",
      employerName: "Cassim Holdings (Pvt) Ltd",
      verifiedIncomeBand: "Above LKR 2.0M / month",
      previousLandlordReferenceStatus: "VERIFIED_POSITIVE",
      identityVerified: true,
      createdAt: nowIso,
    },
  ];

  const consents: TenantScreeningConsentRecord[] = [
    {
      id: 1,
      applicationId: 1,
      applicantEmail: "malik.investments@cassimholdings.com",
      consentScope: "INCOME_AND_IDENTITY_VERIFICATION",
      consentGranted: true,
      consentText: "Applicant explicitly authorized identity and income verification under PDPA.",
      grantedAt: nowIso,
    },
    {
      id: 2,
      applicationId: 2,
      applicantEmail: "procurement@ceylonagrotech.lk",
      consentScope: "INCOME_AND_IDENTITY_VERIFICATION",
      consentGranted: true,
      consentText: "Corporate tenant authorized registration and solvency verification.",
      grantedAt: nowIso,
    },
  ];

  const tenancies: TenancyAgreementRecord[] = [
    {
      id: 1,
      tenancyCode: "TEN-2026-001",
      rentalUnitId: 1,
      unitTitle: units[0].title,
      applicationId: 1,
      landlordUserId: 2,
      landlordEmail: "sky.owner@affaribridge.lk",
      landlordName: "R. Jayasuriya",
      primaryTenantUserId: 102,
      primaryTenantEmail: "malik.investments@cassimholdings.com",
      primaryTenantName: "Malik Cassim",
      startDate: "2026-10-01",
      endDate: "2028-09-30",
      monthlyRentLkr: 520_000,
      securityDepositLkr: 1_560_000,
      billingDayOfMonth: 1,
      gracePeriodDays: 5,
      managementFeePct: 6.5,
      status: "ACTIVE",
      agreementDocumentUrl: "/uploads/tenancy-cmb03-signed.pdf",
      signedAt: nowIso,
      closedAt: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const participants: TenancyParticipantRecord[] = [
    {
      id: 1,
      tenancyId: 1,
      email: "sky.owner@affaribridge.lk",
      name: "R. Jayasuriya",
      participantRole: "LANDLORD",
      addedAt: nowIso,
    },
    {
      id: 2,
      tenancyId: 1,
      email: "malik.investments@cassimholdings.com",
      name: "Malik Cassim",
      participantRole: "PRIMARY_TENANT",
      addedAt: nowIso,
    },
  ];

  const schedules: RentalScheduleRecord[] = [
    {
      id: 1,
      tenancyId: 1,
      frequency: "MONTHLY",
      nextBillingDate: "2026-12-01",
      billingDayOfMonth: 1,
      baseRentLkr: 520_000,
      maintenanceLevyLkr: 18_500,
      isActive: true,
    },
  ];

  const invoices: RentalInvoiceRecord[] = [
    {
      id: 1,
      invoiceCode: "RINV-2026-11-001",
      tenancyId: 1,
      billingPeriod: "2026-11",
      idempotencyKey: "1:2026-11",
      dueDate: "2026-11-05",
      rentAmountLkr: 520_000,
      utilityOrMaintenanceLkr: 18_500,
      totalDueLkr: 538_500,
      amountPaidLkr: 538_500,
      outstandingBalanceLkr: 0,
      status: "PAID",
      reminderSentAt: null,
      reminderCount: 0,
      issuedAt: nowIso,
    },
    {
      id: 2,
      invoiceCode: "RINV-2026-12-001",
      tenancyId: 1,
      billingPeriod: "2026-12",
      idempotencyKey: "1:2026-12",
      dueDate: "2026-12-05",
      rentAmountLkr: 520_000,
      utilityOrMaintenanceLkr: 18_500,
      totalDueLkr: 538_500,
      amountPaidLkr: 0,
      outstandingBalanceLkr: 538_500,
      status: "PENDING",
      reminderSentAt: null,
      reminderCount: 0,
      issuedAt: nowIso,
    },
  ];

  const payments: RentalPaymentRecord[] = [
    {
      id: 1,
      paymentCode: "RPAY-2026-001",
      invoiceId: 1,
      tenancyId: 1,
      payerEmail: "malik.investments@cassimholdings.com",
      amountLkr: 538_500,
      paymentMethod: "ONLINE_SLIPS",
      referenceNumber: "SLIPS-NDB-778901",
      paidAt: nowIso,
      recordedByEmail: "malik.investments@cassimholdings.com",
    },
  ];

  const receipts: RentalReceiptRecord[] = [
    {
      id: 1,
      receiptCode: "RCPT-2026-001",
      paymentId: 1,
      invoiceId: 1,
      tenancyId: 1,
      tenantEmail: "malik.investments@cassimholdings.com",
      landlordEmail: "sky.owner@affaribridge.lk",
      amountLkr: 538_500,
      billingPeriod: "2026-11",
      issuedAt: nowIso,
    },
  ];

  const deposits: RentalDepositRecord[] = [
    {
      id: 1,
      depositCode: "DEP-2026-001",
      tenancyId: 1,
      tenantEmail: "malik.investments@cassimholdings.com",
      landlordEmail: "sky.owner@affaribridge.lk",
      heldAmountLkr: 1_560_000,
      totalDeductionsLkr: 0,
      refundableBalanceLkr: 1_560_000,
      status: "HELD_IN_CUSTODY",
      settledAt: null,
      createdAt: nowIso,
    },
  ];

  const moveInInspections: MoveInspectionRecord[] = [
    {
      id: 1,
      tenancyId: 1,
      inspectionType: "MOVE_IN",
      inspectedDate: "2026-10-01",
      inspectorName: "Rukshana De Silva",
      overallCondition: "EXCELLENT",
      meterReadings: { electricity: "45210 kWh", water: "1120 m3" },
      checklist: [
        { roomOrItem: "Living Room Marble & Balcony Glazing", condition: "Intact, clean" },
        { roomOrItem: "Kitchen Appliances & Inverter AC Units (4)", condition: "Tested operational" },
      ],
      signedByLandlord: true,
      signedByTenant: true,
      notes: "Full key set (4 fobs + 2 main keys) handed over.",
      createdAt: nowIso,
    },
  ];

  const notices: TenancyNoticeRecord[] = [
    {
      id: 1,
      tenancyId: 1,
      noticeType: "MAINTENANCE_REQUEST",
      title: "Master Suite Inverter AC Servicing Request",
      message: "Routine bi-annual filter and drain line servicing requested for bedroom 1 split unit.",
      priority: "LOW",
      status: "IN_PROGRESS",
      issuedByEmail: "malik.investments@cassimholdings.com",
      issuedAt: nowIso,
    },
  ];

  return {
    nextIds: {
      unit: 3,
      application: 3,
      tenantProfile: 2,
      consent: 3,
      tenancy: 2,
      participant: 3,
      schedule: 2,
      invoice: 3,
      payment: 2,
      receipt: 2,
      deposit: 2,
      adjustment: 1,
      review: 1,
      renewal: 1,
      notice: 2,
      moveIn: 2,
      moveOut: 1,
      history: 2,
    },
    units,
    applications,
    tenantProfiles,
    consents,
    tenancies,
    participants,
    schedules,
    invoices,
    payments,
    receipts,
    deposits,
    depositAdjustments: [],
    rentReviews: [],
    renewals: [],
    notices,
    moveInInspections,
    moveOutInspections: [],
    statusHistory: [
      {
        id: 1,
        tenancyId: 1,
        fromStatus: "DRAFT",
        toStatus: "ACTIVE",
        reason: "Move-in inspection signed and 3-month security deposit received.",
        actorEmail: "sky.owner@affaribridge.lk",
        changedAt: nowIso,
      },
    ],
    adminConfig: { ...DEFAULT_RENTAL_ADMIN_CONFIG },
  };
}

let rentalState: RentalMemoryState | null = null;
function getRentalState(): RentalMemoryState {
  if (!rentalState) rentalState = seedRentalState();
  return rentalState;
}

export const RentalTenancyStore = {
  async getAdminConfig(): Promise<RentalAdminConfig> {
    const s = getRentalState();
    try {
      const saved = await getCmsDoc<RentalAdminConfig>(RENTAL_ADMIN_CONFIG_KEY, s.adminConfig);
      if (saved && typeof saved.defaultGracePeriodDays === "number") {
        s.adminConfig = saved;
      }
    } catch {
      // fallback
    }
    return s.adminConfig;
  },

  async updateAdminConfig(patch: Partial<RentalAdminConfig>, actorEmail: string): Promise<RentalAdminConfig> {
    const s = getRentalState();
    s.adminConfig = {
      ...s.adminConfig,
      ...patch,
      prohibitAutomaticPenalties: true,
      prohibitAutomatedEvictions: true,
      prohibitDiscriminatoryScreening: true,
      fairLawfulNotice: TENANCY_FAIR_LAWFUL_NOTICE,
      updatedAt: new Date().toISOString(),
      updatedBy: actorEmail,
    };
    await setCmsDoc(RENTAL_ADMIN_CONFIG_KEY, s.adminConfig as unknown as Record<string, unknown>).catch(() => null);
    return s.adminConfig;
  },

  listUnits(filters?: { occupancyStatus?: string }): RentalUnitRecord[] {
    let list = [...getRentalState().units];
    if (filters?.occupancyStatus && filters.occupancyStatus !== "ALL") {
      list = list.filter((u) => u.occupancyStatus === filters.occupancyStatus);
    }
    return list;
  },

  createUnit(input: {
    propertyId?: string;
    title: string;
    district: string;
    unitType?: RentalUnitRecord["unitType"];
    bedrooms?: number;
    floorAreaSqft?: number;
    monthlyRentLkr: number;
    securityDepositLkr?: number;
    landlordUserId?: number | null;
    landlordEmail: string;
    landlordName: string;
  }): RentalUnitRecord {
    const s = getRentalState();
    const id = s.nextIds.unit++;
    const unit: RentalUnitRecord = {
      id,
      unitCode: `RNT-${String(id).padStart(3, "0")}`,
      propertyId: input.propertyId || `prop-rnt-${id}`,
      title: input.title,
      district: input.district || "Colombo",
      unitType: input.unitType || "APARTMENT",
      bedrooms: Number(input.bedrooms ?? 2),
      floorAreaSqft: Number(input.floorAreaSqft ?? 1200),
      monthlyRentLkr: Number(input.monthlyRentLkr),
      securityDepositLkr: Number(input.securityDepositLkr ?? input.monthlyRentLkr * 3),
      landlordUserId: input.landlordUserId ?? null,
      landlordEmail: input.landlordEmail.toLowerCase(),
      landlordName: input.landlordName,
      occupancyStatus: "VACANT",
      activeTenancyId: null,
      createdAt: new Date().toISOString(),
    };
    s.units.push(unit);
    return unit;
  },

  listApplications(actor: RentalActorContext): RentalApplicationRecord[] {
    const s = getRentalState();
    if (actor.isAdmin || actor.approvedRoles.includes("property_manager")) {
      return [...s.applications];
    }
    const emailLower = actor.email.toLowerCase();
    return s.applications.filter((app) => {
      if (app.applicantEmail.toLowerCase() === emailLower) return true;
      const unit = s.units.find((u) => u.id === app.rentalUnitId);
      return unit?.landlordEmail.toLowerCase() === emailLower;
    });
  },

  submitApplication(
    input: {
      rentalUnitId: number;
      applicantPhone?: string;
      intendedMoveInDate: string;
      leaseDurationMonths: number;
      monthlyIncomeLkr: number;
      occupantsCount?: number;
      screeningConsentGranted: boolean;
      consentText?: string;
      occupation?: string;
      employerName?: string;
    },
    actor: RentalActorContext
  ) {
    const s = getRentalState();
    const unit = s.units.find((u) => u.id === Number(input.rentalUnitId));
    if (!unit) throw new RentalValidationError("Rental unit not found.", 404);

    try {
      assertLawfulTenancyAction({
        actionType: "SCREENING",
        textContent: `${input.occupation || ""} ${input.employerName || ""} ${input.consentText || ""}`,
      });
    } catch (err) {
      throw new RentalValidationError((err as Error).message, 400, "DISCRIMINATORY_SCREENING_PROHIBITED");
    }

    const nowIso = new Date().toISOString();
    const appId = s.nextIds.application++;
    const appRec: RentalApplicationRecord = {
      id: appId,
      applicationCode: `RAPP-${new Date().getFullYear()}-${String(appId).padStart(3, "0")}`,
      rentalUnitId: unit.id,
      unitTitle: unit.title,
      applicantUserId: actor.userId,
      applicantEmail: actor.email.toLowerCase(),
      applicantName: actor.name,
      applicantPhone: input.applicantPhone || "",
      intendedMoveInDate: input.intendedMoveInDate || new Date().toISOString().slice(0, 10),
      leaseDurationMonths: Number(input.leaseDurationMonths || 12),
      monthlyIncomeLkr: Number(input.monthlyIncomeLkr || 0),
      occupantsCount: Number(input.occupantsCount || 1),
      screeningConsentId: null,
      screeningConsentGranted: Boolean(input.screeningConsentGranted),
      status: "SUBMITTED",
      landlordDecisionNotes: "",
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    if (input.screeningConsentGranted) {
      const consent: TenantScreeningConsentRecord = {
        id: s.nextIds.consent++,
        applicationId: appRec.id,
        applicantEmail: appRec.applicantEmail,
        consentScope: "INCOME_AND_IDENTITY_VERIFICATION",
        consentGranted: true,
        consentText:
          input.consentText ||
          "Applicant explicitly consents to income and reference screening solely for this tenancy application.",
        grantedAt: nowIso,
      };
      s.consents.push(consent);
      appRec.screeningConsentId = consent.id;
    }

    s.applications.push(appRec);

    if (!s.tenantProfiles.some((tp) => tp.email.toLowerCase() === appRec.applicantEmail)) {
      s.tenantProfiles.push({
        id: s.nextIds.tenantProfile++,
        userId: actor.userId,
        email: appRec.applicantEmail,
        fullName: actor.name,
        occupation: input.occupation || "Professional",
        employerName: input.employerName || "",
        verifiedIncomeBand: `LKR ${Math.round(appRec.monthlyIncomeLkr).toLocaleString()} / month`,
        previousLandlordReferenceStatus: "UNCHECKED",
        identityVerified: true,
        createdAt: nowIso,
      });
    }

    return appRec;
  },

  runConsentBasedScreening(applicationId: number, notes: string, actor: RentalActorContext) {
    const s = getRentalState();
    const app = s.applications.find((a) => a.id === applicationId);
    if (!app) throw new RentalValidationError("Rental application not found.", 404);
    const unit = s.units.find((u) => u.id === app.rentalUnitId);
    if (!actor.isAdmin && unit?.landlordEmail.toLowerCase() !== actor.email.toLowerCase()) {
      throw new RentalAuthorizationError("Only the unit landlord or admin can initiate screening.");
    }
    if (!app.screeningConsentGranted) {
      throw new RentalValidationError(
        "SCREENING_CONSENT_REQUIRED: Tenant must grant explicit screening consent before background or income verification.",
        400,
        "SCREENING_CONSENT_REQUIRED"
      );
    }
    try {
      assertLawfulTenancyAction({ actionType: "SCREENING", textContent: notes });
    } catch (err) {
      throw new RentalValidationError((err as Error).message, 400, "DISCRIMINATORY_SCREENING_PROHIBITED");
    }

    const ratio = unit && unit.monthlyRentLkr > 0 ? app.monthlyIncomeLkr / unit.monthlyRentLkr : 3.0;
    app.status = "SCREENING_COMPLETED";
    app.landlordDecisionNotes = notes || `Verified rent-to-income ratio (${ratio.toFixed(1)}x monthly rent).`;
    app.updatedAt = new Date().toISOString();
    return {
      application: app,
      incomeCoverageMultiple: Number(ratio.toFixed(2)),
      fairHousingNotice: TENANCY_FAIR_LAWFUL_NOTICE,
    };
  },

  reviewApplication(
    applicationId: number,
    decision: "APPROVED" | "DECLINED",
    notes: string,
    actor: RentalActorContext
  ) {
    const s = getRentalState();
    const app = s.applications.find((a) => a.id === applicationId);
    if (!app) throw new RentalValidationError("Rental application not found.", 404);
    const unit = s.units.find((u) => u.id === app.rentalUnitId);
    if (!unit) throw new RentalValidationError("Rental unit not found.", 404);

    if (!actor.isAdmin && unit.landlordEmail.toLowerCase() !== actor.email.toLowerCase()) {
      throw new RentalAuthorizationError("Only the landlord or admin may decide on this application.");
    }

    try {
      assertLawfulTenancyAction({ actionType: "SCREENING", textContent: notes });
    } catch (err) {
      throw new RentalValidationError((err as Error).message, 400, "DISCRIMINATORY_SCREENING_PROHIBITED");
    }

    const nowIso = new Date().toISOString();
    app.status = decision;
    app.landlordDecisionNotes = notes || `Decision recorded: ${decision}`;
    app.updatedAt = nowIso;

    let createdTenancy: TenancyAgreementRecord | null = null;
    if (decision === "APPROVED") {
      const start = app.intendedMoveInDate || nowIso.slice(0, 10);
      const endDateObj = new Date(start);
      endDateObj.setMonth(endDateObj.getMonth() + app.leaseDurationMonths);
      const end = endDateObj.toISOString().slice(0, 10);

      const tenId = s.nextIds.tenancy++;
      createdTenancy = {
        id: tenId,
        tenancyCode: `TEN-${new Date().getFullYear()}-${String(tenId).padStart(3, "0")}`,
        rentalUnitId: unit.id,
        unitTitle: unit.title,
        applicationId: app.id,
        landlordUserId: unit.landlordUserId,
        landlordEmail: unit.landlordEmail,
        landlordName: unit.landlordName,
        primaryTenantUserId: app.applicantUserId,
        primaryTenantEmail: app.applicantEmail,
        primaryTenantName: app.applicantName,
        startDate: start,
        endDate: end,
        monthlyRentLkr: unit.monthlyRentLkr,
        securityDepositLkr: unit.securityDepositLkr,
        billingDayOfMonth: 1,
        gracePeriodDays: s.adminConfig.defaultGracePeriodDays,
        managementFeePct: s.adminConfig.defaultManagementFeePct,
        status: "ACTIVE",
        agreementDocumentUrl: `/uploads/tenancy-${tenId}-draft.pdf`,
        signedAt: nowIso,
        closedAt: null,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      s.tenancies.push(createdTenancy);
      unit.occupancyStatus = "OCCUPIED";
      unit.activeTenancyId = createdTenancy.id;

      s.participants.push(
        {
          id: s.nextIds.participant++,
          tenancyId: createdTenancy.id,
          email: unit.landlordEmail,
          name: unit.landlordName,
          participantRole: "LANDLORD",
          addedAt: nowIso,
        },
        {
          id: s.nextIds.participant++,
          tenancyId: createdTenancy.id,
          email: app.applicantEmail,
          name: app.applicantName,
          participantRole: "PRIMARY_TENANT",
          addedAt: nowIso,
        }
      );

      s.schedules.push({
        id: s.nextIds.schedule++,
        tenancyId: createdTenancy.id,
        frequency: s.adminConfig.defaultPaymentCycle,
        nextBillingDate: start,
        billingDayOfMonth: 1,
        baseRentLkr: unit.monthlyRentLkr,
        maintenanceLevyLkr: 0,
        isActive: true,
      });

      s.deposits.push({
        id: s.nextIds.deposit++,
        depositCode: `DEP-${new Date().getFullYear()}-${String(s.nextIds.deposit).padStart(3, "0")}`,
        tenancyId: createdTenancy.id,
        tenantEmail: app.applicantEmail,
        landlordEmail: unit.landlordEmail,
        heldAmountLkr: unit.securityDepositLkr,
        totalDeductionsLkr: 0,
        refundableBalanceLkr: unit.securityDepositLkr,
        status: "HELD_IN_CUSTODY",
        settledAt: null,
        createdAt: nowIso,
      });

      s.statusHistory.push({
        id: s.nextIds.history++,
        tenancyId: createdTenancy.id,
        fromStatus: "DRAFT",
        toStatus: "ACTIVE",
        reason: `Application ${app.applicationCode} approved and tenancy initialized.`,
        actorEmail: actor.email,
        changedAt: nowIso,
      });
    }

    return { application: app, tenancy: createdTenancy };
  },

  listTenanciesForActor(actor: RentalActorContext, roleView?: "landlord" | "tenant" | "all"): TenancyAgreementRecord[] {
    const s = getRentalState();
    const emailLower = actor.email.toLowerCase();
    return s.tenancies.filter((t) => {
      if (roleView === "landlord") {
        return actor.isAdmin || t.landlordEmail.toLowerCase() === emailLower;
      }
      if (roleView === "tenant") {
        return actor.isAdmin || t.primaryTenantEmail.toLowerCase() === emailLower;
      }
      if (actor.isAdmin) return true;
      return (
        t.landlordEmail.toLowerCase() === emailLower ||
        t.primaryTenantEmail.toLowerCase() === emailLower ||
        s.participants.some((p) => p.tenancyId === t.id && p.email.toLowerCase() === emailLower)
      );
    });
  },

  getTenancyWorkspace(tenancyId: number, actor: RentalActorContext) {
    const s = getRentalState();
    const tenancy = s.tenancies.find((t) => t.id === tenancyId);
    if (!tenancy) return null;

    const emailLower = actor.email.toLowerCase();
    const isParty =
      actor.isAdmin ||
      tenancy.landlordEmail.toLowerCase() === emailLower ||
      tenancy.primaryTenantEmail.toLowerCase() === emailLower ||
      s.participants.some((p) => p.tenancyId === tenancy.id && p.email.toLowerCase() === emailLower);

    if (!isParty) {
      throw new RentalAuthorizationError("Unauthorized to view this tenancy record.");
    }

    const invoices = s.invoices.filter((i) => i.tenancyId === tenancy.id);
    const totalOutstandingLkr = invoices.reduce((sum, inv) => sum + inv.outstandingBalanceLkr, 0);

    return {
      tenancy,
      participants: s.participants.filter((p) => p.tenancyId === tenancy.id),
      schedules: s.schedules.filter((sc) => sc.tenancyId === tenancy.id),
      invoices,
      totalOutstandingLkr,
      payments: s.payments.filter((p) => p.tenancyId === tenancy.id),
      receipts: s.receipts.filter((r) => r.tenancyId === tenancy.id),
      deposit: s.deposits.find((d) => d.tenancyId === tenancy.id) || null,
      depositAdjustments: s.depositAdjustments.filter((da) => da.tenancyId === tenancy.id),
      rentReviews: s.rentReviews.filter((rr) => rr.tenancyId === tenancy.id),
      renewals: s.renewals.filter((rn) => rn.tenancyId === tenancy.id),
      notices: s.notices.filter((n) => n.tenancyId === tenancy.id),
      moveInInspections: s.moveInInspections.filter((mi) => mi.tenancyId === tenancy.id),
      moveOutInspections: s.moveOutInspections.filter((mo) => mo.tenancyId === tenancy.id),
      statusHistory: s.statusHistory.filter((h) => h.tenancyId === tenancy.id),
      fairLawfulNotice: TENANCY_FAIR_LAWFUL_NOTICE,
    };
  },

  /**
   * IDEMPOTENT RECURRING INVOICE GENERATION JOB:
   * Uses deterministic key `${tenancyId}:${billingPeriod}` so repeated runs never duplicate invoices.
   */
  runRecurringInvoiceJob(input: { billingPeriod: string; tenancyId?: number }): {
    billingPeriod: string;
    createdCount: number;
    skippedExistingCount: number;
    createdInvoices: RentalInvoiceRecord[];
  } {
    const s = getRentalState();
    const period = (input.billingPeriod || new Date().toISOString().slice(0, 7)).trim();
    if (!/^\d{4}-\d{2}$/.test(period)) {
      throw new RentalValidationError("billingPeriod must be formatted as YYYY-MM.");
    }

    const activeTenancies = s.tenancies.filter(
      (t) =>
        (t.status === "ACTIVE" || t.status === "NOTICE_PERIOD") &&
        (!input.tenancyId || t.id === input.tenancyId)
    );

    const createdInvoices: RentalInvoiceRecord[] = [];
    let skippedExistingCount = 0;
    const nowIso = new Date().toISOString();

    for (const ten of activeTenancies) {
      const idempotencyKey = `${ten.id}:${period}`;
      const exists = s.invoices.some((inv) => inv.idempotencyKey === idempotencyKey);
      if (exists) {
        skippedExistingCount += 1;
        continue;
      }

      const schedule = s.schedules.find((sc) => sc.tenancyId === ten.id && sc.isActive);
      const levy = schedule?.maintenanceLevyLkr ?? 0;
      const rent = schedule?.baseRentLkr ?? ten.monthlyRentLkr;
      const totalDue = rent + levy;
      const dueDay = String(Math.min(28, Math.max(1, ten.billingDayOfMonth + ten.gracePeriodDays))).padStart(2, "0");

      const invId = s.nextIds.invoice++;
      const inv: RentalInvoiceRecord = {
        id: invId,
        invoiceCode: `RINV-${period}-${String(invId).padStart(3, "0")}`,
        tenancyId: ten.id,
        billingPeriod: period,
        idempotencyKey,
        dueDate: `${period}-${dueDay}`,
        rentAmountLkr: rent,
        utilityOrMaintenanceLkr: levy,
        totalDueLkr: totalDue,
        amountPaidLkr: 0,
        outstandingBalanceLkr: totalDue,
        status: "PENDING",
        reminderSentAt: null,
        reminderCount: 0,
        issuedAt: nowIso,
      };
      s.invoices.push(inv);
      createdInvoices.push(inv);
    }

    return {
      billingPeriod: period,
      createdCount: createdInvoices.length,
      skippedExistingCount,
      createdInvoices,
    };
  },

  sendRentalReminder(invoiceId: number, actor: RentalActorContext): RentalInvoiceRecord {
    const s = getRentalState();
    const inv = s.invoices.find((i) => i.id === invoiceId);
    if (!inv) throw new RentalValidationError("Rental invoice not found.", 404);
    const nowIso = new Date().toISOString();
    inv.reminderSentAt = nowIso;
    inv.reminderCount += 1;

    s.notices.push({
      id: s.nextIds.notice++,
      tenancyId: inv.tenancyId,
      noticeType: "MONTHLY_RENT_REMINDER",
      title: `Rent Payment Reminder (${inv.billingPeriod})`,
      message: `Friendly reminder: Invoice ${inv.invoiceCode} for LKR ${inv.outstandingBalanceLkr.toLocaleString()} is due on ${inv.dueDate}.`,
      priority: "MEDIUM",
      status: "OPEN",
      issuedByEmail: actor.email,
      issuedAt: nowIso,
    });
    return inv;
  },

  recordPaymentAndReceipt(
    invoiceId: number,
    input: {
      amountLkr: number;
      paymentMethod: RentalPaymentRecord["paymentMethod"];
      referenceNumber: string;
    },
    actor: RentalActorContext
  ): { invoice: RentalInvoiceRecord; payment: RentalPaymentRecord; receipt: RentalReceiptRecord } {
    const s = getRentalState();
    const inv = s.invoices.find((i) => i.id === invoiceId);
    if (!inv) throw new RentalValidationError("Rental invoice not found.", 404);
    const ten = s.tenancies.find((t) => t.id === inv.tenancyId);
    if (!ten) throw new RentalValidationError("Tenancy record not found.", 404);

    const amount = Number(input.amountLkr);
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new RentalValidationError("Payment amount must be greater than zero.");
    }

    const nowIso = new Date().toISOString();
    const payId = s.nextIds.payment++;
    const payment: RentalPaymentRecord = {
      id: payId,
      paymentCode: `RPAY-${new Date().getFullYear()}-${String(payId).padStart(3, "0")}`,
      invoiceId: inv.id,
      tenancyId: ten.id,
      payerEmail: actor.email,
      amountLkr: amount,
      paymentMethod: input.paymentMethod || "BANK_TRANSFER",
      referenceNumber: input.referenceNumber || `REF-${Date.now()}`,
      paidAt: nowIso,
      recordedByEmail: actor.email,
    };
    s.payments.push(payment);

    inv.amountPaidLkr += amount;
    inv.outstandingBalanceLkr = Math.max(0, inv.totalDueLkr - inv.amountPaidLkr);
    inv.status = inv.outstandingBalanceLkr === 0 ? "PAID" : "PARTIAL";

    const rcptId = s.nextIds.receipt++;
    const receipt: RentalReceiptRecord = {
      id: rcptId,
      receiptCode: `RCPT-${new Date().getFullYear()}-${String(rcptId).padStart(3, "0")}`,
      paymentId: payment.id,
      invoiceId: inv.id,
      tenancyId: ten.id,
      tenantEmail: ten.primaryTenantEmail,
      landlordEmail: ten.landlordEmail,
      amountLkr: amount,
      billingPeriod: inv.billingPeriod,
      issuedAt: nowIso,
    };
    s.receipts.push(receipt);

    return { invoice: inv, payment, receipt };
  },

  createNoticeOrMaintenanceRequest(
    tenancyId: number,
    input: {
      noticeType: TenancyNoticeRecord["noticeType"];
      title: string;
      message: string;
      priority?: TenancyNoticeRecord["priority"];
      isAutomatedEviction?: boolean;
      isAutomatedPenalty?: boolean;
    },
    actor: RentalActorContext
  ): TenancyNoticeRecord {
    try {
      if (input.isAutomatedEviction) {
        assertLawfulTenancyAction({
          actionType: "EVICTION",
          textContent: `${input.title} ${input.message}`,
          isAutomatedExecution: true,
        });
      }
      if (input.isAutomatedPenalty) {
        assertLawfulTenancyAction({
          actionType: "PENALTY",
          textContent: `${input.title} ${input.message}`,
          isAutomatedExecution: true,
        });
      }
      assertLawfulTenancyAction({
        actionType: "NOTICE",
        textContent: `${input.title} ${input.message}`,
      });
    } catch (err) {
      throw new RentalValidationError((err as Error).message, 400, "UNLAWFUL_TENANCY_ACTION_PROHIBITED");
    }

    const s = getRentalState();
    const ten = s.tenancies.find((t) => t.id === tenancyId);
    if (!ten) throw new RentalValidationError("Tenancy not found.", 404);

    const notice: TenancyNoticeRecord = {
      id: s.nextIds.notice++,
      tenancyId,
      noticeType: input.noticeType || "MAINTENANCE_REQUEST",
      title: input.title,
      message: input.message,
      priority: input.priority || "MEDIUM",
      status: "OPEN",
      issuedByEmail: actor.email,
      issuedAt: new Date().toISOString(),
    };
    s.notices.push(notice);
    return notice;
  },

  recordMoveInspection(
    tenancyId: number,
    inspectionType: "MOVE_IN" | "MOVE_OUT",
    input: {
      inspectedDate?: string;
      overallCondition: MoveInspectionRecord["overallCondition"];
      meterReadings?: { electricity?: string; water?: string };
      checklist: Array<{ roomOrItem: string; condition: string; estimatedRepairLkr?: number }>;
      notes?: string;
    },
    actor: RentalActorContext
  ): MoveInspectionRecord {
    const s = getRentalState();
    const ten = s.tenancies.find((t) => t.id === tenancyId);
    if (!ten) throw new RentalValidationError("Tenancy not found.", 404);

    const nowIso = new Date().toISOString();
    const isLandlord = actor.email.toLowerCase() === ten.landlordEmail.toLowerCase() || actor.isAdmin;
    const isTenant = actor.email.toLowerCase() === ten.primaryTenantEmail.toLowerCase();

    const rec: MoveInspectionRecord = {
      id: inspectionType === "MOVE_IN" ? s.nextIds.moveIn++ : s.nextIds.moveOut++,
      tenancyId,
      inspectionType,
      inspectedDate: input.inspectedDate || nowIso.slice(0, 10),
      inspectorName: actor.name,
      overallCondition: input.overallCondition || "GOOD",
      meterReadings: input.meterReadings || {},
      checklist: input.checklist || [],
      signedByLandlord: isLandlord,
      signedByTenant: isTenant,
      notes: input.notes || "",
      createdAt: nowIso,
    };

    if (inspectionType === "MOVE_IN") {
      s.moveInInspections.push(rec);
    } else {
      s.moveOutInspections.push(rec);
      ten.status = "MOVE_OUT_PENDING";
      ten.updatedAt = nowIso;
    }
    return rec;
  },

  addDepositAdjustment(
    tenancyId: number,
    input: {
      moveOutInspectionId?: number | null;
      category: DepositAdjustmentRecord["category"];
      description: string;
      amountLkr: number;
    },
    actor: RentalActorContext
  ): { deposit: RentalDepositRecord; adjustment: DepositAdjustmentRecord } {
    const s = getRentalState();
    const dep = s.deposits.find((d) => d.tenancyId === tenancyId);
    if (!dep) throw new RentalValidationError("Security deposit record not found.", 404);

    const amount = Math.max(0, Number(input.amountLkr));
    if (amount > dep.refundableBalanceLkr) {
      throw new RentalValidationError("Deduction cannot exceed remaining refundable security deposit balance.");
    }

    const adj: DepositAdjustmentRecord = {
      id: s.nextIds.adjustment++,
      depositId: dep.id,
      tenancyId,
      moveOutInspectionId: input.moveOutInspectionId ?? null,
      category: input.category || "CLEANING",
      description: input.description,
      amountLkr: amount,
      tenantDisputed: false,
      approvedByLandlordEmail: actor.email,
      createdAt: new Date().toISOString(),
    };
    s.depositAdjustments.push(adj);

    dep.totalDeductionsLkr += amount;
    dep.refundableBalanceLkr = Math.max(0, dep.heldAmountLkr - dep.totalDeductionsLkr);
    dep.status = "ADJUSTMENTS_PROPOSED";

    return { deposit: dep, adjustment: adj };
  },

  settleDepositAndCloseTenancy(tenancyId: number, actor: RentalActorContext): { deposit: RentalDepositRecord; tenancy: TenancyAgreementRecord } {
    const s = getRentalState();
    const ten = s.tenancies.find((t) => t.id === tenancyId);
    if (!ten) throw new RentalValidationError("Tenancy not found.", 404);
    const dep = s.deposits.find((d) => d.tenancyId === tenancyId);
    if (!dep) throw new RentalValidationError("Security deposit record not found.", 404);

    const outstanding = s.invoices
      .filter((i) => i.tenancyId === tenancyId)
      .reduce((sum, i) => sum + i.outstandingBalanceLkr, 0);
    if (outstanding > 0) {
      throw new RentalValidationError(
        `OUTSTANDING_INVOICES: Clear LKR ${outstanding.toLocaleString()} in pending invoices before closing tenancy.`
      );
    }

    const nowIso = new Date().toISOString();
    dep.status = "SETTLED_REFUNDED";
    dep.settledAt = nowIso;

    const prevStatus: TenancyStatus = ten.status;
    ten.status = "SETTLED_CLOSED";
    ten.closedAt = nowIso;
    ten.updatedAt = nowIso;

    const unit = s.units.find((u) => u.id === ten.rentalUnitId);
    if (unit) {
      unit.occupancyStatus = "VACANT";
      unit.activeTenancyId = null;
    }

    s.statusHistory.push({
      id: s.nextIds.history++,
      tenancyId: ten.id,
      fromStatus: prevStatus,
      toStatus: "SETTLED_CLOSED",
      reason: `Deposit settled (Refund: LKR ${dep.refundableBalanceLkr.toLocaleString()}) and tenancy closed.`,
      actorEmail: actor.email,
      changedAt: nowIso,
    });

    return { deposit: dep, tenancy: ten };
  },

  proposeRentReview(
    tenancyId: number,
    input: { proposedRentLkr: number; effectiveDate: string; rationale: string }
  ): RentReviewRecord {
    const s = getRentalState();
    const ten = s.tenancies.find((t) => t.id === tenancyId);
    if (!ten) throw new RentalValidationError("Tenancy not found.", 404);
    const rr: RentReviewRecord = {
      id: s.nextIds.review++,
      tenancyId,
      previousRentLkr: ten.monthlyRentLkr,
      proposedRentLkr: Number(input.proposedRentLkr),
      effectiveDate: input.effectiveDate,
      rationale: input.rationale,
      status: "PROPOSED",
      decidedByEmail: "",
      createdAt: new Date().toISOString(),
    };
    s.rentReviews.push(rr);
    return rr;
  },

  respondToRentReview(reviewId: number, decision: "ACCEPTED_BY_TENANT" | "DECLINED", actor: RentalActorContext): RentReviewRecord {
    const s = getRentalState();
    const rr = s.rentReviews.find((r) => r.id === reviewId);
    if (!rr) throw new RentalValidationError("Rent review record not found.", 404);
    rr.status = decision;
    rr.decidedByEmail = actor.email;
    if (decision === "ACCEPTED_BY_TENANT") {
      const ten = s.tenancies.find((t) => t.id === rr.tenancyId);
      if (ten) {
        ten.monthlyRentLkr = rr.proposedRentLkr;
        ten.updatedAt = new Date().toISOString();
      }
      const sched = s.schedules.find((sc) => sc.tenancyId === rr.tenancyId);
      if (sched) sched.baseRentLkr = rr.proposedRentLkr;
    }
    return rr;
  },

  createRenewal(tenancyId: number, input: { newEndDate: string; newMonthlyRentLkr: number }): TenancyRenewalRecord {
    const s = getRentalState();
    const ten = s.tenancies.find((t) => t.id === tenancyId);
    if (!ten) throw new RentalValidationError("Tenancy not found.", 404);
    const ren: TenancyRenewalRecord = {
      id: s.nextIds.renewal++,
      tenancyId,
      newEndDate: input.newEndDate,
      newMonthlyRentLkr: Number(input.newMonthlyRentLkr),
      status: "OFFERED",
      createdAt: new Date().toISOString(),
    };
    s.renewals.push(ren);
    return ren;
  },
};
