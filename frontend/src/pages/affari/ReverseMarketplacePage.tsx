import { useCallback, useEffect, useState, type FormEvent } from "react";
import { App as AntdApp, Modal } from "antd";
import { FiLock, FiMapPin, FiPlus, FiSend, FiShield } from "react-icons/fi";
import AxiosConfig from "../../Context/AxiosConfig";
import { useAuth } from "../../Context/AuthContext";
import PageMetadata from "../../components/PageMetadata";
import { PROPERTY_TYPES, formatLkr } from "../../../../shared/affariDomain";

interface ReverseDemandItem {
  id: string;
  requirementCode: string;
  objective: "BUY" | "RENT" | "COMMERCIAL" | "INVEST";
  propertyTypes: string[];
  preferredLocation: string;
  alternativeLocations: string[];
  budgetMinLkr: number;
  budgetMaxLkr: number;
  timeframe: string;
  financingNeeded: boolean;
  notes: string;
  customerDisplayAlias?: string;
  status: string;
  expiresAt: string;
  responses: Array<{
    id: string;
    responderName: string;
    responderRole: string;
    propertySummary: string;
    offeredPriceLkr: number;
    location: string;
    offMarket: boolean;
  }>;
}

interface LocationDemandSummary {
  location: string;
  openRequests: number;
  avgMaxBudgetLkr: number;
}

export default function ReverseMarketplacePage() {
  const { message } = AntdApp.useApp();
  const { user } = useAuth();

  const [requirements, setRequirements] = useState<ReverseDemandItem[]>([]);
  const [locationSummary, setLocationSummary] = useState<LocationDemandSummary[]>([]);
  const [loading, setLoading] = useState(true);

  // Publish Requirement Modal
  const [publishOpen, setPublishOpen] = useState(false);
  const [objective, setObjective] = useState<"BUY" | "RENT" | "COMMERCIAL" | "INVEST">("BUY");
  const [propertyType, setPropertyType] = useState<string>(PROPERTY_TYPES[0]);
  const [preferredLocation, setPreferredLocation] = useState("Colombo 05 / Nawala");
  const [budgetMax, setBudgetMax] = useState("65000000");
  const [timeframe, setTimeframe] = useState("Within 90 days");
  const [notes, setNotes] = useState("");
  const [customerName, setCustomerName] = useState(user?.name || "");
  const [customerEmail, setCustomerEmail] = useState(user?.email || "");
  const [customerPhone, setCustomerPhone] = useState(user?.phone || "");
  const [submittingReq, setSubmittingReq] = useState(false);

  // Owner/Agent Match Response Modal
  const [replyTarget, setReplyTarget] = useState<ReverseDemandItem | null>(null);
  const [responderName, setResponderName] = useState(user?.name || "");
  const [responderRole, setResponderRole] = useState<"Owner" | "Authorised Agent" | "Developer">("Owner");
  const [propertySummary, setPropertySummary] = useState("");
  const [offeredPrice, setOfferedPrice] = useState("");
  const [offMarket, setOffMarket] = useState(true);
  const [submittingReply, setSubmittingReply] = useState(false);

  const loadDemands = useCallback(async () => {
    setLoading(true);
    try {
      const res = await AxiosConfig.get<{
        data?: ReverseDemandItem[];
        locationSummary?: LocationDemandSummary[];
      }>("/api/affari/requirements");
      setRequirements(Array.isArray(res.data?.data) ? res.data.data : []);
      setLocationSummary(Array.isArray(res.data?.locationSummary) ? res.data.locationSummary : []);
    } catch {
      message.error("Could not load reverse demand register.");
    } finally {
      setLoading(false);
    }
  }, [message]);

  useEffect(() => {
    loadDemands();
  }, [loadDemands]);

  const handlePublish = async (e: FormEvent) => {
    e.preventDefault();
    setSubmittingReq(true);
    try {
      const res = await AxiosConfig.post("/api/affari/requirements", {
        objective,
        propertyTypes: [propertyType],
        preferredLocation,
        budgetMaxLkr: Number(budgetMax),
        timeframe,
        notes,
        customerName,
        customerEmail,
        customerPhone,
        identityDisclosed: false,
      });
      message.success(res.data?.message || "Anonymous requirement published.");
      setPublishOpen(false);
      setNotes("");
      loadDemands();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        "Please complete all required fields.";
      message.error(msg);
    } finally {
      setSubmittingReq(false);
    }
  };

  const handleSubmitMatch = async (e: FormEvent) => {
    e.preventDefault();
    if (!replyTarget) return;
    setSubmittingReply(true);
    try {
      const res = await AxiosConfig.post(`/api/affari/requirements/${replyTarget.id}/respond`, {
        responderName,
        responderRole,
        propertySummary,
        offeredPriceLkr: Number(offeredPrice),
        location: replyTarget.preferredLocation,
        offMarket,
      });
      message.success(res.data?.message || "Off-market proposal submitted.");
      setReplyTarget(null);
      setPropertySummary("");
      setOfferedPrice("");
      loadDemands();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        "Please enter valid proposal details.";
      message.error(msg);
    } finally {
      setSubmittingReply(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
      <PageMetadata
        title="Reverse Property Marketplace | Affari Bridge Realtors"
        description="Publish structured property requirements anonymously and let verified owners, agents, and developers bring off-market properties to you."
        canonicalPath="/reverse-marketplace"
      />

      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
        {/* Makarovsky–Inspired Luminous Sky-Blue Architectural Hero Banner */}
        <section className="relative rounded-[28px] sm:rounded-[34px] overflow-hidden shadow-[0_26px_60px_-24px_rgba(29,78,216,0.34)] bg-gradient-to-b from-[#2784FF] via-[#58ABFF] to-[#0F1E3D]">
          <img
            src="/assets/about/facade.jpg"
            alt="Modern Sri Lankan residential architecture"
            className="absolute inset-0 w-full h-full object-cover object-center opacity-80"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#1455C0]/85 via-[#2574EB]/62 to-[#0F1E3D]/70"
          />

          <div className="relative z-10 px-6 sm:px-10 py-7 sm:py-9 flex flex-col lg:flex-row lg:items-end justify-between gap-5">
            <div className="max-w-2xl">
              <h1
                style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                className="text-[clamp(1.9rem,4.5vw,3.3rem)] font-extrabold tracking-[-0.03em] leading-[1.04] text-white uppercase m-0 drop-shadow-xs"
              >
                BUYER REQUESTS
              </h1>
              <p className="text-sm sm:text-[15px] text-white/92 mt-2 mb-0 max-w-xl leading-relaxed">
                Post what you need privately and receive direct property offers from verified owners.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setPublishOpen(true)}
              data-testid="open-publish-demand-btn"
              className="inline-flex items-center justify-center gap-2 h-11 px-6 rounded-full bg-white hover:bg-[#0F172A] text-[#0F1E3D] hover:text-white text-sm font-semibold cursor-pointer border border-white/90 transition-all shadow-lg whitespace-nowrap shrink-0"
            >
              <FiPlus className="text-base" />
              <span>Post Request</span>
            </button>
          </div>
        </section>

        {/* Demand Aggregation & Supply Shortage Strip */}
        {locationSummary.length > 0 && (
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <h2 className="text-xs font-semibold text-slate-500 mb-3 mt-0">
              Live Unfulfilled Demand by Location
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-100">
              {locationSummary.slice(0, 4).map((loc) => (
                <div key={loc.location} className="pt-2 sm:pt-0 sm:pl-4 first:pl-0">
                  <div className="text-sm font-bold text-[#0F1E3D]">{loc.location}</div>
                  <div className="text-xs text-slate-500 mt-1 tabular-nums">
                    {loc.openRequests} active brief{loc.openRequests > 1 ? "s" : ""} · Avg budget{" "}
                    <span className="font-mono font-semibold text-slate-800">
                      {formatLkr(loc.avgMaxBudgetLkr)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Open Anonymous Requirements */}
        {loading ? (
          <div className="space-y-4">
            {[1, 2].map((i) => (
              <div key={i} className="h-44 rounded-2xl bg-slate-200/70 animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="space-y-4">
            {requirements.map((req) => (
              <article
                key={req.id}
                data-testid={`requirement-card-${req.requirementCode}`}
                className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5"
              >
                <div className="space-y-2.5 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                    <span className="font-mono font-semibold text-[#1D4ED8]">
                      {req.requirementCode}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-slate-800">{req.objective}</span>
                    <span aria-hidden="true">·</span>
                    <span>{req.propertyTypes.join(", ")}</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 text-[#0D9488] font-medium">
                      <FiLock className="text-[11px]" />
                      <span>{req.customerDisplayAlias || "Verified Anonymous Client"}</span>
                    </span>
                  </div>

                  <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                    <h2 className="text-lg font-bold text-[#0F1E3D] m-0 inline-flex items-center gap-1.5">
                      <FiMapPin className="text-[#0D9488] text-base" />
                      <span>{req.preferredLocation}</span>
                    </h2>
                    <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                      {formatLkr(req.budgetMinLkr)} – {formatLkr(req.budgetMaxLkr)}
                    </span>
                  </div>

                  <p className="text-sm text-slate-600 m-0 leading-relaxed max-w-3xl">
                    {req.notes}
                  </p>

                  <div className="text-xs text-slate-500 flex flex-wrap gap-x-4 gap-y-1 tabular-nums">
                    <span>Target timeframe: {req.timeframe}</span>
                    <span>Expires: {req.expiresAt}</span>
                    <span>Owner/Agent responses: {req.responses.length}</span>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row lg:flex-col items-stretch gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setReplyTarget(req)}
                    className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-full bg-[#0F172A] hover:bg-gradient-to-r hover:from-[#1D4ED8] hover:to-[#0D9488] text-white text-xs font-semibold cursor-pointer border-0 transition-all shadow-sm whitespace-nowrap"
                  >
                    <FiSend />
                    <span>Propose Matching Property</span>
                  </button>
                  <div className="text-[11px] text-slate-500 text-center inline-flex items-center justify-center gap-1">
                    <FiShield className="text-[#16A34A]" />
                    <span>Off-market options supported</span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* Publish Requirement Modal */}
      <Modal
        title="Publish Anonymous Property Requirement"
        open={publishOpen}
        onCancel={() => setPublishOpen(false)}
        footer={null}
        centered
      >
        <form onSubmit={handlePublish} className="space-y-3 pt-2">
          <p className="text-xs text-slate-600 m-0">
            Your email and phone are stored securely for Affari Bridge matching notifications and are never exposed on the public demand feed.
          </p>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="req-obj" className="block text-xs font-semibold text-slate-700 mb-1">
                Objective
              </label>
              <select
                id="req-obj"
                value={objective}
                onChange={(e) => setObjective(e.target.value as "BUY" | "RENT" | "COMMERCIAL" | "INVEST")}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm bg-white"
              >
                <option value="BUY">Buy Property</option>
                <option value="RENT">Rent Property</option>
                <option value="COMMERCIAL">Commercial Space</option>
                <option value="INVEST">Investment Asset</option>
              </select>
            </div>
            <div>
              <label htmlFor="req-type" className="block text-xs font-semibold text-slate-700 mb-1">
                Property Type
              </label>
              <select
                id="req-type"
                value={propertyType}
                onChange={(e) => setPropertyType(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm bg-white"
              >
                {PROPERTY_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="req-loc" className="block text-xs font-semibold text-slate-700 mb-1">
                Preferred Location
              </label>
              <input
                id="req-loc"
                type="text"
                required
                value={preferredLocation}
                onChange={(e) => setPreferredLocation(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label htmlFor="req-budget" className="block text-xs font-semibold text-slate-700 mb-1">
                Max Budget (LKR)
              </label>
              <input
                id="req-budget"
                type="number"
                required
                min="10000"
                value={budgetMax}
                onChange={(e) => setBudgetMax(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm tabular-nums"
              />
            </div>
          </div>

          <div>
            <label htmlFor="req-notes" className="block text-xs font-semibold text-slate-700 mb-1">
              Detailed Requirements
            </label>
            <textarea
              id="req-notes"
              rows={3}
              required
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Bedrooms, land extent, road width, title expectations, school/commute proximity..."
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="req-name" className="block text-xs font-semibold text-slate-700 mb-1">
                Your Name (Protected)
              </label>
              <input
                id="req-name"
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label htmlFor="req-email" className="block text-xs font-semibold text-slate-700 mb-1">
                Your Email (Protected)
              </label>
              <input
                id="req-email"
                type="email"
                required
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="req-phone" className="block text-xs font-semibold text-slate-700 mb-1">
                Phone (Optional)
              </label>
              <input
                id="req-phone"
                type="tel"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label htmlFor="req-tf" className="block text-xs font-semibold text-slate-700 mb-1">
                Timeframe
              </label>
              <input
                id="req-tf"
                type="text"
                value={timeframe}
                onChange={(e) => setTimeframe(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submittingReq}
            data-testid="submit-reverse-demand-btn"
            className="w-full min-h-[42px] rounded-lg bg-[#1D4ED8] text-white font-semibold text-sm cursor-pointer border-0"
          >
            {submittingReq ? "Publishing..." : "Publish Anonymous Requirement"}
          </button>
        </form>
      </Modal>

      {/* Owner/Agent Match Response Modal */}
      <Modal
        title={replyTarget ? `Submit Match for ${replyTarget.requirementCode}` : "Submit Match"}
        open={Boolean(replyTarget)}
        onCancel={() => setReplyTarget(null)}
        footer={null}
        centered
      >
        <form onSubmit={handleSubmitMatch} className="space-y-3 pt-2">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="rep-name" className="block text-xs font-semibold text-slate-700 mb-1">
                Owner / Agent Name
              </label>
              <input
                id="rep-name"
                type="text"
                required
                value={responderName}
                onChange={(e) => setResponderName(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label htmlFor="rep-role" className="block text-xs font-semibold text-slate-700 mb-1">
                Role
              </label>
              <select
                id="rep-role"
                value={responderRole}
                onChange={(e) => setResponderRole(e.target.value as "Owner" | "Authorised Agent" | "Developer")}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm bg-white"
              >
                <option value="Owner">Direct Owner</option>
                <option value="Authorised Agent">Authorised Agent</option>
                <option value="Developer">Developer</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="rep-price" className="block text-xs font-semibold text-slate-700 mb-1">
              Proposed Price (LKR)
            </label>
            <input
              id="rep-price"
              type="number"
              required
              min="1000"
              value={offeredPrice}
              onChange={(e) => setOfferedPrice(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm tabular-nums"
            />
          </div>

          <div>
            <label htmlFor="rep-summary" className="block text-xs font-semibold text-slate-700 mb-1">
              Property Summary &amp; Verification Readiness
            </label>
            <textarea
              id="rep-summary"
              rows={3}
              required
              value={propertySummary}
              onChange={(e) => setPropertySummary(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={offMarket}
              onChange={(e) => setOffMarket(e.target.checked)}
            />
            <span>Private off-market property (share only with this matched client)</span>
          </label>

          <button
            type="submit"
            disabled={submittingReply}
            className="w-full min-h-[42px] rounded-lg bg-[#0F1E3D] text-white font-semibold text-sm cursor-pointer border-0"
          >
            {submittingReply ? "Sending Proposal..." : "Send Proposal to Client Inbox"}
          </button>
        </form>
      </Modal>
    </div>
  );
}
