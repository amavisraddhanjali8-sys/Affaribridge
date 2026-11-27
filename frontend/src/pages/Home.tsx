import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  FiArrowRight,
  FiArrowUpRight,
  FiCompass,
  FiFileText,
  FiLayers,
  FiShield,
  FiSliders,
  FiUsers,
} from "react-icons/fi";
import AffariIntentionHero from "../components/AffariIntentionHero";
import LocationShowcaseCarousel from "../components/LocationShowcaseCarousel";
import BlogSection from "../components/BlogSection";
import CustomerFeedback from "../components/CustomerFeedback";
import FeaturedProducts from "../components/FeaturedProducts";
import HomeSearchBar from "../components/HomeSearchBar";
import ImageSlider from "../components/ImageSlider";
import PageAdBannerSlideshow from "../components/PageAdBannerSlideshow";
import ServicesCarousel from "../components/ServiceCarousel";
import PageMetadata from "../components/PageMetadata";
import AxiosConfig from "../Context/AxiosConfig";
import { useSiteSettings } from "../Context/SiteSettingsContext";
import { AFFARI_LOGO_URL } from "../../../shared/affariDomain";
import {
  DEFAULT_OG_IMAGE,
  buildOrganizationJsonLd,
  resolveOgImageUrl,
} from "../../../shared/seoMetadataHelpers";
import {
  normalizeHomeSlideshowCms,
  type HomeSlideshowCmsPayload,
} from "../../../shared/homeSlideshowHelpers";

const MAKAROVSKY_HIGHLIGHTS = [
  {
    to: "/marketplace",
    pill: "Properties",
    title: "Verified Homes",
    subtitle: "Checked deeds & clear titles",
    image: "/assets/about/terrace.jpg",
  },
  {
    to: "/locations/colombo-05",
    pill: "Locations",
    title: "Prime Areas",
    subtitle: "Colombo, Galle & Kandy",
    image: "/assets/about/pavilion.jpg",
  },
  {
    to: "/reverse-marketplace",
    pill: "Buyers",
    title: "Buyer Requests",
    subtitle: "Post needs privately",
    image: "/assets/about/facade.jpg",
  },
  {
    to: "/products",
    pill: "Glazing",
    title: "Glass & Aluminium",
    subtitle: "Doors, windows & facades",
    image: "/assets/products/hero-showroom.jpg",
  },
];

const ECOSYSTEM_PILLARS = [
  {
    to: "/marketplace",
    title: "Properties",
    summary: "Browse verified homes, land, and commercial spaces.",
    Icon: FiCompass,
  },
  {
    to: "/reverse-marketplace",
    title: "Buyer Requests",
    summary: "Share what you want privately and get direct offers.",
    Icon: FiUsers,
  },
  {
    to: "/services",
    title: "Property Services",
    summary: "Legal checks, valuations, building, and care.",
    Icon: FiLayers,
  },
  {
    to: "/tools",
    title: "Calculators",
    summary: "Loan, yield, budget, and cost calculators.",
    Icon: FiSliders,
  },
  {
    to: "/workspace",
    title: "My Workspace",
    summary: "Track quotes, approvals, and property records.",
    Icon: FiFileText,
  },
  {
    to: "/partners",
    title: "Partner Network",
    summary: "Trusted lawyers, valuers, and builders.",
    Icon: FiShield,
  },
];

function Home() {
  const { contactSettings } = useSiteSettings();
  const [heroOgImage, setHeroOgImage] = useState<string>(DEFAULT_OG_IMAGE);

  useEffect(() => {
    let active = true;
    AxiosConfig.get<{ data?: Partial<HomeSlideshowCmsPayload> }>(
      "/api/home-slideshow"
    )
      .then((res) => {
        if (!active || !res.data?.data) return;
        const normalized = normalizeHomeSlideshowCms(res.data.data);
        const firstActive = normalized.slides.find((s) => s.active !== false);
        const candidate =
          firstActive?.mediaType === "video"
            ? firstActive.posterUrl
            : firstActive?.mediaUrl;
        if (candidate && candidate.trim()) {
          setHeroOgImage(candidate.trim());
        }
      })
      .catch(() => {
        // Keep default OG image
      });
    return () => {
      active = false;
    };
  }, []);

  const origin =
    typeof window !== "undefined" ? window.location.origin : "";

  return (
    <>
      <PageMetadata
        title="Affari Bridge Realtors – Sri Lanka Real Estate Marketplace & Property Lifecycle Ecosystem"
        description="Intention-first Sri Lankan real estate marketplace, anonymous reverse property demand board, verified partner node network, transparent quotations, calculators, and architectural glazing & renovation services."
        canonicalPath="/"
        ogImage={AFFARI_LOGO_URL || heroOgImage}
        structuredData={buildOrganizationJsonLd({
          url: origin || "https://www.affaribridge.lk",
          phone: contactSettings.phone,
          email: contactSettings.email,
          address: contactSettings.address,
          logo: resolveOgImageUrl(origin, AFFARI_LOGO_URL),
          sameAs: [
            contactSettings.facebookUrl,
            contactSettings.instagramUrl,
            contactSettings.linkedinUrl,
          ].filter(Boolean),
        })}
      />

      {/* Primary Top Hero Slideshow directly below Navbar */}
      <section
        data-testid="home-top-slideshow"
        className="w-full bg-white pt-0 pb-5 sm:pb-6"
      >
        <div className="w-full">
          <ImageSlider />
        </div>

        {/* 4-Column Quick Access Cards directly under Hero Slideshow */}
        <div
          data-testid="home-highlight-cards"
          className="w-full px-3 sm:px-4 lg:px-5 mt-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
            {MAKAROVSKY_HIGHLIGHTS.map((card) => (
              <Link
                key={card.to}
                to={card.to}
                className="group relative h-[220px] sm:h-[235px] rounded-[22px] overflow-hidden bg-slate-900 no-underline shadow-[0_14px_34px_-18px_rgba(15,30,61,0.32)] hover:shadow-[0_22px_46px_-18px_rgba(29,78,216,0.34)] transition-all duration-300 hover:-translate-y-1"
              >
                <img
                  src={card.image}
                  alt={card.title}
                  className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-b from-slate-950/15 via-slate-950/20 to-slate-950/82"
                />

                <div className="relative z-10 p-3.5 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/94 backdrop-blur-md text-[11px] font-semibold text-[#0F1E3D]">
                    <span>{card.pill}</span>
                    <span className="w-1.5 h-1.5 rounded-full bg-[#1D4ED8]" />
                  </span>
                  <span className="w-8 h-8 rounded-full bg-white text-[#0F1E3D] flex items-center justify-center shadow-sm transition-all duration-200 group-hover:bg-[#1D4ED8] group-hover:text-white shrink-0">
                    <FiArrowUpRight className="text-sm" />
                  </span>
                </div>

                <div className="absolute inset-x-0 bottom-0 z-10 p-4">
                  <h3
                    style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                    className="text-[18px] font-extrabold text-white leading-tight tracking-tight m-0"
                  >
                    {card.title}
                  </h3>
                  <p className="text-[12px] text-white/85 mt-0.5 mb-0 leading-snug">
                    {card.subtitle}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Affari Bridge Intention-First Requirement Engine (under the slideshow) */}
      <AffariIntentionHero />

      {/* Front-Page Sliding Location Cards Carousel (Enlarged Center Card) */}
      <div id="curated-locations-showcase">
        <LocationShowcaseCarousel />
      </div>

      {/* 6-Pillar Directory Strip */}
      <section className="w-full bg-white border-b border-slate-200/80 py-10 sm:py-12">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
            <div>
              <h2
                style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0F1E3D] m-0"
              >
                Everything you need in one place
              </h2>
            </div>
            <Link
              to="/policies"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-slate-200 bg-slate-50 hover:bg-[#0F172A] hover:text-white hover:border-[#0F172A] text-xs font-semibold text-[#0F1E3D] no-underline transition-all shrink-0"
            >
              <span>Standards &amp; Privacy</span>
              <FiArrowRight />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {ECOSYSTEM_PILLARS.map(({ to, title, summary, Icon }) => (
              <Link
                key={to}
                to={to}
                className="group rounded-[20px] border border-slate-200/90 bg-slate-50/55 hover:bg-white hover:border-[#1D4ED8]/40 hover:shadow-[0_14px_30px_-16px_rgba(15,30,61,0.18)] p-5 transition-all no-underline flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="w-9 h-9 rounded-full bg-[#1D4ED8]/10 text-[#1D4ED8] flex items-center justify-center mb-3 group-hover:bg-[#1D4ED8] group-hover:text-white transition-colors">
                    <Icon className="text-base" />
                  </div>
                  <h3 className="text-base font-bold text-[#0F1E3D] group-hover:text-[#1D4ED8] transition-colors m-0">
                    {title}
                  </h3>
                  <p className="text-[13px] text-slate-600 leading-relaxed mt-1 m-0">
                    {summary}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0D9488] group-hover:translate-x-0.5 transition-transform">
                  <span>Open</span>
                  <FiArrowUpRight className="text-sm" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Architectural Aluminium & Glazing */}
      <section className="w-full bg-[#F8FAFC] pt-10 sm:pt-12">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 mb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h2
              style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
              className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0F1E3D] m-0"
            >
              Aluminium &amp; Glass Systems
            </h2>
          </div>
          <Link
            to="/products"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-slate-200 bg-white hover:bg-[#0F172A] hover:text-white hover:border-[#0F172A] text-xs font-semibold text-[#0F1E3D] no-underline transition-all shrink-0 shadow-xs"
          >
            <span>View All Products</span>
            <FiArrowUpRight className="text-sm" />
          </Link>
        </div>

        <HomeSearchBar />
        <PageAdBannerSlideshow pageKey="home" variant="inline" />
        <ServicesCarousel />
        <FeaturedProducts />
        <CustomerFeedback />
        <BlogSection />
      </section>
    </>
  );
}

export default Home;
