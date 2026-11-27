export type SupportedLocale = "en" | "si" | "ta";

export const AFFARI_LOGO_URL = "/assets/aistudio/1795549604438_a7852d9e.jpg";

export const AFFARI_BRAND = {
  name: "Affari Bridge",
  fullName: "Affari Bridge Realtors",
  tagline: "Sri Lanka's Asset-Light Real Estate & Property Lifecycle Ecosystem",
  logoUrl: AFFARI_LOGO_URL,
  primaryBlue: "#1D4ED8",
  accentTeal: "#0D9488",
  accentEmerald: "#16A34A",
  deepNavy: "#0F1E3D",
} as const;

// ============================================================================
// 1. MULTI-ROLE RBAC TAXONOMY (37 Account / Role Types)
// ============================================================================
export const AFFARI_ROLE_CATALOG = [
  // Internal Governance & Operations
  { code: "super_admin", label: "Super Administrator", group: "internal", tenantScoped: false },
  { code: "system_admin", label: "System Administrator", group: "internal", tenantScoped: false },
  { code: "business_ops_manager", label: "Business Operations Manager", group: "internal", tenantScoped: false },
  { code: "customer_service_coordinator", label: "Customer Service Coordinator", group: "internal", tenantScoped: false },
  { code: "marketing_manager", label: "Marketing Manager", group: "internal", tenantScoped: false },
  { code: "sales_representative", label: "Sales Representative", group: "internal", tenantScoped: false },
  { code: "finance_officer", label: "Finance Officer", group: "internal", tenantScoped: false },
  { code: "compliance_officer", label: "Compliance Officer", group: "internal", tenantScoped: false },
  { code: "qa_officer", label: "Quality Assurance Officer", group: "internal", tenantScoped: false },
  // Customer Roles
  { code: "individual_customer", label: "Individual Customer", group: "customer", tenantScoped: false },
  { code: "corporate_customer", label: "Corporate Customer", group: "customer", tenantScoped: false },
  { code: "property_buyer", label: "Property Buyer", group: "customer", tenantScoped: false },
  { code: "property_seller", label: "Property Seller", group: "customer", tenantScoped: false },
  { code: "property_owner", label: "Property Owner", group: "customer", tenantScoped: false },
  { code: "tenant", label: "Tenant", group: "customer", tenantScoped: false },
  { code: "landlord", label: "Landlord", group: "customer", tenantScoped: false },
  { code: "property_investor", label: "Property Investor", group: "customer", tenantScoped: false },
  { code: "property_developer", label: "Property Developer", group: "customer", tenantScoped: false },
  // Independent Agents & Organisation Nodes
  { code: "independent_agent", label: "Independent Real Estate Agent", group: "partner", tenantScoped: true },
  { code: "org_admin", label: "Organisation Administrator", group: "partner", tenantScoped: true },
  { code: "org_employee", label: "Organisation Employee", group: "partner", tenantScoped: true },
  // Independent Legal & Regulated Professionals
  { code: "attorney_at_law", label: "Attorney-at-Law", group: "legal", tenantScoped: true },
  { code: "notary", label: "Notary Public", group: "legal", tenantScoped: true },
  // Technical & Property Professionals
  { code: "surveyor", label: "Licensed Surveyor", group: "professional", tenantScoped: true },
  { code: "valuer", label: "Chartered Valuer", group: "professional", tenantScoped: true },
  { code: "architect", label: "Chartered Architect", group: "professional", tenantScoped: true },
  { code: "engineer", label: "Structural / Civil Engineer", group: "professional", tenantScoped: true },
  { code: "quantity_surveyor", label: "Quantity Surveyor", group: "professional", tenantScoped: true },
  // Construction, Fabrication, Maintenance & Ecosystem Partners
  { code: "contractor", label: "Main Contractor", group: "execution", tenantScoped: true },
  { code: "subcontractor", label: "Specialist Subcontractor", group: "execution", tenantScoped: true },
  { code: "material_supplier", label: "Material & Glazing Supplier", group: "execution", tenantScoped: true },
  { code: "maintenance_provider", label: "Maintenance Provider", group: "execution", tenantScoped: true },
  { code: "facility_manager", label: "Facility Manager", group: "execution", tenantScoped: true },
  { code: "moving_service_provider", label: "Moving & Relocation Provider", group: "execution", tenantScoped: true },
  { code: "insurance_partner", label: "Insurance Partner", group: "financial", tenantScoped: true },
  { code: "financial_institution_rep", label: "Financial Institution Representative", group: "financial", tenantScoped: true },
  { code: "referral_partner", label: "Referral Partner", group: "partner", tenantScoped: true },
  { code: "external_auditor", label: "External Auditor (Read-Only)", group: "audit", tenantScoped: false },
] as const;

export type AffariRoleCode = (typeof AFFARI_ROLE_CATALOG)[number]["code"];

export interface AccessContext {
  userId?: number | string;
  roles: AffariRoleCode[];
  organizationId?: string | null;
}

export function hasAnyRole(ctx: AccessContext | null | undefined, allowed: AffariRoleCode[]): boolean {
  if (!ctx || !Array.isArray(ctx.roles)) return false;
  if (ctx.roles.includes("super_admin")) return true;
  return ctx.roles.some((r) => allowed.includes(r));
}

export function canAccessTenantData(
  ctx: AccessContext | null | undefined,
  targetOrgId: string,
  options?: { isPrivilegedLegalDocument?: boolean }
): boolean {
  if (!ctx) return false;
  // Privileged legal documents are strictly isolated from platform admins!
  if (options?.isPrivilegedLegalDocument) {
    const isLegalMember =
      ctx.organizationId === targetOrgId &&
      ctx.roles.some((r) => r === "attorney_at_law" || r === "notary");
    return isLegalMember;
  }
  if (ctx.roles.includes("super_admin") || ctx.roles.includes("system_admin") || ctx.roles.includes("compliance_officer")) {
    return true;
  }
  return Boolean(ctx.organizationId && ctx.organizationId === targetOrgId);
}

// ============================================================================
// 2. 15 PRIMARY CUSTOMER INTENTIONS (Multilingual EN / SI / TA)
// ============================================================================
export interface CustomerIntention {
  id: string;
  slug: string;
  labels: Record<SupportedLocale, string>;
  shortSummary: Record<SupportedLocale, string>;
  recommendedCategories: ServiceCategoryId[];
  defaultRoute: string;
  roadmapSteps: string[];
}

export type ServiceCategoryId =
  | "property_transactions"
  | "legal_services"
  | "professional_property"
  | "construction_renovation"
  | "property_management"
  | "relocation_services"
  | "property_marketing"
  | "commercial_industrial"
  | "financial_insurance";

export const CUSTOMER_INTENTIONS: CustomerIntention[] = [
  {
    id: "buy",
    slug: "buy-property",
    labels: {
      en: "I want to buy a property",
      si: "මට දේපළක් මිලදී ගැනීමට අවශ්‍යයි",
      ta: "நான் ஒரு சொத்து வாங்க விரும்புகிறேன்",
    },
    shortSummary: {
      en: "Verified homes, land & condominiums with independent title & structural checks.",
      si: "සත්‍යාපිත නිවාස, ඉඩම් සහ මහල් නිවාස නීතිමය හා තාක්ෂණික පරීක්ෂාවන් සමඟ.",
      ta: "சட்ட மற்றும் பொறியியல் ஆய்வுகளுடன் சரிபார்க்கப்பட்ட வீடுகள் & நிலங்கள்.",
    },
    recommendedCategories: ["property_transactions", "legal_services", "professional_property", "financial_insurance"],
    defaultRoute: "/marketplace?intent=buy",
    roadmapSteps: [
      "Requirement & affordability profiling",
      "Verified property shortlist & viewing schedule",
      "Independent Chartered Valuation & boundary survey",
      "Independent Attorney-at-Law title investigation",
      "Offer negotiation, deed execution & Digital Property Passport setup",
    ],
  },
  {
    id: "sell",
    slug: "sell-property",
    labels: {
      en: "I want to sell a property",
      si: "මට මගේ දේපළ විකිණීමට අවශ්‍යයි",
      ta: "எனது சொத்தை விற்க விரும்புகிறேன்",
    },
    shortSummary: {
      en: "Document readiness, valuation guidance, marketing media & verified buyer matching.",
      si: "ලේඛන සූදානම, තක්සේරු මගපෙන්වීම සහ සුදුසු ගැනුම්කරුවන් සම්බන්ධ කිරීම.",
      ta: "ஆவண தயார்நிலை, மதிப்பீட்டு வழிகாட்டல் & சரிபார்க்கப்பட்ட வாங்குபவர் இணைப்பு.",
    },
    recommendedCategories: ["property_transactions", "property_marketing", "professional_property", "legal_services"],
    defaultRoute: "/marketplace?intent=sell",
    roadmapSteps: [
      "Ownership authorization & document readiness audit",
      "Market benchmark & valuation consultation",
      "Photography, floor plans & reverse-demand matching",
      "Qualified buyer viewings & offer comparison",
      "Independent legal deed transfer & completion handover",
    ],
  },
  {
    id: "rent",
    slug: "rent-property",
    labels: {
      en: "I want to rent a property",
      si: "මට දේපළක් කුලියට ගැනීමට අවශ්‍යයි",
      ta: "நான் ஒரு சொத்தை வாடகைக்கு எடுக்க விரும்புகிறேன்",
    },
    shortSummary: {
      en: "Transparent lease terms, inspected residences & smooth move-in coordination.",
      si: "විනිවිද පෙනෙන කුලී ගිවිසුම් සහ පරීක්ෂා කළ නිවාස.",
      ta: "வெளிப்படையான வாடகை ஒப்பந்தங்கள் & சரிபார்க்கப்பட்ட வீடுகள்.",
    },
    recommendedCategories: ["property_transactions", "legal_services", "relocation_services"],
    defaultRoute: "/marketplace?intent=rent",
    roadmapSteps: [
      "Location, budget & commute requirement brief",
      "Curated viewing appointments",
      "Independent lease agreement review",
      "Pre-move-in condition checklist & relocation coordination",
    ],
  },
  {
    id: "rent_out",
    slug: "rent-out-property",
    labels: {
      en: "I want to rent out my property",
      si: "මට මගේ දේපළ කුලියට දීමට අවශ්‍යයි",
      ta: "எனது சொத்தை வாடகைக்கு விட விரும்புகிறேன்",
    },
    shortSummary: {
      en: "Tenant vetting, rental yield optimization & lease compliance.",
      si: "කුලීකරුවන් තෝරාගැනීම සහ කුලී ආදායම් කළමනාකරණය.",
      ta: "குத்தகைதாரர் தேர்வு & வாடகை வருமான மேலாண்மை.",
    },
    recommendedCategories: ["property_transactions", "property_management", "property_marketing", "legal_services"],
    defaultRoute: "/reverse-marketplace?intent=rent_out",
    roadmapSteps: [
      "Rental readiness inspection & yield estimate",
      "Listing media & anonymous tenant demand matching",
      "Tenant screening & lease documentation",
      "Inventory handover & recurring rent coordination",
    ],
  },
  {
    id: "invest",
    slug: "invest-real-estate",
    labels: {
      en: "I want to invest in real estate",
      si: "මට දේපළ වෙළඳාමේ ආයෝජනය කිරීමට අවශ්‍යයි",
      ta: "ரியல் எஸ்டேட்டில் முதலீடு செய்ய விரும்புகிறேன்",
    },
    shortSummary: {
      en: "Scenario modeling, yield calculators, feasibility studies & off-market deal flow.",
      si: "ආදායම් ගණනය කිරීම් සහ ශක්‍යතා අධ්‍යයන සමඟ ආයෝජන අවස්ථා.",
      ta: "வருமான கணக்கீடு & சாத்தியக்கூறு ஆய்வுகளுடன் முதலீட்டு வாய்ப்புகள்.",
    },
    recommendedCategories: ["property_transactions", "professional_property", "financial_insurance", "property_management"],
    defaultRoute: "/tools?tool=yield",
    roadmapSteps: [
      "Investment horizon, yield & risk profiling",
      "Location demand & feasibility comparison",
      "Independent valuation & legal due diligence",
      "Acquisition & turnkey property management onboarding",
    ],
  },
  {
    id: "commercial",
    slug: "find-commercial-space",
    labels: {
      en: "I want to find commercial space",
      si: "මට වාණිජ ස්ථානයක් සොයා ගැනීමට අවශ්‍යයි",
      ta: "வணிக இடம் கண்டுபிடிக்க விரும்புகிறேன்",
    },
    shortSummary: {
      en: "Offices, retail fronts, factories & warehouses with utility & fit-out support.",
      si: "කාර්යාල, වෙළඳසැල්, කර්මාන්තශාලා සහ ගබඩා පහසුකම්.",
      ta: "அலுவலகங்கள், கடைகள், தொழிற்சாலைகள் & கிடங்குகள்.",
    },
    recommendedCategories: ["commercial_industrial", "property_transactions", "construction_renovation", "legal_services"],
    defaultRoute: "/marketplace?category=commercial",
    roadmapSteps: [
      "Floor area, power/utility & zoning brief",
      "Commercial shortlist & site feasibility walk-through",
      "Commercial lease negotiation & compliance checks",
      "Aluminium partitions, shopfront glazing & interior fit-out",
    ],
  },
  {
    id: "build",
    slug: "build-property",
    labels: {
      en: "I want to build a property",
      si: "මට නව ගොඩනැගිල්ලක් ඉදිකිරීමට අවශ්‍යයි",
      ta: "புதிய கட்டிடம் கட்ட விரும்புகிறேன்",
    },
    shortSummary: {
      en: "Architects, engineers, QS BOQs, contractors & architectural aluminium fabrication.",
      si: "ගෘහ නිර්මාණ ශිල්පීන්, ඉංජිනේරුවන් සහ ඉදිකිරීම් සේවා.",
      ta: "கட்டிடக்கலைஞர்கள், பொறியாளர்கள் & கட்டுமான சேவைகள்.",
    },
    recommendedCategories: ["professional_property", "construction_renovation", "financial_insurance"],
    defaultRoute: "/services?category=construction_renovation",
    roadmapSteps: [
      "Land survey & architectural concept brief",
      "Structural engineering & Quantity Surveyor BOQ",
      "Multi-partner contractor & glazing quotation comparison",
      "Milestone-verified execution & QA sign-offs",
    ],
  },
  {
    id: "renovate",
    slug: "renovate-property",
    labels: {
      en: "I want to renovate my property",
      si: "මට මගේ දේපළ අලුත්වැඩියා කිරීමට අවශ්‍යයි",
      ta: "எனது சொத்தை புதுப்பிக்க விரும்புகிறேன்",
    },
    shortSummary: {
      en: "Upgrades, aluminium doors & windows, glass facades, waterproofing & interior works.",
      si: "නවීකරණ, ඇලුමිනියම් දොර ජනෙල්, වීදුරු සහ අභ්‍යන්තර අලංකරණ.",
      ta: "புதுப்பித்தல், அலுமினிய கதவு/ஜன்னல்கள் & உட்புற வடிவமைப்பு.",
    },
    recommendedCategories: ["construction_renovation", "professional_property"],
    defaultRoute: "/products",
    roadmapSteps: [
      "On-site structural & measurement inspection",
      "Itemised renovation & fabrication quotation",
      "Scheduled installation & stage quality checkpoints",
      "Warranty registration in Digital Property Passport",
    ],
  },
  {
    id: "manage",
    slug: "manage-property",
    labels: {
      en: "I want to manage my property",
      si: "මට මගේ දේපළ කළමනාකරණය කර ගැනීමට අවශ්‍යයි",
      ta: "எனது சொத்தை நிர்வகிக்க விரும்புகிறேன்",
    },
    shortSummary: {
      en: "Overseas & local owner reporting, inspections, maintenance & Digital Passport.",
      si: "විදේශීය හා දේශීය හිමිකරුවන් සඳහා දේපළ නඩත්තු හා වාර්තාකරණය.",
      ta: "வெளிநாட்டு & உள்ளூர் உரிமையாளர்களுக்கான சொத்து பராமரிப்பு.",
    },
    recommendedCategories: ["property_management", "construction_renovation", "legal_services"],
    defaultRoute: "/workspace?tab=passport",
    roadmapSteps: [
      "Digital Property Passport & asset baseline audit",
      "Preventive maintenance & lease renewal calendar",
      "Periodic photographic inspection reports",
      "Transparent expense & rental income ledger",
    ],
  },
  {
    id: "value",
    slug: "understand-property-value",
    labels: {
      en: "I want to understand my property value",
      si: "මට මගේ දේපළේ වටිනාකම දැනගැනීමට අවශ්‍යයි",
      ta: "எனது சொத்தின் மதிப்பை அறிய விரும்புகிறேன்",
    },
    shortSummary: {
      en: "Instant indicative estimation tool plus referrals to Chartered Valuers.",
      si: "ක්ෂණික ඇස්තමේන්තු මෙවලම් සහ වරලත් තක්සේරුකරුවන්.",
      ta: "உடனடி மதிப்பீட்டு கருவி & சான்றளிக்கப்பட்ட மதிப்பீட்டாளர்கள்.",
    },
    recommendedCategories: ["professional_property", "property_transactions"],
    defaultRoute: "/tools?tool=valuation",
    roadmapSteps: [
      "Run indicative online value estimator (non-certified)",
      "Review neighbourhood comps & rental yield",
      "Engage an independent Chartered Valuer node for formal report",
    ],
  },
  {
    id: "resolve_problem",
    slug: "resolve-property-problem",
    labels: {
      en: "I want to resolve a property-related problem",
      si: "මට දේපළ සම්බන්ධ ගැටලුවක් විසඳා ගැනීමට අවශ්‍යයි",
      ta: "சொத்து தொடர்பான சிக்கலை தீர்க்க விரும்புகிறேன்",
    },
    shortSummary: {
      en: "Boundary disputes, title gaps, structural leaks or tenant compliance support.",
      si: "මායිම් ගැටලු, ඔප්පු ගැටලු හෝ ඉදිකිරීම් දෝෂ සඳහා විශේෂඥ සහාය.",
      ta: "எல்லை, பட்டா அல்லது கட்டிட குறைபாடுகளுக்கு நிபுணர் உதவி.",
    },
    recommendedCategories: ["legal_services", "professional_property", "construction_renovation"],
    defaultRoute: "/services?category=legal_services",
    roadmapSteps: [
      "Confidential problem intake & case triage",
      "Route to independent Attorney, Surveyor or Engineer node",
      "Diagnostic inspection & corrective action roadmap",
    ],
  },
  {
    id: "find_professional",
    slug: "find-professional",
    labels: {
      en: "I want to find a professional",
      si: "මට වෘත්තීය විශේෂඥයෙකු සොයා ගැනීමට අවශ්‍යයි",
      ta: "ஒரு நிபுணரைக் கண்டுபிடிக்க விரும்புகிறேன்",
    },
    shortSummary: {
      en: "Verified independent lawyers, surveyors, valuers, architects, engineers & contractors.",
      si: "සත්‍යාපිත නීතිඥයින්, මිනින්දෝරුවන්, ගෘහ නිර්මාණ ශිල්පීන් සහ කොන්ත්‍රාත්කරුවන්.",
      ta: "சரிபார்க்கப்பட்ட வழக்கறிஞர்கள், அளவையாளர்கள், பொறியாளர்கள் & ஒப்பந்ததாரர்கள்.",
    },
    recommendedCategories: ["professional_property", "legal_services", "construction_renovation"],
    defaultRoute: "/partners",
    roadmapSteps: [
      "Select discipline & district coverage",
      "Verify credentials & availability window",
      "Request itemised scope & schedule consultation",
    ],
  },
  {
    id: "relocate",
    slug: "relocate",
    labels: {
      en: "I want to relocate",
      si: "මට නව ස්ථානයකට පදිංචිය මාරු කිරීමට අවශ්‍යයි",
      ta: "புதிய இடத்திற்கு குடிபெயர விரும்புகிறேன்",
    },
    shortSummary: {
      en: "End-to-end packing, transport, deep cleaning, utility transfer & home setup.",
      si: "ඇසුරුම්, ප්‍රවාහන, පිරිසිදු කිරීම් සහ උපයෝගිතා සම්බන්ධීකරණය.",
      ta: "பேக்கிங், போக்குவரத்து, சுத்தம் செய்தல் & இணைப்பு மாற்றம்.",
    },
    recommendedCategories: ["relocation_services", "property_transactions", "construction_renovation"],
    defaultRoute: "/services?category=relocation_services",
    roadmapSteps: [
      "Volume & route estimation",
      "Insured packing & transport booking",
      "Utility handover & new-home installation checklist",
    ],
  },
  {
    id: "monetize_unused",
    slug: "generate-income-unused-property",
    labels: {
      en: "I want to generate income from unused property",
      si: "භාවිතයට නොගන්නා දේපළකින් ආදායමක් ලබා ගැනීමට අවශ්‍යයි",
      ta: "பயன்படுத்தப்படாத சொத்திலிருந்து வருமானம் பெற விரும்புகிறேன்",
    },
    shortSummary: {
      en: "Vacant land, rooftop, storage, parking or boarding conversion analysis.",
      si: "හිස් ඉඩම්, වහල, ගබඩා හෝ නැවතුම්පොළ අවකාශයන්ගෙන් ආදායම් මාර්ග.",
      ta: "காலி நிலம், மாடி அல்லது கிடங்கு இடங்களுக்கான வருமான ஆய்வு.",
    },
    recommendedCategories: ["property_management", "commercial_industrial", "construction_renovation"],
    defaultRoute: "/tools?tool=vacant",
    roadmapSteps: [
      "Vacant asset audit & local demand check",
      "Conversion capex vs monthly yield modeling",
      "Light upgrade & tenant/operator placement",
    ],
  },
  {
    id: "explore",
    slug: "explore-opportunities",
    labels: {
      en: "I want to explore property opportunities",
      si: "මට දේපළ වෙළඳපොළ අවස්ථා ගවේෂණය කිරීමට අවශ්‍යයි",
      ta: "சொத்து சந்தை வாய்ப்புகளை ஆராய விரும்புகிறேன்",
    },
    shortSummary: {
      en: "Browse verified listings, live reverse demand & interactive learning tools.",
      si: "සත්‍යාපිත දේපළ, ගැනුම්කරු ඉල්ලුම සහ අන්තර්ක්‍රියාකාරී මෙවලම්.",
      ta: "சரிபார்க்கப்பட்ட சொத்துக்கள், தேவைகள் & ஊடாடும் கருவிகள்.",
    },
    recommendedCategories: ["property_transactions", "property_marketing"],
    defaultRoute: "/marketplace",
    roadmapSteps: [
      "Explore marketplace & neighbourhood benchmarks",
      "Test affordability & investment simulators",
      "Save shortlisted properties or post a reverse requirement",
    ],
  },
];

// ============================================================================
// 3. PROPERTY MARKETPLACE TYPES (24 Types) & 9 SERVICE CATEGORIES
// ============================================================================
export const PROPERTY_TYPES = [
  "Residential House",
  "Apartment",
  "Condominium",
  "Residential Land",
  "Agricultural Land",
  "Commercial Land",
  "Industrial Land",
  "Commercial Building",
  "Office",
  "Retail Shop",
  "Factory",
  "Warehouse",
  "Hotel",
  "Guesthouse",
  "Boarding House",
  "Student Accommodation",
  "Parking Space",
  "Storage Space",
  "Event Space",
  "Shared Workspace",
  "Rooftop Space",
  "Development Project",
  "Mixed-Use Property",
  "Special-Purpose Property",
] as const;

export type PropertyType = (typeof PROPERTY_TYPES)[number];

export interface ServiceCategoryDef {
  id: ServiceCategoryId;
  name: string;
  description: string;
  complianceNotice?: string;
  allowPlatformCommission: boolean;
  services: Array<{
    code: string;
    name: string;
    typicalTimeline: string;
    startingIndicativeLkr: number;
    linkedRoute?: string;
  }>;
}

export const DEFAULT_SERVICE_CATALOG: ServiceCategoryDef[] = [
  {
    id: "property_transactions",
    name: "Property Transaction Services",
    description: "Buying, selling, rental, leasing, tenant placement, buyer/seller representation, commercial brokerage & transaction coordination.",
    allowPlatformCommission: true,
    services: [
      { code: "TX-BUY", name: "Buyer Representation & Sourcing", typicalTimeline: "2–6 weeks", startingIndicativeLkr: 75000 },
      { code: "TX-SELL", name: "Seller Representation & Mandate", typicalTimeline: "3–8 weeks", startingIndicativeLkr: 50000 },
      { code: "TX-LEASE", name: "Tenant Placement & Leasing", typicalTimeline: "1–3 weeks", startingIndicativeLkr: 35000 },
      { code: "TX-COORD", name: "End-to-End Transaction Coordination", typicalTimeline: "3–6 weeks", startingIndicativeLkr: 60000 },
    ],
  },
  {
    id: "legal_services",
    name: "Independent Legal Services",
    description: "Title investigations (30-year pedigree), deed preparation, lease/sale agreements & ownership verification delivered solely by independent qualified Attorneys-at-Law and Notaries Public.",
    complianceNotice:
      "Delivered exclusively by independent Sri Lankan Attorneys-at-Law & Notaries Public. Affari Bridge charges zero legal referral commissions, deducts zero share from legal fees, and enforces strict attorney-client document isolation.",
    allowPlatformCommission: false,
    services: [
      { code: "LEG-TITLE", name: "30-Year Title & Pedigree Investigation", typicalTimeline: "7–14 days", startingIndicativeLkr: 45000 },
      { code: "LEG-DEED", name: "Sale Agreement & Deed Preparation", typicalTimeline: "5–10 days", startingIndicativeLkr: 55000 },
      { code: "LEG-LEASE", name: "Residential / Commercial Lease Review", typicalTimeline: "2–4 days", startingIndicativeLkr: 25000 },
      { code: "LEG-POA", name: "Power of Attorney & Overseas Transfer Advisory", typicalTimeline: "5–7 days", startingIndicativeLkr: 35000 },
    ],
  },
  {
    id: "professional_property",
    name: "Professional Property Services",
    description: "Chartered property valuation, licensed land surveying, boundary verification, structural inspections, architectural design & QS BOQs.",
    allowPlatformCommission: true,
    services: [
      { code: "PRO-VAL", name: "Chartered Property Valuation Report", typicalTimeline: "3–5 days", startingIndicativeLkr: 35000 },
      { code: "PRO-SURV", name: "Licensed Land Survey & Boundary Verification", typicalTimeline: "4–7 days", startingIndicativeLkr: 42000 },
      { code: "PRO-ENG", name: "Structural & Pre-Purchase Engineering Audit", typicalTimeline: "3–5 days", startingIndicativeLkr: 48000 },
      { code: "PRO-ARCH", name: "Architectural Concept, Council Plan & QS BOQ", typicalTimeline: "2–4 weeks", startingIndicativeLkr: 140000 },
    ],
  },
  {
    id: "construction_renovation",
    name: "Construction, Renovation & Fabrication",
    description: "Building works, architectural aluminium & glass installations, steel fabrication, waterproofing, MEP, interiors & commercial fit-outs.",
    allowPlatformCommission: true,
    services: [
      { code: "CON-ALU", name: "Architectural Aluminium Doors, Windows & Glazing", typicalTimeline: "2–4 weeks", startingIndicativeLkr: 185000, linkedRoute: "/products" },
      { code: "CON-RENO", name: "Full Residential & Apartment Renovation", typicalTimeline: "4–12 weeks", startingIndicativeLkr: 650000 },
      { code: "CON-FIT", name: "Commercial Office & Retail Fit-Out", typicalTimeline: "3–8 weeks", startingIndicativeLkr: 480000, linkedRoute: "/products/category/partitions" },
      { code: "CON-MEP", name: "Waterproofing, Roofing, Painting & MEP Upgrade", typicalTimeline: "1–3 weeks", startingIndicativeLkr: 120000 },
    ],
  },
  {
    id: "property_management",
    name: "Property Management Services",
    description: "Rent coordination, tenant care, preventive maintenance scheduling, periodic inspection reports & overseas Sri Lankan owner support.",
    allowPlatformCommission: true,
    services: [
      { code: "PM-OVERSEAS", name: "Overseas Owner Turnkey Care Package", typicalTimeline: "Monthly", startingIndicativeLkr: 22000 },
      { code: "PM-INSP", name: "Quarterly Condition & Utility Inspection Report", typicalTimeline: "Quarterly", startingIndicativeLkr: 15000 },
      { code: "PM-MAINT", name: "Preventive Maintenance & Vendor Dispatch", typicalTimeline: "On demand", startingIndicativeLkr: 12000 },
    ],
  },
  {
    id: "relocation_services",
    name: "Relocation & Moving Services",
    description: "Structured packing, insured transport, deep cleaning, furniture assembly & electricity/water/fibre utility coordination.",
    allowPlatformCommission: true,
    services: [
      { code: "REL-HOME", name: "Full Residential Packing & Move", typicalTimeline: "1–2 days", startingIndicativeLkr: 45000 },
      { code: "REL-CORP", name: "Commercial Office Relocation", typicalTimeline: "2–4 days", startingIndicativeLkr: 125000 },
      { code: "REL-CLEAN", name: "Post-Renovation & Handover Deep Cleaning", typicalTimeline: "1 day", startingIndicativeLkr: 18000 },
    ],
  },
  {
    id: "property_marketing",
    name: "Property Marketing Services",
    description: "Architectural photography, 4K walkthroughs, permitted drone visuals, measured floor plans & targeted buyer campaigns.",
    allowPlatformCommission: true,
    services: [
      { code: "MKT-MEDIA", name: "Architectural Photo, Video & Floor Plan Pack", typicalTimeline: "2–3 days", startingIndicativeLkr: 32000 },
      { code: "MKT-360", name: "360 Virtual Tour & Listing Presentation", typicalTimeline: "3–5 days", startingIndicativeLkr: 45000 },
      { code: "MKT-CAMP", name: "Targeted Buyer & Investor Digital Campaign", typicalTimeline: "14–30 days", startingIndicativeLkr: 55000 },
    ],
  },
  {
    id: "commercial_industrial",
    name: "Commercial & Industrial Services",
    description: "Factory & warehouse sourcing, 3-phase power/utility capacity checks, retail footfall analysis & facility management.",
    allowPlatformCommission: true,
    services: [
      { code: "CI-WARE", name: "Warehouse & Factory Sourcing + Utility Audit", typicalTimeline: "2–5 weeks", startingIndicativeLkr: 95000 },
      { code: "CI-RETAIL", name: "Retail Location & Visibility Assessment", typicalTimeline: "1–2 weeks", startingIndicativeLkr: 60000 },
      { code: "CI-FM", name: "Commercial Facility Management Setup", typicalTimeline: "Monthly", startingIndicativeLkr: 85000 },
    ],
  },
  {
    id: "financial_insurance",
    name: "Financial & Insurance Coordination",
    description: "Affordability modeling, bank home-loan documentation checklists & property insurance coordination with licensed institutions.",
    complianceNotice:
      "Affari Bridge is a real estate coordination platform and is NOT a licensed bank, financial adviser, or insurance broker. Financing and insurance products are issued solely by licensed Sri Lankan institutions.",
    allowPlatformCommission: false,
    services: [
      { code: "FIN-READY", name: "Bank Mortgage Document Readiness Pack", typicalTimeline: "2–4 days", startingIndicativeLkr: 15000 },
      { code: "FIN-INS", name: "Home & Building Insurance Quote Coordination", typicalTimeline: "2–3 days", startingIndicativeLkr: 0 },
    ],
  },
];

// ============================================================================
// 4. 14-STAGE SERVICE CASE LIFECYCLE STATE MACHINE
// ============================================================================
export const CASE_LIFECYCLE_STAGES = [
  "NEW_ENQUIRY",
  "REQUIREMENT_ASSESSMENT",
  "QUALIFICATION",
  "SERVICE_ROADMAP",
  "PARTNER_ENGAGEMENT",
  "QUOTATION",
  "CUSTOMER_APPROVAL",
  "SCHEDULING",
  "SERVICE_EXECUTION",
  "QUALITY_VERIFICATION",
  "CUSTOMER_ACCEPTANCE",
  "FINANCIAL_RECONCILIATION",
  "CASE_CLOSURE",
  "AFTER_SALES_SUPPORT",
] as const;

export type CaseLifecycleStage =
  | (typeof CASE_LIFECYCLE_STAGES)[number]
  | "DISPUTED"
  | "REWORK"
  | "CANCELLED";

export interface CaseStageTransitionCheck {
  allowed: boolean;
  reason?: string;
}

/**
 * Enforces Section 10 rule: Never mark a service case as closed/completed merely
 * because a partner submits a completion request — QA verification and Customer
 * Acceptance are mandatory gates prior to closure.
 */
export function validateCaseStageTransition(params: {
  currentStage: CaseLifecycleStage;
  nextStage: CaseLifecycleStage;
  actorRole: "partner" | "coordinator" | "qa" | "customer" | "admin";
  qaVerified?: boolean;
  customerAccepted?: boolean;
}): CaseStageTransitionCheck {
  const { currentStage, nextStage, actorRole, qaVerified, customerAccepted } = params;

  if (currentStage === nextStage) {
    return { allowed: true };
  }

  // Partners can submit work for quality verification, NEVER mark acceptance or closure
  if (
    actorRole === "partner" &&
    (nextStage === "CUSTOMER_ACCEPTANCE" ||
      nextStage === "FINANCIAL_RECONCILIATION" ||
      nextStage === "CASE_CLOSURE" ||
      nextStage === "AFTER_SALES_SUPPORT")
  ) {
    return {
      allowed: false,
      reason:
        "Partners cannot mark a service as accepted or closed. Submit completion evidence to move into Quality Verification first.",
    };
  }

  // Closing a case requires both QA verification and Customer Acceptance
  if (nextStage === "CASE_CLOSURE" || nextStage === "AFTER_SALES_SUPPORT") {
    if (!qaVerified) {
      return {
        allowed: false,
        reason: "Quality verification checkpoint must be signed off before case closure.",
      };
    }
    if (!customerAccepted) {
      return {
        allowed: false,
        reason: "Explicit customer acceptance is required before closing the service case.",
      };
    }
  }

  return { allowed: true };
}

export function getCaseProgressPercent(stage: CaseLifecycleStage): number {
  if (stage === "CANCELLED") return 0;
  if (stage === "DISPUTED" || stage === "REWORK") return 65;
  const idx = CASE_LIFECYCLE_STAGES.indexOf(stage);
  if (idx === -1) return 10;
  return Math.round(((idx + 1) / CASE_LIFECYCLE_STAGES.length) * 100);
}

// ============================================================================
// 5. INTELLIGENT MATCHING ENGINE (Eligibility Gates + Weighted Scoring)
// ============================================================================
export interface MatchCandidateNode {
  id: string;
  name: string;
  category: ServiceCategoryId;
  districts: string[];
  verified: boolean;
  complianceCleared: boolean;
  suspended?: boolean;
  activeCaseCount: number;
  maxCapacity: number;
  avgResponseHours: number;
  completionRatePct: number;
  satisfactionScore: number; // 0 - 5
  priceCompetitivenessScore: number; // 0 - 100
  conflictedPartyEmails?: string[];
}

export interface MatchRequestCriteria {
  category: ServiceCategoryId;
  district: string;
  customerEmail?: string;
  budgetSensitivity?: "standard" | "value" | "premium";
}

export interface MatchResult {
  nodeId: string;
  nodeName: string;
  eligible: boolean;
  ineligibilityReasons: string[];
  /** Internal score kept server-side; stripped before public customer rendering */
  internalScore: number;
  customerExplanation: string[];
}

export function evaluateMatchCandidates(
  candidates: MatchCandidateNode[],
  criteria: MatchRequestCriteria
): MatchResult[] {
  const targetDistrict = criteria.district.trim().toLowerCase();
  const customerEmail = (criteria.customerEmail || "").trim().toLowerCase();

  const results = candidates.map((node) => {
    const ineligibilityReasons: string[] = [];

    if (node.suspended) ineligibilityReasons.push("Organisation node is temporarily suspended.");
    if (!node.verified) ineligibilityReasons.push("Business & qualification verification pending.");
    if (!node.complianceCleared) ineligibilityReasons.push("Mandatory compliance clearance required.");
    if (node.category !== criteria.category) {
      ineligibilityReasons.push("Service category does not match requirement.");
    }
    const coversDistrict =
      node.districts.some((d) => d.toLowerCase() === "island-wide" || d.toLowerCase() === targetDistrict);
    if (!coversDistrict) {
      ineligibilityReasons.push(`Does not cover ${criteria.district}.`);
    }
    if (node.activeCaseCount >= node.maxCapacity) {
      ineligibilityReasons.push("Node currently at maximum workload capacity.");
    }
    if (
      customerEmail &&
      Array.isArray(node.conflictedPartyEmails) &&
      node.conflictedPartyEmails.some((e) => e.toLowerCase() === customerEmail)
    ) {
      ineligibilityReasons.push("Conflict-of-interest check triggered.");
    }

    if (ineligibilityReasons.length > 0) {
      return {
        nodeId: node.id,
        nodeName: node.name,
        eligible: false,
        ineligibilityReasons,
        internalScore: 0,
        customerExplanation: [],
      };
    }

    // Weighted internal scoring (proprietary weights never exposed to public API)
    const capacityHeadroom = Math.max(0, 1 - node.activeCaseCount / Math.max(1, node.maxCapacity)) * 100;
    const responseScore = Math.max(0, 100 - node.avgResponseHours * 4);
    const csatScore = Math.min(100, (node.satisfactionScore / 5) * 100);
    const completionScore = Math.min(100, Math.max(0, node.completionRatePct));
    const priceWeight = criteria.budgetSensitivity === "value" ? 0.25 : 0.15;
    const qualityWeight = criteria.budgetSensitivity === "premium" ? 0.35 : 0.25;

    const internalScore = Number(
      (
        csatScore * qualityWeight +
        completionScore * 0.25 +
        responseScore * 0.2 +
        capacityHeadroom * (0.3 - priceWeight) +
        node.priceCompetitivenessScore * priceWeight
      ).toFixed(2)
    );

    const customerExplanation: string[] = [
      `Verified coverage in ${criteria.district}`,
      `Available capacity (${node.maxCapacity - node.activeCaseCount} open slots)`,
    ];
    if (node.avgResponseHours <= 6) {
      customerExplanation.push(`Fast typical response (~${node.avgResponseHours}h)`);
    }
    if (node.satisfactionScore >= 4.5) {
      customerExplanation.push(`Consistently high client satisfaction (${node.satisfactionScore.toFixed(1)}/5)`);
    }

    return {
      nodeId: node.id,
      nodeName: node.name,
      eligible: true,
      ineligibilityReasons: [],
      internalScore,
      customerExplanation,
    };
  });

  return results.sort((a, b) => Number(b.eligible) - Number(a.eligible) || b.internalScore - a.internalScore);
}

export function sanitizeMatchForCustomer(match: MatchResult): Omit<MatchResult, "internalScore"> {
  const { internalScore: _hidden, ...publicView } = match;
  void _hidden;
  return publicView;
}

// ============================================================================
// 6. REAL ESTATE CALCULATORS & CUSTOMER ACQUISITION TOOLS (Pure Math)
// ============================================================================
export interface MortgageResult {
  loanAmountLkr: number;
  monthlyPaymentLkr: number;
  totalPaymentLkr: number;
  totalInterestLkr: number;
  ltvPercent: number;
}

export function calculateMortgage(params: {
  propertyPriceLkr: number;
  downPaymentLkr: number;
  annualInterestRatePct: number;
  tenureYears: number;
}): MortgageResult {
  const price = Math.max(0, params.propertyPriceLkr);
  const down = Math.min(price, Math.max(0, params.downPaymentLkr));
  const principal = Math.max(0, price - down);
  const months = Math.max(1, Math.round(params.tenureYears * 12));
  const monthlyRate = Math.max(0, params.annualInterestRatePct) / 100 / 12;

  let monthly = 0;
  if (principal > 0) {
    if (monthlyRate === 0) {
      monthly = principal / months;
    } else {
      const factor = Math.pow(1 + monthlyRate, months);
      monthly = (principal * monthlyRate * factor) / (factor - 1);
    }
  }

  const totalPayment = monthly * months;
  const totalInterest = Math.max(0, totalPayment - principal);
  const ltvPercent = price > 0 ? Number(((principal / price) * 100).toFixed(1)) : 0;

  return {
    loanAmountLkr: Math.round(principal),
    monthlyPaymentLkr: Math.round(monthly),
    totalPaymentLkr: Math.round(totalPayment),
    totalInterestLkr: Math.round(totalInterest),
    ltvPercent,
  };
}

export interface AffordabilityResult {
  maxMonthlyInstalmentLkr: number;
  estimatedMaxLoanLkr: number;
  recommendedMaxPropertyPriceLkr: number;
  debtServiceRatioPct: number;
}

export function calculateAffordability(params: {
  monthlyNetIncomeLkr: number;
  existingMonthlyDebtsLkr: number;
  availableDepositLkr: number;
  annualInterestRatePct: number;
  tenureYears: number;
  maxDsrPct?: number;
}): AffordabilityResult {
  const income = Math.max(0, params.monthlyNetIncomeLkr);
  const existingDebts = Math.max(0, params.existingMonthlyDebtsLkr);
  const deposit = Math.max(0, params.availableDepositLkr);
  const maxDsr = Math.min(60, Math.max(20, params.maxDsrPct ?? 40));

  const maxTotalDebtService = (income * maxDsr) / 100;
  const maxMonthlyInstalment = Math.max(0, maxTotalDebtService - existingDebts);
  const months = Math.max(1, Math.round(params.tenureYears * 12));
  const monthlyRate = Math.max(0, params.annualInterestRatePct) / 100 / 12;

  let maxLoan = 0;
  if (maxMonthlyInstalment > 0) {
    if (monthlyRate === 0) {
      maxLoan = maxMonthlyInstalment * months;
    } else {
      const factor = Math.pow(1 + monthlyRate, months);
      maxLoan = (maxMonthlyInstalment * (factor - 1)) / (monthlyRate * factor);
    }
  }

  return {
    maxMonthlyInstalmentLkr: Math.round(maxMonthlyInstalment),
    estimatedMaxLoanLkr: Math.round(maxLoan),
    recommendedMaxPropertyPriceLkr: Math.round(maxLoan + deposit),
    debtServiceRatioPct: maxDsr,
  };
}

export interface RentalYieldResult {
  annualGrossRentLkr: number;
  annualOperatingCostsLkr: number;
  annualNetIncomeLkr: number;
  grossYieldPct: number;
  netYieldPct: number;
  paybackYears: number;
}

export function calculateRentalYield(params: {
  propertyPriceLkr: number;
  monthlyRentLkr: number;
  annualMaintenanceLkr: number;
  annualRatesAndInsuranceLkr: number;
  vacancyRatePct: number;
}): RentalYieldResult {
  const price = Math.max(1, params.propertyPriceLkr);
  const grossAnnual = Math.max(0, params.monthlyRentLkr) * 12;
  const effectiveGross = grossAnnual * (1 - Math.min(50, Math.max(0, params.vacancyRatePct)) / 100);
  const costs = Math.max(0, params.annualMaintenanceLkr) + Math.max(0, params.annualRatesAndInsuranceLkr);
  const netAnnual = effectiveGross - costs;

  return {
    annualGrossRentLkr: Math.round(grossAnnual),
    annualOperatingCostsLkr: Math.round(costs),
    annualNetIncomeLkr: Math.round(netAnnual),
    grossYieldPct: Number(((grossAnnual / price) * 100).toFixed(2)),
    netYieldPct: Number(((netAnnual / price) * 100).toFixed(2)),
    paybackYears: netAnnual > 0 ? Number((price / netAnnual).toFixed(1)) : 0,
  };
}

export interface RenovationEstimateResult {
  baseCostLkr: number;
  glazingAndAluminiumLkr: number;
  contingencyLkr: number;
  totalEstimatedLkr: number;
  costPerSqFtLkr: number;
  estimatedWeeks: number;
}

export function calculateRenovationEstimate(params: {
  areaSqFt: number;
  finishTier: "essential" | "architectural" | "luxury";
  includeAluminiumGlazing: boolean;
  includeMepUpgrade: boolean;
}): RenovationEstimateResult {
  const area = Math.max(100, params.areaSqFt);
  const tierRate = params.finishTier === "luxury" ? 18500 : params.finishTier === "architectural" ? 12500 : 7800;
  const mepRate = params.includeMepUpgrade ? 2400 : 0;
  const baseCost = area * (tierRate + mepRate);
  const glazing = params.includeAluminiumGlazing ? area * 2800 : 0;
  const contingency = (baseCost + glazing) * 0.1;
  const total = baseCost + glazing + contingency;
  const weeks = Math.max(3, Math.ceil(area / 320) + (params.finishTier === "luxury" ? 3 : 1));

  return {
    baseCostLkr: Math.round(baseCost),
    glazingAndAluminiumLkr: Math.round(glazing),
    contingencyLkr: Math.round(contingency),
    totalEstimatedLkr: Math.round(total),
    costPerSqFtLkr: Math.round(total / area),
    estimatedWeeks: weeks,
  };
}

export interface RentVsBuyResult {
  fiveYearRentCostLkr: number;
  fiveYearBuyNetCostLkr: number;
  estimatedEquityAfter5YearsLkr: number;
  recommendationSummary: string;
}

export function calculateRentVsBuy(params: {
  propertyPriceLkr: number;
  downPaymentLkr: number;
  monthlyRentLkr: number;
  annualRentEscalationPct: number;
  annualInterestRatePct: number;
  annualAppreciationPct: number;
}): RentVsBuyResult {
  let fiveYearRent = 0;
  let currentRent = Math.max(0, params.monthlyRentLkr);
  const esc = Math.max(0, params.annualRentEscalationPct) / 100;
  for (let y = 0; y < 5; y++) {
    fiveYearRent += currentRent * 12;
    currentRent *= 1 + esc;
  }

  const mortgage = calculateMortgage({
    propertyPriceLkr: params.propertyPriceLkr,
    downPaymentLkr: params.downPaymentLkr,
    annualInterestRatePct: params.annualInterestRatePct,
    tenureYears: 20,
  });

  const fiveYearMortgagePaid = mortgage.monthlyPaymentLkr * 60;
  const futureValue =
    params.propertyPriceLkr * Math.pow(1 + Math.max(0, params.annualAppreciationPct) / 100, 5);
  const roughRemainingLoan = Math.max(0, mortgage.loanAmountLkr * 0.84);
  const equityAfter5Years = Math.max(0, futureValue - roughRemainingLoan);
  const fiveYearBuyNetCost = Math.round(
    params.downPaymentLkr + fiveYearMortgagePaid - equityAfter5Years
  );

  const summary =
    fiveYearBuyNetCost < fiveYearRent
      ? "Buying builds stronger 5-year net equity under these assumptions."
      : "Renting preserves more short-term liquidity over a 5-year horizon under these assumptions.";

  return {
    fiveYearRentCostLkr: Math.round(fiveYearRent),
    fiveYearBuyNetCostLkr: fiveYearBuyNetCost,
    estimatedEquityAfter5YearsLkr: Math.round(equityAfter5Years),
    recommendationSummary: summary,
  };
}

// ============================================================================
// 7. QUALITY, FIRST 20 CUSTOMERS & OPPORTUNITY SCORING
// ============================================================================
export interface First20CustomerRecord {
  id: string;
  customerCode: string;
  customerName: string;
  acquisitionSource: string;
  enquiryDate: string;
  objective: string;
  qualificationStatus: "NEW" | "QUALIFIED" | "PROPOSAL_SENT" | "ACTIVE" | "CLOSED_WON" | "CLOSED_LOST";
  assignedCoordinator: string;
  estimatedValueLkr: number;
  revenueLkr: number;
  directCostsLkr: number;
  assignedNodes: string[];
  stage: CaseLifecycleStage;
  targetCompletionDate: string;
  actualCompletionDate?: string;
  csatScore?: number | null; // null when customer did not respond
  hasUnresolvedComplaint: boolean;
  referralPotential: "LOW" | "MEDIUM" | "HIGH";
  afterSalesFollowUpDone: boolean;
}

export interface First20SummaryMetrics {
  payingCustomers: number;
  targetPayingCustomers: number;
  closedCases: number;
  targetClosedCases: number;
  surveyRespondents: number;
  surveyNonRespondents: number;
  averageCsat: number | null;
  targetCsat: number;
  unresolvedMaterialComplaints: number;
  totalRevenueLkr: number;
  totalDirectCostsLkr: number;
  totalContributionMarginLkr: number;
  marginPct: number;
}

export function computeFirst20Metrics(
  records: First20CustomerRecord[],
  targets = { paying: 20, closed: 20, csat: 4.7 }
): First20SummaryMetrics {
  const payingCustomers = records.filter((r) => r.revenueLkr > 0).length;
  const closedCases = records.filter(
    (r) => r.stage === "CASE_CLOSURE" || r.stage === "AFTER_SALES_SUPPORT"
  ).length;
  const rated = records.filter((r) => typeof r.csatScore === "number" && r.csatScore > 0);
  const closedOrActive = records.filter(
    (r) => r.stage === "CASE_CLOSURE" || r.stage === "AFTER_SALES_SUPPORT"
  );
  const averageCsat =
    rated.length > 0
      ? Number((rated.reduce((sum, r) => sum + Number(r.csatScore || 0), 0) / rated.length).toFixed(2))
      : null;

  const totalRevenueLkr = records.reduce((s, r) => s + Math.max(0, r.revenueLkr), 0);
  const totalDirectCostsLkr = records.reduce((s, r) => s + Math.max(0, r.directCostsLkr), 0);
  const totalContributionMarginLkr = totalRevenueLkr - totalDirectCostsLkr;
  const marginPct =
    totalRevenueLkr > 0 ? Number(((totalContributionMarginLkr / totalRevenueLkr) * 100).toFixed(1)) : 0;

  return {
    payingCustomers,
    targetPayingCustomers: targets.paying,
    closedCases,
    targetClosedCases: targets.closed,
    surveyRespondents: rated.length,
    surveyNonRespondents: Math.max(0, closedOrActive.length - rated.length),
    averageCsat,
    targetCsat: targets.csat,
    unresolvedMaterialComplaints: records.filter((r) => r.hasUnresolvedComplaint).length,
    totalRevenueLkr,
    totalDirectCostsLkr,
    totalContributionMarginLkr,
    marginPct,
  };
}

export function computeOpportunityScore(input: {
  demandScore: number; // 1-10
  feasibilityScore: number; // 1-10
  marginScore: number; // 1-10
  customerValueScore: number; // 1-10
  complexityPenalty: number; // 1-10 (higher = harder)
  riskPenalty: number; // 1-10 (higher = riskier)
}): number {
  const clamp = (v: number) => Math.min(10, Math.max(1, v));
  const positive =
    clamp(input.demandScore) * 0.3 +
    clamp(input.feasibilityScore) * 0.2 +
    clamp(input.marginScore) * 0.25 +
    clamp(input.customerValueScore) * 0.25;
  const penalty = (clamp(input.complexityPenalty) * 0.5 + clamp(input.riskPenalty) * 0.5) * 0.25;
  return Number(Math.max(1, Math.min(10, positive - penalty + 1.5)).toFixed(2));
}

export function redactRequirementForPublicFeed<
  T extends {
    customerEmail?: string;
    customerPhone?: string;
    customerName?: string;
    identityDisclosed?: boolean;
  },
>(req: T): Omit<T, "customerEmail" | "customerPhone"> & { customerDisplayAlias: string } {
  const { customerEmail: _e, customerPhone: _p, ...rest } = req;
  void _e;
  void _p;
  return {
    ...rest,
    customerName: req.identityDisclosed ? req.customerName : undefined,
    customerDisplayAlias: req.identityDisclosed && req.customerName ? req.customerName : "Verified Anonymous Client",
  };
}

export function formatLkr(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `LKR ${new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(Math.round(safe))}`;
}
