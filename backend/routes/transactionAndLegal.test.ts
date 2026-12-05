import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  TransactionConflictError,
  TransactionStore,
  TransactionValidationError,
  type TxActor,
} from "../db/transactionStore.ts";
import {
  LegalAuthorizationError,
  LegalServiceStore,
  LegalValidationError,
} from "../db/legalServiceStore.ts";
import { ONLINE_TRANSACTION_LEGAL_DISCLAIMER } from "../../shared/transactionDomain.ts";
import { SRI_LANKA_LEGAL_COMPLIANCE_NOTICE } from "../../shared/legalServiceDomain.ts";

const buyerActor: TxActor = {
  authenticated: true,
  userId: 501,
  email: "kavindu.buyer@affaritest.lk",
  name: "Kavindu Jayawardena",
  role: "buyer",
  approvedRoles: ["buyer"],
  isAdmin: false,
  isCompliance: false,
};

const sellerActor: TxActor = {
  authenticated: true,
  userId: 502,
  email: "priya.seller@affaritest.lk",
  name: "Priya Wijesinghe",
  role: "seller",
  approvedRoles: ["seller"],
  isAdmin: false,
  isCompliance: false,
};

const complianceAdminActor: TxActor = {
  authenticated: true,
  userId: 1,
  email: "compliance@affaribridge.lk",
  name: "Chief Compliance Officer",
  role: "compliance_officer",
  approvedRoles: ["compliance_officer", "admin"],
  isAdmin: true,
  isCompliance: true,
};

describe("Offers, Negotiations, Transactions & Handovers Engine", () => {
  it("preserves immutable offer versions across counteroffers and locks accepted offers against mutation", async () => {
    const created = await TransactionStore.createOffer(
      {
        dealType: "PURCHASE",
        propertyId: "prop-test-tx-01",
        propertyTitle: "Colombo 05 Havelock Residence",
        amountLkr: 95_000_000,
        depositAmountLkr: 4_750_000,
        isConditional: true,
        conditions: [
          {
            id: "cond-test-1",
            category: "LEGAL_TITLE",
            title: "30-Year Deed Extract",
            description: "Clear pedigree extract required before closing",
            isMandatory: true,
          },
        ],
        sellerEmail: sellerActor.email,
        sellerName: sellerActor.name,
      },
      buyerActor
    );

    assert.equal(created.offer.currentVersion, 1);
    assert.equal(created.initialVersion.versionNumber, 1);
    assert.equal(created.initialVersion.isImmutable, true);
    assert.ok(created.initialVersion.integrityHash.length === 64);

    // Seller counters
    const countered = await TransactionStore.submitCounteroffer(
      created.offer.id,
      {
        amountLkr: 98_500_000,
        depositAmountLkr: 5_000_000,
        rationale: "Vendor counter matching recent valuation",
      },
      sellerActor
    );

    assert.equal(countered.offer.status, "COUNTERED");
    assert.equal(countered.offer.currentVersion, 2);

    const versions = TransactionStore.getOfferVersions(created.offer.id);
    assert.equal(versions.length, 2);
    const v1 = versions.find((v) => v.versionNumber === 1);
    const v2 = versions.find((v) => v.versionNumber === 2);
    assert.equal(v1?.amountLkr, 95_000_000);
    assert.equal(v2?.amountLkr, 98_500_000);

    // Buyer accepts offer -> initializes transaction and locks offer
    const accepted = await TransactionStore.acceptOffer(created.offer.id, buyerActor, {
      createTransactionAutomatically: true,
      legalDisclaimerAccepted: true,
    });

    assert.equal(accepted.offer.isLocked, true);
    assert.equal(accepted.offer.status, "CONVERTED");
    assert.ok(accepted.transaction);
    assert.equal(accepted.transaction?.status, "OFFER_ACCEPTED");
    assert.equal(accepted.transaction?.legalDisclaimer, ONLINE_TRANSACTION_LEGAL_DISCLAIMER);

    // Unauthorized mutation of accepted offer must throw TransactionConflictError (OFFER_LOCKED)
    await assert.rejects(
      () =>
        TransactionStore.modifyOffer(
          created.offer.id,
          { amountLkr: 90_000_000, changeReason: "Attempt retroactive price drop" },
          buyerActor
        ),
      (err: unknown) => err instanceof TransactionConflictError && err.code === "OFFER_LOCKED"
    );

    // Counteroffer against locked offer must also fail
    await assert.rejects(
      () =>
        TransactionStore.submitCounteroffer(
          created.offer.id,
          { amountLkr: 99_000_000, rationale: "Late counter" },
          sellerActor
        ),
      (err: unknown) => err instanceof TransactionConflictError && err.code === "OFFER_LOCKED"
    );
  });

  it("enforces confidential negotiation participant scoping", () => {
    const neg = TransactionStore.createNegotiation(
      {
        propertyId: "prop-neg-01",
        propertyTitle: "Galle Face Commercial Floor",
        dealType: "COMMERCIAL_LEASE",
        participants: [
          { userId: 502, email: sellerActor.email, name: sellerActor.name, role: "LANDLORD" },
        ],
      },
      buyerActor
    );

    const posted = TransactionStore.addNegotiationMessage(
      neg.id,
      { body: "Confidential board approval limit is LKR 2.2M/month.", proposedAmountLkr: 2_200_000 },
      buyerActor
    );
    assert.equal(posted.isConfidential, true);

    const outsiderActor: TxActor = {
      authenticated: true,
      userId: 999,
      email: "outsider@competitor.lk",
      name: "Outsider Broker",
      role: "real_estate_agent",
      approvedRoles: ["real_estate_agent"],
      isAdmin: false,
      isCompliance: false,
    };

    assert.throws(
      () => TransactionStore.getNegotiationMessages(neg.id, outsiderActor),
      (err: unknown) =>
        err instanceof TransactionValidationError && err.code === "CONFIDENTIAL_NEGOTIATION_DENIED"
    );

    const visibleToSeller = TransactionStore.getNegotiationMessages(neg.id, sellerActor);
    assert.equal(visibleToSeller.length, 1);
  });

  it("enforces reservation legal disclaimer, state machine transitions, conditions, documents & handover", async () => {
    const offerRes = await TransactionStore.createOffer(
      {
        dealType: "RENTAL",
        propertyId: "prop-rental-unique-88",
        propertyTitle: "Colombo 03 Sea View Apartment",
        amountLkr: 450_000,
        depositAmountLkr: 1_350_000,
        sellerEmail: sellerActor.email,
        sellerName: sellerActor.name,
      },
      buyerActor
    );

    const { transaction } = await TransactionStore.acceptOffer(offerRes.offer.id, sellerActor);
    assert.ok(transaction);
    const txId = transaction!.id;

    // Reservation without accepting Sri Lankan legal disclaimer must be rejected
    await assert.rejects(
      () =>
        TransactionStore.createReservationRequest(
          {
            transactionId: txId,
            offerId: offerRes.offer.id,
            propertyId: "prop-rental-unique-88",
            reservationFeeLkr: 50_000,
            legalDisclaimerAccepted: false,
          },
          buyerActor
        ),
      TransactionValidationError
    );

    // Reservation with explicit disclaimer acknowledgement succeeds
    const reservation = await TransactionStore.createReservationRequest(
      {
        transactionId: txId,
        offerId: offerRes.offer.id,
        propertyId: "prop-rental-unique-88",
        reservationFeeLkr: 50_000,
        legalDisclaimerAccepted: true,
      },
      buyerActor
    );
    assert.equal(reservation.legalDisclaimerAccepted, true);
    assert.equal(reservation.legalDisclaimerText, ONLINE_TRANSACTION_LEGAL_DISCLAIMER);

    await TransactionStore.recordReservationPayment(
      reservation.id,
      {
        amountLkr: 50_000,
        paymentMethod: "BANK_TRANSFER",
        referenceNumber: "SAMP-REF-1001",
        verifyImmediately: true,
      },
      complianceAdminActor
    );

    // Duplicate reservation on same property must fail
    await assert.rejects(
      () =>
        TransactionStore.createReservationRequest(
          {
            propertyId: "prop-rental-unique-88",
            reservationFeeLkr: 50_000,
            legalDisclaimerAccepted: true,
          },
          buyerActor
        ),
      (err: unknown) => err instanceof TransactionConflictError && err.code === "RESERVATION_CONFLICT"
    );

    // Direct jump from OFFER_ACCEPTED -> CLOSED must fail state machine check
    await assert.rejects(
      () =>
        TransactionStore.transitionTransaction(
          txId,
          "CLOSED",
          "Skip everything",
          complianceAdminActor
        ),
      (err: unknown) =>
        err instanceof TransactionConflictError && err.code === "INVALID_STATE_TRANSITION"
    );

    // Valid progressive transitions
    await TransactionStore.transitionTransaction(txId, "RESERVATION_ACTIVE", "Deposit confirmed", buyerActor);
    await TransactionStore.transitionTransaction(txId, "DUE_DILIGENCE", "KYC start", buyerActor);
    await TransactionStore.transitionTransaction(txId, "LEGAL_PREP", "Tenancy draft", buyerActor);
    await TransactionStore.transitionTransaction(txId, "PAYMENT_COORDINATION", "Advance rent ready", buyerActor);

    // Ordinary buyer cannot issue FINAL_APPROVAL
    await assert.rejects(
      () => TransactionStore.transitionTransaction(txId, "FINAL_APPROVAL", "Self-approve", buyerActor),
      (err: unknown) =>
        err instanceof TransactionConflictError && err.code === "INVALID_STATE_TRANSITION"
    );

    // Missing mandatory verified RENTAL documents (ID_PROOF, LEASE_AGREEMENT, PAYMENT_RECEIPT) blocks FINAL_APPROVAL
    await assert.rejects(
      () =>
        TransactionStore.transitionTransaction(
          txId,
          "FINAL_APPROVAL",
          "Approve without verified docs",
          complianceAdminActor
        ),
      (err: unknown) => /MISSING_DOCUMENTS/.test((err as Error).message)
    );

    // Upload & verify mandatory RENTAL documents
    TransactionStore.addTransactionDocument(
      txId,
      { documentType: "ID_PROOF", title: "Tenant NIC", fileUrl: "/u/nic.pdf", mandatory: true, verifyImmediately: true },
      complianceAdminActor
    );
    TransactionStore.addTransactionDocument(
      txId,
      { documentType: "LEASE_AGREEMENT", title: "Tenancy Agreement", fileUrl: "/u/lease.pdf", mandatory: true, verifyImmediately: true },
      complianceAdminActor
    );
    TransactionStore.addTransactionDocument(
      txId,
      { documentType: "PAYMENT_RECEIPT", title: "Key Money Receipt", fileUrl: "/u/receipt.pdf", mandatory: true, verifyImmediately: true },
      complianceAdminActor
    );

    const approvedTx = await TransactionStore.transitionTransaction(
      txId,
      "FINAL_APPROVAL",
      "Docs verified and approved",
      complianceAdminActor
    );
    assert.equal(approvedTx.status, "FINAL_APPROVAL");

    // Schedule and complete handover
    const handover = TransactionStore.scheduleHandover(
      { transactionId: txId, scheduledDate: "2026-12-20", keysCount: 4 },
      complianceAdminActor
    );
    assert.equal(handover.status, "SCHEDULED");

    const completedHandover = TransactionStore.completeHandover(
      handover.id,
      { meterReadings: { electricity: "12040 kWh", water: "440 m3" } },
      complianceAdminActor
    );
    assert.equal(completedHandover.status, "COMPLETED");

    // Approve pending required approvals before closing
    TransactionStore.decideTransactionApproval(txId, "DUE_DILIGENCE_SIGNOFF", "APPROVED", "OK", complianceAdminActor);
    TransactionStore.decideTransactionApproval(txId, "LEGAL_CLEARANCE", "APPROVED", "OK", complianceAdminActor);
    TransactionStore.decideTransactionApproval(txId, "FINAL_CLOSING_APPROVAL", "APPROVED", "OK", complianceAdminActor);

    const closedTx = await TransactionStore.transitionTransaction(
      txId,
      "CLOSED",
      "All approvals and handover completed",
      complianceAdminActor
    );
    assert.equal(closedTx.status, "CLOSED");
    assert.ok(closedTx.closedAt);
  });
});

describe("Legal Service Provider Marketplace, Privilege Isolation & AI Prohibition", () => {
  const clientActor = {
    authenticated: true,
    userId: 101,
    email: "asela.guna@healthmail.lk",
    name: "Dr. Asela Gunasekera",
    approvedRoles: ["buyer"],
    isAdmin: false,
  };

  const assignedNotaryActor = {
    authenticated: true,
    userId: 201,
    email: "counsel.perera@colombochambers.lk",
    name: "Sanath Perera, AAL & Notary Public",
    approvedRoles: ["notary", "lawyer"],
    isAdmin: false,
  };

  const ordinaryAgentActor = {
    authenticated: true,
    userId: 10,
    email: "chandana@affaribridge.lk",
    name: "Chandana Perera",
    approvedRoles: ["real_estate_agent"],
    isAdmin: false,
  };

  const unrelatedAdminActor = {
    authenticated: true,
    userId: 900,
    email: "ops.admin@affaribridge.lk",
    name: "Operations Administrator",
    approvedRoles: ["admin", "super_admin"],
    isAdmin: true,
  };

  it("blocks unapproved providers until compliance approves credentials and enforces customer consent", () => {
    // Creating legal case without customer consent fails
    assert.throws(
      () =>
        LegalServiceStore.createLegalCase(
          {
            serviceKey: "TITLE_INVESTIGATION",
            propertyId: "prop-01",
            customerConsentGranted: false,
          },
          clientActor
        ),
      LegalValidationError
    );

    // Assigning unapproved provider (#3 Kavinda Fernando, status PENDING) fails
    assert.throws(
      () =>
        LegalServiceStore.createLegalCase(
          {
            serviceKey: "DEED_REVIEW",
            propertyId: "prop-01",
            customerConsentGranted: true,
            preferredProviderId: 3,
          },
          clientActor
        ),
      LegalValidationError
    );

    // Non-compliance actor cannot approve credentials
    assert.throws(
      () => LegalServiceStore.reviewProviderCredentials(3, "APPROVED", "Self approve", ordinaryAgentActor),
      LegalAuthorizationError
    );

    // Compliance officer approves provider #3
    const approvedProvider = LegalServiceStore.reviewProviderCredentials(
      3,
      "APPROVED",
      "BASL 2026 Practicing Certificate verified",
      unrelatedAdminActor
    );
    assert.equal(approvedProvider.credentialStatus, "APPROVED");
    assert.equal(approvedProvider.isApprovedForMarketplace, true);

    // Now provider #3 can be assigned
    const opened = LegalServiceStore.createLegalCase(
      {
        serviceKey: "DEED_REVIEW",
        propertyId: "prop-01",
        customerConsentGranted: true,
        preferredProviderId: 3,
      },
      clientActor
    );
    assert.equal(opened.legalCase.assignedProviderId, 3);
    assert.equal(opened.sriLankanLawNotice, SRI_LANKA_LEGAL_COMPLIANCE_NOTICE);
  });

  it("strictly prevents ordinary real estate agents and unauthorized admins from reading or posting confidential legal communications", () => {
    // Ordinary Real Estate Agent is strictly blocked
    assert.throws(
      () => LegalServiceStore.getConfidentialCommunications(1, ordinaryAgentActor),
      (err: unknown) =>
        err instanceof LegalAuthorizationError && err.code === "PRIVILEGE_ISOLATION_DENIED"
    );

    assert.throws(
      () =>
        LegalServiceStore.postConfidentialCommunication(
          1,
          { subject: "Intrusion", body: "Agent trying to read privileged advice" },
          ordinaryAgentActor
        ),
      (err: unknown) =>
        err instanceof LegalAuthorizationError && err.code === "PRIVILEGE_ISOLATION_DENIED"
    );

    // Unauthorized Administrator (not a party or assigned counsel) is ALSO strictly blocked from confidential communications
    assert.throws(
      () => LegalServiceStore.getConfidentialCommunications(1, unrelatedAdminActor),
      (err: unknown) =>
        err instanceof LegalAuthorizationError && err.code === "PRIVILEGE_ISOLATION_DENIED"
    );

    // Case workspace for admin must strip confidential communications, reviews & opinions
    const adminWorkspace = LegalServiceStore.getCaseWorkspace(1, unrelatedAdminActor);
    assert.ok(adminWorkspace);
    assert.equal(adminWorkspace?.confidentialAccessGranted, false);
    assert.equal(adminWorkspace?.communications.length, 0);

    // Instructing client & assigned Notary succeed
    const clientComms = LegalServiceStore.getConfidentialCommunications(1, clientActor);
    assert.ok(clientComms.length >= 1);

    const notaryMsg = LegalServiceStore.postConfidentialCommunication(
      1,
      {
        subject: "Land Registry Day Book Verification",
        body: "Colombo Land Registry folio extract confirms zero prior mortgages.",
      },
      assignedNotaryActor
    );
    assert.equal(notaryMsg.isAttorneyClientPrivileged, true);
  });

  it("enforces document-level ACLs (LAWYER_ONLY vs CLIENT_AND_LAWYER)", () => {
    const lawyerDocs = LegalServiceStore.getCaseDocuments(1, assignedNotaryActor);
    const clientDocs = LegalServiceStore.getCaseDocuments(1, clientActor);
    const agentDocs = LegalServiceStore.getCaseDocuments(1, ordinaryAgentActor);

    assert.ok(lawyerDocs.some((d) => d.accessScope === "LAWYER_ONLY"));
    assert.equal(
      clientDocs.some((d) => d.accessScope === "LAWYER_ONLY"),
      false,
      "LAWYER_ONLY document must not be visible even to client"
    );
    assert.ok(clientDocs.some((d) => d.accessScope === "CLIENT_AND_LAWYER"));
    assert.equal(agentDocs.length, 0, "Ordinary agent should see zero restricted case documents");
  });

  it("prohibits AI-generated conclusions from substituting for qualified Sri Lankan human legal review", () => {
    // Reject authoredByAi: true
    assert.throws(
      () =>
        LegalServiceStore.issueLegalOpinion(
          1,
          {
            conclusion: "CLEAR_TITLE",
            executiveSummary: "Automated AI summary claiming clear title without human notary check.",
            detailedLegalAnalysis: "AI text",
            reviewedUnderSriLankanLaw: true,
            authorIsLicensedHumanLawyer: true,
            authoredByAi: true,
          },
          assignedNotaryActor
        ),
      (err: unknown) => /AI_SUBSTITUTION_PROHIBITED/.test((err as Error).message)
    );

    // Reject missing Sri Lankan law review flag
    assert.throws(
      () =>
        LegalServiceStore.issueLegalOpinion(
          1,
          {
            conclusion: "CLEAR_TITLE",
            executiveSummary: "Title looks clear in general terms without statutory review.",
            detailedLegalAnalysis: "General summary",
            reviewedUnderSriLankanLaw: false,
            authorIsLicensedHumanLawyer: true,
            authoredByAi: false,
          },
          assignedNotaryActor
        ),
      (err: unknown) => /SRI_LANKAN_LAW_REVIEW_REQUIRED/.test((err as Error).message)
    );

    // Succeed when authored by approved human Sri Lankan Notary/Lawyer under Sri Lankan law
    const opinion = LegalServiceStore.issueLegalOpinion(
      1,
      {
        conclusion: "CLEAR_TITLE",
        executiveSummary:
          "30-year pedigree examined at Colombo Land Registry confirms marketable freehold title free of encumbrances.",
        detailedLegalAnalysis:
          "Verified under Prevention of Frauds Ordinance, Notaries Ordinance, and Registration of Documents Ordinance.",
        applicableSriLankanStatutes: [
          "Prevention of Frauds Ordinance",
          "Registration of Documents Ordinance",
        ],
        reviewedUnderSriLankanLaw: true,
        authorIsLicensedHumanLawyer: true,
        authoredByAi: false,
      },
      assignedNotaryActor
    );
    assert.equal(opinion.authoredByAi, false);
    assert.equal(opinion.reviewedUnderSriLankanLaw, true);
    assert.equal(opinion.authorIsLicensedHumanLawyer, true);
  });
});
