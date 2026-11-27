import { PROPERTY_TYPES } from "./affariDomain.ts";

export type LocationDesignTemplate = "skyline-complex" | "architectural-haven";

export interface LocationHighlightCard {
  id: string;
  badgeLabel: string;
  title: string;
  description: string;
  image: string;
  linkTo?: string;
}

export interface LocationMetricItem {
  id: string;
  label: string;
  value: string;
  detail: string;
}

export interface LocationPropertyItem {
  id: string;
  code: string;
  title: string;
  intent: "BUY" | "RENT" | "COMMERCIAL" | "INVEST";
  propertyType: string;
  priceLkr: number;
  priceLabel: string;
  bedrooms?: number;
  bathrooms?: number;
  areaSqFt?: number;
  landPerches?: number;
  verificationStatus: "Attorney Title Checked" | "Engineer Inspected" | "Owner Provided";
  summary: string;
  image: string;
  featured: boolean;
}

export interface LocationHeroConfig {
  eyebrow: string;
  displayTitle: string;
  subtitle: string;
  rightQuote: string;
  ctaLabel: string;
  ctaTarget: string;
  trustText: string;
  tourBadgeText: string;
  heroImage: string;
  accentColor: string;
}

export interface LocationNeighbourhoodDetails {
  overview: string;
  lifestyleHighlights: string[];
  infrastructureHighlights: string[];
  legalAdvisoryNote: string;
}

export interface AffariLocationPage {
  id: string;
  slug: string;
  name: string;
  district: string;
  regionTag: string;
  designTemplate: LocationDesignTemplate;
  active: boolean;
  displayOrder: number;
  cardSubtitle: string;
  cardImage: string;
  startingPriceLabel: string;
  startingPriceLkr: number;
  propertyCountLabel: string;
  hero: LocationHeroConfig;
  highlightCards: LocationHighlightCard[];
  metrics: LocationMetricItem[];
  neighbourhood: LocationNeighbourhoodDetails;
  properties: LocationPropertyItem[];
  updatedAt: string;
}

export interface LocationCarouselSettings {
  sectionEyebrow: string;
  sectionTitle: string;
  sectionSubtitle: string;
  autoSlide: boolean;
  autoSlideMs: number;
}

export interface LocationCmsPayload {
  settings: LocationCarouselSettings;
  locations: AffariLocationPage[];
}

export const LOCATION_DESIGN_PREVIEWS: Record<
  LocationDesignTemplate,
  { label: string; description: string; previewImage: string }
> = {
  "skyline-complex": {
    label: "Skyline Complex (Design 1)",
    description:
      "Luminous sky-blue residential showcase hero, oversized architectural title, circular 3D tour badge, family trust strip, and 4 portrait feature cards.",
    previewImage: "/assets/aistudio/61c5523274f56008fb62cc9acb95ec47_3589dc65.jpg",
  },
  "architectural-haven": {
    label: "Architectural Haven (Design 2)",
    description:
      "Full-bleed daylight luxury hero with colossal roofline display wordmark, editorial tagline, and docked floating white property search bar.",
    previewImage: "/assets/aistudio/8772ab44beb5fbfa61372a472d046122_94ab2955.jpg",
  },
};

export const LOCATION_IMAGE_PRESETS = [
  { label: "Sunlit Timber & Glass Villa", url: "/assets/about/terrace.jpg" },
  { label: "Oceanfront Glass Pavilion", url: "/assets/about/pavilion.jpg" },
  { label: "Modernist White Facade Residence", url: "/assets/about/facade.jpg" },
  { label: "Architectural Courtyard Villa", url: "/assets/reference/reference_villa_main.jpg" },
  { label: "Contemporary Glazed Residence", url: "/assets/homeslider/image1.jpg" },
  { label: "Panoramic Terrace Estate", url: "/assets/homeslider/image3.png" },
  { label: "Interior Reception & Atrium", url: "/assets/homeslider/image5.png" },
  { label: "Architectural Showroom Lobby", url: "/assets/products/hero-showroom.jpg" },
  { label: "Retail & Cafe Shopfront", url: "/assets/products/shopfront.jpg" },
  { label: "Acoustic Glazed Office Suite", url: "/assets/products/partition.jpg" },
  { label: "Skylight Courtyard Atrium", url: "/assets/products/roof-skylight.jpg" },
  { label: "Facade Louver Architecture", url: "/assets/products/louvers.jpg" },
] as const;

export const DEFAULT_LOCATION_CAROUSEL_SETTINGS: LocationCarouselSettings = {
  sectionEyebrow: "Explore Signature Sri Lankan Locations",
  sectionTitle: "Curated Neighbourhoods & Investment Corridors",
  sectionSubtitle:
    "Slide through Sri Lanka's prime residential, coastal, and commercial zones. Select any location to inspect local properties, pricing benchmarks, and neighbourhood insights.",
  autoSlide: true,
  autoSlideMs: 5500,
};

export const DEFAULT_AFFARI_LOCATIONS: AffariLocationPage[] = [
  {
    id: "loc-colombo-05",
    slug: "colombo-05",
    name: "Colombo 05 · Nawala & Havelock",
    district: "Colombo",
    regionTag: "Urban Residential & Lifestyle Core",
    designTemplate: "skyline-complex",
    active: true,
    displayOrder: 0,
    cardSubtitle: "Prime residences, boutique apartments & architectural family homes minutes from central Colombo.",
    cardImage: "/assets/about/facade.jpg",
    startingPriceLabel: "From LKR 42,000,000",
    startingPriceLkr: 42_000_000,
    propertyCountLabel: "18 Verified Listings",
    hero: {
      eyebrow: "RESIDENTIAL PRECINCT",
      displayTitle: "COLOMBO 05",
      subtitle:
        "Prime residential living in Nawala, Havelock Town & Kirulapone with verified deeds, top international schools, and green park access.",
      rightQuote: "Architect-designed residences & high-demand family estates in Colombo's most livable corridor.",
      ctaLabel: "Schedule Site Excursion",
      ctaTarget: "#location-enquiry",
      trustText: "More than 320 families & diaspora buyers trust Affari Bridge in Colombo 05",
      tourBadgeText: "3D TOUR · EXPLORE PRECINCT ·",
      heroImage: "/assets/about/facade.jpg",
      accentColor: "#1D4ED8",
    },
    highlightCards: [
      {
        id: "hl-c5-1",
        badgeLabel: "Verified Residences",
        title: "Comfortable accommodation",
        description: "Architect-led houses and boutique condominiums with independent 30-year title verification.",
        image: "/assets/reference/reference_villa_main.jpg",
      },
      {
        id: "hl-c5-2",
        badgeLabel: "Urban Convenience",
        title: "Shops and cafes",
        description: "Havelock City Mall, artisan coffee houses, supermarkets, and specialty clinics within 5 minutes.",
        image: "/assets/products/shopfront.jpg",
      },
      {
        id: "hl-c5-3",
        badgeLabel: "Parks & Recreation",
        title: "Green parks & leisure",
        description: "Nawala Urban Wetland Park jogging tracks, family playgrounds, and calm residential lanes.",
        image: "/assets/homeslider/image3.png",
      },
      {
        id: "hl-c5-4",
        badgeLabel: "Concierge & Care",
        title: "Service and reception",
        description: "24/7 security, property care for overseas owners, and turnkey glazing & renovation support.",
        image: "/assets/products/hero-showroom.jpg",
      },
    ],
    metrics: [
      { id: "m-c5-1", label: "Avg. Land Benchmark", value: "LKR 7.5M – 14M", detail: "Per perch (indicative)" },
      { id: "m-c5-2", label: "Gross Rental Yield", value: "6.4% – 8.2%", detail: "Long-term executive leases" },
      { id: "m-c5-3", label: "CBD Connectivity", value: "12 mins", detail: "To Colombo 03 & Port City" },
      { id: "m-c5-4", label: "School Belt", value: "6+ Schools", detail: "Elizabeth Moir, Asian Intl & local" },
    ],
    neighbourhood: {
      overview:
        "Colombo 05 combines quiet, tree-lined residential pockets around Nawala, Park Road, and Fife Road with immediate proximity to Colombo's commercial core. Buyers favor this zone for sustained capital resilience, clear municipal infrastructure, and strong executive rental demand.",
      lifestyleHighlights: [
        "Walkable access to Nawala Wetland Park, Havelock City Mall, and leading private hospitals",
        "High concentration of modern architectural villas and low-density luxury apartments",
        "Strong resale liquidity for both local families and returning Sri Lankan diaspora",
      ],
      infrastructureHighlights: [
        "Dual-carriageway access via Baseline Road, Havelock Road, and Nawala Road",
        "Fibre-optic gigabit connectivity and reliable 3-phase CEB power grids",
        "Complete municipal drainage and Colombo Municipal Council street maintenance",
      ],
      legalAdvisoryNote:
        "All title checks in Colombo 05 are performed by independent Sri Lankan Attorneys-at-Law with zero referral commissions charged by Affari Bridge.",
    },
    properties: [
      {
        id: "lp-c5-1",
        code: "AB-C05-101",
        title: "Architectural 4-Bedroom Courtyard Residence — Nawala",
        intent: "BUY",
        propertyType: "Residential House",
        priceLkr: 98_500_000,
        priceLabel: "LKR 98,500,000",
        bedrooms: 4,
        bathrooms: 4,
        areaSqFt: 4200,
        landPerches: 14.5,
        verificationStatus: "Attorney Title Checked",
        summary: "Double-height living pavilion with slim-line thermally broken aluminium doors, landscaped courtyard, and solar net metering.",
        image: "/assets/reference/reference_villa_main.jpg",
        featured: true,
      },
      {
        id: "lp-c5-2",
        code: "AB-C05-108",
        title: "Skyline 3-Bedroom Corner Apartment — Havelock Park",
        intent: "BUY",
        propertyType: "Condominium",
        priceLkr: 64_000_000,
        priceLabel: "LKR 64,000,000",
        bedrooms: 3,
        bathrooms: 3,
        areaSqFt: 1850,
        verificationStatus: "Attorney Title Checked",
        summary: "Panoramic park views, acoustic double glazing, pool & clubhouse access, and dedicated covered parking.",
        image: "/assets/about/facade.jpg",
        featured: true,
      },
      {
        id: "lp-c5-3",
        code: "AB-C05-115",
        title: "Executive Furnished Townhouse — Fife Road",
        intent: "RENT",
        propertyType: "Residential House",
        priceLkr: 485_000,
        priceLabel: "LKR 485,000 / month",
        bedrooms: 3,
        bathrooms: 3,
        areaSqFt: 2600,
        verificationStatus: "Engineer Inspected",
        summary: "Quiet private lane residence ideal for diplomatic or corporate tenants, with backup inverter and manicured garden.",
        image: "/assets/homeslider/image1.jpg",
        featured: false,
      },
    ],
    updatedAt: "2026-11-27T08:00:00.000Z",
  },
  {
    id: "loc-colombo-07-haven",
    slug: "colombo-07-haven",
    name: "Colombo 07 · Cinnamon Gardens",
    district: "Colombo",
    regionTag: "Flagship Prestige Sanctuary",
    designTemplate: "architectural-haven",
    active: true,
    displayOrder: 1,
    cardSubtitle: "Colombo's grand boulevard sanctuary of heritage villas, diplomatic residences & ultra-prime estates.",
    cardImage: "/assets/about/terrace.jpg",
    startingPriceLabel: "From LKR 125,000,000",
    startingPriceLkr: 125_000_000,
    propertyCountLabel: "14 Signature Estates",
    hero: {
      eyebrow: "SIGNATURE SANCTUARY",
      displayTitle: "Haven",
      subtitle: "Buy, Rent, or Sell – Simplifying Your Real Estate Journey in Cinnamon Gardens",
      rightQuote: "Turning Dreams into Reality, One Property at a Time",
      ctaLabel: "Browse Properties",
      ctaTarget: "#location-inventory",
      trustText: "Curated ultra-prime estates & private off-market acquisitions in Colombo 07",
      tourBadgeText: "PRIVATE VIEWING · COLOMBO 07 ·",
      heroImage: "/assets/about/terrace.jpg",
      accentColor: "#0D9488",
    },
    highlightCards: [
      {
        id: "hl-c7-1",
        badgeLabel: "Bespoke Estates",
        title: "Architectural sanctuaries",
        description: "Tropical modernist villas and diplomatic compounds set on wide tree-lined avenues.",
        image: "/assets/about/terrace.jpg",
      },
      {
        id: "hl-c7-2",
        badgeLabel: "Cultural Heart",
        title: "Museums & dining",
        description: "Steps from Independence Square, Nelum Pokuna, fine-dining ateliers, and gallery boutiques.",
        image: "/assets/products/showroom.jpg",
      },
      {
        id: "hl-c7-3",
        badgeLabel: "Canopy Living",
        title: "Viharamahadevi greenbelt",
        description: "Unmatched urban tree canopy, morning walking paths, and serene private gardens.",
        image: "/assets/about/pavilion.jpg",
      },
      {
        id: "hl-c7-4",
        badgeLabel: "Private Advisory",
        title: "Discreet transaction care",
        description: "Dedicated deal coordination, independent IVSL valuation, and bespoke renovation management.",
        image: "/assets/products/roof-skylight.jpg",
      },
    ],
    metrics: [
      { id: "m-c7-1", label: "Prime Land Index", value: "LKR 20M – 35M", detail: "Per perch (indicative)" },
      { id: "m-c7-2", label: "Diplomatic Lease Yield", value: "5.8% – 7.4%", detail: "USD-indexed leases common" },
      { id: "m-c7-3", label: "Green Canopy Ratio", value: "Top 1%", detail: "Lowest urban density in Colombo" },
      { id: "m-c7-4", label: "Off-Market Share", value: "45%", detail: "Accessible via Reverse Demand" },
    ],
    neighbourhood: {
      overview:
        "Cinnamon Gardens (Colombo 07) represents Sri Lanka's most prestigious residential address. Known for wide leafy boulevards, embassies, premier national and international schools, and museum parks, properties here are generational wealth assets.",
      lifestyleHighlights: [
        "Immediate access to Independence Arcade, Racecourse Grounds, and premier private clubs",
        "High-security diplomatic zone with quiet, wide carpeted avenues",
        "Ideal for flagship family mansions, boutique corporate headquarters, and luxury penthouses",
      ],
      infrastructureHighlights: [
        "Priority municipal utilities, underground fibre, and wide road frontage",
        "10 minutes to Colombo Fort Financial District and Colombo Port City",
        "Strict low-rise urban zoning preserving long-term skyline tranquility",
      ],
      legalAdvisoryNote:
        "Due to historic partition deeds in Colombo 07, Affari Bridge strongly coordinates independent 30+ year pedigree searches and licensed boundary re-surveys before any commitment.",
    },
    properties: [
      {
        id: "lp-c7-1",
        code: "AB-C07-204",
        title: "Tropical Modernist 5-Bedroom Villa — Ward Place",
        intent: "BUY",
        propertyType: "Residential House",
        priceLkr: 340_000_000,
        priceLabel: "LKR 340,000,000",
        bedrooms: 5,
        bathrooms: 6,
        areaSqFt: 6800,
        landPerches: 24,
        verificationStatus: "Attorney Title Checked",
        summary: "Timber-and-glass architectural masterpiece with lap pool, cantilevered louvers, private pavilion, and staff quarters.",
        image: "/assets/about/terrace.jpg",
        featured: true,
      },
      {
        id: "lp-c7-2",
        code: "AB-C07-211",
        title: "Penthouse Duplex Overlooking Victoria Park",
        intent: "BUY",
        propertyType: "Condominium",
        priceLkr: 165_000_000,
        priceLabel: "LKR 165,000,000",
        bedrooms: 4,
        bathrooms: 4,
        areaSqFt: 3650,
        verificationStatus: "Engineer Inspected",
        summary: "Private elevator foyer, wrap-around glass terrace, acoustic glazing, and bespoke pantry & wardrobe joinery.",
        image: "/assets/homeslider/image5.png",
        featured: true,
      },
      {
        id: "lp-c7-3",
        code: "AB-C07-219",
        title: "Boutique Architectural Office Villa — Horton Place",
        intent: "COMMERCIAL",
        propertyType: "Office",
        priceLkr: 1_850_000,
        priceLabel: "LKR 1,850,000 / month",
        areaSqFt: 5400,
        verificationStatus: "Attorney Title Checked",
        summary: "Prestigious commercial villa with glass boardrooms, parking for 10 vehicles, and generator backup.",
        image: "/assets/products/partition.jpg",
        featured: false,
      },
    ],
    updatedAt: "2026-11-27T08:00:00.000Z",
  },
  {
    id: "loc-galle-coast",
    slug: "galle-coast",
    name: "Galle · Southern Coast Villas",
    district: "Galle",
    regionTag: "Coastal Hospitality & Villa Belt",
    designTemplate: "architectural-haven",
    active: true,
    displayOrder: 2,
    cardSubtitle: "Ocean-view luxury villas, boutique hospitality plots & heritage retreats along Thalpe, Unawatuna & Galle Fort.",
    cardImage: "/assets/about/pavilion.jpg",
    startingPriceLabel: "From LKR 38,000,000",
    startingPriceLkr: 38_000_000,
    propertyCountLabel: "16 Coastal Listings",
    hero: {
      eyebrow: "SOUTHERN COASTAL CORRIDOR",
      displayTitle: "GALLE",
      subtitle: "Oceanfront Villas, Boutique Retreats & High-Yield Coastal Land Across Galle & Thalpe",
      rightQuote: "Where Indian Ocean Horizons Meet Timeless Architectural Living",
      ctaLabel: "Browse Coastal Properties",
      ctaTarget: "#location-inventory",
      trustText: "Trusted by hospitality investors & overseas Sri Lankan homeowners across the South Coast",
      tourBadgeText: "COASTAL TOUR · GALLE ·",
      heroImage: "/assets/about/pavilion.jpg",
      accentColor: "#0D9488",
    },
    highlightCards: [
      {
        id: "hl-gl-1",
        badgeLabel: "Oceanfront Living",
        title: "Beachfront & hill villas",
        description: "Curated coastal villas from Thalpe to Ahangama with marine-grade architectural glazing.",
        image: "/assets/about/pavilion.jpg",
      },
      {
        id: "hl-gl-2",
        badgeLabel: "Heritage & Dining",
        title: "Galle Fort lifestyle",
        description: "UNESCO heritage streets, boutique dining, surf bays, and international hospitality appeal.",
        image: "/assets/homeslider/image3.png",
      },
      {
        id: "hl-gl-3",
        badgeLabel: "Hospitality Yield",
        title: "Seasonal villa returns",
        description: "Strong year-round international boutique tourism demand with transparent yield modeling.",
        image: "/assets/reference/reference_villa_main.jpg",
      },
      {
        id: "hl-gl-4",
        badgeLabel: "Remote Ownership",
        title: "Overseas property care",
        description: "Monthly inspection photo reports, salt-air facade maintenance, and caretaker oversight.",
        image: "/assets/products/louvers.jpg",
      },
    ],
    metrics: [
      { id: "m-gl-1", label: "Expressway Access", value: "95 mins", detail: "From Colombo via E01" },
      { id: "m-gl-2", label: "Boutique Villa Yield", value: "8.5% – 12.5%", detail: "Seasonal gross estimate" },
      { id: "m-gl-3", label: "Coastal Setback Check", value: "CCD Verified", detail: "Coast Conservation clearance" },
      { id: "m-gl-4", label: "Foreign Buyer Support", value: "100%", detail: "Independent legal lease/condo guidance" },
    ],
    neighbourhood: {
      overview:
        "Stretching from UNESCO-listed Galle Fort through Unawatuna, Thalpe, and Habaraduwa, Sri Lanka's Southern Coast is South Asia's premier lifestyle and boutique hospitality investment corridor.",
      lifestyleHighlights: [
        "Direct access to surf beaches, lagoon kayaking, and Galle Fort's vibrant culinary scene",
        "High-performing luxury holiday villa rental market backed by European and Asian travelers",
        "Marine-grade aluminium & architectural renovation division available for coastal upgrades",
      ],
      infrastructureHighlights: [
        "Direct Southern Expressway (E01) interchange at Pinnaduwa and Imaduwa",
        "Koggala Domestic Airport and Karapitiya Teaching & Private Hospitals nearby",
        "Dedicated Coast Conservation Department (CCD) setback verification before purchase",
      ],
      legalAdvisoryNote:
        "Coastal land requires careful Coast Conservation Department (CCD) buffer-zone and foreign-ownership legal compliance checks by independent Sri Lankan counsel.",
    },
    properties: [
      {
        id: "lp-gl-1",
        code: "AB-GAL-301",
        title: "Infinity-Edge 4-Bedroom Cliffside Villa — Thalpe",
        intent: "INVEST",
        propertyType: "Hotel",
        priceLkr: 215_000_000,
        priceLabel: "LKR 215,000,000",
        bedrooms: 4,
        bathrooms: 5,
        areaSqFt: 5100,
        landPerches: 32,
        verificationStatus: "Attorney Title Checked",
        summary: "Uninterrupted Indian Ocean views, coastal-grade thermally broken glass sliders, infinity pool, and proven hospitality booking record.",
        image: "/assets/about/pavilion.jpg",
        featured: true,
      },
      {
        id: "lp-gl-2",
        code: "AB-GAL-309",
        title: "40-Perch Elevated Cinnamon-Hill Plot — Unawatuna",
        intent: "BUY",
        propertyType: "Residential Land",
        priceLkr: 44_000_000,
        priceLabel: "LKR 44,000,000",
        landPerches: 40,
        verificationStatus: "Attorney Title Checked",
        summary: "Elevated sea-breeze plot 6 minutes from Thalpe Beach with clear Sinnakkara deed and 20ft road access.",
        image: "/assets/homeslider/image3.png",
        featured: true,
      },
    ],
    updatedAt: "2026-11-27T08:00:00.000Z",
  },
  {
    id: "loc-kandy-hills",
    slug: "kandy-hills",
    name: "Kandy · Hill Country Residences",
    district: "Kandy",
    regionTag: "Cool Climate & Scenic Estates",
    designTemplate: "skyline-complex",
    active: true,
    displayOrder: 3,
    cardSubtitle: "Cool-climate mountain residences, Victoria Golf estates & panoramic retirement villas in Kandy.",
    cardImage: "/assets/homeslider/image1.jpg",
    startingPriceLabel: "From LKR 28,000,000",
    startingPriceLkr: 28_000_000,
    propertyCountLabel: "12 Hilltop Listings",
    hero: {
      eyebrow: "HILL COUNTRY LIVING",
      displayTitle: "KANDY HILLS",
      subtitle:
        "Cool-climate mountain homes, Digana lakefront retreats, and Hanthana panoramic residences engineered for serene living.",
      rightQuote: "Cool highland breezes, terraced views, and enduring cultural heritage.",
      ctaLabel: "Book Kandy Viewing",
      ctaTarget: "#location-enquiry",
      trustText: "Preferred retirement & eco-villa destination for 180+ Affari Bridge families",
      tourBadgeText: "SCENIC TOUR · KANDY HILLS ·",
      heroImage: "/assets/homeslider/image1.jpg",
      accentColor: "#1D4ED8",
    },
    highlightCards: [
      {
        id: "hl-kd-1",
        badgeLabel: "Hilltop Homes",
        title: "Panoramic residences",
        description: "Multi-level mountain villas designed with wide insulated glass balconies facing Knuckles & Hanthana.",
        image: "/assets/homeslider/image1.jpg",
      },
      {
        id: "hl-kd-2",
        badgeLabel: "Heritage & Learning",
        title: "Top schools & culture",
        description: "Close to Trinity, Girls' High School, Peradeniya University, and Kandy City Centre.",
        image: "/assets/products/window.jpg",
      },
      {
        id: "hl-kd-3",
        badgeLabel: "Nature & Golf",
        title: "Lakes, parks & golf",
        description: "Victoria Golf Resort, Royal Botanical Gardens, and misty highland walking trails.",
        image: "/assets/homeslider/image3.png",
      },
      {
        id: "hl-kd-4",
        badgeLabel: "Slope Engineering",
        title: "Verified structural builds",
        description: "NBRO landslide clearance, geotechnical soil testing, and certified structural engineering audits.",
        image: "/assets/products/door.jpg",
      },
    ],
    metrics: [
      { id: "m-kd-1", label: "Climate Advantage", value: "21°C – 26°C", detail: "Year-round highland comfort" },
      { id: "m-kd-2", label: "Land Benchmark", value: "LKR 1.8M – 5.2M", detail: "Per perch (Hanthana / Anniewatta)" },
      { id: "m-kd-3", label: "Geo-Safety Gate", value: "NBRO Checked", detail: "Slope stability verification" },
      { id: "m-kd-4", label: "Central Expressway", value: "Expanding", detail: "Strong long-term upside" },
    ],
    neighbourhood: {
      overview:
        "Kandy's premier residential pockets — Anniewatta, Hanthana, Heerassagala, and Digana — blend cool mountain temperatures with leading schools, hospitals, and eco-hospitality appeal.",
      lifestyleHighlights: [
        "Cool year-round climate ideal for retirement homes, work-from-anywhere villas, and boutique stays",
        "Unrivalled mountain and reservoir panoramas around Victoria and Hanthana",
        "Lower entry land costs compared to Western Province with strong lifestyle value",
      ],
      infrastructureHighlights: [
        "Mandatory NBRO slope clearance verification coordinated by Affari structural partners",
        "Reliable water supply, private healthcare, and Kandy City Centre retail hub",
        "Upgraded highway links shortening travel time to Katunayake and Colombo",
      ],
      legalAdvisoryNote:
        "Hill-country plots undergo both 30-year title verification and NBRO (National Building Research Organisation) clearance review before construction or purchase.",
    },
    properties: [
      {
        id: "lp-kd-1",
        code: "AB-KDY-402",
        title: "Hanthana Panorama 4-Bedroom Glass Villa",
        intent: "BUY",
        propertyType: "Residential House",
        priceLkr: 58_000_000,
        priceLabel: "LKR 58,000,000",
        bedrooms: 4,
        bathrooms: 4,
        areaSqFt: 3800,
        landPerches: 22,
        verificationStatus: "Engineer Inspected",
        summary: "180-degree mountain ridge views, floor-to-ceiling acoustic sliders, timber deck, and NBRO structural approval.",
        image: "/assets/homeslider/image1.jpg",
        featured: true,
      },
      {
        id: "lp-kd-2",
        code: "AB-KDY-409",
        title: "Victoria Reservoir Boutique Retreat Plot (35 Perches)",
        intent: "INVEST",
        propertyType: "Residential Land",
        priceLkr: 31_500_000,
        priceLabel: "LKR 31,500,000",
        landPerches: 35,
        verificationStatus: "Attorney Title Checked",
        summary: "Gently sloped gated estate plot overlooking Victoria Reservoir, ideal for a bespoke holiday villa.",
        image: "/assets/homeslider/image3.png",
        featured: true,
      },
    ],
    updatedAt: "2026-11-27T08:00:00.000Z",
  },
  {
    id: "loc-battaramulla-pelawatte",
    slug: "battaramulla-pelawatte",
    name: "Battaramulla · Pelawatte Lakefront",
    district: "Colombo",
    regionTag: "Administrative & Modern Family Hub",
    designTemplate: "architectural-haven",
    active: true,
    displayOrder: 4,
    cardSubtitle: "Spacious modern homes, wide-road residential plots & tranquil Diyawanna lakefront living.",
    cardImage: "/assets/homeslider/image3.png",
    startingPriceLabel: "From LKR 34,000,000",
    startingPriceLkr: 34_000_000,
    propertyCountLabel: "21 Verified Listings",
    hero: {
      eyebrow: "DIYAWANNA PRECINCT",
      displayTitle: "Pelawatte",
      subtitle: "Spacious Family Homes, Clear-Title Plots & Lakefront Living in Battaramulla",
      rightQuote: "Modern Suburban Comfort Connected to Colombo's Administrative Heart",
      ctaLabel: "Explore Pelawatte",
      ctaTarget: "#location-inventory",
      trustText: "Fastest-growing modern architectural home zone in Greater Colombo",
      tourBadgeText: "LAKEFRONT TOUR · PELAWATTE ·",
      heroImage: "/assets/homeslider/image3.png",
      accentColor: "#16A34A",
    },
    highlightCards: [
      {
        id: "hl-bp-1",
        badgeLabel: "Spacious Plots",
        title: "Custom home plots",
        description: "Wide 20–30ft carpeted lanes with elevated 10–25 perch plots ready for architectural builds.",
        image: "/assets/homeslider/image3.png",
      },
      {
        id: "hl-bp-2",
        badgeLabel: "Everyday Life",
        title: "International schools",
        description: "Overseas School of Colombo, supermarkets, organic markets, and gyms within minutes.",
        image: "/assets/products/shopfront.jpg",
      },
      {
        id: "hl-bp-3",
        badgeLabel: "Diyawanna Parks",
        title: "Waterside jogging tracks",
        description: "Diyatha Uyana, Parliament jogging tracks, and serene wetland breezes every evening.",
        image: "/assets/reference/reference_villa_main.jpg",
      },
      {
        id: "hl-bp-4",
        badgeLabel: "Build & Upgrade",
        title: "Turnkey construction",
        description: "Seamless QS BOQs, architectural plans, and slim-line aluminium glazing from one team.",
        image: "/assets/products/roof-skylight.jpg",
      },
    ],
    metrics: [
      { id: "m-bp-1", label: "Land Benchmark", value: "LKR 3.2M – 5.8M", detail: "Per perch (elevated plots)" },
      { id: "m-bp-2", label: "5-Year Appreciation", value: "High Demand", detail: "Driven by OSC & Ministries" },
      { id: "m-bp-3", label: "Flood-Zone Check", value: "SLLDC Cleared", detail: "Verified elevation profiles" },
      { id: "m-bp-4", label: "Outer Circular Access", value: "10 mins", detail: "To Kottawa & Kaduwela exits" },
    ],
    neighbourhood: {
      overview:
        "Pelawatte and Battaramulla offer the rarest combination in Colombo: wide residential streets, genuine green open spaces around Diyawanna Lake, top international schooling, and contemporary architectural neighborhoods.",
      lifestyleHighlights: [
        "Home to The Overseas School of Colombo (OSC) and vibrant family dining strips",
        "Generous plot sizes allowing private pools, courtyards, and two-car garages",
        "Strong expatriate and senior professional rental market",
      ],
      infrastructureHighlights: [
        "Quick links to Southern Expressway (E01) and Katunayake Airport Highway via Outer Circular",
        "Kaduwela & Sri Jayawardenepura municipal services and leading private clinics",
        "Elevation & drainage audit included in Affari pre-purchase inspections",
      ],
      legalAdvisoryNote:
        "All Pelawatte and Battaramulla land acquisitions include Street Line, Non-Vesting, and SLLDC flood-clearance verification checklists.",
    },
    properties: [
      {
        id: "lp-bp-1",
        code: "AB-BTM-501",
        title: "20-Perch Elevated Residential Plot — Pelawatte",
        intent: "BUY",
        propertyType: "Residential Land",
        priceLkr: 68_000_000,
        priceLabel: "LKR 68,000,000",
        landPerches: 20,
        verificationStatus: "Attorney Title Checked",
        summary: "Square elevated plot on a 24ft carpeted private avenue, 400m from Overseas School of Colombo.",
        image: "/assets/homeslider/image3.png",
        featured: true,
      },
      {
        id: "lp-bp-2",
        code: "AB-BTM-508",
        title: "Contemporary 4-Bedroom Smart Home — Akuregoda",
        intent: "BUY",
        propertyType: "Residential House",
        priceLkr: 76_500_000,
        priceLabel: "LKR 76,500,000",
        bedrooms: 4,
        bathrooms: 4,
        areaSqFt: 3750,
        landPerches: 12,
        verificationStatus: "Engineer Inspected",
        summary: "Brand-new architectural residence with double-glazed sliding doors, rooftop terrace, and EV charger bay.",
        image: "/assets/reference/reference_villa_main.jpg",
        featured: true,
      },
    ],
    updatedAt: "2026-11-27T08:00:00.000Z",
  },
];

export function slugifyLocation(input: string): string {
  const clean = (input || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return clean || "location";
}

export function sanitizeLocationImageUrl(raw: unknown, fallback: string = LOCATION_IMAGE_PRESETS[0].url): string {
  const s = typeof raw === "string" ? raw.trim() : "";
  if (!s) return fallback;
  if (/^(javascript:|vbscript:|data:text\/html)/i.test(s)) return fallback;
  if (
    s.startsWith("/") ||
    s.startsWith("https://") ||
    s.startsWith("http://") ||
    s.startsWith("data:image/")
  ) {
    return s;
  }
  return fallback;
}

/**
 * Computes circular signed offset of index `i` from `activeIndex` in a ring of length `total`.
 * Center card returns 0, immediate left returns -1, immediate right returns +1.
 */
export function getCarouselCardOffset(index: number, activeIndex: number, total: number): number {
  if (total <= 1) return 0;
  let diff = ((index - activeIndex) % total + total) % total;
  if (diff > total / 2) {
    diff -= total;
  }
  return diff;
}

export function moveLocationItem<T>(list: T[], fromIndex: number, toIndex: number): T[] {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= list.length ||
    toIndex >= list.length ||
    fromIndex === toIndex
  ) {
    return [...list];
  }
  const next = [...list];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

export interface LocationPropertyFilterInput {
  query?: string;
  intent?: string;
  propertyType?: string;
  priceRange?: "ALL" | "UNDER_50M" | "50M_150M" | "OVER_150M" | "RENTALS";
}

export function filterLocationProperties(
  properties: LocationPropertyItem[],
  filter: LocationPropertyFilterInput
): LocationPropertyItem[] {
  const q = (filter.query || "").trim().toLowerCase();
  const intent = (filter.intent || "ALL").toUpperCase();
  const propType = (filter.propertyType || "ALL").toLowerCase();
  const priceRange = filter.priceRange || "ALL";

  return properties.filter((item) => {
    if (intent !== "ALL" && item.intent !== intent) return false;
    if (propType !== "all" && item.propertyType.toLowerCase() !== propType) return false;

    if (priceRange === "RENTALS") {
      if (item.intent !== "RENT" && item.priceLkr >= 5_000_000) return false;
    } else if (priceRange === "UNDER_50M") {
      if (item.priceLkr > 50_000_000) return false;
    } else if (priceRange === "50M_150M") {
      if (item.priceLkr < 50_000_000 || item.priceLkr > 150_000_000) return false;
    } else if (priceRange === "OVER_150M") {
      if (item.priceLkr < 150_000_000) return false;
    }

    if (q) {
      const hay = `${item.title} ${item.code} ${item.propertyType} ${item.summary} ${item.verificationStatus}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function normalizeLocationPage(
  raw: Partial<AffariLocationPage>,
  index = 0
): AffariLocationPage {
  const fallback = DEFAULT_AFFARI_LOCATIONS[index % DEFAULT_AFFARI_LOCATIONS.length];
  const name = typeof raw.name === "string" && raw.name.trim() ? raw.name.trim().slice(0, 100) : fallback.name;
  const slug = slugifyLocation(
    typeof raw.slug === "string" && raw.slug.trim() ? raw.slug : name
  );
  const designTemplate: LocationDesignTemplate =
    raw.designTemplate === "architectural-haven" || raw.designTemplate === "skyline-complex"
      ? raw.designTemplate
      : fallback.designTemplate;

  const rawHero: Partial<LocationHeroConfig> = raw.hero || {};
  const heroImage = sanitizeLocationImageUrl(
    rawHero.heroImage || raw.cardImage,
    fallback.hero.heroImage
  );

  const highlightCards: LocationHighlightCard[] = Array.isArray(raw.highlightCards) && raw.highlightCards.length > 0
    ? raw.highlightCards.slice(0, 8).map((card, cIdx) => ({
        id: typeof card?.id === "string" && card.id.trim() ? card.id : `hl-${slug}-${cIdx + 1}`,
        badgeLabel: typeof card?.badgeLabel === "string" && card.badgeLabel.trim()
          ? card.badgeLabel.trim().slice(0, 60)
          : "Location Highlight",
        title: typeof card?.title === "string" && card.title.trim()
          ? card.title.trim().slice(0, 80)
          : `Highlight ${cIdx + 1}`,
        description: typeof card?.description === "string"
          ? card.description.trim().slice(0, 260)
          : "",
        image: sanitizeLocationImageUrl(card?.image, LOCATION_IMAGE_PRESETS[cIdx % LOCATION_IMAGE_PRESETS.length].url),
        linkTo: typeof card?.linkTo === "string" ? card.linkTo.trim().slice(0, 160) : undefined,
      }))
    : fallback.highlightCards;

  const metrics: LocationMetricItem[] = Array.isArray(raw.metrics) && raw.metrics.length > 0
    ? raw.metrics.slice(0, 6).map((m, mIdx) => ({
        id: typeof m?.id === "string" && m.id.trim() ? m.id : `m-${slug}-${mIdx + 1}`,
        label: typeof m?.label === "string" && m.label.trim() ? m.label.trim().slice(0, 60) : `Metric ${mIdx + 1}`,
        value: typeof m?.value === "string" && m.value.trim() ? m.value.trim().slice(0, 60) : "—",
        detail: typeof m?.detail === "string" ? m.detail.trim().slice(0, 90) : "",
      }))
    : fallback.metrics;

  const rawNb: Partial<LocationNeighbourhoodDetails> = raw.neighbourhood || {};
  const neighbourhood: LocationNeighbourhoodDetails = {
    overview:
      typeof rawNb.overview === "string" && rawNb.overview.trim()
        ? rawNb.overview.trim().slice(0, 1000)
        : fallback.neighbourhood.overview,
    lifestyleHighlights:
      Array.isArray(rawNb.lifestyleHighlights) && rawNb.lifestyleHighlights.length > 0
        ? rawNb.lifestyleHighlights.map((s) => String(s).trim()).filter(Boolean).slice(0, 8)
        : fallback.neighbourhood.lifestyleHighlights,
    infrastructureHighlights:
      Array.isArray(rawNb.infrastructureHighlights) && rawNb.infrastructureHighlights.length > 0
        ? rawNb.infrastructureHighlights.map((s) => String(s).trim()).filter(Boolean).slice(0, 8)
        : fallback.neighbourhood.infrastructureHighlights,
    legalAdvisoryNote:
      typeof rawNb.legalAdvisoryNote === "string" && rawNb.legalAdvisoryNote.trim()
        ? rawNb.legalAdvisoryNote.trim().slice(0, 500)
        : fallback.neighbourhood.legalAdvisoryNote,
  };

  const properties: LocationPropertyItem[] = Array.isArray(raw.properties)
    ? raw.properties.slice(0, 24).map((p, pIdx) => {
        const priceLkr = Number.isFinite(Number(p?.priceLkr)) && Number(p?.priceLkr) > 0
          ? Math.round(Number(p.priceLkr))
          : 45_000_000;
        const intentRaw = String(p?.intent || "BUY").toUpperCase();
        const intent: LocationPropertyItem["intent"] =
          intentRaw === "RENT" || intentRaw === "COMMERCIAL" || intentRaw === "INVEST"
            ? intentRaw
            : "BUY";
        const verRaw = String(p?.verificationStatus || "");
        const verificationStatus: LocationPropertyItem["verificationStatus"] =
          verRaw === "Attorney Title Checked" || verRaw === "Engineer Inspected"
            ? verRaw
            : "Owner Provided";
        const pType = typeof p?.propertyType === "string" && p.propertyType.trim()
          ? p.propertyType.trim()
          : PROPERTY_TYPES[0];
        return {
          id: typeof p?.id === "string" && p.id.trim() ? p.id : `lp-${slug}-${pIdx + 1}`,
          code: typeof p?.code === "string" && p.code.trim()
            ? p.code.trim().slice(0, 32)
            : `AB-${slug.slice(0, 3).toUpperCase()}-${100 + pIdx}`,
          title: typeof p?.title === "string" && p.title.trim()
            ? p.title.trim().slice(0, 140)
            : `Featured Property ${pIdx + 1}`,
          intent,
          propertyType: pType,
          priceLkr,
          priceLabel:
            typeof p?.priceLabel === "string" && p.priceLabel.trim()
              ? p.priceLabel.trim().slice(0, 60)
              : `LKR ${new Intl.NumberFormat("en-US").format(priceLkr)}`,
          bedrooms: Number.isFinite(Number(p?.bedrooms)) && Number(p?.bedrooms) > 0 ? Number(p.bedrooms) : undefined,
          bathrooms: Number.isFinite(Number(p?.bathrooms)) && Number(p?.bathrooms) > 0 ? Number(p.bathrooms) : undefined,
          areaSqFt: Number.isFinite(Number(p?.areaSqFt)) && Number(p?.areaSqFt) > 0 ? Number(p.areaSqFt) : undefined,
          landPerches: Number.isFinite(Number(p?.landPerches)) && Number(p?.landPerches) > 0 ? Number(p.landPerches) : undefined,
          verificationStatus,
          summary: typeof p?.summary === "string" ? p.summary.trim().slice(0, 420) : "",
          image: sanitizeLocationImageUrl(p?.image, LOCATION_IMAGE_PRESETS[pIdx % LOCATION_IMAGE_PRESETS.length].url),
          featured: Boolean(p?.featured ?? true),
        };
      })
    : fallback.properties;

  const startingPriceLkr =
    Number.isFinite(Number(raw.startingPriceLkr)) && Number(raw.startingPriceLkr) > 0
      ? Math.round(Number(raw.startingPriceLkr))
      : fallback.startingPriceLkr;

  return {
    id: typeof raw.id === "string" && raw.id.trim() ? raw.id.trim() : `loc-${slug}`,
    slug,
    name,
    district:
      typeof raw.district === "string" && raw.district.trim()
        ? raw.district.trim().slice(0, 60)
        : fallback.district,
    regionTag:
      typeof raw.regionTag === "string" && raw.regionTag.trim()
        ? raw.regionTag.trim().slice(0, 80)
        : fallback.regionTag,
    designTemplate,
    active: raw.active !== false,
    displayOrder: Number.isFinite(Number(raw.displayOrder)) ? Number(raw.displayOrder) : index,
    cardSubtitle:
      typeof raw.cardSubtitle === "string" && raw.cardSubtitle.trim()
        ? raw.cardSubtitle.trim().slice(0, 220)
        : fallback.cardSubtitle,
    cardImage: sanitizeLocationImageUrl(raw.cardImage, heroImage),
    startingPriceLabel:
      typeof raw.startingPriceLabel === "string" && raw.startingPriceLabel.trim()
        ? raw.startingPriceLabel.trim().slice(0, 60)
        : `From LKR ${new Intl.NumberFormat("en-US").format(startingPriceLkr)}`,
    startingPriceLkr,
    propertyCountLabel:
      typeof raw.propertyCountLabel === "string" && raw.propertyCountLabel.trim()
        ? raw.propertyCountLabel.trim().slice(0, 50)
        : `${properties.length} Curated Listings`,
    hero: {
      eyebrow:
        typeof rawHero.eyebrow === "string" && rawHero.eyebrow.trim()
          ? rawHero.eyebrow.trim().slice(0, 60)
          : fallback.hero.eyebrow,
      displayTitle:
        typeof rawHero.displayTitle === "string" && rawHero.displayTitle.trim()
          ? rawHero.displayTitle.trim().slice(0, 42)
          : name.split("·")[0].trim().slice(0, 42),
      subtitle:
        typeof rawHero.subtitle === "string" && rawHero.subtitle.trim()
          ? rawHero.subtitle.trim().slice(0, 240)
          : fallback.hero.subtitle,
      rightQuote:
        typeof rawHero.rightQuote === "string" && rawHero.rightQuote.trim()
          ? rawHero.rightQuote.trim().slice(0, 140)
          : fallback.hero.rightQuote,
      ctaLabel:
        typeof rawHero.ctaLabel === "string" && rawHero.ctaLabel.trim()
          ? rawHero.ctaLabel.trim().slice(0, 45)
          : fallback.hero.ctaLabel,
      ctaTarget:
        typeof rawHero.ctaTarget === "string" && rawHero.ctaTarget.trim()
          ? rawHero.ctaTarget.trim().slice(0, 120)
          : fallback.hero.ctaTarget,
      trustText:
        typeof rawHero.trustText === "string" && rawHero.trustText.trim()
          ? rawHero.trustText.trim().slice(0, 140)
          : fallback.hero.trustText,
      tourBadgeText:
        typeof rawHero.tourBadgeText === "string" && rawHero.tourBadgeText.trim()
          ? rawHero.tourBadgeText.trim().slice(0, 50)
          : fallback.hero.tourBadgeText,
      heroImage,
      accentColor:
        typeof rawHero.accentColor === "string" && /^#[0-9a-fA-F]{6}$/.test(rawHero.accentColor.trim())
          ? rawHero.accentColor.trim()
          : fallback.hero.accentColor,
    },
    highlightCards,
    metrics,
    neighbourhood,
    properties,
    updatedAt: typeof raw.updatedAt === "string" && raw.updatedAt ? raw.updatedAt : new Date().toISOString(),
  };
}

export function normalizeLocationCmsPayload(raw?: Partial<LocationCmsPayload> | null): LocationCmsPayload {
  const rawSettings = raw?.settings || ({} as Partial<LocationCarouselSettings>);
  const rawMs = Number(rawSettings.autoSlideMs);
  const autoSlideMs = Number.isFinite(rawMs) ? Math.min(15000, Math.max(2500, Math.round(rawMs))) : DEFAULT_LOCATION_CAROUSEL_SETTINGS.autoSlideMs;

  const settings: LocationCarouselSettings = {
    sectionEyebrow:
      typeof rawSettings.sectionEyebrow === "string" && rawSettings.sectionEyebrow.trim()
        ? rawSettings.sectionEyebrow.trim().slice(0, 90)
        : DEFAULT_LOCATION_CAROUSEL_SETTINGS.sectionEyebrow,
    sectionTitle:
      typeof rawSettings.sectionTitle === "string" && rawSettings.sectionTitle.trim()
        ? rawSettings.sectionTitle.trim().slice(0, 120)
        : DEFAULT_LOCATION_CAROUSEL_SETTINGS.sectionTitle,
    sectionSubtitle:
      typeof rawSettings.sectionSubtitle === "string" && rawSettings.sectionSubtitle.trim()
        ? rawSettings.sectionSubtitle.trim().slice(0, 280)
        : DEFAULT_LOCATION_CAROUSEL_SETTINGS.sectionSubtitle,
    autoSlide: rawSettings.autoSlide !== false,
    autoSlideMs,
  };

  const locations =
    Array.isArray(raw?.locations) && raw.locations.length > 0
      ? raw.locations
          .map((loc, idx) => normalizeLocationPage(loc, idx))
          .sort((a, b) => a.displayOrder - b.displayOrder)
      : DEFAULT_AFFARI_LOCATIONS.map((loc, idx) => normalizeLocationPage(loc, idx));

  return { settings, locations };
}
