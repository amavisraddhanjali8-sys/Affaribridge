import {
  useEffect,
  useState,
  useCallback,
  useRef,
  type FormEvent,
  type TouchEvent as ReactTouchEvent,
} from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  FiArrowUpRight,
  FiChevronLeft,
  FiChevronRight,
  FiHome,
  FiMapPin,
  FiPause,
  FiPhoneCall,
  FiPlay,
  FiSearch,
  FiSliders,
  FiVolume2,
  FiVolumeX,
} from "react-icons/fi";
import styles from "../cssModules/ImageSlider.module.css";
import ContactModal from "./ContactModal";
import TactileActionButton from "./TactileActionButton";
import AxiosConfig from "../Context/AxiosConfig";
import { useAuth } from "../Context/AuthContext";
import {
  DEFAULT_HOME_SLIDESHOW_CMS,
  normalizeHomeSlideshowCms,
  parseVideoEmbedUrl,
  type HomeSlideshowCmsPayload,
} from "../../../shared/homeSlideshowHelpers";
import { DEFAULT_AFFARI_LOCATIONS } from "../../../shared/locationPagesHelpers";
import { PROPERTY_TYPES } from "../../../shared/affariDomain";
import { detectHorizontalSwipe } from "../utils/touchGestureHelpers";
import { buildHeroBackgroundCss } from "../../../shared/heroThemeHelpers";

export default function ImageSlider() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [cms, setCms] = useState<HomeSlideshowCmsPayload>(
    DEFAULT_HOME_SLIDESHOW_CMS
  );
  const [current, setCurrent] = useState<number>(0);
  const [isPausedByHover, setIsPausedByHover] = useState<boolean>(false);
  const [isVideoPaused, setIsVideoPaused] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(true);
  const [isContactModalOpen, setIsContactModalOpen] = useState(false);

  // Luxora Haven-inspired floating hero property search bar state
  const [selectedLocationSlug, setSelectedLocationSlug] = useState<string>("all");
  const [selectedPropertyType, setSelectedPropertyType] = useState<string>("all");
  const [selectedPriceBand, setSelectedPriceBand] = useState<string>("all");

  const videoRefs = useRef<Record<string, HTMLVideoElement | null>>({});
  const lastActiveSlideIdRef = useRef<string | null>(null);
  const touchStartRef = useRef<{ x: number; y: number; t: number } | null>(null);

  useEffect(() => {
    let active = true;
    AxiosConfig.get<{ data?: Partial<HomeSlideshowCmsPayload> }>(
      "/api/home-slideshow"
    )
      .then((res) => {
        if (active && res.data?.data) {
          setCms(normalizeHomeSlideshowCms(res.data.data));
        }
      })
      .catch(() => {
        // Keep clean defaults on offline/fallback
      });
    return () => {
      active = false;
    };
  }, []);

  const activeSlides = cms.slides.filter((s) => s.active !== false);
  const visibleSlides = activeSlides.length > 0 ? activeSlides : cms.slides;
  const safeIndex =
    visibleSlides.length === 0 || current >= visibleSlides.length ? 0 : current;
  const currentSlide =
    visibleSlides[safeIndex] || DEFAULT_HOME_SLIDESHOW_CMS.slides[0];

  const goToSlide = useCallback((index: number) => {
    setCurrent(index);
    setIsVideoPaused(false);
  }, []);

  const nextSlide = useCallback(() => {
    setCurrent((prev) =>
      visibleSlides.length <= 1 ? 0 : (prev + 1) % visibleSlides.length
    );
    setIsVideoPaused(false);
  }, [visibleSlides.length]);

  const prevSlide = useCallback(() => {
    setCurrent((prev) =>
      visibleSlides.length <= 1
        ? 0
        : prev === 0
          ? visibleSlides.length - 1
          : prev - 1
    );
    setIsVideoPaused(false);
  }, [visibleSlides.length]);

  useEffect(() => {
    if (
      visibleSlides.length <= 1 ||
      isPausedByHover ||
      isContactModalOpen ||
      isVideoPaused
    ) {
      return;
    }
    const timer = window.setTimeout(nextSlide, cms.slideshowSpeedMs);
    return () => window.clearTimeout(timer);
  }, [
    safeIndex,
    visibleSlides.length,
    isPausedByHover,
    isContactModalOpen,
    isVideoPaused,
    cms.slideshowSpeedMs,
    nextSlide,
  ]);

  // Sync HTML5 video play/pause cleanly to the active slide
  useEffect(() => {
    const activeId = visibleSlides[safeIndex]?.id ?? null;
    const slideChanged = lastActiveSlideIdRef.current !== activeId;
    lastActiveSlideIdRef.current = activeId;

    visibleSlides.forEach((slide, idx) => {
      const vid = videoRefs.current[slide.id];
      if (!vid) return;
      if (idx === safeIndex) {
        if (slideChanged) {
          try {
            vid.currentTime = 0;
          } catch {
            // Ignore if metadata not loaded yet
          }
        }
        if (!isVideoPaused) {
          vid.play().catch(() => {
            // Autoplay policy safe fallback
          });
        } else {
          vid.pause();
        }
      } else {
        vid.pause();
      }
    });
  }, [safeIndex, visibleSlides, isVideoPaused]);

  useEffect(() => {
    const handleKeyPress = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === "ArrowLeft") prevSlide();
      else if (e.key === "ArrowRight") nextSlide();
    };

    globalThis.addEventListener("keydown", handleKeyPress);
    return () => globalThis.removeEventListener("keydown", handleKeyPress);
  }, [prevSlide, nextSlide]);

  const activeDirectVideo =
    currentSlide.mediaType === "video" &&
    !parseVideoEmbedUrl(currentSlide.mediaUrl);

  const toggleActiveVideoPlay = () => {
    const vid = videoRefs.current[currentSlide.id];
    if (!vid) return;
    if (vid.paused) {
      vid.play().catch(() => {});
      setIsVideoPaused(false);
    } else {
      vid.pause();
      setIsVideoPaused(true);
    }
  };

  const handleTouchStart = (e: ReactTouchEvent<HTMLElement>) => {
    const touch = e.changedTouches[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY, t: Date.now() };
  };

  const handleTouchEnd = (e: ReactTouchEvent<HTMLElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    const touch = e.changedTouches[0];
    if (!start || !touch || visibleSlides.length <= 1) return;
    const dir = detectHorizontalSwipe(
      start.x,
      start.y,
      touch.clientX,
      touch.clientY,
      Date.now() - start.t
    );
    if (dir === "left") nextSlide();
    else if (dir === "right") prevSlide();
  };

  const handleHeroQuickSearch = (e: FormEvent) => {
    e.preventDefault();
    if (selectedLocationSlug !== "all") {
      navigate(`/locations/${selectedLocationSlug}`);
      return;
    }
    const params = new URLSearchParams();
    if (selectedPropertyType !== "all") {
      params.set("type", selectedPropertyType);
    }
    if (selectedPriceBand !== "all") {
      params.set("price", selectedPriceBand);
    }
    const query = params.toString();
    navigate(query ? `/marketplace?${query}` : "/marketplace");
  };

  return (
    <section
      aria-label="Home Architectural Showcase Slideshow"
      aria-roledescription="carousel"
      className={styles.sliderContainer}
      onMouseEnter={() => setIsPausedByHover(true)}
      onMouseLeave={() => setIsPausedByHover(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Background Stage: Mixed Images, Uploaded MP4/WebM Videos, & Video Embeds */}
      <div className={styles.imageWrapper}>
        {visibleSlides.map((slide, index) => {
          const isCurrent = safeIndex === index;
          const embedUrl =
            slide.mediaType === "video"
              ? parseVideoEmbedUrl(slide.mediaUrl)
              : null;

          if (slide.mediaType === "video" && embedUrl) {
            return (
              <div
                key={slide.id}
                aria-hidden={!isCurrent}
                className={`${styles.sliderVideo} ${
                  isCurrent ? styles.active : ""
                } overflow-hidden`}
              >
                {isCurrent && (
                  <iframe
                    src={embedUrl}
                    title={slide.headline}
                    allow="autoplay; encrypted-media; picture-in-picture"
                    className="w-full h-full border-0 scale-[1.12] pointer-events-none"
                  />
                )}
              </div>
            );
          }

          if (slide.mediaType === "video") {
            return (
              <video
                key={slide.id}
                ref={(el) => {
                  videoRefs.current[slide.id] = el;
                }}
                src={slide.mediaUrl}
                poster={slide.posterUrl}
                autoPlay={isCurrent}
                muted={isMuted}
                loop
                playsInline
                preload="metadata"
                aria-hidden={!isCurrent}
                className={`${styles.sliderVideo} ${
                  isCurrent ? styles.active : ""
                }`}
              />
            );
          }

          return (
            <img
              key={slide.id}
              src={slide.mediaUrl}
              alt={slide.headline || `Slide ${index + 1}`}
              referrerPolicy="no-referrer"
              aria-hidden={!isCurrent}
              className={`${styles.sliderImage} ${
                isCurrent ? styles.active : ""
              }`}
              loading={index === 0 ? "eager" : "lazy"}
            />
          );
        })}

        <div
          className={styles.mediaScrim}
          aria-hidden="true"
          style={
            cms.heroOverlayEnabled && cms.heroTheme
              ? {
                  background: buildHeroBackgroundCss(cms.heroTheme),
                  opacity: 0.6,
                }
              : undefined
          }
        />
      </div>

      {/* Admin Quick Manage Entry */}
      {user?.role === "admin" && (
        <Link
          to="/admin-home?tab=slideshow"
          className="absolute top-4 right-4 z-30 inline-flex items-center gap-1.5 rounded-full bg-white/95 hover:bg-white text-slate-900 px-3.5 py-1.5 text-xs font-semibold shadow-sm border border-white/80 no-underline transition-colors"
        >
          <FiSliders className="text-xs text-[#1D4ED8]" />
          <span>Manage Slideshow ({visibleSlides.length})</span>
        </Link>
      )}

      {/* Clean Architectural Overlay Stage */}
      <div className={styles.heroStageGrid}>
        {/* Center Headline, Simple Subtitle & 2 Clean Pill CTAs */}
        <div className={styles.contentContainer}>
          <h1
            className={styles.mainHeading}
            style={
              cms.heroOverlayEnabled && cms.heroTheme
                ? { color: cms.heroTheme.headlineColor }
                : undefined
            }
          >
            {currentSlide.headline}
          </h1>
          {currentSlide.description && (
            <p
              className={styles.description}
              style={
                cms.heroOverlayEnabled && cms.heroTheme
                  ? { color: cms.heroTheme.subheadlineColor }
                  : undefined
              }
            >
              {currentSlide.description}
            </p>
          )}

          <div className={styles.buttonGroup}>
            <TactileActionButton
              tone="pearl"
              size="md"
              surface="dark"
              icon={<FiPhoneCall className="text-sm" />}
              onClick={() => setIsContactModalOpen(true)}
            >
              {cms.primaryButtonLabel || "Contact Us"}
            </TactileActionButton>
            <TactileActionButton
              tone="navy"
              size="md"
              surface="dark"
              trailingIcon={<FiArrowUpRight className="text-base" />}
              onClick={() => navigate(cms.secondaryButtonPath || "/marketplace")}
            >
              {cms.secondaryButtonLabel || "Explore"}
            </TactileActionButton>
          </div>
        </div>

        {/* Docked Clean Property Search Bar + Slide Dots */}
        <div className="w-full max-w-[920px] mx-auto">
          <form
            onSubmit={handleHeroQuickSearch}
            data-testid="home-hero-search-bar"
            className="w-full bg-white/96 backdrop-blur-xl rounded-[22px] md:rounded-full p-2 shadow-[0_20px_44px_-14px_rgba(10,18,36,0.42)] border border-white/90 grid grid-cols-1 md:grid-cols-12 gap-2 items-center"
          >
            {/* Location Selector */}
            <div className="md:col-span-4 flex items-center gap-2.5 px-3.5 py-1 md:border-r border-slate-200/80">
              <FiMapPin className="text-[#1D4ED8] text-base shrink-0" />
              <div className="min-w-0 flex-1 text-left">
                <label
                  htmlFor="home-hero-location"
                  className="block text-[10px] font-bold uppercase tracking-wider text-slate-400"
                >
                  Location
                </label>
                <select
                  id="home-hero-location"
                  value={selectedLocationSlug}
                  onChange={(e) => setSelectedLocationSlug(e.target.value)}
                  className="w-full bg-transparent border-0 p-0 text-[13px] font-semibold text-[#0F1E3D] focus:outline-none cursor-pointer truncate"
                >
                  <option value="all">All Cities</option>
                  {DEFAULT_AFFARI_LOCATIONS.map((loc) => (
                    <option key={loc.slug} value={loc.slug}>
                      {loc.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Property Type Selector */}
            <div className="md:col-span-3 flex items-center gap-2.5 px-3.5 py-1 md:border-r border-slate-200/80">
              <FiHome className="text-[#0D9488] text-base shrink-0" />
              <div className="min-w-0 flex-1 text-left">
                <label
                  htmlFor="home-hero-type"
                  className="block text-[10px] font-bold uppercase tracking-wider text-slate-400"
                >
                  Type
                </label>
                <select
                  id="home-hero-type"
                  value={selectedPropertyType}
                  onChange={(e) => setSelectedPropertyType(e.target.value)}
                  className="w-full bg-transparent border-0 p-0 text-[13px] font-semibold text-[#0F1E3D] focus:outline-none cursor-pointer truncate"
                >
                  <option value="all">Any Type</option>
                  {PROPERTY_TYPES.slice(0, 10).map((pt) => (
                    <option key={pt} value={pt}>
                      {pt}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Price Range Selector */}
            <div className="md:col-span-2 flex items-center gap-2 px-3.5 py-1">
              <div className="min-w-0 flex-1 text-left">
                <label
                  htmlFor="home-hero-price"
                  className="block text-[10px] font-bold uppercase tracking-wider text-slate-400"
                >
                  Budget
                </label>
                <select
                  id="home-hero-price"
                  value={selectedPriceBand}
                  onChange={(e) => setSelectedPriceBand(e.target.value)}
                  className="w-full bg-transparent border-0 p-0 text-[13px] font-semibold text-[#0F1E3D] focus:outline-none cursor-pointer truncate"
                >
                  <option value="all">Any Budget</option>
                  <option value="UNDER_35M">Under 35M</option>
                  <option value="35M_80M">35M – 80M</option>
                  <option value="OVER_80M">Above 80M</option>
                </select>
              </div>
            </div>

            {/* Solid Obsidian Pill CTA */}
            <div className="md:col-span-3 flex justify-end">
              <button
                type="submit"
                data-testid="home-hero-browse-btn"
                className="w-full h-11 px-5 rounded-full bg-[#0F172A] hover:bg-[#1D4ED8] text-white text-[13px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer border-0 transition-all shadow-md whitespace-nowrap"
              >
                <FiSearch className="text-sm shrink-0" />
                <span>Search</span>
              </button>
            </div>
          </form>

          {/* Slide Indicator Dots & Compact Video Controls */}
          {(visibleSlides.length > 1 || activeDirectVideo) && (
            <div className={styles.controlsContainer}>
              {visibleSlides.length > 1 && (
                <div className={styles.buttonContainer}>
                  {visibleSlides.map((slide, index) => (
                    <button
                      key={slide.id}
                      type="button"
                      onClick={() => goToSlide(index)}
                      className={`${styles.dotButton} ${
                        safeIndex === index ? styles.dotButtonActive : ""
                      }`}
                      aria-label={`Go to slide ${index + 1}: ${slide.headline}`}
                    >
                      <div className={styles.dotBackground} />
                      {safeIndex === index && (
                        <>
                          <div className={styles.dotActive} />
                          {!isPausedByHover && <div className={styles.dotProgress} />}
                        </>
                      )}
                    </button>
                  ))}
                </div>
              )}

              {activeDirectVideo && (
                <div className="inline-flex items-center gap-1 rounded-full bg-slate-950/45 backdrop-blur-md border border-white/25 px-2 py-0.5 text-white">
                  <button
                    type="button"
                    onClick={toggleActiveVideoPlay}
                    aria-label={isVideoPaused ? "Play background video" : "Pause background video"}
                    className="w-6 h-6 rounded-full hover:bg-white/15 flex items-center justify-center cursor-pointer transition-colors"
                  >
                    {isVideoPaused ? <FiPlay className="text-[11px]" /> : <FiPause className="text-[11px]" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsMuted((prev) => !prev)}
                    aria-label={isMuted ? "Unmute background video" : "Mute background video"}
                    className="w-6 h-6 rounded-full hover:bg-white/15 flex items-center justify-center cursor-pointer transition-colors"
                  >
                    {isMuted ? <FiVolumeX className="text-[11px]" /> : <FiVolume2 className="text-[11px]" />}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Prev / Next Navigation Buttons */}
      {visibleSlides.length > 1 && (
        <>
          <button
            type="button"
            onClick={prevSlide}
            aria-label="Previous slide"
            className={`${styles.navButton} ${styles.navPrev}`}
          >
            <FiChevronLeft className="text-xl" />
          </button>
          <button
            type="button"
            onClick={nextSlide}
            aria-label="Next slide"
            className={`${styles.navButton} ${styles.navNext}`}
          >
            <FiChevronRight className="text-xl" />
          </button>
        </>
      )}

      <ContactModal
        isOpen={isContactModalOpen}
        onClose={() => setIsContactModalOpen(false)}
      />
    </section>
  );
}
