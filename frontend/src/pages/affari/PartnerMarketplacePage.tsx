import { useCallback, useEffect, useState } from "react";
import { App as AntdApp, Empty, Modal, Skeleton } from "antd";
import {
  FiAlertTriangle,
  FiAward,
  FiBriefcase,
  FiCheckCircle,
  FiDollarSign,
  FiFileText,
  FiPlus,
  FiRefreshCw,
  FiShield,
  FiStar,
} from "react-icons/fi";
import AxiosConfig from "../../Context/AxiosConfig";
import { useAuth } from "../../Context/AuthContext";
import {
  PARTNER_MARKETPLACE_TRANSPARENCY_NOTICE,
  type PartnerCategory,
  type PartnerCategoryCode,
  type PartnerCommission,
  type PartnerProfile,
  type PartnerService,
  type PartnerSettlement,
  type ServiceOrder,
  type ServicePackage,
  type ServiceQuotation,
  type ServiceRequest,
} from "../../../../shared/partnerMarketplaceDomain";

type MarketplaceTab = "directory" | "requests" | "partner-desk";

interface QuotationComparisonRow {
  quotationId: string;
  quotationCode: string;
  partnerId: string;
  partnerName: string;
  status: string;
  currentVersion: number;
  customerTotalLkr: number;
  disclosedReferralFeePct: number;
  disclosedReferralFeeLkr: number;
  deliveryDays: number;
  warrantyMonths: number;
  partnerRating: number;
  conflictOfInterestDeclared: boolean;
  commissionDisclosedToCustomer: boolean;
}

function formatLkr(amount: number) {
  return `LKR ${new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(Math.round(amount || 0))}`;
}

export default function PartnerMarketplacePage() {
  const { message } = AntdApp.useApp();
  const { user } = useAuth();

  const [tab, setTab] = useState<MarketplaceTab>("directory");
  const [loading, setLoading] = useState(true);
  const [categories, setCategories] = useState<PartnerCategory[]>([]);
  const [partners, setPartners] = useState<PartnerProfile[]>([]);
  const [services, setServices] = useState<PartnerService[]>([]);
  const [packages, setPackages] = useState<ServicePackage[]>([]);
  const [requests, setRequests] = useState<Array<ServiceRequest & { quotationsCount?: number }>>([]);
  const [orders, setOrders] = useState<ServiceOrder[]>([]);
  const [commissions, setCommissions] = useState<PartnerCommission[]>([]);
  const [settlements, setSettlements] = useState<PartnerSettlement[]>([]);

  const [selectedCategory, setSelectedCategory] = useState<string>("");
  const [searchDistrict, setSearchDistrict] = useState<string>("");
  const [activeRequestId, setActiveRequestId] = useState<string>("");
  const [quotations, setQuotations] = useState<ServiceQuotation[]>([]);
  const [comparison, setComparison] = useState<QuotationComparisonRow[]>([]);

  const [requestModalOpen, setRequestModalOpen] = useState(false);
  const [onboardModalOpen, setOnboardModalOpen] = useState(false);
  const [quoteModalRequest, setQuoteModalRequest] = useState<ServiceRequest | null>(null);
  const [disputeOrder, setDisputeOrder] = useState<ServiceOrder | null>(null);
  const [reviewOrder, setReviewOrder] = useState<ServiceOrder | null>(null);

  // Forms
  const [reqTitle, setReqTitle] = useState("");
  const [reqCategory, setReqCategory] = useState<PartnerCategoryCode>("CONTRACTOR");
  const [reqDistrict, setReqDistrict] = useState("Colombo");
  const [reqPropertyId, setReqPropertyId] = useState("pass-001");
  const [reqBudget, setReqBudget] = useState(250000);
  const [reqDescription, setReqDescription] = useState("");
  const [reqAllowMulti, setReqAllowMulti] = useState(true);

  const [onboardBiz, setOnboardBiz] = useState("");
  const [onboardCat, setOnboardCat] = useState<PartnerCategoryCode>("ARCHITECT");
  const [onboardReg, setOnboardReg] = useState("");
  const [onboardDistrict, setOnboardDistrict] = useState("Colombo");
  const [onboardPhone, setOnboardPhone] = useState("");
  const [onboardBio, setOnboardBio] = useState("");

  const [qtPartnerId, setQtPartnerId] = useState("pt-cont-01");
  const [qtScope, setQtScope] = useState("");
  const [qtServiceFee, setQtServiceFee] = useState(180000);
  const [qtMaterialsFee, setQtMaterialsFee] = useState(65000);
  const [qtFeePct, setQtFeePct] = useState(7);
  const [qtDays, setQtDays] = useState(7);
  const [qtConflict, setQtConflict] = useState(false);
  const [qtConflictDetails, setQtConflictDetails] = useState("");

  const [disputeReason, setDisputeReason] = useState<
    "QUALITY" | "DELAY" | "PRICING_DISCREPANCY" | "UNDISCLOSED_FEE" | "CONFLICT_OF_INTEREST"
  >("QUALITY");
  const [disputeDesc, setDisputeDesc] = useState("");
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [catRes, partRes, svcRes, reqRes] = await Promise.all([
        AxiosConfig.get<{ categories: PartnerCategory[] }>("/v1/partners/categories"),
        AxiosConfig.get<{ partners: PartnerProfile[] }>("/v1/partners", {
          params: {
            ...(selectedCategory ? { categoryCode: selectedCategory } : {}),
            ...(searchDistrict.trim() ? { district: searchDistrict.trim() } : {}),
          },
        }),
        AxiosConfig.get<{ services: PartnerService[]; packages: ServicePackage[] }>("/v1/services", {
          params: selectedCategory ? { categoryCode: selectedCategory } : undefined,
        }),
        AxiosConfig.get<{ serviceRequests: Array<ServiceRequest & { quotationsCount?: number }> }>(
          "/v1/service-requests"
        ),
      ]);

      setCategories(catRes.data?.categories || []);
      setPartners(partRes.data?.partners || []);
      setServices(svcRes.data?.services || []);
      setPackages(svcRes.data?.packages || []);
      const reqList = reqRes.data?.serviceRequests || [];
      setRequests(reqList);

      if (reqList.length > 0 && !activeRequestId) {
        setActiveRequestId(reqList[0].id);
      }

      if (user) {
        const [ordRes, setRes] = await Promise.all([
          AxiosConfig.get<{ serviceOrders: ServiceOrder[] }>("/v1/service-orders").catch(() => ({
            data: { serviceOrders: [] },
          })),
          AxiosConfig.get<{ commissions: PartnerCommission[]; settlements: PartnerSettlement[] }>(
            "/v1/partners/settlements"
          ).catch(() => ({ data: { commissions: [], settlements: [] } })),
        ]);
        setOrders(ordRes.data?.serviceOrders || []);
        setCommissions(setRes.data?.commissions || []);
        setSettlements(setRes.data?.settlements || []);
      }
    } catch {
      message.error("Unable to load partner marketplace records.");
    } finally {
      setLoading(false);
    }
  }, [selectedCategory, searchDistrict, user, activeRequestId, message]);

  const loadQuotesForRequest = useCallback(async (requestId: string) => {
    if (!requestId || !user) {
      setQuotations([]);
      setComparison([]);
      return;
    }
    try {
      const res = await AxiosConfig.get<{
        quotations: ServiceQuotation[];
        comparisonMatrix: QuotationComparisonRow[];
      }>(`/v1/service-requests/${requestId}/quotations`);
      setQuotations(res.data?.quotations || []);
      setComparison(res.data?.comparisonMatrix || []);
    } catch {
      setQuotations([]);
      setComparison([]);
    }
  }, [user]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (activeRequestId) {
      void loadQuotesForRequest(activeRequestId);
    }
  }, [activeRequestId, loadQuotesForRequest]);

  const handleCreateRequest = async () => {
    if (!user) {
      message.warning("Please sign in to post a service request.");
      return;
    }
    try {
      const res = await AxiosConfig.post<{ serviceRequest: ServiceRequest }>("/v1/service-requests", {
        title: reqTitle,
        categoryCode: reqCategory,
        district: reqDistrict,
        propertyId: reqPropertyId || undefined,
        budgetCeilingLkr: reqBudget,
        description: reqDescription,
        allowMultipleQuotations: reqAllowMulti,
      });
      message.success(`Service request ${res.data.serviceRequest.requestCode} posted.`);
      setRequestModalOpen(false);
      setReqTitle("");
      setReqDescription("");
      setActiveRequestId(res.data.serviceRequest.id);
      await loadData();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      message.error(msg || "Failed to post service request.");
    }
  };

  const handleOnboardPartner = async () => {
    if (!user) {
      message.warning("Sign in to submit a partner onboarding application.");
      return;
    }
    try {
      await AxiosConfig.post("/v1/partners", {
        businessName: onboardBiz,
        contactName: user.name,
        email: user.email,
        phone: onboardPhone || "+94 77 000 0000",
        categoryCode: onboardCat,
        registrationNumber: onboardReg || "PENDING-REG",
        district: onboardDistrict,
        bio: onboardBio,
        credential: {
          credentialType: `${onboardCat} Practice Registration`,
          licenseNumber: onboardReg || "PENDING-01",
          issuingAuthority: "Relevant Sri Lankan Authority",
          issuedAt: new Date().toISOString().slice(0, 10),
        },
      });
      message.success("Partner onboarding application submitted for credential verification.");
      setOnboardModalOpen(false);
      setOnboardBiz("");
      setOnboardReg("");
      await loadData();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      message.error(msg || "Partner application failed.");
    }
  };

  const handleSubmitQuotation = async () => {
    if (!quoteModalRequest) return;
    try {
      await AxiosConfig.post("/v1/quotations", {
        requestId: quoteModalRequest.id,
        partnerId: qtPartnerId,
        scopeSummary: qtScope,
        partnerServiceFeeLkr: qtServiceFee,
        materialsAndThirdPartyLkr: qtMaterialsFee,
        disclosedReferralFeePct: qtFeePct,
        commissionDisclosedToCustomer: true,
        conflictOfInterestDeclared: qtConflict,
        conflictDetails: qtConflictDetails,
        deliveryDays: qtDays,
      });
      message.success("Transparent quotation submitted.");
      setQuoteModalRequest(null);
      setQtScope("");
      await loadQuotesForRequest(quoteModalRequest.id);
      await loadData();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      message.error(msg || "Unable to submit quotation.");
    }
  };

  const handleAcceptQuotation = async (quotationId: string, hasConflict: boolean) => {
    try {
      await AxiosConfig.post(`/v1/quotations/${quotationId}/accept`, {
        acknowledgeConflictWaiver: hasConflict,
      });
      message.success("Quotation accepted and service order created.");
      await loadData();
      if (activeRequestId) await loadQuotesForRequest(activeRequestId);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      message.error(msg || "Could not accept quotation.");
    }
  };

  const handleConfirmOrder = async (orderId: string) => {
    try {
      await AxiosConfig.post(`/v1/service-orders/${orderId}/confirm-completion`, {
        notes: "Customer confirmed deliverable quality and closed order.",
      });
      message.success("Order completion confirmed and logged to Digital Property Passport.");
      await loadData();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      message.error(msg || "Unable to confirm order completion.");
    }
  };

  const handleSubmitDispute = async () => {
    if (!disputeOrder) return;
    try {
      await AxiosConfig.post(`/v1/service-orders/${disputeOrder.id}/disputes`, {
        reasonCategory: disputeReason,
        description: disputeDesc,
      });
      message.success("Dispute logged and escalated for review.");
      setDisputeOrder(null);
      setDisputeDesc("");
      await loadData();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      message.error(msg || "Failed to report dispute.");
    }
  };

  const handleSubmitReview = async () => {
    if (!reviewOrder) return;
    try {
      await AxiosConfig.post(`/v1/service-orders/${reviewOrder.id}/reviews`, {
        rating: reviewRating,
        comment: reviewComment,
      });
      message.success("Partner review published.");
      setReviewOrder(null);
      setReviewComment("");
      await loadData();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      message.error(msg || "Unable to submit review.");
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-16">
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                Affari Bridge · Verified Multi-Trade Network
              </p>
              <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
                Professional Partner Marketplace
              </h1>
              <p className="text-sm text-slate-600 mt-1 max-w-3xl">
                Connect verified architects, engineers, surveyors, valuers, contractors, trades,
                movers, insurers, security providers & furniture suppliers directly to your property transactions.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setOnboardModalOpen(true)}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap"
              >
                Partner Onboarding
              </button>
              <button
                type="button"
                onClick={() => setRequestModalOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 whitespace-nowrap"
              >
                <FiPlus className="text-base" />
                Request Multiple Quotes
              </button>
            </div>
          </div>

          <div className="mt-5 px-4 py-3 rounded-lg bg-emerald-50 border border-emerald-200 flex items-start gap-2.5 text-xs text-emerald-900">
            <FiShield className="text-emerald-700 shrink-0 mt-0.5 text-sm" />
            <span>{PARTNER_MARKETPLACE_TRANSPARENCY_NOTICE}</span>
          </div>

          <div className="mt-6 flex flex-wrap gap-2 border-t border-slate-200 pt-4">
            {[
              { id: "directory" as const, label: "13 Partner Trades & Services", icon: <FiBriefcase /> },
              { id: "requests" as const, label: "Multi-Quote Comparison & Orders", icon: <FiFileText /> },
              { id: "partner-desk" as const, label: "Professional Partner Dashboard", icon: <FiAward /> },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                  tab === item.id
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {item.icon}
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-6 space-y-6">
        {loading ? (
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <Skeleton active paragraph={{ rows: 5 }} />
          </div>
        ) : null}

        {!loading && tab === "directory" ? (
          <div className="space-y-6">
            <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
              <div className="flex flex-wrap gap-3 items-center flex-1">
                <select
                  aria-label="Filter by Partner Trade"
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 min-w-[220px]"
                >
                  <option value="">All 13 Professional Disciplines</option>
                  {categories.map((cat) => (
                    <option key={cat.code} value={cat.code}>
                      {cat.name} (Cap {cat.maxAllowedCommissionPct}%)
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={searchDistrict}
                  onChange={(e) => setSearchDistrict(e.target.value)}
                  placeholder="Filter district (e.g. Colombo, Galle, Kandy)"
                  className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 flex-1 min-w-[200px]"
                />
              </div>
              <button
                type="button"
                onClick={() => void loadData()}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-sm font-medium border border-slate-300 rounded-lg bg-white hover:bg-slate-50"
              >
                <FiRefreshCw className="text-xs" />
                Refresh
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {partners.map((p) => (
                <div
                  key={p.id}
                  className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-mono text-slate-500">{p.partnerCode}</span>
                      <span className="text-xs font-semibold text-emerald-700">
                        {p.status === "VERIFIED" ? "Verified Credential" : p.status}
                      </span>
                    </div>
                    <h3 className="text-base font-semibold text-slate-900 mt-1">{p.businessName}</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {p.categoryCode.replace(/_/g, " ")} · Reg {p.registrationNumber}
                    </p>
                    <p className="text-sm text-slate-600 mt-2.5 line-clamp-2">{p.bio}</p>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 grid grid-cols-3 gap-2 text-xs tabular-nums">
                    <div>
                      <span className="text-slate-500 block">Rating</span>
                      <span className="font-semibold text-slate-900 inline-flex items-center gap-1">
                        <FiStar className="text-amber-500" />
                        {p.averageRating.toFixed(1)}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">On-Time</span>
                      <span className="font-semibold text-slate-900">{p.onTimeRatePct}%</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Disclosed Fee</span>
                      <span className="font-semibold text-emerald-700">
                        {p.disclosedDefaultCommissionPct}%
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {partners.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-8">
                <Empty description="No verified partners matched your current filter." />
              </div>
            ) : null}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
                  <h2 className="text-base font-semibold text-slate-900">Listed Professional Services</h2>
                  <span className="text-xs text-slate-500 tabular-nums">{services.length} services</span>
                </div>
                <div className="divide-y divide-slate-100">
                  {services.map((s) => (
                    <div key={s.id} className="p-4 flex items-start justify-between gap-4">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{s.title}</p>
                        <p className="text-xs text-slate-600 mt-0.5">{s.description}</p>
                        <p className="text-xs text-slate-500 mt-1 tabular-nums">
                          Duration {s.estimatedDurationDays}d · Warranty {s.warrantyMonths}m · Disclosed Referral{" "}
                          {s.disclosedReferralFeePct}%
                        </p>
                      </div>
                      <div className="text-right shrink-0 tabular-nums">
                        <p className="text-sm font-bold text-slate-900">{formatLkr(s.basePriceLkr)}</p>
                        <p className="text-xs text-slate-500">{s.unitLabel}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
                  <h2 className="text-base font-semibold text-slate-900">Fixed-Scope Service Packages</h2>
                  <span className="text-xs text-slate-500 tabular-nums">{packages.length} packages</span>
                </div>
                <div className="divide-y divide-slate-100">
                  {packages.map((pk) => (
                    <div key={pk.id} className="p-4">
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <p className="text-sm font-semibold text-slate-900">{pk.title}</p>
                          <p className="text-xs text-slate-600 mt-0.5">{pk.summary}</p>
                        </div>
                        <p className="text-sm font-bold text-slate-900 shrink-0 tabular-nums">
                          {formatLkr(pk.packagePriceLkr)}
                        </p>
                      </div>
                      <ul className="mt-2 space-y-1 text-xs text-slate-600">
                        {pk.includedDeliverables.map((d) => (
                          <li key={d} className="flex items-center gap-1.5">
                            <FiCheckCircle className="text-emerald-600 shrink-0" />
                            <span>{d}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {!loading && tab === "requests" ? (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-slate-900">Service Requests</h2>
                  <button
                    type="button"
                    onClick={() => setRequestModalOpen(true)}
                    className="text-xs font-semibold text-emerald-700 hover:underline"
                  >
                    + New Request
                  </button>
                </div>
                <div className="divide-y divide-slate-100">
                  {requests.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setActiveRequestId(r.id)}
                      className={`w-full text-left p-4 transition-colors ${
                        activeRequestId === r.id ? "bg-slate-900 text-white" : "hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs font-mono">
                        <span>{r.requestCode}</span>
                        <span>{r.status}</span>
                      </div>
                      <p className="text-sm font-semibold mt-1">{r.title}</p>
                      <p
                        className={`text-xs mt-1 tabular-nums ${
                          activeRequestId === r.id ? "text-slate-300" : "text-slate-500"
                        }`}
                      >
                        {r.categoryCode} · {r.district} · Budget {formatLkr(r.budgetCeilingLkr)}
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">
                      Side-by-Side Quotation Comparison
                    </h2>
                    <p className="text-xs text-slate-500">
                      Every quote itemizes the partner fee, materials, and upfront disclosed referral fee.
                    </p>
                  </div>
                  {activeRequestId && user ? (
                    <button
                      type="button"
                      onClick={() => {
                        const found = requests.find((r) => r.id === activeRequestId);
                        if (found) setQuoteModalRequest(found);
                      }}
                      className="px-3 py-1.5 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800"
                    >
                      Submit Competing Quote
                    </button>
                  ) : null}
                </div>

                {!user ? (
                  <div className="p-6 text-sm text-slate-600">
                    Sign in to view detailed partner quotations, versions, and accept proposals.
                  </div>
                ) : comparison.length === 0 ? (
                  <div className="p-8">
                    <Empty description="No quotations received for this request yet." />
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                      <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600 uppercase">
                        <tr>
                          <th className="px-4 py-3">Partner & Quote</th>
                          <th className="px-4 py-3 text-right">Total (LKR)</th>
                          <th className="px-4 py-3 text-right">Disclosed Fee</th>
                          <th className="px-4 py-3 text-right">Delivery / Warranty</th>
                          <th className="px-4 py-3">Conflict Check</th>
                          <th className="px-4 py-3 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 tabular-nums">
                        {comparison.map((row) => {
                          const rawQuote = quotations.find((q) => q.id === row.quotationId);
                          return (
                            <tr key={row.quotationId} className="hover:bg-slate-50">
                              <td className="px-4 py-3">
                                <div className="font-semibold text-slate-900">{row.partnerName}</div>
                                <div className="text-xs font-mono text-slate-500">
                                  {row.quotationCode} · v{row.currentVersion} · {row.status}
                                </div>
                              </td>
                              <td className="px-4 py-3 text-right font-bold text-slate-900">
                                {formatLkr(row.customerTotalLkr)}
                              </td>
                              <td className="px-4 py-3 text-right text-emerald-700 font-medium">
                                {row.disclosedReferralFeePct}% ({formatLkr(row.disclosedReferralFeeLkr)})
                              </td>
                              <td className="px-4 py-3 text-right text-slate-700">
                                {row.deliveryDays}d / {row.warrantyMonths}m
                              </td>
                              <td className="px-4 py-3 text-xs">
                                {row.conflictOfInterestDeclared ? (
                                  <span className="text-amber-700 font-medium">
                                    Declared: {rawQuote?.conflictDetails || "Requires waiver"}
                                  </span>
                                ) : (
                                  <span className="text-emerald-700 font-medium">No conflict</span>
                                )}
                              </td>
                              <td className="px-4 py-3 text-right">
                                {row.status !== "ACCEPTED" && row.status !== "REJECTED" ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleAcceptQuotation(
                                        row.quotationId,
                                        row.conflictOfInterestDeclared
                                      )
                                    }
                                    className="px-3 py-1.5 text-xs font-semibold bg-emerald-700 text-white rounded-md hover:bg-emerald-800"
                                  >
                                    Accept
                                  </button>
                                ) : (
                                  <span className="text-xs font-semibold text-slate-500">{row.status}</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>

            {user ? (
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
                  <h2 className="text-base font-semibold text-slate-900">Active Service Orders & Deliverables</h2>
                  <span className="text-xs text-slate-500 tabular-nums">{orders.length} orders</span>
                </div>
                {orders.length === 0 ? (
                  <div className="p-8">
                    <Empty description="Accept a quotation above to initiate a tracked service order." />
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {orders.map((ord) => (
                      <div key={ord.id} className="p-5 space-y-3">
                        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2 text-xs font-mono text-slate-500">
                              <span>{ord.orderCode}</span>
                              <span>·</span>
                              <span className="font-semibold text-slate-800">{ord.status}</span>
                              {ord.passportSyncedRecordId ? (
                                <span className="text-emerald-700 font-semibold">
                                  · Passport Synced ({ord.passportSyncedRecordId})
                                </span>
                              ) : null}
                            </div>
                            <h3 className="text-base font-semibold text-slate-900 mt-0.5">{ord.title}</h3>
                            <p className="text-xs text-slate-600">Partner: {ord.partnerName}</p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 tabular-nums">
                            <div className="text-right mr-2">
                              <p className="text-sm font-bold text-slate-900">
                                {formatLkr(ord.totalAgreedLkr)}
                              </p>
                              <p className="text-xs text-emerald-700">
                                Disclosed referral {formatLkr(ord.disclosedReferralFeeLkr)}
                              </p>
                            </div>
                            {ord.status !== "COMPLETED" ? (
                              <button
                                type="button"
                                onClick={() => void handleConfirmOrder(ord.id)}
                                className="px-3 py-1.5 text-xs font-semibold bg-emerald-700 text-white rounded-md hover:bg-emerald-800"
                              >
                                Confirm Completion
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setReviewOrder(ord)}
                                className="px-3 py-1.5 text-xs font-semibold bg-slate-900 text-white rounded-md hover:bg-slate-800"
                              >
                                Leave Review
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setDisputeOrder(ord)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-rose-700 border border-rose-200 rounded-md hover:bg-rose-50"
                            >
                              <FiAlertTriangle />
                              Report Dispute
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                            <p className="font-semibold text-slate-800 mb-1.5">Milestones ({ord.progressPct}%)</p>
                            {ord.milestones.map((m) => (
                              <div key={m.id} className="flex items-center justify-between py-1 tabular-nums">
                                <span className="text-slate-700">
                                  {m.sequence}. {m.title}
                                </span>
                                <span className="font-mono text-slate-600">
                                  {formatLkr(m.amountLkr)} · {m.status}
                                </span>
                              </div>
                            ))}
                          </div>
                          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                            <p className="font-semibold text-slate-800 mb-1.5">Submitted Deliverables</p>
                            {ord.deliverables.length === 0 ? (
                              <p className="text-slate-500">No deliverables uploaded yet.</p>
                            ) : (
                              ord.deliverables.map((d) => (
                                <div key={d.id} className="py-1">
                                  <p className="font-medium text-slate-800">{d.title}</p>
                                  <p className="text-slate-500">{d.notes}</p>
                                </div>
                              ))
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : null}
          </div>
        ) : null}

        {!loading && tab === "partner-desk" ? (
          <div className="space-y-6">
            {!user ? (
              <div className="bg-white border border-slate-200 rounded-xl p-6 text-sm text-slate-600">
                Please sign in to access the Professional Partner Dashboard, incoming quote requests,
                and commission settlement statements.
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
                    <h2 className="text-base font-semibold text-slate-900">Disclosed Commissions Ledger</h2>
                    <FiDollarSign className="text-emerald-700" />
                  </div>
                  <div className="divide-y divide-slate-100 tabular-nums">
                    {commissions.length === 0 ? (
                      <div className="p-6">
                        <Empty description="No partner commissions recorded for your account yet." />
                      </div>
                    ) : (
                      commissions.map((c) => (
                        <div key={c.id} className="p-4 flex items-center justify-between text-sm">
                          <div>
                            <p className="font-mono text-xs text-slate-500">{c.orderId}</p>
                            <p className="font-medium text-slate-900">
                              Commission {c.disclosedCommissionPct}% ({c.status})
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="font-semibold text-slate-900">
                              Net Payout {formatLkr(c.netPartnerPayoutLkr)}
                            </p>
                            <p className="text-xs text-emerald-700">
                              Platform Fee {formatLkr(c.commissionAmountLkr)}
                            </p>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
                    <h2 className="text-base font-semibold text-slate-900">Partner Settlement Statements</h2>
                    <span className="text-xs text-slate-500 tabular-nums">{settlements.length} batches</span>
                  </div>
                  <div className="divide-y divide-slate-100 tabular-nums">
                    {settlements.length === 0 ? (
                      <div className="p-6">
                        <Empty description="No partner settlements issued yet." />
                      </div>
                    ) : (
                      settlements.map((s) => (
                        <div key={s.id} className="p-4 flex items-center justify-between text-sm">
                          <div>
                            <p className="font-mono text-xs text-slate-500">
                              {s.settlementCode} · {s.periodLabel}
                            </p>
                            <p className="font-semibold text-slate-900">{s.partnerName}</p>
                            {s.bankReference ? (
                              <p className="text-xs text-slate-500">Ref: {s.bankReference}</p>
                            ) : null}
                          </div>
                          <div className="text-right">
                            <p className="font-bold text-slate-900">{formatLkr(s.netPayoutLkr)}</p>
                            <p className="text-xs font-semibold text-emerald-700">{s.status}</p>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : null}
      </div>

      {/* Create Multi-Quote Request Modal */}
      <Modal
        open={requestModalOpen}
        title="Post Multi-Quotation Service Request"
        onCancel={() => setRequestModalOpen(false)}
        onOk={() => void handleCreateRequest()}
        okText="Publish Request"
      >
        <div className="space-y-3 pt-2">
          <div>
            <label className="text-xs font-medium text-slate-700 block mb-1">Request Title</label>
            <input
              value={reqTitle}
              onChange={(e) => setReqTitle(e.target.value)}
              placeholder="e.g. Pre-Purchase Structural & Waterproofing Audit"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-slate-700 block mb-1">Discipline</label>
              <select
                value={reqCategory}
                onChange={(e) => setReqCategory(e.target.value as PartnerCategoryCode)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {categories.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-slate-700 block mb-1">District</label>
              <input
                value={reqDistrict}
                onChange={(e) => setReqDistrict(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-slate-700 block mb-1">Property / Passport ID</label>
              <input
                value={reqPropertyId}
                onChange={(e) => setReqPropertyId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-700 block mb-1">Budget Ceiling (LKR)</label>
              <input
                type="number"
                value={reqBudget}
                onChange={(e) => setReqBudget(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums"
              />
            </div>
          </div>
          <div>
            <label className="text-xs font-medium text-slate-700 block mb-1">Scope Description</label>
            <textarea
              rows={3}
              value={reqDescription}
              onChange={(e) => setReqDescription(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={reqAllowMulti}
              onChange={(e) => setReqAllowMulti(e.target.checked)}
            />
            Allow multiple verified partners to submit competing quotations
          </label>
        </div>
      </Modal>

      {/* Partner Onboarding Modal */}
      <Modal
        open={onboardModalOpen}
        title="Partner Onboarding & Credential Submission"
        onCancel={() => setOnboardModalOpen(false)}
        onOk={() => void handleOnboardPartner()}
        okText="Submit Application"
      >
        <div className="space-y-3 pt-2">
          <div>
            <label className="text-xs font-medium text-slate-700 block mb-1">Firm / Practice Name</label>
            <input
              value={onboardBiz}
              onChange={(e) => setOnboardBiz(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-slate-700 block mb-1">Category</label>
              <select
                value={onboardCat}
                onChange={(e) => setOnboardCat(e.target.value as PartnerCategoryCode)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {categories.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-slate-700 block mb-1">License / Reg Number</label>
              <input
                value={onboardReg}
                onChange={(e) => setOnboardReg(e.target.value)}
                placeholder="e.g. SLIA / IESL / CIDA #"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-slate-700 block mb-1">Primary District</label>
              <input
                value={onboardDistrict}
                onChange={(e) => setOnboardDistrict(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-700 block mb-1">Contact Phone</label>
              <input
                value={onboardPhone}
                onChange={(e) => setOnboardPhone(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>
          <div>
            <label className="text-xs font-medium text-slate-700 block mb-1">Practice Summary</label>
            <textarea
              rows={2}
              value={onboardBio}
              onChange={(e) => setOnboardBio(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
        </div>
      </Modal>

      {/* Submit Transparent Quotation Modal */}
      <Modal
        open={Boolean(quoteModalRequest)}
        title={`Submit Transparent Quote · ${quoteModalRequest?.requestCode || ""}`}
        onCancel={() => setQuoteModalRequest(null)}
        onOk={() => void handleSubmitQuotation()}
        okText="Submit Quotation"
      >
        <div className="space-y-3 pt-2">
          <div>
            <label className="text-xs font-medium text-slate-700 block mb-1">Partner Profile</label>
            <select
              value={qtPartnerId}
              onChange={(e) => setQtPartnerId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              {partners.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.businessName} ({p.categoryCode})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-medium text-slate-700 block mb-1">Scope Summary</label>
            <input
              value={qtScope}
              onChange={(e) => setQtScope(e.target.value)}
              placeholder="Itemized workmanship & deliverables"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="grid grid-cols-2 gap-3 tabular-nums">
            <div>
              <label className="text-xs font-medium text-slate-700 block mb-1">Partner Fee (LKR)</label>
              <input
                type="number"
                value={qtServiceFee}
                onChange={(e) => setQtServiceFee(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-700 block mb-1">Materials (LKR)</label>
              <input
                type="number"
                value={qtMaterialsFee}
                onChange={(e) => setQtMaterialsFee(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 tabular-nums">
            <div>
              <label className="text-xs font-medium text-slate-700 block mb-1">
                Disclosed Referral Fee (%)
              </label>
              <input
                type="number"
                value={qtFeePct}
                onChange={(e) => setQtFeePct(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-700 block mb-1">Delivery (Days)</label>
              <input
                type="number"
                value={qtDays}
                onChange={(e) => setQtDays(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={qtConflict}
              onChange={(e) => setQtConflict(e.target.checked)}
            />
            Declare related-party / conflict of interest
          </label>
          {qtConflict ? (
            <input
              value={qtConflictDetails}
              onChange={(e) => setQtConflictDetails(e.target.value)}
              placeholder="Explain declared conflict of interest"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          ) : null}
        </div>
      </Modal>

      {/* Report Dispute Modal */}
      <Modal
        open={Boolean(disputeOrder)}
        title={`Report Dispute · ${disputeOrder?.orderCode || ""}`}
        onCancel={() => setDisputeOrder(null)}
        onOk={() => void handleSubmitDispute()}
        okText="Submit Dispute"
      >
        <div className="space-y-3 pt-2">
          <div>
            <label className="text-xs font-medium text-slate-700 block mb-1">Dispute Category</label>
            <select
              value={disputeReason}
              onChange={(e) =>
                setDisputeReason(
                  e.target.value as
                    | "QUALITY"
                    | "DELAY"
                    | "PRICING_DISCREPANCY"
                    | "UNDISCLOSED_FEE"
                    | "CONFLICT_OF_INTEREST"
                )
              }
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="QUALITY">Workmanship / Deliverable Quality</option>
              <option value="DELAY">Schedule Delay</option>
              <option value="PRICING_DISCREPANCY">Pricing Discrepancy</option>
              <option value="UNDISCLOSED_FEE">Undisclosed Referral Charge</option>
              <option value="CONFLICT_OF_INTEREST">Undeclared Conflict of Interest</option>
            </select>
          </div>
          <div>
            <label className="text-xs font-medium text-slate-700 block mb-1">Details</label>
            <textarea
              rows={3}
              value={disputeDesc}
              onChange={(e) => setDisputeDesc(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
        </div>
      </Modal>

      {/* Review Modal */}
      <Modal
        open={Boolean(reviewOrder)}
        title={`Review Partner · ${reviewOrder?.partnerName || ""}`}
        onCancel={() => setReviewOrder(null)}
        onOk={() => void handleSubmitReview()}
        okText="Publish Review"
      >
        <div className="space-y-3 pt-2">
          <div>
            <label className="text-xs font-medium text-slate-700 block mb-1">Overall Rating (1–5)</label>
            <input
              type="number"
              min={1}
              max={5}
              value={reviewRating}
              onChange={(e) => setReviewRating(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-700 block mb-1">Customer Feedback</label>
            <textarea
              rows={3}
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
        </div>
      </Modal>
    </div>
  );
}
