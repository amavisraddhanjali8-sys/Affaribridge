import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_AFFARI_LOCATIONS,
  filterLocationProperties,
  getCarouselCardOffset,
  moveLocationItem,
  normalizeLocationCmsPayload,
  normalizeLocationPage,
  sanitizeLocationImageUrl,
  slugifyLocation,
} from "./locationPagesHelpers.ts";

test("getCarouselCardOffset centers active card at 0 and wraps left/right cleanly", () => {
  // 5 items, active index 0 -> index 4 should be -1 (left), index 1 should be +1 (right)
  assert.equal(getCarouselCardOffset(0, 0, 5), 0);
  assert.equal(getCarouselCardOffset(1, 0, 5), 1);
  assert.equal(getCarouselCardOffset(2, 0, 5), 2);
  assert.equal(getCarouselCardOffset(4, 0, 5), -1);
  assert.equal(getCarouselCardOffset(3, 0, 5), -2);

  // Active index 2 -> 1 is -1, 3 is +1
  assert.equal(getCarouselCardOffset(2, 2, 5), 0);
  assert.equal(getCarouselCardOffset(1, 2, 5), -1);
  assert.equal(getCarouselCardOffset(3, 2, 5), 1);
});

test("slugifyLocation and sanitizeLocationImageUrl protect against malformed inputs and unsafe protocols", () => {
  assert.equal(slugifyLocation("Colombo 07 · Cinnamon Gardens!"), "colombo-07-cinnamon-gardens");
  assert.equal(slugifyLocation("   "), "location");

  assert.equal(
    sanitizeLocationImageUrl("javascript:alert(1)", "/assets/fallback.jpg"),
    "/assets/fallback.jpg"
  );
  assert.equal(
    sanitizeLocationImageUrl("/assets/homeslider/image2.png", "/assets/fallback.jpg"),
    "/assets/homeslider/image2.png"
  );
});

test("normalizeLocationCmsPayload seeds both uploaded design templates and clamps carousel speed", () => {
  const cms = normalizeLocationCmsPayload({
    settings: {
      sectionEyebrow: "Prime Zones",
      sectionTitle: "Locations",
      sectionSubtitle: "Explore",
      autoSlide: true,
      autoSlideMs: 500, // below min 2500
    },
  });

  assert.equal(cms.settings.autoSlideMs, 2500);
  assert.ok(cms.locations.length >= 5);
  assert.ok(cms.locations.some((l) => l.designTemplate === "skyline-complex"));
  assert.ok(cms.locations.some((l) => l.designTemplate === "architectural-haven"));
});

test("normalizeLocationPage preserves editable template switching and custom highlights", () => {
  const loc = normalizeLocationPage({
    name: "Negombo Coastal Marina",
    district: "Gampaha",
    designTemplate: "architectural-haven",
    hero: {
      eyebrow: "MARINA PRECINCT",
      displayTitle: "NEGOMBO",
      subtitle: "Beachfront apartments and canal villas",
      rightQuote: "Lagoon sunsets every day",
      ctaLabel: "Browse Marina",
      ctaTarget: "#location-inventory",
      trustText: "Verified coastal listings",
      tourBadgeText: "MARINA TOUR ·",
      heroImage: "/assets/homeslider/image4.png",
      accentColor: "#0D9488",
    },
  });

  assert.equal(loc.slug, "negombo-coastal-marina");
  assert.equal(loc.designTemplate, "architectural-haven");
  assert.equal(loc.hero.displayTitle, "NEGOMBO");
  assert.ok(loc.highlightCards.length >= 4);
});

test("filterLocationProperties filters by intent, property type, price tier, and search query", () => {
  const colombo05Props = DEFAULT_AFFARI_LOCATIONS[0].properties;
  assert.equal(filterLocationProperties(colombo05Props, { intent: "RENT" }).length, 1);
  assert.equal(
    filterLocationProperties(colombo05Props, { propertyType: "Condominium" }).length,
    1
  );
  assert.equal(
    filterLocationProperties(colombo05Props, { priceRange: "50M_150M" }).length,
    2
  );
  assert.equal(
    filterLocationProperties(colombo05Props, { query: "Nawala" }).length,
    1
  );
});

test("moveLocationItem reorders items cleanly without mutating source array", () => {
  const src = ["a", "b", "c"];
  const moved = moveLocationItem(src, 0, 2);
  assert.deepEqual(moved, ["b", "c", "a"]);
  assert.deepEqual(src, ["a", "b", "c"]);
});
