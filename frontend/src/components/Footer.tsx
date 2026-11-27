import { Suspense, lazy, useRef } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  FiArrowRight,
  FiCheckCircle,
  FiClock,
  FiGlobe,
  FiMail,
  FiMapPin,
} from "react-icons/fi";
import { useSiteSettings } from "../Context/SiteSettingsContext";
import AffariLogo from "./AffariLogo";
import AnimatedSocialIcons from "./AnimatedSocialIcons";
import FooterBuildingConstructionBg from "./FooterBuildingConstructionBg";
import InteractiveContactSection from "./InteractiveContactSection";
import RequestQuoteButton from "./RequestQuoteButton";
import {
  DEFAULT_SITE_CONTACT_SETTINGS,
  FOOTER_LINK_COLUMNS,
  FOOTER_SERVICE_HIGHLIGHTS,
} from "../../../shared/footerConsultationHelpers";

const VintagePhone3DIcon = lazy(() => import("./VintagePhone3DIcon"));

function Footer() {
  const location = useLocation();
  const { contactSettings } = useSiteSettings();
  const lowerFooterHostRef = useRef<HTMLDivElement | null>(null);
  const isContactPage = location.pathname === "/contact";

  const websiteHref = contactSettings.website.startsWith("http")
    ? contactSettings.website
    : `https://${contactSettings.website}`;
  const showroomHours =
    contactSettings.showroomHours ||
    DEFAULT_SITE_CONTACT_SETTINGS.showroomHours ||
    "Mon – Sat · 8:30 AM – 6:00 PM";

  return (
    <footer className="w-full bg-[#F8FAFC] text-[#0F1E3D] border-t border-slate-200 overflow-hidden">
      {/* Upper Interactive 3D Character + Shuffle Deck + Get In Touch Form */}
      {!isContactPage && (
        <InteractiveContactSection variant="footer" idPrefix="footer-contact" />
      )}

      {/* Slim Affari Bridge Ecosystem Highlight Strip */}
      <div className="w-full bg-gradient-to-r from-[#0F1E3D] via-[#1D4ED8] to-[#0D9488] text-white">
        <div className="w-full max-w-[1640px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 py-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <h3
              style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
              className="text-base sm:text-lg font-bold text-white m-0"
            >
              Start your real estate case or architectural upgrade with Affari Bridge Realtors
            </h3>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-sky-100/95">
              {FOOTER_SERVICE_HIGHLIGHTS.map((item) => (
                <span key={item} className="inline-flex items-center gap-1.5">
                  <FiCheckCircle className="text-[#5EEAD4] shrink-0" />
                  <span>{item}</span>
                </span>
              ))}
            </div>
          </div>

          <RequestQuoteButton as="link" to="/request-quote" size="sm">
            <span>Request Quote</span>
            <FiArrowRight className="text-xs" />
          </RequestQuoteButton>
        </div>
      </div>

      {/* Lower Rounded Footer Surface with Soft Interactive Corporate Building Construction Motion */}
      <div className="bg-gradient-to-r from-[#0F1E3D] via-[#1D4ED8] to-[#0D9488] pt-1">
        <div
          ref={lowerFooterHostRef}
          className="relative overflow-hidden w-full rounded-t-[28px] sm:rounded-t-[36px] bg-gradient-to-br from-white via-[#F1F8FC] to-[#E6F6F2] pt-10 sm:pt-12 pb-20 md:pb-8 border-t border-white/80"
        >
          {/* Soft, non-harsh interactive building construction backdrop */}
          <FooterBuildingConstructionBg hostRef={lowerFooterHostRef} />

          <div className="relative z-10 w-full max-w-[1640px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10">
            {/* Upper Row: 4 Balanced Navigation Link Columns */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 sm:gap-8 pb-8 border-b border-slate-300/60">
              {FOOTER_LINK_COLUMNS.map((column) => (
                <div key={column.title}>
                  <h4 className="text-xs font-extrabold uppercase tracking-[0.12em] text-[#0F1E3D] mb-3.5 mt-0">
                    {column.title}
                  </h4>
                  <ul className="list-none p-0 m-0 space-y-2.5">
                    {column.items.map((item) => (
                      <li key={item.to}>
                        <Link
                          to={item.to}
                          className="text-xs sm:text-[13px] font-medium text-[#3B4451] hover:text-[#1D4ED8] transition-colors no-underline block"
                        >
                          {item.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            {/* Lower Row (below links, left-anchored): Simple Unboxed Contact Details */}
            <div className="py-7 border-b border-slate-300/60 grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-8 items-start lg:items-center">
              <div className="lg:col-span-4">
                <Suspense fallback={<div className="h-[82px]" />}>
                  <VintagePhone3DIcon
                    phone={contactSettings.phone}
                    whatsapp={contactSettings.whatsapp}
                    label="Direct Advisory Hotline"
                  />
                </Suspense>
              </div>

              <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4">
                <a
                  href={`mailto:${contactSettings.email}`}
                  className="group flex items-start gap-2.5 no-underline"
                >
                  <FiMail className="w-4 h-4 mt-0.5 text-[#1D4ED8] group-hover:text-[#0D9488] transition-colors shrink-0" />
                  <div className="min-w-0">
                    <span className="block text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#3B4451]">
                      Email Desk
                    </span>
                    <span className="block text-xs sm:text-[13px] font-semibold text-[#0F1E3D] group-hover:text-[#1D4ED8] leading-snug break-all mt-0.5">
                      {contactSettings.email}
                    </span>
                  </div>
                </a>

                <Link
                  to="/contact"
                  className="group flex items-start gap-2.5 no-underline"
                >
                  <FiMapPin className="w-4 h-4 mt-0.5 text-[#0D9488] group-hover:text-[#1D4ED8] transition-colors shrink-0" />
                  <div className="min-w-0">
                    <span className="block text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#3B4451]">
                      Headquarters
                    </span>
                    <span className="block text-xs sm:text-[13px] font-semibold text-[#0F1E3D] group-hover:text-[#1D4ED8] leading-snug break-words mt-0.5">
                      {contactSettings.address}
                    </span>
                  </div>
                </Link>

                <a
                  href={websiteHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex items-start gap-2.5 no-underline"
                >
                  <FiGlobe className="w-4 h-4 mt-0.5 text-[#1D4ED8] group-hover:text-[#0D9488] transition-colors shrink-0" />
                  <div className="min-w-0">
                    <span className="block text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#3B4451]">
                      Official Portal
                    </span>
                    <span className="block text-xs sm:text-[13px] font-semibold text-[#0F1E3D] group-hover:text-[#1D4ED8] leading-snug break-all mt-0.5">
                      {contactSettings.website}
                    </span>
                  </div>
                </a>

                <div className="flex items-start gap-2.5">
                  <FiClock className="w-4 h-4 mt-0.5 text-[#0D9488] shrink-0" />
                  <div className="min-w-0">
                    <span className="block text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#3B4451]">
                      Advisory &amp; Showroom Hours
                    </span>
                    <span className="block text-xs sm:text-[13px] font-semibold text-[#0F1E3D] leading-snug break-words mt-0.5 tabular-nums">
                      {showroomHours}
                    </span>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-2 flex flex-col items-start lg:items-end gap-2">
                <div className="lg:text-right">
                  <h4 className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#0F1E3D] m-0">
                    Follow Affari Bridge
                  </h4>
                  <p className="text-[11px] text-[#3B4451] m-0 mt-0.5">
                    Listings, research &amp; builds
                  </p>
                </div>
                <AnimatedSocialIcons
                  settings={contactSettings}
                  align="end"
                  size="sm"
                  keyPrefix="bottom"
                  variant="simple"
                />
              </div>
            </div>

            {/* Affari Bridge Realtors Official Logo Lockup */}
            <div className="pt-7 sm:pt-9 pb-4 flex flex-col items-center justify-center max-w-full overflow-hidden">
              <div className="rounded-2xl bg-white/95 border border-slate-200/80 px-5 py-3 shadow-xs">
                <AffariLogo size="hero" />
              </div>

              <p className="mt-4 text-[11px] sm:text-xs font-medium text-[#3B4451] text-center m-0 leading-relaxed max-w-3xl">
                Affari Bridge Realtors © {new Date().getFullYear()} All Rights Reserved · Sri Lanka Real Estate Marketplace, Reverse Demand, Partner Node Network &amp; Architectural Glazing Ecosystem
              </p>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
