import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { App as AntdApp, Modal } from "antd";
import {
  FiBookmark,
  FiCheckCircle,
  FiFlag,
  FiMapPin,
  FiPlus,
  FiSearch,
  FiShield,
} from "react-icons/fi";
import AxiosConfig from "../../Context/AxiosConfig";
import { useAuth } from "../../Context/AuthContext";
import PageMetadata from "../../components/PageMetadata";
import {
  PROPERTY_TYPES,
  formatLkr,
  type PropertyType,
} from "../../../../shared/affariDomain";

interface PropertyListing {
  id: string;
  propertyCode: string;
  title: string;
  intent: "BUY" | "RENT" | "COMMERCIAL" | "INVEST";
  propertyType: PropertyType;
  district: string;
  city: string;
  addressSummary: string;
  priceLkr: number;
  priceUnit: "TOTAL" | "PER_MONTH" | "PER_PERCH" | "PER_SQFT";
  areaSqFt?: number;
  landPerches?: number;
  bedrooms?: number;
  bathrooms?: number;
  parkingSpaces?: number;
  condition: string;
  availabilityStatus: string;
  ownerProvided: {
    description: string;
    utilities: string[];
    listedByName: string;
    listedByRole: string;
    authorizationConfirmed: boolean;
  };
  independentlyVerified: {
    ownershipStatus: string;
    documentReadiness: string;
    inspectionStatus: string;
    environmentalRiskSummary: string;
  };
  images: string[];
  enquiriesCount: number;
}

const PRICE_UNIT_LABELS: Record<string, string> = {
  TOTAL: "Total",
  PER_MONTH: "/ month",
  PER_PERCH: "/ perch",
  PER_SQFT: "/ sq.ft",
};

export default function MarketplacePage() {
  const { message } = AntdApp.useApp();
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [properties, setProperties] = useState<PropertyListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [intentFilter, setIntentFilter] = useState<string>(
    (searchParams.get("intent") || "ALL").toUpperCase()
  );
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [districtFilter, setDistrictFilter] = useState<string>("all");
  const [searchText, setSearchText] = useState("");
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [compareIds, setCompareIds] = useState<string[]>([]);

  // Enquiry modal state
  const [enquiryTarget, setEnquiryTarget] = useState<PropertyListing | null>(null);
  const [enquiryName, setEnquiryName] = useState(user?.name || "");
  const [enquiryEmail, setEnquiryEmail] = useState(user?.email || "");
  const [enquiryPhone, setEnquiryPhone] = useState(user?.phone || "");
  const [enquiryNote, setEnquiryNote] = useState("");
  const [submittingEnquiry, setSubmittingEnquiry] = useState(false);

  // List Property modal state
  const [listModalOpen, setListModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newIntent, setNewIntent] = useState<"BUY" | "RENT" | "COMMERCIAL" | "INVEST">("BUY");
  const [newType, setNewType] = useState<string>(PROPERTY_TYPES[0]);
  const [newDistrict, setNewDistrict] = useState("Colombo");
  const [newCity, setNewCity] = useState("");
  const [newPrice, setNewPrice] = useState("");
  const [newPriceUnit, setNewPriceUnit] = useState<"TOTAL" | "PER_MONTH" | "PER_PERCH">("TOTAL");
  const [newDesc, setNewDesc] = useState("");
  const [creatingListing, setCreatingListing] = useState(false);

  const loadProperties = useCallback(async () => {
    setLoading(true);
    try {
      const res = await AxiosConfig.get<{ data?: PropertyListing[] }>("/api/affari/properties", {
        params: {
          intent: intentFilter,
          propertyType: typeFilter,
          district: districtFilter,
          q: searchText.trim() || undefined,
        },
      });
      setProperties(Array.isArray(res.data?.data) ? res.data.data : []);
    } catch {
      message.error("Could not load property listings.");
    } finally {
      setLoading(false);
    }
  }, [intentFilter, typeFilter, districtFilter, searchText, message]);

  useEffect(() => {
    loadProperties();
  }, [loadProperties]);

  const toggleSaved = (id: string) => {
    setSavedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) {
        message.info("Compare up to 3 properties side-by-side.");
        return prev;
      }
      return [...prev, id];
    });
  };

  const handleReport = async (prop: PropertyListing) => {
    try {
      await AxiosConfig.post(`/api/affari/properties/${prop.id}/report`);
      message.success(`Flagged ${prop.propertyCode} for moderation review.`);
    } catch {
      message.error("Failed to submit report.");
    }
  };

  const handleEnquirySubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!enquiryTarget) return;
    setSubmittingEnquiry(true);
    try {
      const res = await AxiosConfig.post(`/api/affari/properties/${enquiryTarget.id}/enquire`, {
        name: enquiryName.trim(),
        email: enquiryEmail.trim(),
        phone: enquiryPhone.trim(),
        note: enquiryNote.trim(),
      });
      message.success(res.data?.message || "Enquiry logged and service case created.");
      setEnquiryTarget(null);
      setEnquiryNote("");
      loadProperties();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        "Please provide valid name and email.";
      message.error(msg);
    } finally {
      setSubmittingEnquiry(false);
    }
  };

  const handleCreateListing = async (e: FormEvent) => {
    e.preventDefault();
    setCreatingListing(true);
    try {
      const res = await AxiosConfig.post("/api/affari/properties", {
        title: newTitle,
        intent: newIntent,
        propertyType: newType,
        district: newDistrict,
        city: newCity || newDistrict,
        priceLkr: Number(newPrice),
        priceUnit: newPriceUnit,
        description: newDesc,
        listedByName: user?.name || "Verified Owner",
        authorizationConfirmed: true,
      });
      message.success(res.data?.message || "Property listing published.");
      setListModalOpen(false);
      setNewTitle("");
      setNewPrice("");
      setNewDesc("");
      loadProperties();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        "Please fill all required listing fields.";
      message.error(msg);
    } finally {
      setCreatingListing(false);
    }
  };

  const comparedItems = properties.filter((p) => compareIds.includes(p.id));

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
      <PageMetadata
        title="Property Marketplace | Affari Bridge Realtors"
        description="Explore verified Sri Lankan houses, condominiums, land plots, commercial offices, and industrial warehouses with transparent verification status."
        canonicalPath="/marketplace"
      />

      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
        {/* Luxora Haven–Inspired Luminous Architectural Hero Banner with Docked Floating Filter Bar */}
        <section className="relative rounded-[28px] sm:rounded-[34px] overflow-hidden shadow-[0_28px_64px_-26px_rgba(15,30,61,0.34)] bg-gradient-to-b from-[#2784FF] via-[#58ABFF] to-[#0F1E3D]">
          <img
            src="/assets/about/terrace.jpg"
            alt="Verified Sri Lankan luxury residences"
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-b from-[#1D74F5]/60 via-[#2F8FFF]/24 to-[#0B1528]/80"
          />

          <div className="relative z-10 px-5 sm:px-8 lg:px-10 pt-6 sm:pt-7 pb-5 sm:pb-6 flex flex-col justify-between min-h-[300px] sm:min-h-[330px]">
            {/* Top Row: Clean List CTA */}
            <div className="flex items-center justify-end">
              <button
                type="button"
                onClick={() => setListModalOpen(true)}
                data-testid="open-list-property-btn"
                className="inline-flex items-center gap-2 h-10 px-5 rounded-full bg-white hover:bg-[#0F172A] text-[#0F1E3D] hover:text-white text-xs sm:text-sm font-semibold cursor-pointer border border-white/80 transition-all shadow-md whitespace-nowrap shrink-0"
              >
                <FiPlus className="text-base" />
                <span>List Property</span>
              </button>
            </div>

            {/* Clean Display Heading + Short Subtitle */}
            <div className="text-center my-4 sm:my-5">
              <h1
                style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                className="text-[clamp(2.2rem,5.5vw,4.2rem)] font-extrabold tracking-[-0.035em] leading-[1.0] text-white uppercase drop-shadow-[0_8px_24px_rgba(10,24,54,0.3)] m-0"
              >
                PROPERTIES
              </h1>
              <p className="text-sm sm:text-[15px] font-medium text-white/92 mt-2 mb-0 max-w-xl mx-auto">
                Buy, rent, or invest in verified homes, land, and offices.
              </p>
            </div>

            {/* Docked Floating White Glass Filter Bar */}
            <div className="w-full bg-white/96 backdrop-blur-xl border border-white/90 rounded-[24px] xl:rounded-full p-2.5 sm:p-3 shadow-[0_20px_48px_-14px_rgba(10,18,36,0.45)] flex flex-col xl:flex-row gap-2.5 items-stretch xl:items-center justify-between">
              <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100/90 rounded-full">
                {[
                  { key: "ALL", label: "All" },
                  { key: "BUY", label: "Buy" },
                  { key: "RENT", label: "Rent" },
                  { key: "COMMERCIAL", label: "Commercial" },
                  { key: "INVEST", label: "Invest" },
                ].map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => {
                      setIntentFilter(tab.key);
                      setSearchParams(tab.key === "ALL" ? {} : { intent: tab.key });
                    }}
                    className={`px-4 py-2 text-xs font-semibold rounded-full cursor-pointer border-0 transition-all whitespace-nowrap ${
                      intentFilter === tab.key
                        ? "bg-[#0F172A] text-white shadow-xs"
                        : "bg-transparent text-slate-600 hover:text-[#0F1E3D]"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2 flex-1 xl:justify-end">
                <div className="relative flex-1 min-w-[190px] max-w-[270px]">
                  <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#1D4ED8] text-sm" />
                  <input
                    type="search"
                    value={searchText}
                    onChange={(e) => setSearchText(e.target.value)}
                    placeholder="Search city, code or title..."
                    aria-label="Search properties"
                    className="w-full h-10 pl-9 pr-3.5 rounded-full border border-slate-200 bg-slate-50/70 focus:bg-white text-xs sm:text-sm text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                  />
                </div>

                <select
                  aria-label="Filter by property type"
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value)}
                  className="h-10 px-4 rounded-full border border-slate-200 bg-slate-50/70 text-xs sm:text-sm font-medium text-slate-800 cursor-pointer"
                >
                  <option value="all">All 24 Property Types</option>
                  {PROPERTY_TYPES.map((pt) => (
                    <option key={pt} value={pt}>
                      {pt}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter by district"
                  value={districtFilter}
                  onChange={(e) => setDistrictFilter(e.target.value)}
                  className="h-10 px-4 rounded-full border border-slate-200 bg-slate-50/70 text-xs sm:text-sm font-medium text-slate-800 cursor-pointer"
                >
                  <option value="all">All Districts</option>
                  <option value="Colombo">Colombo</option>
                  <option value="Gampaha">Gampaha</option>
                  <option value="Kandy">Kandy</option>
                  <option value="Galle">Galle</option>
                </select>
              </div>
            </div>
          </div>
        </section>

        {/* Comparison Tray when 2+ items selected */}
        {comparedItems.length > 0 && (
          <div
            data-testid="property-comparison-tray"
            className="bg-white border border-slate-300 rounded-xl p-4 sm:p-5 space-y-4"
          >
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-bold text-[#0F1E3D] m-0">
                Side-by-Side Comparison ({comparedItems.length}/3)
              </h2>
              <button
                type="button"
                onClick={() => setCompareIds([])}
                className="text-xs font-semibold text-slate-500 hover:text-slate-900 bg-transparent border-0 cursor-pointer"
              >
                Clear comparison
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-4 font-semibold">Attribute</th>
                    {comparedItems.map((p) => (
                      <th key={p.id} className="py-2 px-3 font-bold text-slate-900">
                        {p.propertyCode} · {p.city}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr>
                    <td className="py-2 pr-4 text-slate-500">Price</td>
                    {comparedItems.map((p) => (
                      <td key={p.id} className="py-2 px-3 font-mono font-semibold tabular-nums text-[#0F1E3D]">
                        {formatLkr(p.priceLkr)} {PRICE_UNIT_LABELS[p.priceUnit]}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2 pr-4 text-slate-500">Title Verification</td>
                    {comparedItems.map((p) => (
                      <td key={p.id} className="py-2 px-3">
                        {p.independentlyVerified.ownershipStatus === "TITLE_CHECKED_BY_INDEPENDENT_ATTORNEY"
                          ? "Attorney Title Checked"
                          : p.independentlyVerified.ownershipStatus}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2 pr-4 text-slate-500">Area / Land</td>
                    {comparedItems.map((p) => (
                      <td key={p.id} className="py-2 px-3 tabular-nums">
                        {p.areaSqFt ? `${p.areaSqFt.toLocaleString()} sq.ft` : "—"}{" "}
                        {p.landPerches ? `· ${p.landPerches} Perches` : ""}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Property Cards Grid */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-[420px] rounded-2xl bg-slate-200/70 animate-pulse" />
            ))}
          </div>
        ) : properties.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3">
            <h2 className="text-lg font-bold text-slate-900 m-0">No matching listings found</h2>
            <p className="text-sm text-slate-600 m-0">
              Try broadening your filters or publish an anonymous requirement in the Reverse Marketplace.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {properties.map((prop) => {
              const titleVerified =
                prop.independentlyVerified.ownershipStatus ===
                "TITLE_CHECKED_BY_INDEPENDENT_ATTORNEY";
              const isSaved = savedIds.includes(prop.id);
              const isCompared = compareIds.includes(prop.id);
              return (
                <article
                  key={prop.id}
                  data-testid={`property-card-${prop.propertyCode}`}
                  className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    <div className="relative h-52 bg-slate-100 overflow-hidden">
                      <img
                        src={prop.images[0] || "/assets/reference/reference_villa_main.jpg"}
                        alt={prop.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>

                    <div className="p-5 space-y-3">
                      {/* Clean Unboxed Metadata Line (Zero-Pill Rule) */}
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                        <span className="font-mono font-semibold text-slate-700">
                          {prop.propertyCode}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{prop.propertyType}</span>
                        <span aria-hidden="true">·</span>
                        <span>{prop.intent}</span>
                      </div>

                      <h2 className="text-base font-bold text-[#0F1E3D] leading-snug m-0">
                        {prop.title}
                      </h2>

                      <div className="flex items-center gap-1.5 text-xs text-slate-600">
                        <FiMapPin className="shrink-0 text-[#0D9488]" />
                        <span>
                          {prop.city}, {prop.district}
                        </span>
                      </div>

                      <div className="font-mono text-lg font-bold text-[#1D4ED8] tabular-nums">
                        {formatLkr(prop.priceLkr)}{" "}
                        <span className="text-xs font-sans font-medium text-slate-500">
                          {PRICE_UNIT_LABELS[prop.priceUnit]}
                        </span>
                      </div>

                      <p className="text-xs text-slate-600 leading-relaxed line-clamp-2 m-0">
                        {prop.ownerProvided.description}
                      </p>

                      {/* Verification vs Owner-Provided Transparency Divider */}
                      <div className="pt-3 border-t border-slate-100 space-y-1.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-slate-500">Independent Verification</span>
                          <span
                            className={`font-semibold inline-flex items-center gap-1 ${
                              titleVerified ? "text-[#16A34A]" : "text-amber-700"
                            }`}
                          >
                            {titleVerified ? <FiCheckCircle /> : <FiShield />}
                            <span>
                              {titleVerified ? "Attorney Title Checked" : "Verification Pending"}
                            </span>
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-slate-500">Source Disclosure</span>
                          <span className="text-slate-700 font-medium">
                            {prop.ownerProvided.listedByRole} · {prop.condition}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="px-5 pb-5 pt-2 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setEnquiryTarget(prop)}
                      className="flex-1 min-h-[42px] px-4 py-2 rounded-full bg-[#0F172A] hover:bg-gradient-to-r hover:from-[#1D4ED8] hover:to-[#0D9488] text-white text-xs font-semibold cursor-pointer border-0 transition-all shadow-xs whitespace-nowrap"
                    >
                      Request Viewing / Case
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleCompare(prop.id)}
                      className={`min-h-[42px] px-3.5 py-2 rounded-full border text-xs font-semibold cursor-pointer transition-all whitespace-nowrap ${
                        isCompared
                          ? "bg-[#1D4ED8] text-white border-[#1D4ED8]"
                          : "bg-white text-slate-700 border-slate-200 hover:border-[#0F172A] hover:text-[#0F172A]"
                      }`}
                    >
                      {isCompared ? "Comparing" : "Compare"}
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleSaved(prop.id)}
                      aria-label={`Save ${prop.title}`}
                      className={`w-10 h-10 rounded-full border flex items-center justify-center cursor-pointer transition-all ${
                        isSaved
                          ? "bg-emerald-50 border-[#16A34A] text-[#16A34A]"
                          : "bg-white border-slate-200 text-slate-600 hover:border-[#0F172A] hover:text-[#0F172A]"
                      }`}
                    >
                      <FiBookmark />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleReport(prop)}
                      aria-label={`Report suspicious listing ${prop.propertyCode}`}
                      title="Report suspicious listing"
                      className="w-10 h-10 rounded-full border border-slate-200 bg-white text-slate-400 hover:text-red-600 hover:border-red-200 flex items-center justify-center cursor-pointer transition-all"
                    >
                      <FiFlag />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Viewing / Enquiry Modal */}
      <Modal
        title={
          enquiryTarget ? `Enquire & Book Viewing — ${enquiryTarget.propertyCode}` : "Enquiry"
        }
        open={Boolean(enquiryTarget)}
        onCancel={() => setEnquiryTarget(null)}
        footer={null}
        centered
      >
        <form onSubmit={handleEnquirySubmit} className="space-y-3.5 pt-2">
          <p className="text-xs text-slate-600 m-0">
            Submitting this enquiry opens a tracked Affari Bridge Service Case with coordinator support and optional independent valuation/legal verification.
          </p>
          <div>
            <label htmlFor="enq-name" className="block text-xs font-semibold text-slate-700 mb-1">
              Full Name
            </label>
            <input
              id="enq-name"
              type="text"
              required
              value={enquiryName}
              onChange={(e) => setEnquiryName(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="enq-email" className="block text-xs font-semibold text-slate-700 mb-1">
                Email
              </label>
              <input
                id="enq-email"
                type="email"
                required
                value={enquiryEmail}
                onChange={(e) => setEnquiryEmail(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label htmlFor="enq-phone" className="block text-xs font-semibold text-slate-700 mb-1">
                Phone / WhatsApp
              </label>
              <input
                id="enq-phone"
                type="tel"
                value={enquiryPhone}
                onChange={(e) => setEnquiryPhone(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm"
              />
            </div>
          </div>
          <div>
            <label htmlFor="enq-note" className="block text-xs font-semibold text-slate-700 mb-1">
              Preferred Viewing Window &amp; Questions
            </label>
            <textarea
              id="enq-note"
              rows={3}
              value={enquiryNote}
              onChange={(e) => setEnquiryNote(e.target.value)}
              placeholder="Share preferred dates or questions about title/inspection documents"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={submittingEnquiry}
            className="w-full min-h-[42px] rounded-lg bg-[#1D4ED8] text-white font-semibold text-sm cursor-pointer border-0"
          >
            {submittingEnquiry ? "Submitting..." : "Confirm Enquiry & Create Case"}
          </button>
        </form>
      </Modal>

      {/* List a Property Modal */}
      <Modal
        title="List a Property on Affari Bridge"
        open={listModalOpen}
        onCancel={() => setListModalOpen(false)}
        footer={null}
        centered
      >
        <form onSubmit={handleCreateListing} className="space-y-3 pt-2">
          <p className="text-xs text-slate-600 m-0">
            New submissions are clearly labelled as Owner-Provided until independent title &amp; inspection verification is completed.
          </p>
          <div>
            <label htmlFor="list-title" className="block text-xs font-semibold text-slate-700 mb-1">
              Listing Title
            </label>
            <input
              id="list-title"
              type="text"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="e.g. Modern 3-Bedroom Residence in Ethul Kotte"
              className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="list-intent" className="block text-xs font-semibold text-slate-700 mb-1">
                Listing Purpose
              </label>
              <select
                id="list-intent"
                value={newIntent}
                onChange={(e) => setNewIntent(e.target.value as "BUY" | "RENT" | "COMMERCIAL" | "INVEST")}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm bg-white"
              >
                <option value="BUY">For Sale</option>
                <option value="RENT">For Rent</option>
                <option value="COMMERCIAL">Commercial Lease / Sale</option>
                <option value="INVEST">Investment Asset</option>
              </select>
            </div>
            <div>
              <label htmlFor="list-type" className="block text-xs font-semibold text-slate-700 mb-1">
                Property Type
              </label>
              <select
                id="list-type"
                value={newType}
                onChange={(e) => setNewType(e.target.value)}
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
              <label htmlFor="list-district" className="block text-xs font-semibold text-slate-700 mb-1">
                District
              </label>
              <input
                id="list-district"
                type="text"
                required
                value={newDistrict}
                onChange={(e) => setNewDistrict(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label htmlFor="list-city" className="block text-xs font-semibold text-slate-700 mb-1">
                City / Suburb
              </label>
              <input
                id="list-city"
                type="text"
                value={newCity}
                onChange={(e) => setNewCity(e.target.value)}
                placeholder="e.g. Nawala"
                className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="list-price" className="block text-xs font-semibold text-slate-700 mb-1">
                Price (LKR)
              </label>
              <input
                id="list-price"
                type="number"
                required
                min="1000"
                value={newPrice}
                onChange={(e) => setNewPrice(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="list-unit" className="block text-xs font-semibold text-slate-700 mb-1">
                Price Basis
              </label>
              <select
                id="list-unit"
                value={newPriceUnit}
                onChange={(e) => setNewPriceUnit(e.target.value as "TOTAL" | "PER_MONTH" | "PER_PERCH")}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm bg-white"
              >
                <option value="TOTAL">Total Price</option>
                <option value="PER_MONTH">Per Month</option>
                <option value="PER_PERCH">Per Perch</option>
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="list-desc" className="block text-xs font-semibold text-slate-700 mb-1">
              Property Description
            </label>
            <textarea
              id="list-desc"
              rows={3}
              required
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={creatingListing}
            className="w-full min-h-[42px] rounded-lg bg-[#0F1E3D] text-white font-semibold text-sm cursor-pointer border-0"
          >
            {creatingListing ? "Publishing..." : "Publish Property Listing"}
          </button>
        </form>
      </Modal>
    </div>
  );
}
