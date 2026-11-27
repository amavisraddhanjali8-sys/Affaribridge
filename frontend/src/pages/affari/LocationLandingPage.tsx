import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { App as AntdApp, Modal } from "antd";
import {
  FiArrowDown,
  FiArrowRight,
  FiArrowUpRight,
  FiCheckCircle,
  FiEdit3,
  FiHome,
  FiLayers,
  FiMapPin,
  FiMaximize2,
  FiSearch,
  FiShield,
} from "react-icons/fi";
import AxiosConfig from "../../Context/AxiosConfig";
import { useAuth } from "../../Context/AuthContext";
import PageMetadata from "../../components/PageMetadata";
import {
  DEFAULT_AFFARI_LOCATIONS,
  filterLocationProperties,
  type AffariLocationPage,
  type LocationPropertyFilterInput,
  type LocationPropertyItem,
} from "../../../../shared/locationPagesHelpers";
import { PROPERTY_TYPES } from "../../../../shared/affariDomain";

interface LocationSummaryItem {
  id: string;
  slug: string;
  name: string;
  district: string;
  regionTag: string;
  designTemplate: AffariLocationPage["designTemplate"];
  cardImage: string;
  startingPriceLabel: string;
  propertyCountLabel: string;
}

interface LocationDetailApiResponse {
  location?: AffariLocationPage;
  allLocations?: LocationSummaryItem[];
  marketplaceMatches?: LocationPropertyItem[];
}

const TRUST_AVATARS = [
  "/assets/about/director.jpg",
  "/assets/about/team-architect.jpg",
  "/assets/about/team-structural.jpg",
  "/assets/about/team-fabrication.jpg",
];

function RotatingTourBadge({ text, onClick }: { text: string; onClick: () => void }) {
  const ringText = text.trim().replace(/·+$/, "").trim().slice(0, 28) || "3D TOUR · EXPLORE PRECINCT";
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Explore properties and highlights"
      className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-full flex items-center justify-center cursor-pointer bg-white/15 backdrop-blur-md border border-white/40 hover:bg-white/25 transition-colors group shrink-0"
    >
      <svg
        viewBox="0 0 120 120"
        className="w-full h-full animate-[spin_24s_linear_infinite]"
        aria-hidden="true"
      >
        <defs>
          <path
            id="tourCirclePath"
            d="M 60, 60 m -43, 0 a 43,43 0 1,1 86,0 a 43,43 0 1,1 -86,0"
          />
        </defs>
        <text
          fill="#FFFFFF"
          fontSize="8.8"
          fontWeight="700"
          letterSpacing="2.2"
          style={{ textTransform: "uppercase" }}
        >
          <textPath href="#tourCirclePath" startOffset="2%">
            {ringText} ·
          </textPath>
        </text>
      </svg>
      <span className="absolute w-10 h-10 rounded-full bg-white text-[#0F1E3D] flex items-center justify-center shadow-md group-hover:scale-110 transition-transform">
        <FiArrowUpRight className="text-lg" />
      </span>
    </button>
  );
}

export default function LocationLandingPage() {
  const { slug } = useParams<{ slug?: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { message } = AntdApp.useApp();

  const [location, setLocation] = useState<AffariLocationPage>(
    () =>
      DEFAULT_AFFARI_LOCATIONS.find((l) => l.slug === slug) ||
      DEFAULT_AFFARI_LOCATIONS[0]
  );
  const [allLocations, setAllLocations] = useState<LocationSummaryItem[]>(
    DEFAULT_AFFARI_LOCATIONS.map((l) => ({
      id: l.id,
      slug: l.slug,
      name: l.name,
      district: l.district,
      regionTag: l.regionTag,
      designTemplate: l.designTemplate,
      cardImage: l.cardImage,
      startingPriceLabel: l.startingPriceLabel,
      propertyCountLabel: l.propertyCountLabel,
    }))
  );
  const [marketplaceMatches, setMarketplaceMatches] = useState<LocationPropertyItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Live property filters (also bound to Design 2's hero floating search bar)
  const [intentFilter, setIntentFilter] = useState<string>("ALL");
  const [typeFilter, setTypeFilter] = useState<string>("ALL");
  const [priceRange, setPriceRange] =
    useState<NonNullable<LocationPropertyFilterInput["priceRange"]>>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Viewing / Service Case enquiry modal & inline form
  const [selectedProperty, setSelectedProperty] = useState<LocationPropertyItem | null>(null);
  const [enquiryModalOpen, setEnquiryModalOpen] = useState(false);
  const [submittingEnquiry, setSubmittingEnquiry] = useState(false);
  const [createdCaseCode, setCreatedCaseCode] = useState<string | null>(null);
  const [enquiryForm, setEnquiryForm] = useState({
    name: user?.name || "",
    email: user?.email || "",
    phone: "",
    note: "",
  });

  useEffect(() => {
    let active = true;
    const targetSlug = slug || DEFAULT_AFFARI_LOCATIONS[0].slug;
    setLoading(true);
    setCreatedCaseCode(null);

    AxiosConfig.get<LocationDetailApiResponse>(`/api/affari/locations/${encodeURIComponent(targetSlug)}`)
      .then((res) => {
        if (!active || !res.data?.location) return;
        setLocation(res.data.location);
        if (Array.isArray(res.data.allLocations) && res.data.allLocations.length > 0) {
          setAllLocations(res.data.allLocations);
        }
        setMarketplaceMatches(
          Array.isArray(res.data.marketplaceMatches) ? res.data.marketplaceMatches : []
        );
      })
      .catch(() => {
        if (!active) return;
        const fallback =
          DEFAULT_AFFARI_LOCATIONS.find((l) => l.slug === targetSlug) ||
          DEFAULT_AFFARI_LOCATIONS[0];
        setLocation(fallback);
        setMarketplaceMatches([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug]);

  useEffect(() => {
    if (user) {
      setEnquiryForm((prev) => ({
        ...prev,
        name: prev.name || user.name || "",
        email: prev.email || user.email || "",
      }));
    }
  }, [user]);

  // Combine location-curated properties with matching live marketplace properties (deduplicated by code)
  const combinedProperties = useMemo(() => {
    const seen = new Set<string>();
    const list: LocationPropertyItem[] = [];
    for (const p of [...location.properties, ...marketplaceMatches]) {
      const key = p.code.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      list.push(p);
    }
    return list;
  }, [location.properties, marketplaceMatches]);

  const filteredProperties = useMemo(
    () =>
      filterLocationProperties(combinedProperties, {
        intent: intentFilter,
        propertyType: typeFilter,
        priceRange,
        query: searchQuery,
      }),
    [combinedProperties, intentFilter, typeFilter, priceRange, searchQuery]
  );

  const availableTypes = useMemo(() => {
    const set = new Set<string>(combinedProperties.map((p) => p.propertyType));
    for (const t of PROPERTY_TYPES.slice(0, 8)) set.add(t);
    return Array.from(set);
  }, [combinedProperties]);

  const scrollToSection = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const openPropertyEnquiry = (prop: LocationPropertyItem | null) => {
    setSelectedProperty(prop);
    setEnquiryForm((prev) => ({
      ...prev,
      note: prop
        ? `Requesting viewing & independent due-diligence pack for ${prop.title} (${prop.code}) in ${location.name}.`
        : `Requesting a guided property excursion and curated shortlist for ${location.name}.`,
    }));
    setEnquiryModalOpen(true);
  };

  const handleSubmitEnquiry = async (e: React.FormEvent, fromModal = false) => {
    e.preventDefault();
    if (!enquiryForm.name.trim() || !enquiryForm.email.includes("@")) {
      message.warning("Please enter your name and a valid email address.");
      return;
    }
    setSubmittingEnquiry(true);
    try {
      const payload = {
        intentionId:
          selectedProperty?.intent === "RENT"
            ? "rent"
            : selectedProperty?.intent === "COMMERCIAL"
            ? "commercial"
            : selectedProperty?.intent === "INVEST"
            ? "invest"
            : "buy",
        title: selectedProperty
          ? `Location Viewing: ${selectedProperty.title} (${selectedProperty.code})`
          : `Location Excursion: ${location.name}`,
        objectiveSummary:
          enquiryForm.note.trim() ||
          `Property enquiry for ${location.name} (${location.district}).`,
        propertyType: selectedProperty?.propertyType || "Residential House",
        district: location.district,
        budgetLkr: selectedProperty?.priceLkr || location.startingPriceLkr,
        customerName: enquiryForm.name.trim(),
        customerEmail: enquiryForm.email.trim(),
        customerPhone: enquiryForm.phone.trim(),
      };
      const res = await AxiosConfig.post<{
        message?: string;
        data?: { caseCode?: string };
      }>("/api/affari/cases", payload);

      const code = res.data?.data?.caseCode || "AB-CASE";
      setCreatedCaseCode(code);
      message.success(res.data?.message || `Enquiry registered under ${code}`);
      if (fromModal) {
        setEnquiryModalOpen(false);
      }
    } catch {
      message.error("Unable to submit enquiry right now. Please try again.");
    } finally {
      setSubmittingEnquiry(false);
    }
  };

  const isSkylineDesign = location.designTemplate === "skyline-complex";

  return (
    <div
      data-testid="location-landing-page"
      data-template={location.designTemplate}
      className="w-full bg-white text-[#0F1E3D]"
    >
      <PageMetadata
        title={`${location.name} | Affari Bridge Realtors`}
        description={location.hero.subtitle || location.cardSubtitle}
        canonicalPath={`/locations/${location.slug}`}
      />

      {/* ================================================================= */}
      {/* HERO SECTION — DESIGN 1 (SKYLINE COMPLEX / MAKAROVSKY)            */}
      {/* ================================================================= */}
      {isSkylineDesign ? (
        <section
          data-testid="hero-skyline-complex"
          className="w-full max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-8 pt-4 sm:pt-6"
        >
          <div
            className="relative rounded-[28px] sm:rounded-[36px] overflow-hidden min-h-[560px] sm:min-h-[640px] flex flex-col justify-between shadow-[0_28px_70px_-24px_rgba(29,78,216,0.28)]"
            style={{
              background:
                "linear-gradient(180deg, #2784FF 0%, #58ABFF 42%, #B9DEFF 74%, #E6F2FF 100%)",
            }}
          >
            {/* Architectural Skyline Photo Blended Seamlessly into Sky */}
            <div className="absolute inset-x-0 bottom-0 h-[72%] sm:h-[78%] pointer-events-none">
              <img
                src={location.hero.heroImage || location.cardImage}
                alt={location.name}
                className="w-full h-full object-cover object-center"
                style={{
                  maskImage:
                    "linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.68) 28%, #000 52%)",
                  WebkitMaskImage:
                    "linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.68) 28%, #000 52%)",
                }}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0A1A36]/75 via-transparent to-transparent" />
            </div>

            {/* Inner Top Bar (Matches Makarovsky Header Bar) */}
            <div className="relative z-20 flex flex-wrap items-center justify-between gap-3 px-5 sm:px-9 pt-5 sm:pt-7">
              <div className="flex items-center gap-2 text-white">
                <span
                  style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                  className="text-base sm:text-lg font-extrabold tracking-tight"
                >
                  {location.hero.displayTitle}
                </span>
                <span className="text-white/60 text-xs hidden sm:inline">
                  · {location.district}
                </span>
              </div>

              <div className="hidden md:flex items-center gap-4 text-xs font-semibold text-white/90">
                <button
                  type="button"
                  onClick={() => scrollToSection("location-highlights")}
                  className="bg-transparent border-0 text-white/90 hover:text-white cursor-pointer"
                >
                  Highlights
                </button>
                <span className="text-white/40">·</span>
                <button
                  type="button"
                  onClick={() => scrollToSection("location-inventory")}
                  className="bg-transparent border-0 text-white/90 hover:text-white cursor-pointer"
                >
                  Properties
                </button>
                <span className="text-white/40">·</span>
                <button
                  type="button"
                  onClick={() => scrollToSection("location-neighbourhood")}
                  className="bg-transparent border-0 text-white/90 hover:text-white cursor-pointer"
                >
                  Neighbourhood
                </button>
                <span className="text-white/40">·</span>
                <button
                  type="button"
                  onClick={() => scrollToSection("location-enquiry")}
                  className="bg-transparent border-0 text-white/90 hover:text-white cursor-pointer"
                >
                  Enquire
                </button>
              </div>

              <div className="flex items-center gap-2">
                {user?.role === "admin" && (
                  <Link
                    to="/LocationsAdmin"
                    className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full bg-[#0F1E3D]/75 hover:bg-[#0F1E3D] text-white text-xs font-semibold no-underline backdrop-blur-sm"
                  >
                    <FiEdit3 className="text-xs" />
                    <span>Edit Page</span>
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => openPropertyEnquiry(null)}
                  className="h-9 sm:h-10 px-4 sm:px-5 rounded-full bg-white text-[#0F1E3D] hover:bg-[#0F1E3D] hover:text-white text-xs font-bold transition-colors cursor-pointer border-0 shadow-sm"
                >
                  {location.hero.ctaLabel || "Schedule Excursion"}
                </button>
              </div>
            </div>

            {/* Center Monumental Typography + Rotating 3D Tour Badge */}
            <div className="relative z-20 px-5 sm:px-9 pt-6 sm:pt-8 flex flex-col lg:flex-row lg:items-start justify-between gap-6">
              <div className="max-w-4xl">
                <p className="text-xs sm:text-base font-bold uppercase tracking-[0.18em] text-white/95 m-0">
                  {location.hero.eyebrow}
                </p>
                <h1
                  style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                  className="text-[clamp(2.75rem,8.4vw,6.8rem)] font-black uppercase tracking-[-0.03em] leading-[0.94] text-white mt-1.5 mb-0 drop-shadow-[0_12px_28px_rgba(15,40,90,0.22)]"
                >
                  {location.hero.displayTitle}
                </h1>
              </div>

              <div className="hidden sm:flex items-center justify-end pt-1">
                <RotatingTourBadge
                  text={location.hero.tourBadgeText || "3D TOUR · EXPLORE PRECINCT ·"}
                  onClick={() => scrollToSection("location-inventory")}
                />
              </div>
            </div>

            {/* Bottom Info Row: Left Editorial Description + Price | Right Trust Strip + Scroll Down */}
            <div className="relative z-20 px-5 sm:px-9 pb-6 sm:pb-8 pt-16 sm:pt-24 flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div className="max-w-md bg-[#0A1933]/55 backdrop-blur-md rounded-2xl p-4 sm:p-5 border border-white/20 text-white">
                <p className="text-xs sm:text-[13px] text-white/90 leading-relaxed m-0">
                  {location.hero.subtitle}
                </p>
                <div className="mt-3 pt-3 border-t border-white/20 flex items-center justify-between gap-4">
                  <div>
                    <span className="block text-[10px] uppercase tracking-[0.14em] text-white/70 font-semibold">
                      Properties Available
                    </span>
                    <span className="text-sm sm:text-base font-extrabold text-white tabular-nums">
                      {location.startingPriceLabel}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => scrollToSection("location-inventory")}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white text-[#0F1E3D] hover:bg-[#38BDF8] hover:text-[#081326] text-xs font-bold transition-colors cursor-pointer border-0"
                  >
                    <span>View Listings</span>
                    <FiArrowRight />
                  </button>
                </div>
              </div>

              <div className="flex items-end justify-between md:justify-end gap-4">
                <div className="bg-white/92 backdrop-blur-md rounded-2xl px-4 py-3 shadow-lg max-w-[260px]">
                  <div className="flex items-center -space-x-2 mb-1.5">
                    {TRUST_AVATARS.map((src, i) => (
                      <img
                        key={src}
                        src={src}
                        alt={`Client advisor ${i + 1}`}
                        className="w-7 h-7 rounded-full object-cover ring-2 ring-white"
                      />
                    ))}
                  </div>
                  <p className="text-[11px] font-semibold text-slate-700 leading-snug m-0">
                    {location.hero.trustText}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => scrollToSection("location-highlights")}
                  aria-label="Scroll to highlights"
                  className="w-11 h-11 rounded-full bg-white/90 hover:bg-white text-[#0F1E3D] flex items-center justify-center shadow-lg cursor-pointer border-0 shrink-0"
                >
                  <FiArrowDown className="text-lg" />
                </button>
              </div>
            </div>
          </div>
        </section>
      ) : (
        /* ================================================================= */
        /* HERO SECTION — DESIGN 2 (ARCHITECTURAL HAVEN / LUXORA HAVEN)      */
        /* ================================================================= */
        <section
          data-testid="hero-architectural-haven"
          className="w-full max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-8 pt-4 sm:pt-6"
        >
          <div className="relative rounded-[28px] sm:rounded-[36px] overflow-hidden min-h-[600px] sm:min-h-[680px] flex flex-col justify-between shadow-[0_28px_70px_-24px_rgba(15,30,61,0.35)] bg-[#3594F5]">
            {/* Full-Bleed Architectural Daylight Photography */}
            <img
              src={location.hero.heroImage || location.cardImage}
              alt={location.name}
              className="absolute inset-0 w-full h-full object-cover object-center"
            />

            {/* Luminous Sky Top Wash + Measured Bottom Readability Veil */}
            <div
              aria-hidden="true"
              className="absolute inset-0"
              style={{
                background:
                  "linear-gradient(180deg, rgba(45,140,255,0.68) 0%, rgba(78,162,255,0.28) 38%, rgba(8,19,38,0.18) 65%, rgba(8,19,38,0.68) 100%)",
              }}
            />

            {/* Top Bar Inside Hero */}
            <div className="relative z-20 flex flex-wrap items-center justify-between gap-3 px-5 sm:px-9 pt-5 sm:pt-7 text-white">
              <div className="flex items-center gap-2">
                <span className="w-7 h-7 rounded-lg bg-white/20 backdrop-blur-md flex items-center justify-center">
                  <FiHome className="text-sm text-white" />
                </span>
                <span
                  style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                  className="text-sm sm:text-base font-extrabold tracking-tight"
                >
                  {location.name}
                </span>
              </div>

              <div className="hidden md:flex items-center gap-5 text-xs font-semibold text-white/92">
                <button
                  type="button"
                  onClick={() => scrollToSection("location-inventory")}
                  className="bg-transparent border-0 text-white/92 hover:text-white cursor-pointer"
                >
                  Buy &amp; Rent
                </button>
                <button
                  type="button"
                  onClick={() => scrollToSection("location-highlights")}
                  className="bg-transparent border-0 text-white/92 hover:text-white cursor-pointer"
                >
                  Highlights
                </button>
                <button
                  type="button"
                  onClick={() => scrollToSection("location-neighbourhood")}
                  className="bg-transparent border-0 text-white/92 hover:text-white cursor-pointer"
                >
                  Location Guide
                </button>
                <button
                  type="button"
                  onClick={() => scrollToSection("location-enquiry")}
                  className="bg-transparent border-0 text-white/92 hover:text-white cursor-pointer"
                >
                  Private Advisory
                </button>
              </div>

              <div className="flex items-center gap-2">
                {user?.role === "admin" && (
                  <Link
                    to="/LocationsAdmin"
                    className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full bg-[#0F1E3D]/75 hover:bg-[#0F1E3D] text-white text-xs font-semibold no-underline backdrop-blur-sm"
                  >
                    <FiEdit3 className="text-xs" />
                    <span>Edit Page</span>
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => openPropertyEnquiry(null)}
                  className="h-9 px-4 rounded-full bg-white/20 hover:bg-white hover:text-[#0F1E3D] backdrop-blur-md border border-white/40 text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  Book Viewing
                </button>
              </div>
            </div>

            {/* Colossal Roofline Display Wordmark + Top-Right Editorial Quote */}
            <div className="relative z-20 px-5 sm:px-9 pt-3 sm:pt-4">
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/90">
                  {location.hero.eyebrow}
                </span>
                <p className="text-xs sm:text-sm font-medium text-white/95 md:text-right max-w-xs m-0 leading-snug drop-shadow-xs">
                  {location.hero.rightQuote}
                </p>
              </div>

              <h1
                style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                className="text-[clamp(3.6rem,13vw,10.5rem)] font-black tracking-[-0.045em] leading-[0.86] text-white/95 text-center mt-1 mb-0 drop-shadow-[0_14px_34px_rgba(8,19,38,0.22)] select-none"
              >
                {location.hero.displayTitle}
              </h1>
            </div>

            {/* Bottom Foreground Statement + Docked Floating White Search & Filter Bar */}
            <div className="relative z-20 px-4 sm:px-9 pb-6 sm:pb-8 pt-24 sm:pt-32 flex flex-col items-center gap-5">
              <p
                style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                className="text-xl sm:text-3xl font-bold text-white text-center max-w-2xl leading-snug m-0 drop-shadow-[0_4px_16px_rgba(0,0,0,0.45)]"
              >
                {location.hero.subtitle}
              </p>

              {/* Floating White Search & Filter Bar (Luxora Haven Signature) */}
              <div
                data-testid="haven-search-bar"
                className="w-full max-w-[980px] bg-white/96 backdrop-blur-md rounded-2xl md:rounded-full shadow-[0_24px_60px_-14px_rgba(8,19,38,0.45)] p-3 md:p-2.5 grid grid-cols-1 md:grid-cols-[1fr_1fr_1fr_auto] gap-3 md:gap-0 md:divide-x divide-slate-200 items-center"
              >
                {/* Location Switcher */}
                <label className="px-3 sm:px-5 flex flex-col text-left">
                  <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">
                    Location
                  </span>
                  <select
                    aria-label="Select Location"
                    value={location.slug}
                    onChange={(e) => navigate(`/locations/${e.target.value}`)}
                    className="mt-0.5 text-sm font-bold text-[#0F1E3D] bg-transparent border-0 outline-none cursor-pointer w-full"
                  >
                    {allLocations.map((loc) => (
                      <option key={loc.slug} value={loc.slug}>
                        {loc.name}
                      </option>
                    ))}
                  </select>
                </label>

                {/* Property Type */}
                <label className="px-3 sm:px-5 flex flex-col text-left">
                  <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">
                    Property Type
                  </span>
                  <select
                    aria-label="Choose Property Type"
                    value={typeFilter}
                    onChange={(e) => setTypeFilter(e.target.value)}
                    className="mt-0.5 text-sm font-bold text-[#0F1E3D] bg-transparent border-0 outline-none cursor-pointer w-full"
                  >
                    <option value="ALL">All Property Types</option>
                    {availableTypes.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </label>

                {/* Price Range */}
                <label className="px-3 sm:px-5 flex flex-col text-left">
                  <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">
                    Price Range
                  </span>
                  <select
                    aria-label="Choose Price Range"
                    value={priceRange}
                    onChange={(e) =>
                      setPriceRange(
                        e.target.value as NonNullable<LocationPropertyFilterInput["priceRange"]>
                      )
                    }
                    className="mt-0.5 text-sm font-bold text-[#0F1E3D] bg-transparent border-0 outline-none cursor-pointer w-full"
                  >
                    <option value="ALL">Any Budget</option>
                    <option value="UNDER_50M">Under LKR 50M</option>
                    <option value="50M_150M">LKR 50M – 150M</option>
                    <option value="OVER_150M">Over LKR 150M</option>
                    <option value="RENTALS">Monthly Rentals</option>
                  </select>
                </label>

                {/* Dark CTA Button */}
                <div className="md:pl-3">
                  <button
                    type="button"
                    onClick={() => scrollToSection("location-inventory")}
                    className="w-full md:w-auto h-12 px-7 rounded-xl md:rounded-full bg-[#0F172A] hover:bg-[#1D4ED8] text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer border-0 whitespace-nowrap"
                  >
                    {location.hero.ctaLabel || "Browse Properties"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ================================================================= */}
      {/* 4-CARD TALL PORTRAIT HIGHLIGHT FEATURE GRID (Makarovsky Strip)    */}
      {/* ================================================================= */}
      <section
        id="location-highlights"
        data-testid="location-highlight-cards"
        className="w-full max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-8 pt-5 sm:pt-6 pb-12"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {location.highlightCards.map((card) => (
            <div
              key={card.id}
              onClick={() => scrollToSection("location-inventory")}
              className="group relative rounded-[22px] overflow-hidden h-[300px] sm:h-[340px] cursor-pointer shadow-[0_14px_34px_-16px_rgba(15,30,61,0.22)]"
            >
              <img
                src={card.image}
                alt={card.title}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#081326]/88 via-[#081326]/24 to-[#081326]/12"
              />

              {/* Top Row: Frosted Caption + Circular Arrow */}
              <div className="absolute top-3.5 inset-x-3.5 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/92 backdrop-blur-md text-[11px] font-bold text-[#0F1E3D] shadow-xs">
                  <span>{card.badgeLabel}</span>
                </span>
                <span className="w-8 h-8 rounded-full bg-white/92 text-[#0F1E3D] group-hover:bg-[#1D4ED8] group-hover:text-white flex items-center justify-center transition-colors shadow-xs shrink-0">
                  <FiArrowUpRight className="text-sm" />
                </span>
              </div>

              {/* Bottom Title & Description */}
              <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5 text-white">
                <h3
                  style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                  className="text-lg sm:text-xl font-extrabold leading-snug text-white m-0"
                >
                  {card.title}
                </h3>
                {card.description && (
                  <p className="text-xs text-white/85 mt-1.5 mb-0 leading-relaxed line-clamp-2">
                    {card.description}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ================================================================= */}
      {/* BENCHMARK METRICS STRIP                                           */}
      {/* ================================================================= */}
      <section className="w-full bg-[#F8FAFC] border-y border-slate-200/80 py-8">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-2xl divide-y lg:divide-y-0 sm:divide-x divide-slate-200 overflow-hidden">
            {location.metrics.map((m) => (
              <div key={m.id} className="p-5">
                <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500 m-0">
                  {m.label}
                </p>
                <p
                  style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                  className="text-xl sm:text-2xl font-extrabold text-[#0F1E3D] tabular-nums mt-1 mb-0"
                >
                  {m.value}
                </p>
                <p className="text-xs text-slate-500 mt-1 mb-0">{m.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* INCLUDED PROPERTIES IN THIS LOCATION                              */}
      {/* ================================================================= */}
      <section
        id="location-inventory"
        data-testid="location-properties-section"
        className="w-full py-12 sm:py-16 bg-white"
      >
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-7">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.15em] text-[#0D9488] m-0">
                Verified &amp; Curated Inventory · {location.district}
              </p>
              <h2
                style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0F1E3D] mt-1 m-0"
              >
                Properties in {location.name}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(["ALL", "BUY", "RENT", "COMMERCIAL", "INVEST"] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setIntentFilter(tab)}
                  className={`h-9 px-4 rounded-full text-xs font-bold transition-colors cursor-pointer border ${
                    intentFilter === tab
                      ? "bg-[#0F1E3D] text-white border-[#0F1E3D]"
                      : "bg-white text-slate-600 border-slate-200 hover:border-[#1D4ED8]"
                  }`}
                >
                  {tab === "ALL" ? "All Intents" : tab}
                </button>
              ))}
            </div>
          </div>

          {/* Inline Filter Row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-7 bg-[#F8FAFC] p-3.5 rounded-2xl border border-slate-200/80">
            <div className="relative">
              <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                data-testid="location-property-search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search property title, code, or feature..."
                className="w-full h-10 pl-10 pr-3 rounded-xl bg-white border border-slate-200 text-sm text-[#0F1E3D] outline-none focus:border-[#1D4ED8]"
              />
            </div>

            <select
              aria-label="Filter by Property Type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="h-10 px-3.5 rounded-xl bg-white border border-slate-200 text-sm font-medium text-[#0F1E3D] outline-none focus:border-[#1D4ED8]"
            >
              <option value="ALL">All Property Types</option>
              {availableTypes.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by Budget Tier"
              value={priceRange}
              onChange={(e) =>
                setPriceRange(
                  e.target.value as NonNullable<LocationPropertyFilterInput["priceRange"]>
                )
              }
              className="h-10 px-3.5 rounded-xl bg-white border border-slate-200 text-sm font-medium text-[#0F1E3D] outline-none focus:border-[#1D4ED8]"
            >
              <option value="ALL">All Price Ranges</option>
              <option value="UNDER_50M">Under LKR 50M</option>
              <option value="50M_150M">LKR 50M – 150M</option>
              <option value="OVER_150M">Over LKR 150M</option>
              <option value="RENTALS">Monthly Rentals</option>
            </select>
          </div>

          {/* Properties Grid */}
          {loading && filteredProperties.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">
              Loading location inventory...
            </div>
          ) : filteredProperties.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-10 text-center">
              <p className="text-base font-bold text-[#0F1E3D] m-0">
                No properties match your current filter in {location.name}.
              </p>
              <p className="text-xs text-slate-600 mt-1.5 mb-4">
                Reset filters or post an anonymous Reverse Demand requirement for off-market matches.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setIntentFilter("ALL");
                    setTypeFilter("ALL");
                    setPriceRange("ALL");
                    setSearchQuery("");
                  }}
                  className="h-9 px-4 rounded-lg bg-[#0F1E3D] text-white text-xs font-semibold cursor-pointer border-0"
                >
                  Reset Filters
                </button>
                <Link
                  to="/reverse-marketplace"
                  className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg border border-slate-300 bg-white text-[#0F1E3D] text-xs font-semibold no-underline"
                >
                  <span>Post Reverse Requirement</span>
                  <FiArrowRight />
                </Link>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredProperties.map((prop) => (
                <article
                  key={prop.id}
                  data-testid={`location-property-${prop.code}`}
                  className="group rounded-2xl border border-slate-200/90 bg-white overflow-hidden hover:border-[#1D4ED8]/40 hover:shadow-[0_18px_40px_-20px_rgba(15,30,61,0.22)] transition-all flex flex-col"
                >
                  <div className="relative aspect-[16/10] overflow-hidden bg-slate-100">
                    <img
                      src={prop.image}
                      alt={prop.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#081326]/60 via-transparent to-transparent" />
                    <div className="absolute top-3 left-3 flex items-center gap-2">
                      <span className="px-2.5 py-1 rounded-md bg-[#0F1E3D]/85 text-white text-[10px] font-bold tracking-wider uppercase backdrop-blur-xs">
                        {prop.intent}
                      </span>
                      <span className="px-2.5 py-1 rounded-md bg-white/92 text-[#0F1E3D] text-[10px] font-bold backdrop-blur-xs">
                        {prop.code}
                      </span>
                    </div>
                    <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-white">
                      <span className="text-lg font-extrabold tabular-nums drop-shadow-xs">
                        {prop.priceLabel}
                      </span>
                    </div>
                  </div>

                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div>
                      <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-500">
                        <span>{prop.propertyType}</span>
                        <span className="inline-flex items-center gap-1 text-[#0D9488] font-bold">
                          <FiShield className="text-xs" />
                          <span>{prop.verificationStatus}</span>
                        </span>
                      </div>

                      <h3
                        style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                        className="text-base font-extrabold text-[#0F1E3D] mt-1.5 mb-0 leading-snug group-hover:text-[#1D4ED8] transition-colors"
                      >
                        {prop.title}
                      </h3>

                      {/* Key Specs Line (Zero-pill clean separators) */}
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-semibold text-slate-600 mt-2.5 tabular-nums">
                        {prop.bedrooms ? <span>{prop.bedrooms} Beds</span> : null}
                        {prop.bathrooms ? (
                          <>
                            <span className="text-slate-300">·</span>
                            <span>{prop.bathrooms} Baths</span>
                          </>
                        ) : null}
                        {prop.areaSqFt ? (
                          <>
                            <span className="text-slate-300">·</span>
                            <span className="inline-flex items-center gap-1">
                              <FiMaximize2 className="text-[11px] text-slate-400" />
                              {new Intl.NumberFormat("en-US").format(prop.areaSqFt)} sq ft
                            </span>
                          </>
                        ) : null}
                        {prop.landPerches ? (
                          <>
                            <span className="text-slate-300">·</span>
                            <span>{prop.landPerches} Perches</span>
                          </>
                        ) : null}
                      </div>

                      {prop.summary && (
                        <p className="text-xs text-slate-600 leading-relaxed mt-2.5 mb-0 line-clamp-3">
                          {prop.summary}
                        </p>
                      )}
                    </div>

                    <div className="pt-3.5 border-t border-slate-100 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => openPropertyEnquiry(prop)}
                        className="flex-1 h-10 px-4 rounded-xl bg-[#0F1E3D] hover:bg-[#1D4ED8] text-white text-xs font-bold transition-colors cursor-pointer border-0"
                      >
                        Request Viewing &amp; Dossier
                      </button>
                      <Link
                        to="/tools"
                        title="Calculate Mortgage & Yield"
                        className="h-10 px-3 rounded-xl border border-slate-200 hover:border-[#1D4ED8] text-slate-700 hover:text-[#1D4ED8] text-xs font-semibold inline-flex items-center justify-center no-underline shrink-0"
                      >
                        Calc
                      </Link>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ================================================================= */}
      {/* NEIGHBOURHOOD DETAILS + DIRECT LOCATION ENQUIRY FORM              */}
      {/* ================================================================= */}
      <section
        id="location-neighbourhood"
        className="w-full bg-[#F8FAFC] border-t border-slate-200/80 py-12 sm:py-16"
      >
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Neighbourhood Intelligence */}
          <div className="lg:col-span-7 space-y-6">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.15em] text-[#1D4ED8] m-0">
                Neighbourhood &amp; Infrastructure Dossier
              </p>
              <h2
                style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0F1E3D] mt-1 m-0"
              >
                Why Buyers &amp; Investors Choose {location.name}
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed mt-3 mb-0">
                {location.neighbourhood.overview}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-white rounded-2xl border border-slate-200 p-5">
                <h3 className="text-sm font-extrabold text-[#0F1E3D] flex items-center gap-2 mt-0 mb-3">
                  <FiLayers className="text-[#0D9488]" />
                  <span>Lifestyle &amp; Community</span>
                </h3>
                <ul className="space-y-2.5 m-0 p-0 list-none">
                  {location.neighbourhood.lifestyleHighlights.map((item, i) => (
                    <li key={i} className="flex items-start gap-2 text-xs text-slate-600 leading-relaxed">
                      <FiCheckCircle className="text-[#0D9488] shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5">
                <h3 className="text-sm font-extrabold text-[#0F1E3D] flex items-center gap-2 mt-0 mb-3">
                  <FiMapPin className="text-[#1D4ED8]" />
                  <span>Connectivity &amp; Utilities</span>
                </h3>
                <ul className="space-y-2.5 m-0 p-0 list-none">
                  {location.neighbourhood.infrastructureHighlights.map((item, i) => (
                    <li key={i} className="flex items-start gap-2 text-xs text-slate-600 leading-relaxed">
                      <FiCheckCircle className="text-[#1D4ED8] shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] p-5 flex items-start gap-3">
              <FiShield className="text-[#1D4ED8] text-lg shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#1E3A8A] m-0">
                  Independent Sri Lankan Legal &amp; Compliance Advisory
                </p>
                <p className="text-xs text-slate-700 leading-relaxed mt-1 mb-0">
                  {location.neighbourhood.legalAdvisoryNote}
                </p>
              </div>
            </div>
          </div>

          {/* Right: Schedule Excursion / Start Service Case Card */}
          <div
            id="location-enquiry"
            className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-[0_18px_40px_-24px_rgba(15,30,61,0.18)] p-6"
          >
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#0D9488] m-0">
              Affari Bridge Concierge Desk
            </p>
            <h3
              style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
              className="text-xl font-extrabold text-[#0F1E3D] mt-1 mb-1"
            >
              Book a Guided Viewing in {location.district}
            </h3>
            <p className="text-xs text-slate-500 mt-0 mb-4 leading-relaxed">
              Submit your shortlist request to open a tracked Service Case with verified viewing times and optional independent attorney title checks.
            </p>

            {createdCaseCode && (
              <div className="mb-4 rounded-xl bg-emerald-50 border border-emerald-200 p-3.5 text-xs text-emerald-900">
                <p className="font-bold m-0">Service Case Created: {createdCaseCode}</p>
                <p className="m-0 mt-1">
                  Our coordinator will confirm your viewing itinerary shortly.{" "}
                  <Link to="/workspace" className="font-bold text-[#1D4ED8] underline">
                    Open Workspace
                  </Link>
                </p>
              </div>
            )}

            <form onSubmit={(e) => handleSubmitEnquiry(e, false)} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={enquiryForm.name}
                  onChange={(e) => setEnquiryForm({ ...enquiryForm, name: e.target.value })}
                  placeholder="Your full name"
                  className="w-full h-10 px-3.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#1D4ED8]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={enquiryForm.email}
                    onChange={(e) => setEnquiryForm({ ...enquiryForm, email: e.target.value })}
                    placeholder="name@example.com"
                    className="w-full h-10 px-3.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#1D4ED8]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Phone / WhatsApp
                  </label>
                  <input
                    type="tel"
                    value={enquiryForm.phone}
                    onChange={(e) => setEnquiryForm({ ...enquiryForm, phone: e.target.value })}
                    placeholder="+94 77 XXX XXXX"
                    className="w-full h-10 px-3.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#1D4ED8]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Requirements &amp; Preferred Dates
                </label>
                <textarea
                  rows={3}
                  value={enquiryForm.note}
                  onChange={(e) => setEnquiryForm({ ...enquiryForm, note: e.target.value })}
                  placeholder={`Tell us what you are looking for in ${location.name} (budget, beds, viewing dates)...`}
                  className="w-full p-3 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#1D4ED8] resize-none"
                />
              </div>

              <button
                type="submit"
                disabled={submittingEnquiry}
                className="w-full h-11 rounded-xl bg-gradient-to-r from-[#1D4ED8] via-[#0D9488] to-[#16A34A] text-white text-sm font-bold cursor-pointer border-0 hover:opacity-95 transition-opacity disabled:opacity-60"
              >
                {submittingEnquiry ? "Creating Service Case..." : "Request Guided Excursion"}
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* EXPLORE OTHER LOCATIONS STRIP                                     */}
      {/* ================================================================= */}
      <section className="w-full bg-white border-t border-slate-200/80 py-12">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-4 mb-6">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#0D9488] m-0">
                Continue Exploring Sri Lanka
              </p>
              <h2
                style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                className="text-xl sm:text-2xl font-extrabold text-[#0F1E3D] mt-1 m-0"
              >
                Other Signature Locations
              </h2>
            </div>
            <Link
              to="/marketplace"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1D4ED8] no-underline hover:underline"
            >
              <span>Full Marketplace</span>
              <FiArrowRight />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {allLocations
              .filter((item) => item.slug !== location.slug)
              .slice(0, 4)
              .map((other) => (
                <Link
                  key={other.slug}
                  to={`/locations/${other.slug}`}
                  className="group relative rounded-2xl overflow-hidden h-[200px] no-underline shadow-sm hover:shadow-lg transition-all"
                >
                  <img
                    src={other.cardImage}
                    alt={other.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#081326]/90 via-[#081326]/30 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-4 text-white">
                    <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#7DD3FC]">
                      {other.district} · {other.propertyCountLabel}
                    </span>
                    <h3 className="text-base font-extrabold text-white mt-0.5 mb-0 leading-snug">
                      {other.name}
                    </h3>
                    <span className="text-xs font-semibold text-white/85 tabular-nums">
                      {other.startingPriceLabel}
                    </span>
                  </div>
                </Link>
              ))}
          </div>
        </div>
      </section>

      {/* Property Viewing Enquiry Modal */}
      <Modal
        open={enquiryModalOpen}
        onCancel={() => setEnquiryModalOpen(false)}
        footer={null}
        centered
        width="min(520px, calc(100vw - 24px))"
        title={
          <span className="font-bold text-[#0F1E3D]">
            {selectedProperty
              ? `Viewing Request · ${selectedProperty.code}`
              : `Private Excursion · ${location.name}`}
          </span>
        }
      >
        {selectedProperty && (
          <div className="mb-4 p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-3">
            <img
              src={selectedProperty.image}
              alt={selectedProperty.title}
              className="w-16 h-14 rounded-lg object-cover shrink-0"
            />
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#0F1E3D] m-0 truncate">
                {selectedProperty.title}
              </p>
              <p className="text-xs font-semibold text-[#0D9488] m-0 mt-0.5 tabular-nums">
                {selectedProperty.priceLabel}
              </p>
            </div>
          </div>
        )}
        <form onSubmit={(e) => handleSubmitEnquiry(e, true)} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
            <input
              type="text"
              required
              value={enquiryForm.name}
              onChange={(e) => setEnquiryForm({ ...enquiryForm, name: e.target.value })}
              className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm outline-none focus:border-[#1D4ED8]"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
              <input
                type="email"
                required
                value={enquiryForm.email}
                onChange={(e) => setEnquiryForm({ ...enquiryForm, email: e.target.value })}
                className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm outline-none focus:border-[#1D4ED8]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
              <input
                type="tel"
                value={enquiryForm.phone}
                onChange={(e) => setEnquiryForm({ ...enquiryForm, phone: e.target.value })}
                className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm outline-none focus:border-[#1D4ED8]"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Notes</label>
            <textarea
              rows={3}
              value={enquiryForm.note}
              onChange={(e) => setEnquiryForm({ ...enquiryForm, note: e.target.value })}
              className="w-full p-3 rounded-lg border border-slate-200 text-sm outline-none focus:border-[#1D4ED8]"
            />
          </div>
          <button
            type="submit"
            disabled={submittingEnquiry}
            className="w-full h-10 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-bold cursor-pointer border-0"
          >
            {submittingEnquiry ? "Submitting..." : "Confirm Viewing & Open Case"}
          </button>
        </form>
      </Modal>
    </div>
  );
}
