import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { App as AntdApp } from "antd";
import {
  FiArrowRight,
  FiCheckCircle,
  FiCompass,
  FiLayers,
  FiMapPin,
  FiShield,
} from "react-icons/fi";
import AxiosConfig from "../Context/AxiosConfig";
import { useAuth } from "../Context/AuthContext";
import {
  CUSTOMER_INTENTIONS,
  PROPERTY_TYPES,
  formatLkr,
  type CustomerIntention,
  type SupportedLocale,
} from "../../../shared/affariDomain";

const DISTRICTS = [
  "Colombo",
  "Gampaha",
  "Kalutara",
  "Kandy",
  "Galle",
  "Matara",
  "Kurunegala",
  "Negombo",
  "Island-wide",
];

const HERO_COPY: Record<
  SupportedLocale,
  {
    eyebrow: string;
    heading: string;
    subtitle: string;
    askPrompt: string;
    ctaPrimary: string;
    ctaSecondary: string;
  }
> = {
  en: {
    eyebrow: "Property Planner",
    heading: "How can we help you today?",
    subtitle:
      "Choose your goal to get a simple step-by-step plan and connect with verified experts.",
    askPrompt: "Choose a goal",
    ctaPrimary: "Start Request",
    ctaSecondary: "Browse Properties",
  },
  si: {
    eyebrow: "දේපළ සැලසුම්කරු",
    heading: "අද ඔබට අවශ්‍ය කුමක්ද?",
    subtitle:
      "ඔබගේ අරමුණ තෝරා සරල පියවර සැලැස්මක් ලබා ගන්න.",
    askPrompt: "අරමුණ තෝරන්න",
    ctaPrimary: "ආරම්භ කරන්න",
    ctaSecondary: "දේපළ බලන්න",
  },
  ta: {
    eyebrow: "சொத்து திட்டமிடல்",
    heading: "இன்று நாங்கள் எவ்வாறு உதவலாம்?",
    subtitle:
      "உங்கள் இலக்கைத் தேர்ந்தெடுத்து எளிய வழிகாட்டியைப் பெறுங்கள்.",
    askPrompt: "இலக்கைத் தேர்ந்தெடுக்கவும்",
    ctaPrimary: "தொடங்குக",
    ctaSecondary: "சொத்துக்கள்",
  },
};

export default function AffariIntentionHero() {
  const { message } = AntdApp.useApp();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [locale, setLocale] = useState<SupportedLocale>("en");
  const [selectedIntention, setSelectedIntention] = useState<CustomerIntention>(
    CUSTOMER_INTENTIONS[0]
  );
  const [showAllIntentions, setShowAllIntentions] = useState(false);

  // Progressive Requirement Identification state
  const [district, setDistrict] = useState("Colombo");
  const [propertyType, setPropertyType] = useState<string>(PROPERTY_TYPES[0]);
  const [budgetMillions, setBudgetMillions] = useState<string>("45");
  const [timeframe, setTimeframe] = useState("Within 90 days");
  const [naturalNotes, setNaturalNotes] = useState("");
  const [customerName, setCustomerName] = useState(user?.name || "");
  const [customerEmail, setCustomerEmail] = useState(user?.email || "");
  const [publishAnonymousDemand, setPublishAnonymousDemand] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [createdCaseInfo, setCreatedCaseInfo] = useState<{
    caseCode: string;
    nodesCount: number;
    roadmap: string[];
  } | null>(null);

  const visibleIntentions = showAllIntentions
    ? CUSTOMER_INTENTIONS
    : CUSTOMER_INTENTIONS.slice(0, 9);

  const copy = HERO_COPY[locale];

  const handleLaunchCase = async (e: FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !customerEmail.trim() || !customerEmail.includes("@")) {
      message.error("Please enter your name and a valid email address.");
      return;
    }

    setSubmitting(true);
    try {
      const budgetLkr = Math.max(0, Number(budgetMillions || 0) * 1_000_000);
      const res = await AxiosConfig.post("/api/affari/cases", {
        intentionId: selectedIntention.id,
        title: `${selectedIntention.labels.en} — ${propertyType} in ${district}`,
        objectiveSummary:
          naturalNotes.trim() ||
          `${selectedIntention.labels.en}. Property type: ${propertyType}. District: ${district}. Timeframe: ${timeframe}.`,
        propertyType,
        district,
        budgetLkr,
        customerName: customerName.trim(),
        customerEmail: customerEmail.trim(),
        customerPhone: (user?.phone || "").trim(),
        requiredServices: selectedIntention.recommendedCategories,
      });

      if (publishAnonymousDemand && ["buy", "rent", "commercial", "invest"].includes(selectedIntention.id)) {
        await AxiosConfig.post("/api/affari/requirements", {
          objective: selectedIntention.id.toUpperCase(),
          propertyTypes: [propertyType],
          preferredLocation: district,
          budgetMaxLkr: budgetLkr || 35_000_000,
          timeframe,
          notes: naturalNotes.trim() || selectedIntention.labels.en,
          customerName: customerName.trim(),
          customerEmail: customerEmail.trim(),
          customerPhone: (user?.phone || "").trim(),
          identityDisclosed: false,
          requiredServices: selectedIntention.recommendedCategories,
        }).catch(() => {});
      }

      const caseCode = res.data?.data?.caseCode || "AB-CASE-NEW";
      const nodesCount = Array.isArray(res.data?.recommendedNodes)
        ? res.data.recommendedNodes.length
        : 0;
      setCreatedCaseInfo({
        caseCode,
        nodesCount,
        roadmap: selectedIntention.roadmapSteps,
      });
      message.success(`Service Case ${caseCode} created with your personalised roadmap.`);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        "Could not create service case. Please check your details.";
      message.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      aria-label="Affari Bridge Customer Intention Engine"
      className="w-full bg-gradient-to-b from-slate-50 via-white to-white border-b border-slate-200/80"
    >
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        {/* Top Row: Clean Eyebrow + Language Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[#1D4ED8]">
            {copy.eyebrow}
          </span>

          <div
            role="group"
            aria-label="Language switcher"
            className="inline-flex items-center gap-1 p-1 rounded-full bg-slate-100/90 border border-slate-200/80"
          >
            {(
              [
                { code: "en", label: "English" },
                { code: "si", label: "සිංහල" },
                { code: "ta", label: "தமிழ்" },
              ] as const
            ).map((lang) => (
              <button
                key={lang.code}
                type="button"
                onClick={() => setLocale(lang.code)}
                data-testid={`locale-btn-${lang.code}`}
                className={`px-3 py-1 text-xs font-semibold rounded-full transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  locale === lang.code
                    ? "bg-[#0F172A] text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {lang.label}
              </button>
            ))}
          </div>
        </div>

        {/* Main 2-Column Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-8 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-between gap-5">
            <div>
              <h2
                style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                className="text-[clamp(1.75rem,3vw,2.65rem)] font-extrabold tracking-[-0.03em] leading-[1.1] text-[#0F1E3D] m-0"
              >
                {copy.heading}
              </h2>
              <p className="mt-2.5 text-sm sm:text-[15px] text-slate-600 leading-relaxed max-w-xl m-0">
                {copy.subtitle}
              </p>
            </div>

            <div>
              <div className="flex items-center justify-between gap-3 mb-3">
                <p className="text-xs font-semibold text-slate-500 m-0">{copy.askPrompt}</p>
                <button
                  type="button"
                  onClick={() => setShowAllIntentions((prev) => !prev)}
                  className="text-xs font-semibold text-[#1D4ED8] hover:text-[#0F1E3D] cursor-pointer bg-transparent border-0 whitespace-nowrap"
                >
                  {showAllIntentions ? "Show top 9 goals" : "View all 15 goals"}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
                {visibleIntentions.map((intent) => {
                  const active = selectedIntention.id === intent.id;
                  return (
                    <button
                      key={intent.id}
                      type="button"
                      data-testid={`intention-btn-${intent.id}`}
                      onClick={() => {
                        setSelectedIntention(intent);
                        setCreatedCaseInfo(null);
                      }}
                      className={`text-left p-3.5 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between min-h-[78px] ${
                        active
                          ? "bg-[#0F172A] text-white border-[#0F172A] shadow-[0_14px_28px_-12px_rgba(15,23,42,0.45)]"
                          : "bg-white text-slate-800 border-slate-200/90 hover:border-[#1D4ED8]/50 hover:shadow-xs"
                      }`}
                    >
                      <span
                        className={`text-[13px] font-semibold leading-snug ${
                          active ? "text-white" : "text-slate-900"
                        }`}
                      >
                        {intent.labels[locale]}
                      </span>
                      <span
                        className={`mt-1.5 text-[11px] leading-snug line-clamp-2 ${
                          active ? "text-slate-300" : "text-slate-500"
                        }`}
                      >
                        {intent.shortSummary[locale]}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Direct Ecosystem Quick Links (Unboxed Typographic Navigation) */}
            <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center gap-x-6 gap-y-2.5 text-sm">
              <Link
                to="/marketplace"
                className="inline-flex items-center gap-1.5 font-semibold text-[#1D4ED8] hover:text-[#0F1E3D] no-underline whitespace-nowrap"
              >
                <FiCompass className="text-base" />
                <span>{copy.ctaSecondary}</span>
              </Link>
              <Link
                to="/reverse-marketplace"
                className="inline-flex items-center gap-1.5 font-semibold text-slate-700 hover:text-[#1D4ED8] no-underline whitespace-nowrap"
              >
                <FiLayers className="text-base" />
                <span>Post Anonymous Demand</span>
              </Link>
              <Link
                to="/tools"
                className="inline-flex items-center gap-1.5 font-semibold text-slate-700 hover:text-[#0D9488] no-underline whitespace-nowrap"
              >
                <span>Mortgage &amp; Yield Tools</span>
                <FiArrowRight className="text-sm" />
              </Link>
              <Link
                to="/partners"
                className="inline-flex items-center gap-1.5 font-semibold text-slate-700 hover:text-[#16A34A] no-underline whitespace-nowrap"
              >
                <FiShield className="text-base" />
                <span>Verified Partner Nodes</span>
              </Link>
            </div>
          </div>

          {/* Right Column (5 cols): Progressive Requirement Identification & Live Roadmap */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 flex flex-col justify-between">
            {createdCaseInfo ? (
              <div className="space-y-5" data-testid="intention-case-created">
                <div className="flex items-start gap-3">
                  <FiCheckCircle className="text-2xl text-[#16A34A] shrink-0 mt-0.5" />
                  <div>
                    <h2 className="text-lg font-bold text-[#0F1E3D] m-0">
                      Service Case {createdCaseInfo.caseCode} Active
                    </h2>
                    <p className="text-xs text-slate-600 mt-1 mb-0">
                      {createdCaseInfo.nodesCount > 0
                        ? `Matched with ${createdCaseInfo.nodesCount} verified partner nodes covering ${district}.`
                        : `Routed to our ${district} Service Coordination Desk.`}
                    </p>
                  </div>
                </div>

                <div className="border-t border-slate-100 pt-4">
                  <h3 className="text-xs font-semibold text-slate-500 mb-3 mt-0">
                    Your Personalised Service Roadmap
                  </h3>
                  <ol className="list-none p-0 m-0 space-y-2.5">
                    {createdCaseInfo.roadmap.map((step, i) => (
                      <li key={step} className="flex items-start gap-2.5 text-sm text-slate-700">
                        <span className="font-mono text-xs font-semibold text-[#1D4ED8] mt-0.5 tabular-nums">
                          0{i + 1}.
                        </span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>
                </div>

                <div className="flex flex-wrap gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => navigate("/workspace")}
                    className="flex-1 min-h-[44px] px-5 py-2.5 rounded-full bg-[#0F172A] hover:bg-[#1D4ED8] text-white text-sm font-semibold cursor-pointer border-0 transition-all shadow-sm whitespace-nowrap"
                  >
                    Open Customer Workspace
                  </button>
                  <button
                    type="button"
                    onClick={() => setCreatedCaseInfo(null)}
                    className="min-h-[44px] px-5 py-2.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-semibold cursor-pointer border-0 transition-colors whitespace-nowrap"
                  >
                    Start Another Brief
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleLaunchCase} className="space-y-4">
                <div className="pb-3 border-b border-slate-100">
                  <div className="text-xs font-medium text-[#0D9488]">
                    Requirement Identification Engine
                  </div>
                  <h2 className="text-lg font-bold text-[#0F1E3D] mt-1 mb-0">
                    {selectedIntention.labels[locale]}
                  </h2>
                </div>

                {/* Live Recommended Roadmap Preview */}
                <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-200/70">
                  <div className="text-xs font-semibold text-slate-700 mb-2">
                    Recommended Service Roadmap
                  </div>
                  <ol className="list-none p-0 m-0 space-y-1.5">
                    {selectedIntention.roadmapSteps.slice(0, 4).map((step, idx) => (
                      <li key={step} className="text-xs text-slate-600 flex items-start gap-2">
                        <span className="font-mono font-semibold text-[#1D4ED8] tabular-nums">
                          0{idx + 1}.
                        </span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="hero-district"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Preferred District
                    </label>
                    <select
                      id="hero-district"
                      value={district}
                      onChange={(e) => setDistrict(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900"
                    >
                      {DISTRICTS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="hero-prop-type"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Property Type
                    </label>
                    <select
                      id="hero-prop-type"
                      value={propertyType}
                      onChange={(e) => setPropertyType(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900"
                    >
                      {PROPERTY_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="hero-budget"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Indicative Budget (LKR Millions)
                    </label>
                    <input
                      id="hero-budget"
                      type="number"
                      min="0"
                      step="0.5"
                      value={budgetMillions}
                      onChange={(e) => setBudgetMillions(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 tabular-nums"
                    />
                    <span className="text-[11px] text-slate-500 mt-0.5 block tabular-nums">
                      {formatLkr(Number(budgetMillions || 0) * 1_000_000)}
                    </span>
                  </div>

                  <div>
                    <label
                      htmlFor="hero-timeframe"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Target Timeframe
                    </label>
                    <select
                      id="hero-timeframe"
                      value={timeframe}
                      onChange={(e) => setTimeframe(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900"
                    >
                      <option value="Immediate (30 days)">Immediate (30 days)</option>
                      <option value="Within 90 days">Within 90 days</option>
                      <option value="3–6 months">3–6 months</option>
                      <option value="6–12 months">6–12 months</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="hero-notes"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Describe your requirement in your own words
                  </label>
                  <textarea
                    id="hero-notes"
                    rows={2}
                    value={naturalNotes}
                    onChange={(e) => setNaturalNotes(e.target.value)}
                    placeholder="e.g. 4BR house near Nawala with clear deed, parking for 2 cars, and pre-purchase structural check"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 resize-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="hero-name"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Your Name
                    </label>
                    <input
                      id="hero-name"
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Full name"
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="hero-email"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Email Address
                    </label>
                    <input
                      id="hero-email"
                      type="email"
                      required
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      placeholder="you@example.lk"
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={publishAnonymousDemand}
                      onChange={(e) => setPublishAnonymousDemand(e.target.checked)}
                    />
                    <span>Also publish anonymously to Reverse Marketplace</span>
                  </label>
                  <span className="text-[11px] text-slate-400 inline-flex items-center gap-1">
                    <FiMapPin className="text-xs" />
                    <span>Identity stays private</span>
                  </span>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  data-testid="launch-service-case-btn"
                  className="w-full min-h-[46px] px-6 py-3 rounded-full bg-[#0F172A] hover:bg-gradient-to-r hover:from-[#1D4ED8] hover:to-[#0D9488] text-white text-sm font-semibold cursor-pointer border-0 transition-all shadow-[0_12px_26px_-10px_rgba(15,23,42,0.45)] disabled:opacity-60 whitespace-nowrap"
                >
                  {submitting ? "Creating Service Case..." : copy.ctaPrimary}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
