import { useCallback, useEffect, useState } from "react";
import { App as AntdApp } from "antd";
import {
  FiPlus,
  FiSearch,
  FiFilter,
  FiCheckCircle,
  FiXCircle,
  FiClock,
  FiShield,
  FiMapPin,
  FiDollarSign,
  FiHome,
  FiSend,
  FiSliders,
  FiRefreshCw,
  FiAlertCircle,
  FiCheck,
  FiX,
  FiAward,
  FiInfo,
  FiLock,
  FiCompass,
} from "react-icons/fi";
import PageMetadata from "../../components/PageMetadata";
import { useAuth } from "../../Context/AuthContext";
import {
  type CustomerRequirementRecord,
  type PropertyMatchRecord,
  type RequirementOfferRecord,
  type MatchingWeightsConfig,
  type CustomerRequirementPurpose,
  type FinancingStatus,
  DEFAULT_MATCHING_WEIGHTS,
} from "../../../../shared/requirementMarketplaceDomain";

const SRI_LANKA_CITIES = [
  "Colombo 07",
  "Colombo 03",
  "Colombo 04",
  "Colombo 05",
  "Rajagiriya",
  "Battaramulla",
  "Nawala",
  "Nugegoda",
  "Dehiwala",
  "Mount Lavinia",
  "Kandy",
  "Galle Fort",
  "Negombo",
  "Wattala",
];

const PROPERTY_CATEGORIES = [
  "RESIDENTIAL",
  "COMMERCIAL",
  "INDUSTRIAL",
  "AGRICULTURAL",
  "HOSPITALITY",
  "WAREHOUSE",
  "OFFICE",
  "RETAIL",
  "APARTMENT",
  "CONDOMINIUM",
  "DEVELOPMENT",
];

const COMMON_FACILITIES = [
  { key: "three_phase_electricity", label: "Three-Phase Electricity" },
  { key: "security_24_7", label: "24/7 Security" },
  { key: "standby_generator", label: "Full Standby Generator" },
  { key: "swimming_pool", label: "Swimming Pool" },
  { key: "gym", label: "Gymnasium" },
  { key: "ocean_view", label: "Ocean / Scenic View" },
  { key: "lift", label: "Elevator / Passenger Lift" },
  { key: "parking_dedicated", label: "Dedicated Parking" },
];

const COMMON_CONDITIONS = [
  "Clear deed with COC",
  "Min 20ft road access",
  "Level 4+ Verified Ownership",
  "UDA Development Clearance",
  "Single Owner / Clear Pedigree",
  "Immediate Handover",
];

export default function ReverseMarketplacePage() {
  const { message } = AntdApp.useApp();
  const { user } = useAuth();
  const isAdmin = user?.role === "admin" || user?.role === "staff";

  // State
  const [requirements, setRequirements] = useState<CustomerRequirementRecord[]>([]);
  const [selectedReq, setSelectedReq] = useState<CustomerRequirementRecord | null>(null);
  const [matches, setMatches] = useState<PropertyMatchRecord[]>([]);
  const [offers, setOffers] = useState<RequirementOfferRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"marketplace" | "matches" | "offers" | "weights">("marketplace");

  // Filters
  const [purposeFilter, setPurposeFilter] = useState<string>("");
  const [typeFilter, setTypeFilter] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Publish Requirement Modal
  const [showPublishModal, setShowPublishModal] = useState(false);
  const [pubTitle, setPubTitle] = useState("");
  const [pubPurpose, setPubPurpose] = useState<CustomerRequirementPurpose>("BUY");
  const [pubPropertyType, setPubPropertyType] = useState("RESIDENTIAL");
  const [pubSubtype, setPubSubtype] = useState("Apartment");
  const [pubMinBudget, setPubMinBudget] = useState("100000000");
  const [pubMaxBudget, setPubMaxBudget] = useState("150000000");
  const [pubCity, setPubCity] = useState("Colombo 07");
  const [pubRadius, setPubRadius] = useState(5.0);
  const [pubMinSize, setPubMinSize] = useState("2000");
  const [pubSizeUnit, setPubSizeUnit] = useState("sqft");
  const [pubBedrooms, setPubBedrooms] = useState(3);
  const [pubBathrooms, setPubBathrooms] = useState(2);
  const [pubParking, setPubParking] = useState(2);
  const [pubFinancing, setPubFinancing] = useState<FinancingStatus>("PRE_APPROVED");
  const [pubDate, setPubDate] = useState("2026-05-31");
  const [pubSelectedFacilities, setPubSelectedFacilities] = useState<string[]>([
    "three_phase_electricity",
    "security_24_7",
  ]);
  const [pubSelectedConditions, setPubSelectedConditions] = useState<string[]>([
    "Clear deed with COC",
    "Min 20ft road access",
  ]);
  const [pubNotes, setPubNotes] = useState("");
  const [pubCustomerName, setPubCustomerName] = useState(user?.name || "Verified Client");
  const [pubCustomerEmail, setPubCustomerEmail] = useState(user?.email || "buyer@affaribridge.lk");
  const [pubCustomerPhone, setPubCustomerPhone] = useState(user?.phone || "+94 77 000 0000");
  const [publishing, setPublishing] = useState(false);

  // Submit Offer Modal
  const [showOfferModal, setShowOfferModal] = useState(false);
  const [offerReq, setOfferReq] = useState<CustomerRequirementRecord | null>(null);
  const [offerPropertyId, setOfferPropertyId] = useState("prop-01");
  const [offerPrice, setOfferPrice] = useState("280000000");
  const [offerPitch, setOfferPitch] = useState("");
  const [offerHandoverDate, setOfferHandoverDate] = useState("2026-04-15");
  const [offerRespondentRole, setOfferRespondentRole] = useState<"PROPERTY_OWNER" | "VERIFIED_AGENT" | "BROKER">("VERIFIED_AGENT");
  const [offerRespondentName, setOfferRespondentName] = useState(user?.name || "Licensed Real Estate Partner");
  const [submittingOffer, setSubmittingOffer] = useState(false);

  // Match Explanation Detail Modal
  const [selectedMatchForDetail, setSelectedMatchForDetail] = useState<PropertyMatchRecord | null>(null);

  // Admin Matching Weights
  const [weights, setWeights] = useState<MatchingWeightsConfig>(DEFAULT_MATCHING_WEIGHTS);
  const [savingWeights, setSavingWeights] = useState(false);
  const [recalculating, setRecalculating] = useState(false);

  // 1. Fetch Requirements & Matching Weights
  const fetchRequirements = useCallback(async () => {
    try {
      setLoading(true);
      const queryParams = new URLSearchParams();
      if (purposeFilter) queryParams.set("purpose", purposeFilter);
      if (typeFilter) queryParams.set("propertyType", typeFilter);
      if (searchQuery) queryParams.set("search", searchQuery);

      const res = await fetch(`/api/v1/requirements?${queryParams.toString()}`);
      const data = await res.json();
      if (res.ok) {
        setRequirements(data.requirements || []);
        if (data.requirements?.length > 0 && !selectedReq) {
          setSelectedReq(data.requirements[0]);
        }
      }
    } catch {
      message.error("Failed to load customer requirements.");
    } finally {
      setLoading(false);
    }
  }, [purposeFilter, typeFilter, searchQuery, selectedReq, message]);

  const fetchWeights = useCallback(async () => {
    try {
      const res = await fetch("/api/v1/admin/matching/weights");
      const data = await res.json();
      if (res.ok && data.weights) {
        setWeights(data.weights);
      }
    } catch {
      // fallback to default
    }
  }, []);

  useEffect(() => {
    fetchRequirements();
    fetchWeights();
  }, [fetchRequirements, fetchWeights]);

  // 2. Fetch Matches & Offers for Selected Requirement
  useEffect(() => {
    if (!selectedReq) return;
    const loadDetails = async () => {
      try {
        const [matchRes, offerRes] = await Promise.all([
          fetch(`/api/v1/requirements/${selectedReq.id}/matches`),
          fetch(`/api/v1/requirements/${selectedReq.id}/offers`),
        ]);
        const matchData = await matchRes.json();
        const offerData = await offerRes.json();
        if (matchRes.ok) setMatches(matchData.matches || []);
        if (offerRes.ok) setOffers(offerData.offers || []);
      } catch {
        // silent
      }
    };
    loadDetails();
  }, [selectedReq]);

  // 3. Publish New Requirement
  const handlePublishRequirement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pubTitle.trim() || !pubMaxBudget) {
      message.error("Please provide title and budget.");
      return;
    }

    try {
      setPublishing(true);
      const res = await fetch("/api/v1/requirements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: pubTitle,
          purpose: pubPurpose,
          propertyType: pubPropertyType,
          propertySubtype: pubSubtype,
          minBudget: Number(pubMinBudget),
          maxBudget: Number(pubMaxBudget),
          currency: "LKR",
          minSize: Number(pubMinSize),
          sizeUnit: pubSizeUnit,
          bedroomsMin: pubBedrooms,
          bathroomsMin: pubBathrooms,
          parkingMin: pubParking,
          preferredTransactionDate: pubDate,
          financingStatus: pubFinancing,
          nonNegotiableConditions: pubSelectedConditions,
          locations: [
            {
              city: pubCity,
              maxDistanceKm: pubRadius,
              priority: "PRIMARY",
            },
          ],
          features: pubSelectedFacilities.map((fKey) => {
            const fac = COMMON_FACILITIES.find((c) => c.key === fKey);
            return {
              featureKey: fKey,
              featureLabel: fac?.label || fKey,
              isMandatory: true,
              importanceWeight: 5,
            };
          }),
          notes: pubNotes,
          customerName: pubCustomerName,
          customerEmail: pubCustomerEmail,
          customerPhone: pubCustomerPhone,
        }),
      });

      const data = await res.json();
      if (res.ok) {
        message.success(data.message || "Requirement published successfully!");
        setShowPublishModal(false);
        setPubTitle("");
        setPubNotes("");
        await fetchRequirements();
        if (data.requirement) {
          setSelectedReq(data.requirement);
          setActiveTab("matches");
        }
      } else {
        message.error(data.error || "Failed to publish requirement.");
      }
    } catch {
      message.error("Network error submitting requirement.");
    } finally {
      setPublishing(false);
    }
  };

  // 4. Submit Offer (With Anti-Spam & Duplicate Checks)
  const handleSubmitOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!offerReq) return;
    if (!offerPitch.trim() || !offerPrice) {
      message.error("Price and pitch message are required.");
      return;
    }

    try {
      setSubmittingOffer(true);
      const res = await fetch("/api/v1/requirement-offers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requirementId: offerReq.id,
          propertyId: offerPropertyId,
          offeredPrice: Number(offerPrice),
          currency: "LKR",
          pitchMessage: offerPitch,
          proposedTransactionDate: offerHandoverDate,
          respondentRole: offerRespondentRole,
          respondentName: offerRespondentName,
          respondentVerificationBadge: "CERTIFIED_AGENT",
        }),
      });

      const data = await res.json();
      if (res.ok) {
        message.success(data.message || "Proposal submitted successfully!");
        setShowOfferModal(false);
        setOfferPitch("");
        // Reload offers
        const offerRes = await fetch(`/api/v1/requirements/${offerReq.id}/offers`);
        const offerData = await offerRes.json();
        if (offerRes.ok) setOffers(offerData.offers || []);
      } else {
        if (data.error === "DUPLICATE_OFFER") {
          message.warning(`Duplicate Blocked: ${data.message}`);
        } else {
          message.error(data.message || data.error || "Failed to submit proposal.");
        }
      }
    } catch {
      message.error("Network error submitting proposal.");
    } finally {
      setSubmittingOffer(false);
    }
  };

  // 5. Match Feedback Actions (Shortlist, Dismiss, Request Info)
  const handleMatchFeedback = async (matchId: string, feedbackType: string) => {
    try {
      const res = await fetch(`/api/v1/matches/${matchId}/feedback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ feedbackType }),
      });
      const data = await res.json();
      if (res.ok) {
        message.success(data.message || `Match marked as ${feedbackType}.`);
        if (selectedReq) {
          const matchRes = await fetch(`/api/v1/requirements/${selectedReq.id}/matches`);
          const matchData = await matchRes.json();
          if (matchRes.ok) setMatches(matchData.matches || []);
        }
      } else {
        message.error(data.error || "Failed to update match.");
      }
    } catch {
      message.error("Network error updating match.");
    }
  };

  // 6. Offer Status Action (Accept, Reject, Shortlist)
  const handleOfferStatus = async (offerId: string, status: string) => {
    try {
      const res = await fetch(`/api/v1/requirement-offers/${offerId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (res.ok) {
        message.success(data.message || `Proposal ${status}.`);
        if (selectedReq) {
          const offerRes = await fetch(`/api/v1/requirements/${selectedReq.id}/offers`);
          const offerData = await offerRes.json();
          if (offerRes.ok) setOffers(offerData.offers || []);
        }
      } else {
        message.error(data.error || "Failed to update proposal status.");
      }
    } catch {
      message.error("Network error updating proposal.");
    }
  };

  // 7. Save Admin Weights & Recalculate
  const handleSaveWeights = async () => {
    try {
      setSavingWeights(true);
      const res = await fetch("/api/v1/admin/matching/weights", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...weights,
          recalculateImmediately: true,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        message.success("Matching weights saved and all matches recalculated!");
        await fetchRequirements();
        if (selectedReq) {
          const matchRes = await fetch(`/api/v1/requirements/${selectedReq.id}/matches`);
          const matchData = await matchRes.json();
          if (matchRes.ok) setMatches(matchData.matches || []);
        }
      } else {
        message.error(data.error || "Failed to update weights.");
      }
    } catch {
      message.error("Network error saving weights.");
    } finally {
      setSavingWeights(false);
    }
  };

  // 8. Manual Recalculate Trigger
  const handleRecalculateMatches = async () => {
    try {
      setRecalculating(true);
      const res = await fetch("/api/v1/matches/recalculate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ triggeredBy: "MARKETPLACE_UI_TRIGGER" }),
      });
      const data = await res.json();
      if (res.ok) {
        message.success(
          `Recalculation complete in ${data.job?.executionDurationMs}ms! Found ${data.job?.matchesFound} matches.`
        );
        await fetchRequirements();
        if (selectedReq) {
          const matchRes = await fetch(`/api/v1/requirements/${selectedReq.id}/matches`);
          const matchData = await matchRes.json();
          if (matchRes.ok) setMatches(matchData.matches || []);
        }
      } else {
        message.error(data.error || "Failed to recalculate matches.");
      }
    } catch {
      message.error("Network error during recalculation.");
    } finally {
      setRecalculating(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      <PageMetadata
        title="Property Requirement Marketplace & AI Matching | AFFARI BRIDGE"
        description="Publish your buyer, tenant, or investor property requirements and receive matched, legally-verified real estate proposals."
      />

      {/* Hero Header */}
      <section className="bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 text-white py-12 px-4 sm:px-6 lg:px-8 border-b border-blue-900/40">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-400/30 text-blue-300 text-xs font-semibold">
              <FiShield className="w-3.5 h-3.5" />
              <span>Reverse Demand Engine • Privacy-Shielded Marketplace</span>
            </div>
            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
              Intelligent Property Requirement Marketplace
            </h1>
            <p className="text-slate-300 text-xs sm:text-sm max-w-2xl leading-relaxed">
              Don't just search pre-existing listings. Buyers, tenants, and institutional investors publish their
              exact specifications with hard constraints and receive verified proposals from certified agents and owners.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setShowPublishModal(true)}
              className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-xl shadow-lg shadow-blue-600/30 flex items-center gap-2 transition"
            >
              <FiPlus className="w-4 h-4" /> Publish Property Requirement
            </button>
            <button
              type="button"
              onClick={handleRecalculateMatches}
              disabled={recalculating}
              className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold rounded-xl flex items-center gap-2 transition"
            >
              <FiRefreshCw className={`w-3.5 h-3.5 ${recalculating ? "animate-spin text-blue-400" : ""}`} />
              <span>{recalculating ? "Recalculating..." : "Recalculate Engine"}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Main Body */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-3">
          <div className="flex gap-2">
            {[
              { id: "marketplace", label: "Published Requirements", icon: FiCompass, badge: requirements.length },
              { id: "matches", label: "Matched Properties", icon: FiHome, badge: matches.length },
              { id: "offers", label: "Agent & Owner Proposals", icon: FiSend, badge: offers.length },
              { id: "weights", label: "Matching Weights & Criteria", icon: FiSliders },
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id as typeof activeTab)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition ${
                    isActive
                      ? "bg-blue-600 text-white shadow-md shadow-blue-500/20"
                      : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                  {tab.badge !== undefined && (
                    <span
                      className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                        isActive ? "bg-blue-800 text-white" : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Quick Active Requirement Indicator */}
          {selectedReq && (
            <div className="flex items-center gap-2 bg-blue-50 border border-blue-200 px-3 py-1.5 rounded-xl text-xs">
              <span className="text-slate-500">Inspecting:</span>
              <span className="font-bold text-blue-900">{selectedReq.requirementCode}</span>
              <span className="text-slate-400">|</span>
              <span className="text-blue-800 truncate max-w-xs">{selectedReq.title}</span>
            </div>
          )}
        </div>

        {/* TAB 1: REQUIREMENTS MARKETPLACE BROWSER */}
        {activeTab === "marketplace" && (
          <div className="space-y-6">
            {/* Filter Bar */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row items-center justify-between gap-3">
              <div className="relative flex-1 w-full">
                <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search requirements by code, title, district, or municipality..."
                  className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-blue-600 focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
                <select
                  value={purposeFilter}
                  onChange={(e) => setPurposeFilter(e.target.value)}
                  className="px-3 py-2 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-blue-600"
                >
                  <option value="">All Purposes</option>
                  <option value="BUY">BUY</option>
                  <option value="RENT">RENT</option>
                  <option value="LEASE">LEASE</option>
                  <option value="INVEST">INVEST</option>
                </select>

                <select
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value)}
                  className="px-3 py-2 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-blue-600"
                >
                  <option value="">All Property Types</option>
                  {PROPERTY_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={fetchRequirements}
                  className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow"
                >
                  <FiFilter className="w-3.5 h-3.5" /> Filter
                </button>
              </div>
            </div>

            {/* Requirements Grid */}
            {loading ? (
              <div className="text-center py-12 text-xs text-slate-400">Loading requirements...</div>
            ) : requirements.length === 0 ? (
              <div className="text-center py-16 bg-white rounded-2xl border border-dashed border-slate-200 space-y-3">
                <FiCompass className="w-10 h-10 text-slate-300 mx-auto" />
                <p className="font-semibold text-slate-700 text-sm">No property requirements match current filters.</p>
                <button
                  type="button"
                  onClick={() => setShowPublishModal(true)}
                  className="px-4 py-2 bg-blue-600 text-white rounded-xl text-xs font-bold"
                >
                  Publish First Requirement
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {requirements.map((req) => {
                  const isSelected = selectedReq?.id === req.id;
                  const loc = req.locations?.[0];
                  return (
                    <div
                      key={req.id}
                      onClick={() => setSelectedReq(req)}
                      className={`bg-white rounded-2xl p-5 border transition cursor-pointer flex flex-col justify-between space-y-4 shadow-sm hover:shadow-md ${
                        isSelected ? "border-blue-600 ring-2 ring-blue-500/20" : "border-slate-200"
                      }`}
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wide uppercase ${
                              req.purpose === "BUY"
                                ? "bg-blue-100 text-blue-800"
                                : req.purpose === "INVEST"
                                ? "bg-amber-100 text-amber-800"
                                : "bg-emerald-100 text-emerald-800"
                            }`}
                          >
                            {req.purpose} • {req.propertyType}
                          </span>
                          <span className="text-[10px] font-mono font-bold text-slate-400">{req.requirementCode}</span>
                        </div>

                        <div>
                          <h3 className="font-bold text-slate-900 text-sm line-clamp-2 leading-snug">{req.title}</h3>
                          <div className="flex items-center gap-1.5 text-slate-500 text-xs mt-1">
                            <FiMapPin className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                            <span>
                              {loc?.city || "Colombo"} {loc?.maxDistanceKm ? `(±${loc.maxDistanceKm}km)` : ""}
                            </span>
                          </div>
                        </div>

                        {/* Masked Customer Identity */}
                        <div className="flex items-center gap-2 p-2 bg-slate-50 rounded-xl border border-slate-100 text-xs">
                          <FiLock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <div className="truncate">
                            <span className="text-slate-500 text-[11px] block">Client Identity (Shielded)</span>
                            <span className="font-bold text-slate-800">{req.customerMaskedAlias}</span>
                          </div>
                        </div>

                        {/* Specs */}
                        <div className="grid grid-cols-2 gap-2 text-xs pt-1">
                          <div className="p-2 rounded-lg bg-slate-50 border border-slate-100">
                            <span className="text-[10px] text-slate-400 block">Budget Ceiling</span>
                            <span className="font-bold text-slate-900">
                              LKR {(req.maxBudget / 1_000_000).toFixed(1)}M
                            </span>
                          </div>
                          <div className="p-2 rounded-lg bg-slate-50 border border-slate-100">
                            <span className="text-[10px] text-slate-400 block">Min Size</span>
                            <span className="font-bold text-slate-900">
                              {req.minSize ? `${req.minSize.toLocaleString()} ${req.sizeUnit}` : "Flexible"}
                            </span>
                          </div>
                        </div>

                        {/* Non-negotiables tags */}
                        {req.nonNegotiableConditions && req.nonNegotiableConditions.length > 0 && (
                          <div className="space-y-1">
                            <span className="text-[10px] font-bold text-rose-700 block uppercase tracking-wider">
                              Hard Conditions:
                            </span>
                            <div className="flex flex-wrap gap-1">
                              {req.nonNegotiableConditions.slice(0, 2).map((c, idx) => (
                                <span
                                  key={idx}
                                  className="px-2 py-0.5 bg-rose-50 border border-rose-200 text-rose-800 rounded-md text-[10px] font-medium"
                                >
                                  {c}
                                </span>
                              ))}
                              {req.nonNegotiableConditions.length > 2 && (
                                <span className="text-[10px] text-slate-400">
                                  +{req.nonNegotiableConditions.length - 2} more
                                </span>
                              )}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Card Footer Actions */}
                      <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                        <div className="flex items-center gap-3">
                          <span className="text-blue-700 font-bold flex items-center gap-1">
                            <FiHome className="w-3.5 h-3.5" /> {req.matchCount} Matches
                          </span>
                          <span className="text-emerald-700 font-bold flex items-center gap-1">
                            <FiSend className="w-3.5 h-3.5" /> {req.offerCount} Offers
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedReq(req);
                              setActiveTab("matches");
                            }}
                            className="px-2.5 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg font-semibold text-xs transition"
                          >
                            Matches
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setOfferReq(req);
                              setShowOfferModal(true);
                            }}
                            className="px-2.5 py-1 bg-slate-900 hover:bg-slate-800 text-white rounded-lg font-semibold text-xs shadow transition"
                          >
                            Submit Offer
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: MATCHED PROPERTIES & HUMAN EXPLANATION */}
        {activeTab === "matches" && (
          <div className="space-y-6">
            {!selectedReq ? (
              <div className="text-center py-12 bg-white rounded-2xl border border-slate-200">
                <p className="text-xs text-slate-500">Please select a requirement first to inspect calculated matches.</p>
              </div>
            ) : (
              <div className="space-y-6">
                {/* Active Requirement Header */}
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-800 text-[10px] font-bold">
                        {selectedReq.requirementCode}
                      </span>
                      <span className="text-xs text-slate-400 font-medium">
                        Target Date: {selectedReq.preferredTransactionDate || "Immediate"}
                      </span>
                    </div>
                    <h2 className="text-base font-bold text-slate-900">{selectedReq.title}</h2>
                    <p className="text-xs text-slate-500">
                      Client: <span className="font-semibold text-slate-700">{selectedReq.customerMaskedAlias}</span> •{" "}
                      Financing: <span className="font-semibold text-slate-700">{selectedReq.financingStatus}</span>
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setOfferReq(selectedReq);
                        setShowOfferModal(true);
                      }}
                      className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow flex items-center gap-1.5"
                    >
                      <FiSend className="w-3.5 h-3.5" /> Submit Property Proposal
                    </button>
                  </div>
                </div>

                {/* Match Cards */}
                {matches.length === 0 ? (
                  <div className="text-center py-12 bg-white rounded-2xl border border-dashed border-slate-200 space-y-2">
                    <FiAlertCircle className="w-8 h-8 text-amber-500 mx-auto" />
                    <p className="font-semibold text-slate-800 text-sm">No properties meet current matching threshold.</p>
                    <p className="text-xs text-slate-500 max-w-md mx-auto">
                      Hard constraints may have filtered out listings due to budget ceiling, purpose mismatch, or missing mandatory features.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {matches.map((match) => {
                      const exp = match.explanation;
                      return (
                        <div
                          key={match.id}
                          className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4 hover:shadow-md transition"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="space-y-1">
                              <div className="flex items-center gap-2">
                                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                                  ✓ Hard Constraints Passed
                                </span>
                                {match.verificationLevel >= 5 && (
                                  <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 text-[10px] font-bold flex items-center gap-1">
                                    <FiAward className="w-3 h-3" /> Level {match.verificationLevel} Legal Verified
                                  </span>
                                )}
                              </div>
                              <h3 className="font-bold text-slate-900 text-sm leading-snug">{match.propertyTitle}</h3>
                              <p className="text-xs text-slate-500">{match.propertyCity}</p>
                            </div>

                            {/* Overall Score Badge */}
                            <div className="text-right shrink-0">
                              <div className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-extrabold text-base shadow">
                                {match.overallScore}%
                              </div>
                              <span className="text-[10px] text-slate-400 font-semibold block mt-0.5">Match Score</span>
                            </div>
                          </div>

                          {/* Natural Language Explanation Summary */}
                          <div className="p-3 bg-blue-50/60 rounded-xl border border-blue-100 text-xs space-y-2">
                            <div className="font-bold text-blue-950 flex items-center gap-1.5">
                              <FiInfo className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                              <span>{exp.summary}</span>
                            </div>

                            {/* Key Highlights */}
                            {exp.highlights && exp.highlights.length > 0 && (
                              <ul className="space-y-1 pl-5 list-disc text-[11px] text-slate-700">
                                {exp.highlights.slice(0, 3).map((hl, idx) => (
                                  <li key={idx}>{hl}</li>
                                ))}
                              </ul>
                            )}

                            {/* Advisories if any */}
                            {exp.advisories && exp.advisories.length > 0 && (
                              <div className="pt-1 text-[11px] text-amber-800 font-medium">
                                ⚠ Note: {exp.advisories.join("; ")}
                              </div>
                            )}
                          </div>

                          {/* 8-Category Mini Score Badges */}
                          <div className="grid grid-cols-4 gap-2 text-center text-[10px]">
                            <div className="p-1.5 rounded-lg bg-slate-50 border border-slate-100">
                              <span className="text-slate-400 block">Budget</span>
                              <span className="font-bold text-slate-800">{match.budgetScore}%</span>
                            </div>
                            <div className="p-1.5 rounded-lg bg-slate-50 border border-slate-100">
                              <span className="text-slate-400 block">Location</span>
                              <span className="font-bold text-slate-800">{match.locationScore}%</span>
                            </div>
                            <div className="p-1.5 rounded-lg bg-slate-50 border border-slate-100">
                              <span className="text-slate-400 block">Type</span>
                              <span className="font-bold text-slate-800">{match.typeScore}%</span>
                            </div>
                            <div className="p-1.5 rounded-lg bg-slate-50 border border-slate-100">
                              <span className="text-slate-400 block">Legal</span>
                              <span className="font-bold text-slate-800">{match.verificationScore}%</span>
                            </div>
                          </div>

                          {/* Action Buttons */}
                          <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                            <button
                              type="button"
                              onClick={() => setSelectedMatchForDetail(match)}
                              className="text-blue-600 hover:text-blue-700 font-semibold text-xs flex items-center gap-1"
                            >
                              <span>View Full Breakdown</span>
                            </button>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleMatchFeedback(match.id, "SHORTLISTED")}
                                className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-lg font-semibold text-xs flex items-center gap-1"
                              >
                                <FiCheck className="w-3.5 h-3.5" /> Shortlist
                              </button>
                              <button
                                type="button"
                                onClick={() => handleMatchFeedback(match.id, "REJECTED")}
                                className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-lg font-semibold text-xs flex items-center gap-1"
                              >
                                <FiX className="w-3.5 h-3.5" /> Dismiss
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: AGENT & OWNER PROPOSALS / OFFERS */}
        {activeTab === "offers" && (
          <div className="space-y-6">
            {!selectedReq ? (
              <div className="text-center py-12 bg-white rounded-2xl border border-slate-200">
                <p className="text-xs text-slate-500">Please select a requirement to inspect received proposals.</p>
              </div>
            ) : (
              <div className="space-y-6">
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
                  <div>
                    <h2 className="font-bold text-slate-900 text-base">
                      Received Proposals for {selectedReq.requirementCode}
                    </h2>
                    <p className="text-xs text-slate-500">
                      Private client credentials are shielded. Property owners and authorized brokers respond directly.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setOfferReq(selectedReq);
                      setShowOfferModal(true);
                    }}
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow flex items-center gap-1.5"
                  >
                    <FiSend className="w-3.5 h-3.5" /> Submit New Proposal
                  </button>
                </div>

                {offers.length === 0 ? (
                  <div className="text-center py-12 bg-white rounded-2xl border border-dashed border-slate-200 space-y-2">
                    <FiClock className="w-8 h-8 text-slate-300 mx-auto" />
                    <p className="font-semibold text-slate-700 text-sm">No offers received yet.</p>
                    <p className="text-xs text-slate-500">Approved agents and property owners will review this requirement.</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {offers.map((offer) => (
                      <div
                        key={offer.id}
                        className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4"
                      >
                        <div className="space-y-2 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-900 text-sm">{offer.respondentName}</span>
                            <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 text-[10px] font-bold">
                              {offer.respondentRole}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                offer.status === "ACCEPTED"
                                  ? "bg-emerald-100 text-emerald-800"
                                  : offer.status === "SHORTLISTED"
                                  ? "bg-indigo-100 text-indigo-800"
                                  : offer.status === "REJECTED"
                                  ? "bg-rose-100 text-rose-800"
                                  : "bg-amber-100 text-amber-800"
                              }`}
                            >
                              Status: {offer.status}
                            </span>
                          </div>

                          <div className="text-xs text-slate-600">
                            Offered Property:{" "}
                            <span className="font-bold text-slate-900">{offer.propertySummary?.title || offer.propertyId}</span>
                            {offer.propertySummary?.city && ` (${offer.propertySummary.city})`}
                          </div>

                          <p className="text-xs text-slate-700 bg-slate-50 p-2.5 rounded-xl border border-slate-100 italic">
                            "{offer.pitchMessage}"
                          </p>

                          <div className="flex items-center gap-4 text-xs text-slate-500">
                            <span>
                              Price: <strong className="text-slate-900">LKR {offer.offeredPrice.toLocaleString()}</strong>
                            </span>
                            {offer.proposedTransactionDate && (
                              <span>
                                Handover: <strong className="text-slate-900">{offer.proposedTransactionDate}</strong>
                              </span>
                            )}
                            <span className="text-[10px] text-slate-400 font-mono">
                              Fingerprint: {offer.duplicateFingerprint.slice(0, 16)}...
                            </span>
                          </div>
                        </div>

                        {/* Customer Decision Actions */}
                        <div className="flex md:flex-col gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleOfferStatus(offer.id, "ACCEPTED")}
                            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow flex items-center gap-1"
                          >
                            <FiCheck className="w-3.5 h-3.5" /> Accept Proposal
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOfferStatus(offer.id, "SHORTLISTED")}
                            className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-xl text-xs font-semibold flex items-center gap-1"
                          >
                            <FiCheckCircle className="w-3.5 h-3.5" /> Shortlist
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOfferStatus(offer.id, "REJECTED")}
                            className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-xl text-xs font-semibold flex items-center gap-1"
                          >
                            <FiXCircle className="w-3.5 h-3.5" /> Reject
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: MATCHING WEIGHTS & CRITERIA ENGINE */}
        {activeTab === "weights" && (
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <FiSliders className="w-4 h-4 text-blue-600" />
                  Configurable Matching Weights & Eligibility Formula
                </h2>
                <p className="text-xs text-slate-500">
                  Control the weighted formula applied across requirements and listings. Changes trigger live recalculation.
                </p>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleSaveWeights}
                  disabled={savingWeights}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow"
                >
                  {savingWeights ? "Saving..." : "Save Weights & Recalculate"}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Sliders */}
              <div className="space-y-4">
                <div>
                  <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                    <span>Budget Compatibility Weight</span>
                    <span className="text-blue-600 font-bold">{weights.budgetWeight}%</span>
                  </div>
                  <input
                    type="range"
                    min="5"
                    max="50"
                    value={weights.budgetWeight}
                    onChange={(e) => setWeights({ ...weights, budgetWeight: Number(e.target.value) })}
                    className="w-full accent-blue-600"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                    <span>Location Proximity & Municipality Weight</span>
                    <span className="text-blue-600 font-bold">{weights.locationWeight}%</span>
                  </div>
                  <input
                    type="range"
                    min="5"
                    max="50"
                    value={weights.locationWeight}
                    onChange={(e) => setWeights({ ...weights, locationWeight: Number(e.target.value) })}
                    className="w-full accent-blue-600"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                    <span>Property Type & Subtype Weight</span>
                    <span className="text-blue-600 font-bold">{weights.propertyTypeWeight}%</span>
                  </div>
                  <input
                    type="range"
                    min="5"
                    max="30"
                    value={weights.propertyTypeWeight}
                    onChange={(e) => setWeights({ ...weights, propertyTypeWeight: Number(e.target.value) })}
                    className="w-full accent-blue-600"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                    <span>Size & Land/Building Area Weight</span>
                    <span className="text-blue-600 font-bold">{weights.sizeWeight}%</span>
                  </div>
                  <input
                    type="range"
                    min="5"
                    max="30"
                    value={weights.sizeWeight}
                    onChange={(e) => setWeights({ ...weights, sizeWeight: Number(e.target.value) })}
                    className="w-full accent-blue-600"
                  />
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                    <span>Required Facilities & Amenities Weight</span>
                    <span className="text-blue-600 font-bold">{weights.requiredFeaturesWeight}%</span>
                  </div>
                  <input
                    type="range"
                    min="5"
                    max="30"
                    value={weights.requiredFeaturesWeight}
                    onChange={(e) => setWeights({ ...weights, requiredFeaturesWeight: Number(e.target.value) })}
                    className="w-full accent-blue-600"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                    <span>Legal Verification Level & Digital Passport Weight</span>
                    <span className="text-blue-600 font-bold">{weights.verificationLevelWeight}%</span>
                  </div>
                  <input
                    type="range"
                    min="5"
                    max="30"
                    value={weights.verificationLevelWeight}
                    onChange={(e) => setWeights({ ...weights, verificationLevelWeight: Number(e.target.value) })}
                    className="w-full accent-blue-600"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                    <span>Immediate Availability & Vacant Possession</span>
                    <span className="text-blue-600 font-bold">{weights.availabilityWeight}%</span>
                  </div>
                  <input
                    type="range"
                    min="1"
                    max="20"
                    value={weights.availabilityWeight}
                    onChange={(e) => setWeights({ ...weights, availabilityWeight: Number(e.target.value) })}
                    className="w-full accent-blue-600"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                    <span>Minimum Match Threshold Percentage</span>
                    <span className="text-emerald-700 font-bold">{weights.minMatchThresholdPct}%</span>
                  </div>
                  <input
                    type="range"
                    min="40"
                    max="90"
                    value={weights.minMatchThresholdPct}
                    onChange={(e) => setWeights({ ...weights, minMatchThresholdPct: Number(e.target.value) })}
                    className="w-full accent-emerald-600"
                  />
                </div>
              </div>
            </div>

            {/* Total Weight Sum Badge */}
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between text-xs">
              <span className="text-slate-600 font-medium">
                Normalized Total Weight:{" "}
                <strong className="text-slate-900">
                  {weights.budgetWeight +
                    weights.locationWeight +
                    weights.propertyTypeWeight +
                    weights.sizeWeight +
                    weights.requiredFeaturesWeight +
                    weights.availabilityWeight +
                    weights.verificationLevelWeight +
                    weights.customerPreferencesWeight}
                  %
                </strong>
              </span>
              <span className="text-[11px] text-slate-500">
                Formula applies hard constraint validation before evaluating weighted points.
              </span>
            </div>
          </div>
        )}
      </div>

      {/* MODAL 1: PUBLISH PROPERTY REQUIREMENT */}
      {showPublishModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 space-y-4 shadow-2xl border border-slate-100 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                <FiPlus className="w-4 h-4 text-blue-600" /> Publish Property Requirement
              </h3>
              <button
                type="button"
                onClick={() => setShowPublishModal(false)}
                className="text-slate-400 hover:text-slate-600 text-xs"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handlePublishRequirement} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Requirement Title *</label>
                <input
                  type="text"
                  required
                  value={pubTitle}
                  onChange={(e) => setPubTitle(e.target.value)}
                  placeholder="e.g. 3-4 Bed Luxury Residence in Colombo 07 with Clear Deed"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Purpose *</label>
                  <select
                    value={pubPurpose}
                    onChange={(e) => setPubPurpose(e.target.value as CustomerRequirementPurpose)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-blue-600"
                  >
                    <option value="BUY">BUY (Acquisition)</option>
                    <option value="RENT">RENT (Long-term)</option>
                    <option value="LEASE">LEASE (Commercial/Industrial)</option>
                    <option value="INVEST">INVEST (Yield Portfolio)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Property Type *</label>
                  <select
                    value={pubPropertyType}
                    onChange={(e) => setPubPropertyType(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-blue-600"
                  >
                    {PROPERTY_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Subtype</label>
                  <input
                    type="text"
                    value={pubSubtype}
                    onChange={(e) => setPubSubtype(e.target.value)}
                    placeholder="e.g. Luxury Villa or Penthouse"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Min Budget (LKR)</label>
                  <input
                    type="number"
                    value={pubMinBudget}
                    onChange={(e) => setPubMinBudget(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-blue-600"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Max Budget (LKR) *</label>
                  <input
                    type="number"
                    required
                    value={pubMaxBudget}
                    onChange={(e) => setPubMaxBudget(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-blue-600"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Financing Status</label>
                  <select
                    value={pubFinancing}
                    onChange={(e) => setPubFinancing(e.target.value as FinancingStatus)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-blue-600"
                  >
                    <option value="CASH_BUYER">Cash Buyer</option>
                    <option value="PRE_APPROVED">Pre-Approved Loan</option>
                    <option value="LOAN_PENDING">Loan Pending</option>
                    <option value="MORTGAGE_REQUIRED">Mortgage Required</option>
                    <option value="INVESTMENT_FUND">Institutional Fund</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Primary Municipality / City *</label>
                  <select
                    value={pubCity}
                    onChange={(e) => setPubCity(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-blue-600"
                  >
                    {SRI_LANKA_CITIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Target Radius (±km)</label>
                  <input
                    type="number"
                    step="0.5"
                    value={pubRadius}
                    onChange={(e) => setPubRadius(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-4 gap-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Min Area</label>
                  <input
                    type="number"
                    value={pubMinSize}
                    onChange={(e) => setPubMinSize(e.target.value)}
                    className="w-full px-2 py-1.5 border border-slate-200 rounded-xl text-xs"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Unit</label>
                  <select
                    value={pubSizeUnit}
                    onChange={(e) => setPubSizeUnit(e.target.value)}
                    className="w-full px-2 py-1.5 border border-slate-200 rounded-xl text-xs"
                  >
                    <option value="sqft">sqft</option>
                    <option value="perches">perches</option>
                    <option value="acres">acres</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Bedrooms</label>
                  <input
                    type="number"
                    value={pubBedrooms}
                    onChange={(e) => setPubBedrooms(Number(e.target.value))}
                    className="w-full px-2 py-1.5 border border-slate-200 rounded-xl text-xs"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Parking</label>
                  <input
                    type="number"
                    value={pubParking}
                    onChange={(e) => setPubParking(Number(e.target.value))}
                    className="w-full px-2 py-1.5 border border-slate-200 rounded-xl text-xs"
                  />
                </div>
              </div>

              {/* Non-negotiables Selection */}
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Non-Negotiable Conditions (Disqualifies properties failing these)
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {COMMON_CONDITIONS.map((cond) => {
                    const active = pubSelectedConditions.includes(cond);
                    return (
                      <button
                        type="button"
                        key={cond}
                        onClick={() => {
                          if (active) {
                            setPubSelectedConditions(pubSelectedConditions.filter((c) => c !== cond));
                          } else {
                            setPubSelectedConditions([...pubSelectedConditions, cond]);
                          }
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition ${
                          active
                            ? "bg-rose-100 text-rose-800 border border-rose-300"
                            : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                        }`}
                      >
                        {active ? "✓ " : "+ "}
                        {cond}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Facilities Selection */}
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Mandatory Facilities</label>
                <div className="flex flex-wrap gap-1.5">
                  {COMMON_FACILITIES.map((fac) => {
                    const active = pubSelectedFacilities.includes(fac.key);
                    return (
                      <button
                        type="button"
                        key={fac.key}
                        onClick={() => {
                          if (active) {
                            setPubSelectedFacilities(pubSelectedFacilities.filter((k) => k !== fac.key));
                          } else {
                            setPubSelectedFacilities([...pubSelectedFacilities, fac.key]);
                          }
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition ${
                          active
                            ? "bg-blue-100 text-blue-800 border border-blue-300"
                            : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                        }`}
                      >
                        {active ? "✓ " : "+ "}
                        {fac.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Private Client Information (Shielded from Public)</label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={pubCustomerName}
                    onChange={(e) => setPubCustomerName(e.target.value)}
                    placeholder="Your Full Name"
                    className="w-full px-3 py-1.5 border border-slate-200 rounded-xl text-xs"
                  />
                  <input
                    type="email"
                    value={pubCustomerEmail}
                    onChange={(e) => setPubCustomerEmail(e.target.value)}
                    placeholder="Confidential Email"
                    className="w-full px-3 py-1.5 border border-slate-200 rounded-xl text-xs"
                  />
                  <input
                    type="text"
                    value={pubCustomerPhone}
                    onChange={(e) => setPubCustomerPhone(e.target.value)}
                    placeholder="Confidential Phone"
                    className="w-full px-3 py-1.5 border border-slate-200 rounded-xl text-xs"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowPublishModal(false)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-semibold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={publishing}
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow"
                >
                  {publishing ? "Publishing & Matching..." : "Publish Requirement"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: SUBMIT PROPERTY PROPOSAL (RESPONDENT/AGENT) */}
      {showOfferModal && offerReq && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl border border-slate-100">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                <FiSend className="w-4 h-4 text-blue-600" /> Submit Property Proposal
              </h3>
              <button
                type="button"
                onClick={() => setShowOfferModal(false)}
                className="text-slate-400 hover:text-slate-600 text-xs"
              >
                ✕
              </button>
            </div>

            <div className="p-3 bg-blue-50/50 rounded-xl border border-blue-100 text-xs">
              <span className="text-slate-400 block text-[10px]">Responding to Requirement:</span>
              <strong className="text-blue-900 font-bold">{offerReq.title}</strong>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Target Budget: LKR {(offerReq.maxBudget / 1_000_000).toFixed(1)}M • {offerReq.customerMaskedAlias}
              </div>
            </div>

            <form onSubmit={handleSubmitOffer} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Select Property From Master Catalog *</label>
                <select
                  value={offerPropertyId}
                  onChange={(e) => setOfferPropertyId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-blue-600 font-medium"
                >
                  <option value="prop-01">PROP-CMB-001 - Cinnamon Gardens Colonial Manor Residence (LKR 285M)</option>
                  <option value="prop-02">PROP-CMB-002 - Ultra-Luxury Penthouse Marine Drive, Kollupitiya (LKR 145M)</option>
                  <option value="prop-03">PROP-KOT-003 - Rajagiriya Waterfront Commercial Development Land (LKR 189M)</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Offered Price (LKR) *</label>
                  <input
                    type="number"
                    required
                    value={offerPrice}
                    onChange={(e) => setOfferPrice(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-blue-600"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Earliest Handover Date</label>
                  <input
                    type="date"
                    value={offerHandoverDate}
                    onChange={(e) => setOfferHandoverDate(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Pitch & Title Suitability Summary *</label>
                <textarea
                  rows={3}
                  required
                  value={offerPitch}
                  onChange={(e) => setOfferPitch(e.target.value)}
                  placeholder="Explain why this property satisfies the client's hard constraints, road access, and legal verification..."
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 flex items-center gap-2 text-slate-600 text-[11px]">
                <FiShield className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  Anti-spam protection active. Duplicate proposals for the same requirement are automatically blocked.
                </span>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowOfferModal(false)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-semibold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingOffer}
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow"
                >
                  {submittingOffer ? "Submitting..." : "Submit Proposal"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: FULL NATURAL LANGUAGE MATCH EXPLANATION */}
      {selectedMatchForDetail && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl border border-slate-100 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-bold text-sm text-slate-900">Understandable Match Explanation</h3>
                <p className="text-xs text-slate-500">{selectedMatchForDetail.propertyTitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedMatchForDetail(null)}
                className="text-slate-400 hover:text-slate-600 text-xs"
              >
                ✕
              </button>
            </div>

            <div className="p-3 bg-blue-50 rounded-xl border border-blue-200 text-xs space-y-1">
              <span className="text-slate-400 block text-[10px]">Algorithmic Conclusion:</span>
              <p className="font-bold text-blue-950 text-sm">{selectedMatchForDetail.explanation.summary}</p>
            </div>

            {/* Category Scores Breakdown */}
            <div className="space-y-3">
              <h4 className="font-bold text-slate-800 text-xs uppercase tracking-wider">
                Category Alignment Breakdown:
              </h4>
              <div className="space-y-2">
                {Object.entries(selectedMatchForDetail.explanation.categoryBreakdown).map(([catKey, data]) => (
                  <div key={catKey} className="p-2.5 rounded-xl border border-slate-100 bg-slate-50 text-xs">
                    <div className="flex justify-between items-center mb-0.5">
                      <span className="font-bold capitalize text-slate-800">{catKey}</span>
                      <span className="font-mono font-bold text-blue-700">
                        {data.score} / {data.maxScore} pts
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600">{data.reason}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setSelectedMatchForDetail(null)}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold shadow"
              >
                Close Explanation
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
