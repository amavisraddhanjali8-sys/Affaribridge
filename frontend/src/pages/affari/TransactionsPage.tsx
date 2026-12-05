import React, { useCallback, useEffect, useState } from "react";
import { App as AntdApp, Empty, Modal, Skeleton } from "antd";
import {
  FiCheckCircle,
  FiClock,
  FiFileText,
  FiKey,
  FiLock,
  FiMessageSquare,
  FiPlus,
  FiRefreshCw,
  FiShield,
} from "react-icons/fi";
import AxiosConfig from "../../Context/AxiosConfig";
import { useAuth } from "../../Context/AuthContext";
import {
  ONLINE_TRANSACTION_LEGAL_DISCLAIMER,
  type CounterofferRecord,
  type DealType,
  type HandoverRecord,
  type NegotiationMessageRecord,
  type NegotiationRecord,
  type OfferRecord,
  type OfferVersionRecord,
  type ReservationPaymentRecord,
  type ReservationRequestRecord,
  type TransactionApprovalRecord,
  type TransactionConditionRecord,
  type TransactionDocumentRecord,
  type TransactionParticipantRecord,
  type TransactionRecord,
  type TransactionStageRecord,
  type TransactionStatus,
  type TransactionStatusHistoryRecord,
  type TransactionTaskRecord,
} from "../../../../shared/transactionDomain";

type WorkspaceTab = "offers" | "negotiations" | "transactions";

interface TxWorkspaceBundle {
  transaction: TransactionRecord;
  participants: TransactionParticipantRecord[];
  stages: TransactionStageRecord[];
  tasks: TransactionTaskRecord[];
  documents: TransactionDocumentRecord[];
  conditions: TransactionConditionRecord[];
  reservations: ReservationRequestRecord[];
  payments: ReservationPaymentRecord[];
  approvals: TransactionApprovalRecord[];
  handover: HandoverRecord | null;
  statusHistory: TransactionStatusHistoryRecord[];
  legalDisclaimer: string;
}

const DEAL_TYPES: DealType[] = ["PURCHASE", "SALE", "RENTAL", "COMMERCIAL_LEASE"];

const STATUS_TRANSITION_OPTIONS: Array<{ value: TransactionStatus; label: string }> = [
  { value: "RESERVATION_ACTIVE", label: "Activate Reservation" },
  { value: "DUE_DILIGENCE", label: "Move to Due Diligence" },
  { value: "FINANCING_CONFIRMED", label: "Confirm Financing" },
  { value: "LEGAL_PREP", label: "Begin Legal Prep" },
  { value: "PAYMENT_COORDINATION", label: "Payment Coordination" },
  { value: "FINAL_APPROVAL", label: "Issue Final Approval" },
  { value: "HANDOVER_SCHEDULED", label: "Schedule Handover" },
  { value: "HANDOVER_COMPLETED", label: "Complete Handover" },
  { value: "CLOSED", label: "Close Transaction" },
];

export default function TransactionsPage() {
  const { message } = AntdApp.useApp();
  const { user } = useAuth();

  const [activeTab, setActiveTab] = useState<WorkspaceTab>("transactions");
  const [dealFilter, setDealFilter] = useState<string>("ALL");
  const [loading, setLoading] = useState<boolean>(true);

  const [offers, setOffers] = useState<OfferRecord[]>([]);
  const [selectedOffer, setSelectedOffer] = useState<{
    offer: OfferRecord;
    versions: OfferVersionRecord[];
    counteroffers: CounterofferRecord[];
  } | null>(null);

  const [negotiations, setNegotiations] = useState<NegotiationRecord[]>([]);
  const [selectedNegId, setSelectedNegId] = useState<number | null>(null);
  const [negMessages, setNegMessages] = useState<NegotiationMessageRecord[]>([]);
  const [negDraft, setNegDraft] = useState("");
  const [negAmount, setNegAmount] = useState("");

  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [selectedTxId, setSelectedTxId] = useState<number | null>(null);
  const [txBundle, setTxBundle] = useState<TxWorkspaceBundle | null>(null);

  // Modals & forms
  const [newOfferOpen, setNewOfferOpen] = useState(false);
  const [offerForm, setOfferForm] = useState({
    dealType: "PURCHASE" as DealType,
    propertyId: "prop-01",
    propertyTitle: "Cinnamon Gardens Colonial Manor Residence",
    amountLkr: "275000000",
    depositAmountLkr: "13750000",
    proposedClosingDate: "2026-12-30",
    isConditional: true,
    conditionTitle: "Clear 30-Year Deed Extract & COC",
    notes: "",
  });

  const [counterModalOpen, setCounterModalOpen] = useState(false);
  const [counterTargetOfferId, setCounterTargetOfferId] = useState<number | null>(null);
  const [counterForm, setCounterForm] = useState({
    amountLkr: "",
    rationale: "",
  });

  const [handoverModalOpen, setHandoverModalOpen] = useState(false);
  const [handoverForm, setHandoverForm] = useState({
    scheduledDate: "2026-12-22",
    scheduledTime: "10:30",
    keysCount: "3",
    electricityMeter: "CEB-88410-KWH",
    waterMeter: "NWSDB-30291-M3",
    remarks: "All interior fixtures inspected.",
  });

  const [reservationModalOpen, setReservationModalOpen] = useState(false);
  const [reservationFee, setReservationFee] = useState("500000");
  const [disclaimerAccepted, setDisclaimerAccepted] = useState(false);

  const loadAllData = useCallback(async () => {
    setLoading(true);
    try {
      const [offersRes, txRes] = await Promise.all([
        AxiosConfig.get<{ offers: OfferRecord[] }>("/v1/offers", {
          params: dealFilter !== "ALL" ? { dealType: dealFilter } : {},
        }),
        AxiosConfig.get<{ transactions: TransactionRecord[] }>("/v1/transactions", {
          params: dealFilter !== "ALL" ? { dealType: dealFilter } : {},
        }),
      ]);
      const nextOffers = offersRes.data.offers || [];
      const nextTxs = txRes.data.transactions || [];
      setOffers(nextOffers);
      setTransactions(nextTxs);

      if (nextTxs.length > 0) {
        const targetId = selectedTxId && nextTxs.some((t) => t.id === selectedTxId)
          ? selectedTxId
          : nextTxs[0].id;
        setSelectedTxId(targetId);
      }

      if (user) {
        try {
          const negRes = await AxiosConfig.get<{ negotiations: NegotiationRecord[] }>("/v1/negotiations");
          const list = negRes.data.negotiations || [];
          setNegotiations(list);
          if (list.length > 0 && !selectedNegId) {
            setSelectedNegId(list[0].id);
          }
        } catch {
          setNegotiations([]);
        }
      }
    } catch {
      message.error("Unable to load transaction workspace data.");
    } finally {
      setLoading(false);
    }
  }, [dealFilter, message, selectedNegId, selectedTxId, user]);

  useEffect(() => {
    void loadAllData();
  }, [loadAllData]);

  useEffect(() => {
    if (!selectedTxId) return;
    let active = true;
    AxiosConfig.get<TxWorkspaceBundle>(`/v1/transactions/${selectedTxId}`)
      .then((res) => {
        if (active) setTxBundle(res.data);
      })
      .catch(() => null);
    return () => {
      active = false;
    };
  }, [selectedTxId]);

  useEffect(() => {
    if (!selectedNegId || !user) return;
    let active = true;
    AxiosConfig.get<{ messages: NegotiationMessageRecord[] }>(`/v1/negotiations/${selectedNegId}/messages`)
      .then((res) => {
        if (active) setNegMessages(res.data.messages || []);
      })
      .catch(() => {
        if (active) setNegMessages([]);
      });
    return () => {
      active = false;
    };
  }, [selectedNegId, user]);

  const handleInspectOffer = async (offerId: number) => {
    try {
      const res = await AxiosConfig.get<{
        offer: OfferRecord;
        versions: OfferVersionRecord[];
        counteroffers: CounterofferRecord[];
      }>(`/v1/offers/${offerId}`);
      setSelectedOffer(res.data);
    } catch {
      message.error("Could not load offer history.");
    }
  };

  const handleCreateOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      message.warning("Please sign in to submit an offer.");
      return;
    }
    try {
      await AxiosConfig.post("/v1/offers", {
        dealType: offerForm.dealType,
        propertyId: offerForm.propertyId,
        propertyTitle: offerForm.propertyTitle,
        amountLkr: Number(offerForm.amountLkr),
        depositAmountLkr: Number(offerForm.depositAmountLkr),
        proposedClosingDate: offerForm.proposedClosingDate,
        isConditional: offerForm.isConditional,
        conditions: offerForm.isConditional
          ? [
              {
                id: `cond-${Date.now()}`,
                category: "LEGAL_TITLE",
                title: offerForm.conditionTitle,
                description: "Mandatory contractual condition",
                isMandatory: true,
              },
            ]
          : [],
        notes: offerForm.notes,
      });
      message.success("Offer submitted with immutable v1 snapshot.");
      setNewOfferOpen(false);
      await loadAllData();
    } catch (err: unknown) {
      const errMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || "Failed to submit offer.";
      message.error(errMsg);
    }
  };

  const handleSubmitCounteroffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!counterTargetOfferId) return;
    try {
      await AxiosConfig.post(`/v1/offers/${counterTargetOfferId}/counteroffer`, {
        amountLkr: Number(counterForm.amountLkr),
        rationale: counterForm.rationale,
      });
      message.success("Counteroffer recorded as new immutable offer version.");
      setCounterModalOpen(false);
      await loadAllData();
      if (selectedOffer?.offer.id === counterTargetOfferId) {
        await handleInspectOffer(counterTargetOfferId);
      }
    } catch (err: unknown) {
      const errMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || "Cannot counteroffer.";
      message.error(errMsg);
    }
  };

  const handleAcceptOffer = async (offerId: number) => {
    try {
      await AxiosConfig.post(`/v1/offers/${offerId}/accept`, {
        createTransactionAutomatically: true,
        legalDisclaimerAccepted: true,
      });
      message.success("Offer accepted, locked as immutable, and transaction initialized.");
      setSelectedOffer(null);
      setActiveTab("transactions");
      await loadAllData();
    } catch (err: unknown) {
      const errMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || "Unable to accept offer.";
      message.error(errMsg);
    }
  };

  const handleRejectOffer = async (offerId: number) => {
    try {
      await AxiosConfig.post(`/v1/offers/${offerId}/reject`, {
        reason: "Declined during terms review",
      });
      message.info("Offer declined.");
      await loadAllData();
    } catch (err: unknown) {
      const errMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || "Unable to reject offer.";
      message.error(errMsg);
    }
  };

  const handlePostNegMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedNegId || !negDraft.trim()) return;
    try {
      await AxiosConfig.post(`/v1/negotiations/${selectedNegId}/messages`, {
        body: negDraft.trim(),
        messageType: negAmount ? "TERM_PROPOSAL" : "COMMENT",
        proposedAmountLkr: negAmount ? Number(negAmount) : null,
      });
      setNegDraft("");
      setNegAmount("");
      const res = await AxiosConfig.get<{ messages: NegotiationMessageRecord[] }>(`/v1/negotiations/${selectedNegId}/messages`);
      setNegMessages(res.data.messages || []);
    } catch (err: unknown) {
      const errMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || "Could not post message.";
      message.error(errMsg);
    }
  };

  const refreshSelectedTransaction = async () => {
    if (!selectedTxId) return;
    const res = await AxiosConfig.get<TxWorkspaceBundle>(`/v1/transactions/${selectedTxId}`);
    setTxBundle(res.data);
  };

  const handleTransitionTx = async (targetStatus: TransactionStatus) => {
    if (!txBundle) return;
    try {
      await AxiosConfig.post(`/v1/transactions/${txBundle.transaction.id}/transition`, {
        targetStatus,
        reason: `Stage transitioned to ${targetStatus} via Transaction Workspace`,
      });
      message.success(`Transaction moved to ${targetStatus}.`);
      await refreshSelectedTransaction();
      await loadAllData();
    } catch (err: unknown) {
      const errMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || "Transition blocked by state machine rules.";
      message.error(errMsg);
    }
  };

  const handleSatisfyCondition = async (condId: number) => {
    if (!txBundle) return;
    try {
      await AxiosConfig.patch(`/v1/transactions/${txBundle.transaction.id}/conditions/${condId}`, {
        status: "SATISFIED",
      });
      message.success("Blocking condition marked satisfied.");
      await refreshSelectedTransaction();
    } catch {
      message.error("Could not update condition.");
    }
  };

  const handleCompleteTask = async (taskId: number) => {
    if (!txBundle) return;
    try {
      await AxiosConfig.patch(`/v1/transactions/${txBundle.transaction.id}/tasks/${taskId}`, {
        status: "COMPLETED",
      });
      message.success("Task marked complete.");
      await refreshSelectedTransaction();
    } catch {
      message.error("Could not update task.");
    }
  };

  const handleApproveStep = async (approvalType: TransactionApprovalRecord["approvalType"]) => {
    if (!txBundle) return;
    try {
      await AxiosConfig.post(`/v1/transactions/${txBundle.transaction.id}/approvals`, {
        approvalType,
        decision: "APPROVED",
        comments: "Approved via transaction dashboard",
      });
      message.success(`${approvalType} approved.`);
      await refreshSelectedTransaction();
    } catch {
      message.error("Failed to record approval.");
    }
  };

  const handleCreateReservation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!txBundle) return;
    try {
      await AxiosConfig.post(`/v1/transactions/${txBundle.transaction.id}/reservations`, {
        propertyId: txBundle.transaction.propertyId,
        propertyTitle: txBundle.transaction.propertyTitle,
        offerId: txBundle.transaction.offerId,
        reservationFeeLkr: Number(reservationFee),
        legalDisclaimerAccepted: disclaimerAccepted,
      });
      message.success("Reservation request created.");
      setReservationModalOpen(false);
      await refreshSelectedTransaction();
    } catch (err: unknown) {
      const errMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || "Reservation failed.";
      message.error(errMsg);
    }
  };

  const handleScheduleHandover = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!txBundle) return;
    try {
      const created = await AxiosConfig.post<{ handover: HandoverRecord }>("/v1/handovers", {
        transactionId: txBundle.transaction.id,
        scheduledDate: handoverForm.scheduledDate,
        scheduledTime: handoverForm.scheduledTime,
        keysCount: Number(handoverForm.keysCount),
        meterReadings: {
          electricity: handoverForm.electricityMeter,
          water: handoverForm.waterMeter,
        },
        remarks: handoverForm.remarks,
      });
      message.success(`Handover ${created.data.handover.handoverCode} scheduled.`);
      setHandoverModalOpen(false);
      await refreshSelectedTransaction();
    } catch (err: unknown) {
      const errMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || "Failed to schedule handover.";
      message.error(errMsg);
    }
  };

  const handleCompleteHandover = async (handoverId: number) => {
    try {
      await AxiosConfig.patch(`/v1/handovers/${handoverId}/complete`, {
        remarks: "Keys and possession protocol signed off by parties.",
      });
      message.success("Property handover completed and recorded.");
      await refreshSelectedTransaction();
      await loadAllData();
    } catch {
      message.error("Failed to complete handover.");
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Header Band */}
        <div className="flex flex-wrap items-end justify-between gap-6 border-b border-slate-200 pb-6 mb-6">
          <div>
            <p className="text-xs font-medium text-slate-500">
              Affari Bridge · Transactions, Offers & Conveyancing Coordination
            </p>
            <h1 className="text-3xl font-semibold tracking-tight text-slate-900 mt-1">
              Offers, Negotiations & Transaction Desk
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              value={dealFilter}
              onChange={(e) => setDealFilter(e.target.value)}
              className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-700"
              aria-label="Filter by deal type"
            >
              <option value="ALL">All Deal Types</option>
              {DEAL_TYPES.map((dt) => (
                <option key={dt} value={dt}>
                  {dt.replace("_", " ")}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => void loadAllData()}
              className="px-3 py-2 text-sm font-medium bg-white border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-100 flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <FiRefreshCw className="text-sm" />
              Refresh
            </button>

            <button
              type="button"
              onClick={() => setNewOfferOpen(true)}
              className="px-4 py-2 text-sm font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <FiPlus className="text-sm" />
              Submit Offer
            </button>
          </div>
        </div>

        {/* Statutory Sri Lankan Property Transfer Notice */}
        <div className="mb-6 bg-amber-50 border border-amber-200 rounded-xl px-5 py-3.5 text-xs text-amber-950 leading-relaxed flex items-start gap-3">
          <FiShield className="text-base text-amber-700 mt-0.5 shrink-0" />
          <span>{ONLINE_TRANSACTION_LEGAL_DISCLAIMER}</span>
        </div>

        {/* Workspace Navigation Tabs */}
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-fit mb-6">
          <button
            type="button"
            onClick={() => setActiveTab("transactions")}
            className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              activeTab === "transactions"
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Transaction Progress & Handover ({transactions.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("offers")}
            className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              activeTab === "offers"
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Offers & Version History ({offers.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("negotiations")}
            className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              activeTab === "negotiations"
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Confidential Negotiations ({negotiations.length})
          </button>
        </div>

        {loading ? (
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <Skeleton active paragraph={{ rows: 5 }} />
          </div>
        ) : null}

        {/* ================================================================ */}
        {/* TAB 1: TRANSACTIONS STATE MACHINE & HANDOVER DASHBOARD           */}
        {/* ================================================================ */}
        {!loading && activeTab === "transactions" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Transaction List */}
            <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
              <div className="px-4 py-3 border-b border-slate-200">
                <h2 className="text-sm font-semibold text-slate-900">Active Deal Pipelines</h2>
              </div>
              {transactions.length === 0 ? (
                <div className="p-6">
                  <Empty description="No active transactions yet" />
                </div>
              ) : (
                transactions.map((tx) => {
                  const selected = tx.id === selectedTxId;
                  return (
                    <button
                      key={tx.id}
                      type="button"
                      onClick={() => setSelectedTxId(tx.id)}
                      className={`w-full text-left px-4 py-3.5 transition-colors ${
                        selected ? "bg-slate-100" : "hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs text-slate-500">
                        <span className="font-mono tabular-nums font-medium text-slate-700">
                          {tx.transactionCode}
                        </span>
                        <span>{tx.dealType.replace("_", " ")}</span>
                      </div>
                      <div className="text-sm font-medium text-slate-900 mt-1 truncate">
                        {tx.propertyTitle}
                      </div>
                      <div className="flex items-center justify-between mt-1.5 text-xs">
                        <span className="font-mono tabular-nums text-slate-700">
                          LKR {tx.agreedAmountLkr.toLocaleString()}
                        </span>
                        <span className="text-blue-700 font-medium">{tx.status.replace(/_/g, " ")}</span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {/* Selected Transaction Workspace */}
            <div className="lg:col-span-8 space-y-6">
              {txBundle ? (
                <>
                  {/* Overview & Explicit State Machine Bar */}
                  <div className="bg-white border border-slate-200 rounded-xl p-6">
                    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
                      <div>
                        <div className="text-xs text-slate-500 flex items-center gap-2">
                          <span className="font-mono tabular-nums font-medium text-slate-800">
                            {txBundle.transaction.transactionCode}
                          </span>
                          <span>·</span>
                          <span>{txBundle.transaction.dealType.replace("_", " ")}</span>
                          <span>·</span>
                          <span>Closing Target {txBundle.transaction.targetClosingDate}</span>
                        </div>
                        <h2 className="text-xl font-semibold text-slate-900 mt-1">
                          {txBundle.transaction.propertyTitle}
                        </h2>
                      </div>
                      <div className="text-right">
                        <div className="text-xs text-slate-500">Agreed Value · Fee</div>
                        <div className="text-lg font-semibold font-mono tabular-nums text-slate-900">
                          LKR {txBundle.transaction.agreedAmountLkr.toLocaleString()}
                        </div>
                        <div className="text-xs font-mono tabular-nums text-slate-500">
                          Platform Fee: LKR {txBundle.transaction.platformFeeLkr.toLocaleString()}
                        </div>
                      </div>
                    </div>

                    {/* Key Metrics Strip */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-4 border-b border-slate-200 text-xs">
                      <div>
                        <div className="text-slate-500">Current State</div>
                        <div className="font-semibold text-blue-700 mt-0.5">
                          {txBundle.transaction.status.replace(/_/g, " ")}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500">Financing Status</div>
                        <div className="font-semibold text-slate-900 mt-0.5">
                          {txBundle.transaction.financingConfirmed ? "Confirmed" : "Pending"}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500">Blocking Conditions</div>
                        <div className="font-semibold font-mono tabular-nums text-slate-900 mt-0.5">
                          {txBundle.conditions.filter((c) => c.isBlocking && c.status === "PENDING").length} Open
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500">Approvals Done</div>
                        <div className="font-semibold font-mono tabular-nums text-slate-900 mt-0.5">
                          {txBundle.approvals.filter((a) => a.decision === "APPROVED").length} /{" "}
                          {txBundle.approvals.length}
                        </div>
                      </div>
                    </div>

                    {/* State Transitions & Quick Actions */}
                    <div className="pt-4 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2">
                        {STATUS_TRANSITION_OPTIONS.slice(0, 5).map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => void handleTransitionTx(opt.value)}
                            className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-md bg-white hover:bg-slate-100 text-slate-800 whitespace-nowrap shrink-0"
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setReservationModalOpen(true)}
                          className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-md bg-white hover:bg-slate-100 text-slate-800 whitespace-nowrap shrink-0"
                        >
                          New Reservation
                        </button>
                        <button
                          type="button"
                          onClick={() => setHandoverModalOpen(true)}
                          className="px-3 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800 flex items-center gap-1.5 whitespace-nowrap shrink-0"
                        >
                          <FiKey />
                          Schedule Handover
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Stages & Responsible Parties */}
                  <div className="bg-white border border-slate-200 rounded-xl p-6">
                    <h3 className="text-sm font-semibold text-slate-900 mb-3">
                      Transaction Stages & Responsible Parties
                    </h3>
                    <div className="divide-y divide-slate-100">
                      {txBundle.stages.map((st) => (
                        <div key={st.id} className="py-2.5 flex items-center justify-between text-xs gap-4">
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="font-mono tabular-nums text-slate-500 w-6">
                              0{st.stageOrder}.
                            </span>
                            <span className="font-medium text-slate-900 truncate">{st.stageName}</span>
                          </div>
                          <div className="flex items-center gap-4 shrink-0 text-slate-600">
                            <span>{st.ownerRole}</span>
                            <span className="font-mono tabular-nums">{st.dueAt}</span>
                            <span
                              className={`font-medium ${
                                st.status === "COMPLETED"
                                  ? "text-green-700"
                                  : st.status === "IN_PROGRESS"
                                  ? "text-blue-700"
                                  : "text-slate-500"
                              }`}
                            >
                              {st.status}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Conditions, Approvals & Tasks Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Conditions */}
                    <div className="bg-white border border-slate-200 rounded-xl p-5">
                      <h3 className="text-sm font-semibold text-slate-900 mb-3">
                        Contractual Conditions ({txBundle.conditions.length})
                      </h3>
                      {txBundle.conditions.length === 0 ? (
                        <p className="text-xs text-slate-500">Unconditional transaction.</p>
                      ) : (
                        <div className="space-y-3">
                          {txBundle.conditions.map((c) => (
                            <div key={c.id} className="border-b border-slate-100 pb-3 last:border-b-0 last:pb-0">
                              <div className="flex items-center justify-between text-xs">
                                <span className="font-medium text-slate-900">{c.title}</span>
                                <span className={c.status === "SATISFIED" ? "text-green-700 font-medium" : "text-amber-700 font-medium"}>
                                  {c.status}
                                </span>
                              </div>
                              <p className="text-xs text-slate-500 mt-1">{c.description}</p>
                              {c.status === "PENDING" && user && (
                                <button
                                  type="button"
                                  onClick={() => void handleSatisfyCondition(c.id)}
                                  className="mt-2 px-2.5 py-1 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-800 rounded"
                                >
                                  Mark Condition Satisfied
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Multi-Party Approvals */}
                    <div className="bg-white border border-slate-200 rounded-xl p-5">
                      <h3 className="text-sm font-semibold text-slate-900 mb-3">
                        Sign-Offs & Mandatory Approvals
                      </h3>
                      <div className="space-y-2.5">
                        {txBundle.approvals.map((ap) => (
                          <div key={ap.id} className="flex items-center justify-between text-xs border-b border-slate-100 pb-2 last:border-b-0">
                            <div>
                              <div className="font-medium text-slate-900">
                                {ap.approvalType.replace(/_/g, " ")}
                              </div>
                              <div className="text-slate-500">Required: {ap.requiredRole}</div>
                            </div>
                            <div className="flex items-center gap-2">
                              <span
                                className={
                                  ap.decision === "APPROVED"
                                    ? "text-green-700 font-medium"
                                    : "text-amber-700 font-medium"
                                }
                              >
                                {ap.decision}
                              </span>
                              {ap.decision === "PENDING" && user && (
                                <button
                                  type="button"
                                  onClick={() => void handleApproveStep(ap.approvalType)}
                                  className="px-2 py-1 text-xs bg-slate-900 text-white rounded hover:bg-slate-800"
                                >
                                  Approve
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Documents, Tasks & Handover */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="bg-white border border-slate-200 rounded-xl p-5">
                      <h3 className="text-sm font-semibold text-slate-900 mb-3 flex items-center gap-2">
                        <FiFileText />
                        Documents Checklist ({txBundle.documents.length})
                      </h3>
                      <div className="space-y-2 text-xs">
                        {txBundle.documents.map((doc) => (
                          <div key={doc.id} className="flex items-center justify-between border-b border-slate-100 pb-2">
                            <div>
                              <div className="font-medium text-slate-900">{doc.title}</div>
                              <div className="text-slate-500">
                                {doc.documentType} · {doc.uploadedByRole}
                              </div>
                            </div>
                            <span
                              className={
                                doc.verificationStatus === "VERIFIED"
                                  ? "text-green-700 font-medium"
                                  : "text-amber-700 font-medium"
                              }
                            >
                              {doc.verificationStatus}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="bg-white border border-slate-200 rounded-xl p-5">
                      <h3 className="text-sm font-semibold text-slate-900 mb-3 flex items-center gap-2">
                        <FiClock />
                        Outstanding Action Tasks ({txBundle.tasks.length})
                      </h3>
                      <div className="space-y-2.5 text-xs">
                        {txBundle.tasks.map((task) => (
                          <div key={task.id} className="flex items-center justify-between border-b border-slate-100 pb-2 gap-2">
                            <div>
                              <div className="font-medium text-slate-900">{task.title}</div>
                              <div className="text-slate-500">
                                {task.assignedRole} · Due {task.dueDate}
                              </div>
                            </div>
                            {task.status !== "COMPLETED" && user ? (
                              <button
                                type="button"
                                onClick={() => void handleCompleteTask(task.id)}
                                className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded shrink-0"
                              >
                                Complete
                              </button>
                            ) : (
                              <span className="text-green-700 font-medium">{task.status}</span>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Handover Protocol Card if scheduled */}
                  {txBundle.handover && (
                    <div className="bg-white border border-slate-200 rounded-xl p-5">
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="text-xs text-slate-500 font-mono tabular-nums">
                            {txBundle.handover.handoverCode} · Scheduled {txBundle.handover.scheduledDate}{" "}
                            {txBundle.handover.scheduledTime}
                          </div>
                          <h3 className="text-base font-semibold text-slate-900 mt-1">
                            Property Handover & Key Release Protocol
                          </h3>
                        </div>
                        {txBundle.handover.status !== "COMPLETED" && user ? (
                          <button
                            type="button"
                            onClick={() => void handleCompleteHandover(txBundle.handover!.id)}
                            className="px-3 py-1.5 text-xs font-medium bg-green-700 text-white rounded-md hover:bg-green-800"
                          >
                            Confirm Handover Complete
                          </button>
                        ) : (
                          <span className="text-xs font-semibold text-green-700">
                            {txBundle.handover.status}
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
                  Select a transaction to inspect its stage timeline, tasks, conditions, approvals, and handover status.
                </div>
              )}
            </div>
          </div>
        )}

        {/* ================================================================ */}
        {/* TAB 2: OFFERS & IMMUTABLE VERSION HISTORY                        */}
        {/* ================================================================ */}
        {!loading && activeTab === "offers" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900">Submitted Offers & Counteroffers</h2>
                <span className="text-xs text-slate-500">Accepted offers lock automatically</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                      <th className="py-2.5 px-4 font-medium">Offer Code</th>
                      <th className="py-2.5 px-4 font-medium">Property & Type</th>
                      <th className="py-2.5 px-4 font-medium text-right">Amount (LKR)</th>
                      <th className="py-2.5 px-4 font-medium">Status</th>
                      <th className="py-2.5 px-4 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {offers.map((offer) => (
                      <tr key={offer.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4 font-mono tabular-nums font-medium text-slate-900">
                          {offer.offerCode}
                          <div className="text-[11px] text-slate-500">v{offer.currentVersion}</div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-medium text-slate-900">{offer.propertyTitle}</div>
                          <div className="text-slate-500">
                            {offer.dealType.replace("_", " ")} · {offer.isConditional ? `${offer.conditions.length} condition(s)` : "Unconditional"}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-slate-900">
                          {offer.amountLkr.toLocaleString()}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-1.5">
                            {offer.isLocked && <FiLock className="text-slate-500" title="Immutable Locked Offer" />}
                            <span
                              className={
                                offer.status === "ACCEPTED" || offer.status === "CONVERTED"
                                  ? "text-green-700 font-medium"
                                  : offer.status === "REJECTED" || offer.status === "EXPIRED"
                                  ? "text-red-700 font-medium"
                                  : "text-blue-700 font-medium"
                              }
                            >
                              {offer.status}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => void handleInspectOffer(offer.id)}
                            className="text-slate-700 hover:text-slate-900 underline"
                          >
                            Versions
                          </button>
                          {!offer.isLocked && offer.status !== "EXPIRED" && user && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setCounterTargetOfferId(offer.id);
                                  setCounterForm({ amountLkr: String(offer.amountLkr), rationale: "" });
                                  setCounterModalOpen(true);
                                }}
                                className="text-blue-700 hover:underline font-medium"
                              >
                                Counter
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleAcceptOffer(offer.id)}
                                className="text-green-700 hover:underline font-medium"
                              >
                                Accept
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleRejectOffer(offer.id)}
                                className="text-red-700 hover:underline"
                              >
                                Reject
                              </button>
                            </>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Immutable Offer Version Inspector */}
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5">
              <h3 className="text-sm font-semibold text-slate-900 mb-1">
                Immutable Offer Version Ledger
              </h3>
              <p className="text-xs text-slate-500 mb-4">
                Every submission and counteroffer creates an append-only cryptographic snapshot.
              </p>

              {selectedOffer ? (
                <div className="space-y-4">
                  <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs">
                    <div className="font-mono font-semibold text-slate-900">
                      {selectedOffer.offer.offerCode} · {selectedOffer.offer.status}
                    </div>
                    {selectedOffer.offer.isLocked && (
                      <div className="text-amber-800 mt-1 flex items-center gap-1.5">
                        <FiLock />
                        <span>{selectedOffer.offer.lockedReason || "Accepted offer is permanently locked."}</span>
                      </div>
                    )}
                  </div>

                  <div className="divide-y divide-slate-100">
                    {selectedOffer.versions.map((ver) => (
                      <div key={ver.id} className="py-3 text-xs">
                        <div className="flex items-center justify-between font-medium text-slate-900">
                          <span className="font-mono">Version #{ver.versionNumber}</span>
                          <span className="font-mono tabular-nums">
                            LKR {ver.amountLkr.toLocaleString()}
                          </span>
                        </div>
                        <div className="text-slate-600 mt-0.5">{ver.changeReason}</div>
                        <div className="text-[11px] font-mono text-slate-400 mt-1 truncate">
                          Digest: {ver.integrityHash}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-500 py-6 text-center">
                  Click &quot;Versions&quot; on any offer row to audit its immutable history.
                </p>
              )}
            </div>
          </div>
        )}

        {/* ================================================================ */}
        {/* TAB 3: CONFIDENTIAL NEGOTIATION ROOMS                            */}
        {/* ================================================================ */}
        {!loading && activeTab === "negotiations" && (
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            {!user ? (
              <div className="text-center py-8">
                <FiLock className="mx-auto text-2xl text-slate-400 mb-2" />
                <p className="text-sm font-medium text-slate-800">
                  Sign in required to enter confidential negotiation rooms.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-4 border-r border-slate-200 pr-4 space-y-2">
                  <h3 className="text-sm font-semibold text-slate-900 mb-3">
                    Confidential Rooms
                  </h3>
                  {negotiations.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      No active negotiation rooms assigned to your account.
                    </p>
                  ) : (
                    negotiations.map((neg) => (
                      <button
                        key={neg.id}
                        type="button"
                        onClick={() => setSelectedNegId(neg.id)}
                        className={`w-full text-left p-3 rounded-lg border text-xs ${
                          neg.id === selectedNegId
                            ? "border-slate-900 bg-slate-50"
                            : "border-slate-200 hover:bg-slate-50"
                        }`}
                      >
                        <div className="font-mono text-slate-600">{neg.negotiationCode}</div>
                        <div className="font-semibold text-slate-900 mt-0.5">{neg.propertyTitle}</div>
                        <div className="text-slate-500 mt-1">
                          {neg.participants.length} authorized parties · {neg.status}
                        </div>
                      </button>
                    ))
                  )}
                </div>

                <div className="lg:col-span-8 flex flex-col">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-3 mb-4">
                    <div className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                      <FiMessageSquare />
                      Confidential Terms Thread
                    </div>
                    <span className="text-xs text-slate-500">Authorized parties only</span>
                  </div>

                  <div className="space-y-3 max-h-96 overflow-y-auto mb-4">
                    {negMessages.map((m) => (
                      <div key={m.id} className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 text-xs">
                        <div className="flex items-center justify-between text-slate-500 mb-1">
                          <span className="font-semibold text-slate-800">
                            {m.senderName} ({m.senderRole})
                          </span>
                          <span className="font-mono tabular-nums">
                            {new Date(m.createdAt).toLocaleString()}
                          </span>
                        </div>
                        <p className="text-slate-800 leading-relaxed">{m.body}</p>
                        {m.proposedAmountLkr && (
                          <div className="mt-1.5 font-mono font-semibold text-blue-700">
                            Proposed Terms: LKR {m.proposedAmountLkr.toLocaleString()}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>

                  {selectedNegId && (
                    <form onSubmit={handlePostNegMessage} className="flex flex-col sm:flex-row gap-2 pt-3 border-t border-slate-200">
                      <input
                        type="text"
                        value={negDraft}
                        onChange={(e) => setNegDraft(e.target.value)}
                        placeholder="Write confidential counter-terms or response..."
                        className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg"
                        required
                      />
                      <input
                        type="number"
                        value={negAmount}
                        onChange={(e) => setNegAmount(e.target.value)}
                        placeholder="Optional LKR amount"
                        className="w-40 px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono"
                      />
                      <button
                        type="submit"
                        className="px-4 py-2 text-xs font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 whitespace-nowrap"
                      >
                        Send Confidentially
                      </button>
                    </form>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Modal: Submit Offer */}
      <Modal
        open={newOfferOpen}
        onCancel={() => setNewOfferOpen(false)}
        title="Submit Property Offer"
        footer={null}
      >
        <form onSubmit={handleCreateOffer} className="space-y-3 text-xs">
          <div>
            <label className="block font-medium text-slate-700 mb-1">Transaction Type</label>
            <select
              value={offerForm.dealType}
              onChange={(e) => setOfferForm({ ...offerForm, dealType: e.target.value as DealType })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            >
              {DEAL_TYPES.map((dt) => (
                <option key={dt} value={dt}>
                  {dt.replace("_", " ")}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Property Title</label>
            <input
              type="text"
              value={offerForm.propertyTitle}
              onChange={(e) => setOfferForm({ ...offerForm, propertyTitle: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Offer Amount (LKR)</label>
              <input
                type="number"
                value={offerForm.amountLkr}
                onChange={(e) => setOfferForm({ ...offerForm, amountLkr: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                required
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Deposit (LKR)</label>
              <input
                type="number"
                value={offerForm.depositAmountLkr}
                onChange={(e) => setOfferForm({ ...offerForm, depositAmountLkr: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
              />
            </div>
          </div>
          <div>
            <label className="flex items-center gap-2 font-medium text-slate-700">
              <input
                type="checkbox"
                checked={offerForm.isConditional}
                onChange={(e) => setOfferForm({ ...offerForm, isConditional: e.target.checked })}
              />
              Conditional Offer
            </label>
            {offerForm.isConditional && (
              <input
                type="text"
                value={offerForm.conditionTitle}
                onChange={(e) => setOfferForm({ ...offerForm, conditionTitle: e.target.value })}
                placeholder="Primary condition"
                className="mt-2 w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            )}
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Notes</label>
            <textarea
              rows={2}
              value={offerForm.notes}
              onChange={(e) => setOfferForm({ ...offerForm, notes: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setNewOfferOpen(false)}
              className="px-3 py-2 border border-slate-300 rounded-lg"
            >
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 bg-slate-900 text-white rounded-lg">
              Submit Immutable Offer
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Counteroffer */}
      <Modal
        open={counterModalOpen}
        onCancel={() => setCounterModalOpen(false)}
        title="Submit Counteroffer"
        footer={null}
      >
        <form onSubmit={handleSubmitCounteroffer} className="space-y-3 text-xs">
          <div>
            <label className="block font-medium text-slate-700 mb-1">Counter Amount (LKR)</label>
            <input
              type="number"
              value={counterForm.amountLkr}
              onChange={(e) => setCounterForm({ ...counterForm, amountLkr: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
              required
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Counteroffer Rationale</label>
            <textarea
              rows={3}
              value={counterForm.rationale}
              onChange={(e) => setCounterForm({ ...counterForm, rationale: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              required
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCounterModalOpen(false)}
              className="px-3 py-2 border border-slate-300 rounded-lg"
            >
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 bg-slate-900 text-white rounded-lg">
              Submit Counteroffer
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Reservation Request */}
      <Modal
        open={reservationModalOpen}
        onCancel={() => setReservationModalOpen(false)}
        title="Create Reservation Request"
        footer={null}
      >
        <form onSubmit={handleCreateReservation} className="space-y-3 text-xs">
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-amber-950">
            {ONLINE_TRANSACTION_LEGAL_DISCLAIMER}
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Reservation Fee (LKR)</label>
            <input
              type="number"
              value={reservationFee}
              onChange={(e) => setReservationFee(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
              required
            />
          </div>
          <label className="flex items-start gap-2 font-medium text-slate-700">
            <input
              type="checkbox"
              checked={disclaimerAccepted}
              onChange={(e) => setDisclaimerAccepted(e.target.checked)}
              className="mt-0.5"
              required
            />
            <span>
              I acknowledge that this online reservation hold does not constitute a completed legal property transfer.
            </span>
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setReservationModalOpen(false)}
              className="px-3 py-2 border border-slate-300 rounded-lg"
            >
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 bg-slate-900 text-white rounded-lg">
              Submit Reservation Request
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Schedule Handover */}
      <Modal
        open={handoverModalOpen}
        onCancel={() => setHandoverModalOpen(false)}
        title="Schedule Property Handover"
        footer={null}
      >
        <form onSubmit={handleScheduleHandover} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Date</label>
              <input
                type="date"
                value={handoverForm.scheduledDate}
                onChange={(e) => setHandoverForm({ ...handoverForm, scheduledDate: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                required
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Time</label>
              <input
                type="time"
                value={handoverForm.scheduledTime}
                onChange={(e) => setHandoverForm({ ...handoverForm, scheduledTime: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                required
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Keys Count</label>
              <input
                type="number"
                value={handoverForm.keysCount}
                onChange={(e) => setHandoverForm({ ...handoverForm, keysCount: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Electricity Meter</label>
              <input
                type="text"
                value={handoverForm.electricityMeter}
                onChange={(e) => setHandoverForm({ ...handoverForm, electricityMeter: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Handover Protocol Remarks</label>
            <textarea
              rows={2}
              value={handoverForm.remarks}
              onChange={(e) => setHandoverForm({ ...handoverForm, remarks: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setHandoverModalOpen(false)}
              className="px-3 py-2 border border-slate-300 rounded-lg"
            >
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 bg-slate-900 text-white rounded-lg flex items-center gap-1.5">
              <FiCheckCircle />
              Save Handover Schedule
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
