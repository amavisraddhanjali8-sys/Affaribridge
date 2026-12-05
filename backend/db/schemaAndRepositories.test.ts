import test from "node:test";
import assert from "node:assert/strict";
import { getTableConfig } from "drizzle-orm/pg-core";
import * as schema from "./schema.ts";
import {
  applyHeroThemeToAllCategories,
  createContactInquiryRecord,
  createNotificationRecord,
  createOrderRecord,
  createRfqRecord,
  createUserAccount,
  createUserSession,
  getAdminSecretConfig,
  getAppointmentScheduleConfig,
  getUserSessionByTokenHash,
  listCategories,
  listContactInquiries,
  listNotifications,
  listOrders,
  listRfqRecords,
  revokeAllUserSessionsForUser,
  revokeUserSessionByTokenHash,
  toggleBlockedSiteVisitKey,
  touchUserSession,
  updateContactInquiryStatus,
  updateRfqRecord,
  updateUserAccount,
  upsertAdminSecretConfig,
} from "./repositories.ts";
import { findUserByVerificationTokenHash } from "./users.ts";
import { encryptSecret, decryptSecret, sha256Hex } from "../utils/securityHelpers.ts";

test("PostgreSQL Drizzle schema defines all expected tables, columns, indexes, and check constraints", () => {
  const expectedTableConfigs = [
    { table: schema.users, name: "users" },
    { table: schema.userSessions, name: "user_sessions" },
    { table: schema.adminSecretConfigs, name: "admin_secret_configs" },
    { table: schema.securityChallenges, name: "security_challenges" },
    { table: schema.auditLogs, name: "audit_logs" },
    { table: schema.mediaAssets, name: "media_assets" },
    { table: schema.categories, name: "categories" },
    { table: schema.products, name: "products" },
    { table: schema.productCategories, name: "product_categories" },
    { table: schema.productImages, name: "product_images" },
    { table: schema.appointmentSlots, name: "appointment_slots" },
    { table: schema.appointmentDates, name: "appointment_dates" },
    { table: schema.appointmentSlotBlocks, name: "appointment_slot_blocks" },
    { table: schema.appointmentMonthlyTemplates, name: "appointment_monthly_templates" },
    { table: schema.appointments, name: "appointments" },
    { table: schema.blogPosts, name: "blog_posts" },
    { table: schema.projects, name: "projects" },
    { table: schema.projectImages, name: "project_images" },
    { table: schema.orders, name: "orders" },
    { table: schema.orderItems, name: "order_items" },
    { table: schema.rfqRequests, name: "rfq_requests" },
    { table: schema.rfqAttachments, name: "rfq_attachments" },
    { table: schema.customerFeedbacks, name: "customer_feedbacks" },
    { table: schema.relatedPortals, name: "related_portals" },
    { table: schema.notifications, name: "notifications" },
    { table: schema.cmsDocuments, name: "cms_documents" },
    { table: schema.contactInquiries, name: "contact_inquiries" },
    { table: schema.chatbotFaqs, name: "chatbot_faqs" },
    { table: schema.chatbotKnowledgeRevisions, name: "chatbot_knowledge_revisions" },
    { table: schema.chatbotDocuments, name: "chatbot_documents" },
    { table: schema.chatbotWorkflows, name: "chatbot_workflows" },
    { table: schema.chatbotSessions, name: "chatbot_sessions" },
    { table: schema.chatbotMessages, name: "chatbot_messages" },
    { table: schema.chatbotSessionNotes, name: "chatbot_session_notes" },
    { table: schema.chatbotUnansweredQuestions, name: "chatbot_unanswered_questions" },
    { table: schema.chatbotLeads, name: "chatbot_leads" },
    { table: schema.chatbotAiCache, name: "chatbot_ai_cache" },
    { table: schema.chatbotAiUsage, name: "chatbot_ai_usage" },
    { table: schema.chatbotConfigHistory, name: "chatbot_config_history" },
    { table: schema.agentCalendars, name: "agent_calendars" },
    { table: schema.appointmentTypes, name: "appointment_types" },
    { table: schema.propertyAvailability, name: "property_availability" },
    { table: schema.availabilitySlots, name: "availability_slots" },
    { table: schema.appointmentParticipants, name: "appointment_participants" },
    { table: schema.appointmentStatusHistory, name: "appointment_status_history" },
    { table: schema.appointmentReminders, name: "appointment_reminders" },
    { table: schema.viewingFeedback, name: "viewing_feedback" },
    { table: schema.inspectionRequests, name: "inspection_requests" },
    { table: schema.inspectionReports, name: "inspection_reports" },
    { table: schema.offers, name: "offers" },
    { table: schema.offerVersions, name: "offer_versions" },
    { table: schema.counteroffers, name: "counteroffers" },
    { table: schema.negotiations, name: "negotiations" },
    { table: schema.negotiationMessages, name: "negotiation_messages" },
    { table: schema.transactions, name: "transactions" },
    { table: schema.transactionParticipants, name: "transaction_participants" },
    { table: schema.transactionStages, name: "transaction_stages" },
    { table: schema.transactionTasks, name: "transaction_tasks" },
    { table: schema.transactionDocuments, name: "transaction_documents" },
    { table: schema.transactionConditions, name: "transaction_conditions" },
    { table: schema.reservationRequests, name: "reservation_requests" },
    { table: schema.reservationPayments, name: "reservation_payments" },
    { table: schema.transactionApprovals, name: "transaction_approvals" },
    { table: schema.handoverRecords, name: "handover_records" },
    { table: schema.transactionStatusHistory, name: "transaction_status_history" },
    { table: schema.legalProviders, name: "legal_providers" },
    { table: schema.professionalCredentials, name: "professional_credentials" },
    { table: schema.legalServices, name: "legal_services" },
    { table: schema.legalServicePrices, name: "legal_service_prices" },
    { table: schema.legalCases, name: "legal_cases" },
    { table: schema.legalCaseAssignments, name: "legal_case_assignments" },
    { table: schema.legalCaseParticipants, name: "legal_case_participants" },
    { table: schema.legalCaseDocuments, name: "legal_case_documents" },
    { table: schema.legalChecklists, name: "legal_checklists" },
    { table: schema.legalReviews, name: "legal_reviews" },
    { table: schema.legalOpinions, name: "legal_opinions" },
    { table: schema.legalAppointments, name: "legal_appointments" },
    { table: schema.legalCaseStatusHistory, name: "legal_case_status_history" },
    { table: schema.legalInvoices, name: "legal_invoices" },
    { table: schema.valuationRequests, name: "valuation_requests" },
    { table: schema.valuationMethods, name: "valuation_methods" },
    { table: schema.valuationReports, name: "valuation_reports" },
    { table: schema.comparableProperties, name: "comparable_properties" },
    { table: schema.marketObservations, name: "market_observations" },
    { table: schema.marketPriceIndices, name: "market_price_indices" },
    { table: schema.rentalMarketObservations, name: "rental_market_observations" },
    { table: schema.investmentScenarios, name: "investment_scenarios" },
    { table: schema.investmentCalculations, name: "investment_calculations" },
    { table: schema.valuationAdjustments, name: "valuation_adjustments" },
    { table: schema.marketDataSources, name: "market_data_sources" },
    { table: schema.financialPartners, name: "financial_partners" },
    { table: schema.loanProducts, name: "loan_products" },
    { table: schema.loanInterestRates, name: "loan_interest_rates" },
    { table: schema.loanEligibilityRules, name: "loan_eligibility_rules" },
    { table: schema.financingRequests, name: "financing_requests" },
    { table: schema.financingDocuments, name: "financing_documents" },
    { table: schema.financingReferrals, name: "financing_referrals" },
    { table: schema.financingStatusHistory, name: "financing_status_history" },
    { table: schema.affordabilityCalculations, name: "affordability_calculations" },
    { table: schema.financingConsents, name: "financing_consents" },
    { table: schema.rentalUnits, name: "rental_units" },
    { table: schema.rentalApplications, name: "rental_applications" },
    { table: schema.tenantProfiles, name: "tenant_profiles" },
    { table: schema.tenantScreeningConsents, name: "tenant_screening_consents" },
    { table: schema.tenancyAgreements, name: "tenancy_agreements" },
    { table: schema.tenancyParticipants, name: "tenancy_participants" },
    { table: schema.rentalSchedules, name: "rental_schedules" },
    { table: schema.rentalInvoices, name: "rental_invoices" },
    { table: schema.rentalPayments, name: "rental_payments" },
    { table: schema.rentalDeposits, name: "rental_deposits" },
    { table: schema.depositAdjustments, name: "deposit_adjustments" },
    { table: schema.rentalReceipts, name: "rental_receipts" },
    { table: schema.rentReviews, name: "rent_reviews" },
    { table: schema.tenancyRenewals, name: "tenancy_renewals" },
    { table: schema.tenancyNotices, name: "tenancy_notices" },
    { table: schema.moveInInspections, name: "move_in_inspections" },
    { table: schema.moveOutInspections, name: "move_out_inspections" },
    { table: schema.tenancyStatusHistory, name: "tenancy_status_history" },
    { table: schema.partnerCategories, name: "partner_categories" },
    { table: schema.partners, name: "partners" },
    { table: schema.partnerCredentials, name: "partner_credentials" },
    { table: schema.partnerServiceAreas, name: "partner_service_areas" },
    { table: schema.partnerServices, name: "partner_services" },
    { table: schema.servicePackages, name: "service_packages" },
    { table: schema.serviceRequests, name: "service_requests" },
    { table: schema.serviceRequestItems, name: "service_request_items" },
    { table: schema.serviceQuotations, name: "service_quotations" },
    { table: schema.quotationVersions, name: "quotation_versions" },
    { table: schema.serviceOrders, name: "service_orders" },
    { table: schema.serviceAssignments, name: "service_assignments" },
    { table: schema.serviceMilestones, name: "service_milestones" },
    { table: schema.serviceDeliverables, name: "service_deliverables" },
    { table: schema.partnerReviews, name: "partner_reviews" },
    { table: schema.partnerCommissions, name: "partner_commissions" },
    { table: schema.partnerSettlements, name: "partner_settlements" },
    { table: schema.maintenanceCategories, name: "maintenance_categories" },
    { table: schema.maintenancePriorities, name: "maintenance_priorities" },
    { table: schema.maintenanceRequests, name: "maintenance_requests" },
    { table: schema.maintenanceAssignments, name: "maintenance_assignments" },
    { table: schema.maintenanceQuotes, name: "maintenance_quotes" },
    { table: schema.maintenanceAssets, name: "maintenance_assets" },
    { table: schema.maintenanceSchedules, name: "maintenance_schedules" },
    { table: schema.assetServiceHistory, name: "asset_service_history" },
    { table: schema.renovationProjects, name: "renovation_projects" },
    { table: schema.renovationMilestones, name: "renovation_milestones" },
    { table: schema.renovationExpenses, name: "renovation_expenses" },
    { table: schema.propertyWarranties, name: "property_warranties" },
    { table: schema.warrantyClaims, name: "warranty_claims" },
    { table: schema.afterSalesCases, name: "after_sales_cases" },
  ];

  for (const item of expectedTableConfigs) {
    const cfg = getTableConfig(item.table);
    assert.equal(cfg.name, item.name);
    assert.ok(cfg.columns.length > 0, `${item.name} should have columns`);
  }

  const apptCfg = getTableConfig(schema.appointments);
  assert.ok(
    apptCfg.indexes.some((i) => i.config.name === "uniq_appt_property_slot_active"),
    "appointments should enforce DB-level property slot concurrency lock"
  );
  assert.ok(
    apptCfg.indexes.some((i) => i.config.name === "uniq_appt_agent_slot_active"),
    "appointments should enforce DB-level agent slot concurrency lock"
  );

  const offerVersionsCfg = getTableConfig(schema.offerVersions);
  assert.ok(
    offerVersionsCfg.indexes.some((i) => i.config.name === "uniq_offer_version_num"),
    "offer_versions should enforce unique immutable version numbering per offer"
  );

  const reservationCfg = getTableConfig(schema.reservationRequests);
  assert.ok(
    reservationCfg.indexes.some((i) => i.config.name === "uniq_active_property_reservation"),
    "reservation_requests should prevent concurrent active reservations on the same property"
  );

  const rentalInvoicesCfg = getTableConfig(schema.rentalInvoices);
  assert.ok(
    rentalInvoicesCfg.indexes.some((i) => i.config.name === "uniq_rental_invoice_idempotency"),
    "rental_invoices should enforce unique idempotency key per billing period"
  );

  const quotationVersionsCfg = getTableConfig(schema.quotationVersions);
  assert.ok(
    quotationVersionsCfg.indexes.some((i) => i.config.name === "uniq_quotation_version_num"),
    "quotation_versions should enforce unique immutable version numbers per quotation"
  );

  const partnerReviewsCfg = getTableConfig(schema.partnerReviews);
  assert.ok(
    partnerReviewsCfg.indexes.some((i) => i.config.name === "uniq_partner_review_order"),
    "partner_reviews should enforce one verified review per service order"
  );

  const usersCfg = getTableConfig(schema.users);
  const userColNames = new Set(usersCfg.columns.map((c) => c.name));
  for (const col of [
    "auth_provider",
    "last_password_changed_at",
    "suspended_at",
    "suspension_reason",
    "notes",
  ]) {
    assert.ok(userColNames.has(col), `users table missing column ${col}`);
  }
  assert.ok(
    usersCfg.checks.some((c) => c.name === "chk_users_role"),
    "users should have chk_users_role check constraint"
  );
  assert.ok(
    usersCfg.checks.some((c) => c.name === "chk_users_account_status"),
    "users should have chk_users_account_status check constraint"
  );
  assert.ok(
    usersCfg.indexes.some((i) => i.config.name === "idx_users_email_verify_token"),
    "users should have idx_users_email_verify_token"
  );

  const productsCfg = getTableConfig(schema.products);
  const prodColNames = new Set(productsCfg.columns.map((c) => c.name));
  for (const col of [
    "sku",
    "is_featured",
    "is_active",
    "stock_status",
    "lead_time_days",
    "warranty_summary",
    "sort_order",
  ]) {
    assert.ok(prodColNames.has(col), `products table missing column ${col}`);
  }

  const inquiriesCfg = getTableConfig(schema.contactInquiries);
  assert.ok(
    inquiriesCfg.checks.some((c) => c.name === "chk_contact_inquiries_status"),
    "contact_inquiries should enforce valid status values"
  );
  assert.ok(inquiriesCfg.foreignKeys.length >= 2, "contact_inquiries should link customer & admin");

  const orderItemsCfg = getTableConfig(schema.orderItems);
  assert.ok(
    orderItemsCfg.checks.some((c) => c.name === "chk_order_items_qty"),
    "order_items should enforce positive quantities"
  );
});

test("User governance, verification token index lookup, and user_sessions lifecycle work cleanly", async () => {
  const token = `verify-tok-${Date.now()}`;
  const tokenHash = sha256Hex(token);
  const created = await createUserAccount({
    name: "Test Client Governance",
    email: `gov-${Date.now()}@example.com`,
    role: "customer",
    authProvider: "local",
    notes: "VIP facade client",
    emailVerificationTokenHash: tokenHash,
    emailVerificationExpiresAt: new Date(Date.now() + 3600_000),
  });

  assert.equal(created.authProvider, "local");
  assert.equal(created.notes, "VIP facade client");

  const byToken = await findUserByVerificationTokenHash(tokenHash);
  assert.ok(byToken);
  assert.equal(byToken?.id, created.id);

  const s1 = await createUserSession({
    sessionKey: `sess-1-${Date.now()}`,
    userId: created.id,
    tokenHash: sha256Hex(`rt-1-${Date.now()}`),
    mfaVerified: true,
    ipAddress: "127.0.0.1",
    userAgent: "node-test",
    expiresAt: new Date(Date.now() + 86_400_000),
  });
  const s2 = await createUserSession({
    sessionKey: `sess-2-${Date.now()}`,
    userId: created.id,
    tokenHash: sha256Hex(`rt-2-${Date.now()}`),
    mfaVerified: false,
    ipAddress: "127.0.0.1",
    userAgent: "node-test",
    expiresAt: new Date(Date.now() + 86_400_000),
  });

  const fetchedS1 = await getUserSessionByTokenHash(s1.tokenHash);
  assert.equal(fetchedS1?.sessionKey, s1.sessionKey);
  assert.equal(fetchedS1?.revokedAt, null);

  const touched = await touchUserSession(s1.sessionKey);
  assert.ok(touched?.lastUsedAt);

  const revokedSingle = await revokeUserSessionByTokenHash(s1.tokenHash);
  assert.equal(revokedSingle, true);
  assert.ok((await getUserSessionByTokenHash(s1.tokenHash))?.revokedAt);

  const suspended = await updateUserAccount(created.id, {
    accountStatus: "SUSPENDED",
    suspensionReason: "Payment hold",
  });
  assert.equal(suspended?.accountStatus, "SUSPENDED");
  assert.equal(suspended?.isActive, false);
  assert.equal(suspended?.suspensionReason, "Payment hold");
  assert.ok(suspended?.suspendedAt);

  const revokedCount = await revokeAllUserSessionsForUser(created.id);
  assert.ok(revokedCount >= 1);
  assert.ok((await getUserSessionByTokenHash(s2.tokenHash))?.revokedAt);
});

test("admin_secret_configs repository stores and rotates encrypted admin secret keys", async () => {
  const secret1 = "X9PQ-7M21@";
  const saved = await upsertAdminSecretConfig({
    encryptedKey: encryptSecret(secret1),
    keyHash: sha256Hex(secret1),
    rotationCount: 3,
    updatedByEmail: "security@innovista.lk",
  });
  assert.equal(saved.rotationCount, 3);
  assert.equal(decryptSecret(saved.encryptedKey), secret1);

  const loaded = await getAdminSecretConfig();
  assert.ok(loaded);
  assert.equal(loaded?.updatedByEmail, "security@innovista.lk");
  assert.equal(decryptSecret(loaded?.encryptedKey || ""), secret1);
});

test("appointment_slot_blocks toggleBlockedSiteVisitKey syncs with getAppointmentScheduleConfig", async () => {
  const date = "2026-12-28";
  const slotTime = "11:00";
  const key = `${date}|${slotTime}`;

  const blockedRes = await toggleBlockedSiteVisitKey({
    date,
    slotTime,
    reason: "Team briefing",
  });
  assert.equal(blockedRes.blocked, true);
  assert.ok(blockedRes.blockedKeys.includes(key));

  const scheduleAfterBlock = await getAppointmentScheduleConfig();
  assert.ok(scheduleAfterBlock.blockedKeys.includes(key));

  const unblockedRes = await toggleBlockedSiteVisitKey({ date, slotTime });
  assert.equal(unblockedRes.blocked, false);
  assert.equal(unblockedRes.blockedKeys.includes(key), false);
});

test("category hero themes, orders with metadata/items, RFQs, contact inquiries, and categorized notifications persist accurately", async () => {
  const themed = await applyHeroThemeToAllCategories({
    mode: "solid",
    startColor: "#0F172A",
    headlineColor: "#FFFFFF",
  });
  assert.ok(themed.length > 0);
  const cats = await listCategories();
  assert.equal(cats[0].heroTheme?.startColor, "#0F172A");
  assert.equal(cats[0].heroTheme?.headlineColor, "#FFFFFF");

  const order = await createOrderRecord({
    Client_Name: "Ruwan Silva",
    Client_Email: "ruwan@builder.lk",
    Client_Number: "+94 77 555 1122",
    Inquiry_Type: "Commercial Facade",
    Subject: "Nawala Tower Glazing",
    Notes: "Need anodized bronze sample",
    Source: "unit_test",
    Designs: [
      {
        DesignID: 1,
        Color: "Anodized Bronze",
        Size: "2400x3000mm",
        Quantity: 4,
        Notes: "Tempered low-E glass",
      },
    ],
  });
  assert.equal(order.Inquiry_Type, "Commercial Facade");
  assert.equal(order.Subject, "Nawala Tower Glazing");
  assert.equal(order.Designs[0].Design.Quantity, 4);
  assert.equal(order.Designs[0].Design.Color, "Anodized Bronze");
  assert.ok((await listOrders()).some((o) => o.OrderID === order.OrderID));

  const rfq = await createRfqRecord(
    {
      clientName: "Apex Builders",
      contactPerson: "Dilshan",
      email: "dilshan@apex.lk",
      phone: "+94 71 222 3344",
      projectTitle: "Colombo Curtain Wall",
      location: "Colombo 03",
      projectType: "Commercial",
      projectDescription: "Full curtain wall fabrication",
    },
    []
  );
  assert.ok(rfq.rfqCode);
  const updatedRfq = await updateRfqRecord(rfq.id, {
    status: "QUOTED",
    estimatedQuoteAmount: 1450000,
    currency: "LKR",
    adminNotes: "Site wind load verified",
  });
  assert.equal(updatedRfq?.status, "QUOTED");
  assert.equal(updatedRfq?.adminNotes, "Site wind load verified");
  assert.ok((await listRfqRecords()).some((r) => r.id === rfq.id));

  const inquiry = await createContactInquiryRecord({
    name: "Nadeesha Perera",
    email: "nadeesha@studio.lk",
    phone: "+94 76 888 9900",
    department: "Engineering Advisory",
    intent: "Acoustic Rating Query",
    subject: "STC 42 double glazing",
    message: "Requesting U-value sheet for casement window.",
    source: "contact_page",
  });
  assert.equal(inquiry.status, "NEW");
  const updatedInq = await updateContactInquiryStatus(inquiry.inquiryCode, {
    status: "RESOLVED",
  });
  assert.equal(updatedInq?.status, "RESOLVED");
  assert.ok((await listContactInquiries()).some((i) => i.id === inquiry.id));

  const notif = await createNotificationRecord({
    title: "Test Categorized Notification",
    body: "Inquiry resolved",
    category: "INQUIRY",
    relatedEntityType: "contact_inquiry",
    relatedEntityId: inquiry.inquiryCode,
    metadata: { priority: "normal" },
  });
  assert.equal(notif.category, "INQUIRY");
  assert.equal(notif.relatedEntityType, "contact_inquiry");
  assert.ok((await listNotifications()).some((n) => n.id === notif.id));
});
