import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  FiArrowRight,
  FiArrowUpRight,
  FiChevronLeft,
  FiChevronRight,
  FiMapPin,
} from "react-icons/fi";
import AxiosConfig from "../Context/AxiosConfig";
import {
  DEFAULT_AFFARI_LOCATIONS,
  DEFAULT_LOCATION_CAROUSEL_SETTINGS,
  getCarouselCardOffset,
  type AffariLocationPage,
  type LocationCarouselSettings,
} from "../../../shared/locationPagesHelpers";

interface LocationsApiResponse {
  settings?: Partial<LocationCarouselSettings>;
  locations?: AffariLocationPage[];
}

export default function LocationShowcaseCarousel() {
  const navigate = useNavigate();
  const [locations, setLocations] = useState<AffariLocationPage[]>(DEFAULT_AFFARI_LOCATIONS);
  const [settings, setSettings] = useState<LocationCarouselSettings>(
    DEFAULT_LOCATION_CAROUSEL_SETTINGS
  );
  const [activeIndex, setActiveIndex] = useState<number>(1);
  const [isPaused, setIsPaused] = useState(false);
  const [viewportWidth, setViewportWidth] = useState<number>(
    typeof window !== "undefined" ? window.innerWidth : 1280
  );
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    let mounted = true;
    AxiosConfig.get<LocationsApiResponse>("/api/affari/locations")
      .then((res) => {
        if (!mounted || !res.data) return;
        const list = Array.isArray(res.data.locations) ? res.data.locations : [];
        if (list.length > 0) {
          setLocations(list);
          setActiveIndex((prev) => (prev >= list.length ? 0 : prev));
        }
        if (res.data.settings) {
          setSettings((prev) => ({
            ...prev,
            ...res.data.settings,
          }));
        }
      })
      .catch(() => {
        // Keep defaults gracefully
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const total = locations.length;

  const goNext = useCallback(() => {
    if (total <= 1) return;
    setActiveIndex((prev) => (prev + 1) % total);
  }, [total]);

  const goPrev = useCallback(() => {
    if (total <= 1) return;
    setActiveIndex((prev) => (prev - 1 + total) % total);
  }, [total]);

  useEffect(() => {
    if (!settings.autoSlide || isPaused || total <= 1) return;
    const ms = Math.max(2500, Math.min(15000, settings.autoSlideMs || 5500));
    const timer = window.setInterval(goNext, ms);
    return () => window.clearInterval(timer);
  }, [settings.autoSlide, settings.autoSlideMs, isPaused, total, goNext]);

  const activeLocation = locations[activeIndex] || locations[0];

  // Responsive spacing so center card is prominently enlarged while flanking cards sit cleanly beside it
  const sideStepPx =
    viewportWidth >= 1280 ? 415 : viewportWidth >= 1024 ? 355 : viewportWidth >= 768 ? 295 : 225;
  const outerStepPx =
    viewportWidth >= 1280 ? 730 : viewportWidth >= 1024 ? 610 : viewportWidth >= 768 ? 500 : 380;

  const handleTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    if (t) {
      touchStartRef.current = { x: t.clientX, y: t.clientY };
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    const start = touchStartRef.current;
    const end = e.changedTouches[0];
    touchStartRef.current = null;
    if (!start || !end) return;
    const dx = end.clientX - start.x;
    const dy = end.clientY - start.y;
    if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) goNext();
      else goPrev();
    }
  };

  if (locations.length === 0) return null;

  return (
    <section
      data-testid="location-showcase-carousel"
      aria-label="Signature Locations Showcase"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      className="scroll-mt-24 w-full bg-gradient-to-b from-white via-[#F4F8FD] to-white border-b border-slate-200/80 py-10 sm:py-12 overflow-hidden"
    >
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Heading & Controls */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-6">
          <div className="max-w-xl">
            <h2
              style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
              className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0F1E3D] m-0 leading-tight"
            >
              {settings.sectionTitle}
            </h2>
            <p className="text-sm text-slate-600 mt-1.5 mb-0 line-clamp-1">
              {settings.sectionSubtitle}
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0 self-start lg:self-end">
            <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-full p-1 shadow-xs">
              <button
                type="button"
                data-testid="location-carousel-prev"
                onClick={goPrev}
                aria-label="Previous location"
                className="w-9 h-9 rounded-full flex items-center justify-center text-slate-700 hover:bg-[#0F1E3D] hover:text-white transition-colors cursor-pointer bg-transparent border-0"
              >
                <FiChevronLeft className="text-lg" />
              </button>
              <span
                data-testid="location-carousel-counter"
                className="px-2 text-xs font-bold text-[#0F1E3D] tabular-nums select-none"
              >
                {String(activeIndex + 1).padStart(2, "0")} / {String(total).padStart(2, "0")}
              </span>
              <button
                type="button"
                data-testid="location-carousel-next"
                onClick={goNext}
                aria-label="Next location"
                className="w-9 h-9 rounded-full flex items-center justify-center text-slate-700 hover:bg-[#0F1E3D] hover:text-white transition-colors cursor-pointer bg-transparent border-0"
              >
                <FiChevronRight className="text-lg" />
              </button>
            </div>

            {activeLocation && (
              <Link
                to={`/locations/${activeLocation.slug}`}
                className="hidden sm:inline-flex items-center gap-1.5 h-11 px-4 rounded-full bg-[#0F1E3D] hover:bg-[#1D4ED8] text-white text-xs font-semibold no-underline transition-colors"
              >
                <span>Open {activeLocation.district}</span>
                <FiArrowUpRight className="text-sm" />
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Sliding Coverflow Stage — Enlarged Center Card + Recessed Flanking Cards */}
      <div
        role="region"
        aria-roledescription="carousel"
        aria-label="Featured Sri Lankan Locations"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") goNext();
          if (e.key === "ArrowLeft") goPrev();
        }}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="relative w-full h-[450px] sm:h-[510px] lg:h-[540px] flex items-center justify-center select-none outline-none"
      >
        {locations.map((loc, idx) => {
          const offset = getCarouselCardOffset(idx, activeIndex, total);
          const absOffset = Math.abs(offset);
          const isCenter = offset === 0;
          const isVisible = absOffset <= 2;

          let targetX = 0;
          if (offset === -1) targetX = -sideStepPx;
          else if (offset === 1) targetX = sideStepPx;
          else if (offset <= -2) targetX = -outerStepPx;
          else if (offset >= 2) targetX = outerStepPx;

          const targetScale = isCenter ? 1 : absOffset === 1 ? 0.78 : 0.62;
          const targetY = isCenter ? 0 : absOffset === 1 ? 22 : 42;
          const targetOpacity = isCenter ? 1 : absOffset === 1 ? 0.88 : absOffset === 2 ? 0.42 : 0;
          const zIndex = isCenter ? 30 : absOffset === 1 ? 20 : 10;

          return (
            <motion.article
              key={loc.id}
              data-testid={`location-card-${loc.slug}`}
              data-active={isCenter ? "true" : "false"}
              data-offset={offset}
              initial={false}
              animate={{
                x: targetX,
                y: targetY,
                scale: targetScale,
                opacity: isVisible ? targetOpacity : 0,
              }}
              transition={{
                type: "spring",
                stiffness: 250,
                damping: 27,
                mass: 0.9,
              }}
              style={{
                zIndex,
                pointerEvents: isVisible ? "auto" : "none",
              }}
              onClick={() => {
                if (isCenter) {
                  navigate(`/locations/${loc.slug}`);
                } else {
                  setActiveIndex(idx);
                }
              }}
              className={`absolute w-[84vw] max-w-[440px] sm:w-[460px] lg:w-[520px] h-[400px] sm:h-[455px] lg:h-[485px] rounded-[28px] overflow-hidden cursor-pointer group ${
                isCenter
                  ? "shadow-[0_32px_70px_-22px_rgba(15,30,61,0.42)] ring-2 ring-[#1D4ED8]/30"
                  : "shadow-[0_18px_40px_-18px_rgba(15,30,61,0.28)] ring-1 ring-white/40"
              }`}
            >
              {/* Architectural Cover Photography */}
              <img
                src={loc.cardImage || loc.hero.heroImage}
                alt={loc.name}
                loading="eager"
                className={`w-full h-full object-cover transition-transform duration-700 ${
                  isCenter ? "group-hover:scale-105" : "brightness-[0.86] group-hover:brightness-95"
                }`}
              />

              {/* Multi-stop Cinematic Gradient Scrim for Crisp Contrast */}
              <div
                aria-hidden="true"
                className={`absolute inset-0 transition-opacity duration-300 ${
                  isCenter
                    ? "bg-gradient-to-t from-[#071326]/92 via-[#071326]/38 to-[#071326]/18"
                    : "bg-gradient-to-t from-[#071326]/90 via-[#071326]/45 to-[#071326]/30"
                }`}
              />

              {/* Top Metadata Bar */}
              <div className="absolute top-4 inset-x-4 sm:top-5 sm:inset-x-5 flex items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/92 backdrop-blur-md text-[#0F1E3D] text-[11px] font-bold tracking-wide shadow-sm">
                  <FiMapPin className="text-[#1D4ED8] text-xs shrink-0" />
                  <span>{loc.district}</span>
                  <span className="text-slate-300">·</span>
                  <span className="text-slate-600 font-semibold">{loc.propertyCountLabel}</span>
                </div>

                <button
                  type="button"
                  aria-label={`Open ${loc.name} landing page`}
                  onClick={(e) => {
                    e.stopPropagation();
                    navigate(`/locations/${loc.slug}`);
                  }}
                  className={`w-9 h-9 rounded-full flex items-center justify-center transition-all cursor-pointer border-0 ${
                    isCenter
                      ? "bg-white text-[#0F1E3D] hover:bg-[#1D4ED8] hover:text-white shadow-md"
                      : "bg-white/80 text-[#0F1E3D] hover:bg-white"
                  }`}
                >
                  <FiArrowUpRight className="text-base" />
                </button>
              </div>

              {/* Bottom Editorial Content */}
              <div className="absolute inset-x-0 bottom-0 p-5 sm:p-7 flex flex-col justify-end text-white">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#7DD3FC] m-0">
                  {loc.regionTag}
                </p>

                <h3
                  style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                  className={`font-extrabold tracking-tight text-white mt-1 mb-0 leading-tight ${
                    isCenter ? "text-2xl sm:text-[28px]" : "text-xl sm:text-2xl"
                  }`}
                >
                  {loc.name}
                </h3>

                {isCenter && (
                  <p className="text-xs sm:text-[13.5px] text-white/85 leading-relaxed mt-2 mb-0 line-clamp-2">
                    {loc.cardSubtitle}
                  </p>
                )}

                <div className="mt-4 pt-3.5 border-t border-white/20 flex items-center justify-between gap-3">
                  <div>
                    <span className="block text-[10px] uppercase tracking-[0.12em] text-white/65 font-semibold">
                      Indicative Entry
                    </span>
                    <span className="text-sm sm:text-base font-bold text-white tabular-nums">
                      {loc.startingPriceLabel}
                    </span>
                  </div>

                  {isCenter ? (
                    <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white text-[#0F1E3D] group-hover:bg-[#1D4ED8] group-hover:text-white text-xs font-bold transition-colors shadow-sm shrink-0">
                      <span>Explore Location</span>
                      <FiArrowRight className="text-sm" />
                    </span>
                  ) : (
                    <span className="text-xs font-semibold text-white/80 shrink-0">
                      Click to center
                    </span>
                  )}
                </div>
              </div>
            </motion.article>
          );
        })}
      </div>

      {/* Interactive Location Strip Selector & Dots */}
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 mt-5 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex flex-wrap items-center justify-center gap-2">
          {locations.map((loc, idx) => {
            const selected = idx === activeIndex;
            return (
              <button
                key={loc.id}
                type="button"
                onClick={() => setActiveIndex(idx)}
                className={`h-8 px-3 rounded-full text-xs font-semibold transition-all cursor-pointer border ${
                  selected
                    ? "bg-[#0F1E3D] text-white border-[#0F1E3D] shadow-xs"
                    : "bg-white text-slate-600 border-slate-200 hover:border-[#1D4ED8]/50 hover:text-[#0F1E3D]"
                }`}
              >
                {loc.hero.displayTitle}
              </button>
            );
          })}
        </div>

        <p className="text-xs text-slate-500 m-0 text-center sm:text-right">
          Click any side card to slide it forward · Click the highlighted center card to open its full location page
        </p>
      </div>
    </section>
  );
}
