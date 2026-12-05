import { getCmsDoc, setCmsDoc } from "./repositories.ts";
import {
  DEFAULT_SERVICE_CATALOG,
  type CaseLifecycleStage,
  type First20CustomerRecord,
  type PropertyType,
  type ServiceCategoryDef,
  type ServiceCategoryId,
} from "../../shared/affariDomain.ts";

// ============================================================================
// DATA MODELS FOR AFFARI BRIDGE MODULAR MONOLITH
// ============================================================================
export interface AffariPropertyListing {
  id: string;
  propertyCode: string;
  title: string;
  intent: "BUY" | "RENT" | "COMMERCIAL" | "INVEST";
  propertyType: PropertyType;
  district: string;
  city: string;
  addressSummary: string;
  coordinates: { lat: number; lng: number };
  priceLkr: number;
  priceUnit: "TOTAL" | "PER_MONTH" | "PER_PERCH" | "PER_SQFT";
  priceHistory: Array<{ date: string; priceLkr: number; note: string }>;
  areaSqFt?: number;
  landPerches?: number;
  bedrooms?: number;
  bathrooms?: number;
  parkingSpaces?: number;
  condition: "Brand New" | "Excellent" | "Move-in Ready" | "Renovation Opportunity" | "Under Construction";
  availabilityStatus: "AVAILABLE" | "UNDER_OFFER" | "RESERVED" | "SOLD_OR_LEASED";
  /** Clearly separates owner-provided details from independently verified attributes */
  ownerProvided: {
    description: string;
    utilities: string[];
    accessibilityNotes: string;
    neighbourhoodHighlights: string[];
    listedByName: string;
    listedByRole: "Owner" | "Authorised Agent" | "Developer";
    authorizationConfirmed: boolean;
  };
  independentlyVerified: {
    ownershipStatus: "UNVERIFIED" | "IN_REVIEW" | "TITLE_CHECKED_BY_INDEPENDENT_ATTORNEY";
    documentReadiness: "PENDING" | "PARTIAL" | "READY";
    inspectionStatus: "NOT_INSPECTED" | "ENGINEER_INSPECTED";
    environmentalRiskSummary: string;
    verifiedAt?: string;
  };
  images: string[];
  floorPlanUrl?: string;
  virtualTourUrl?: string;
  expiryDate: string;
  flaggedCount: number;
  moderationStatus: "APPROVED" | "UNDER_REVIEW" | "SUSPENDED";
  enquiriesCount: number;
  createdAt: string;
}

export interface ReverseDemandResponse {
  id: string;
  responderName: string;
  responderRole: "Owner" | "Authorised Agent" | "Developer";
  propertySummary: string;
  offeredPriceLkr: number;
  location: string;
  offMarket: boolean;
  createdAt: string;
}

export interface ReversePropertyRequirement {
  id: string;
  requirementCode: string;
  objective: "BUY" | "RENT" | "COMMERCIAL" | "INVEST";
  propertyTypes: string[];
  preferredLocation: string;
  alternativeLocations: string[];
  budgetMinLkr: number;
  budgetMaxLkr: number;
  timeframe: string;
  minBedrooms?: number;
  minAreaSqFt?: number;
  financingNeeded: boolean;
  requiredServices: ServiceCategoryId[];
  notes: string;
  /** Private contact fields — stripped from public anonymous feed until consent */
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  identityDisclosed: boolean;
  status: "OPEN" | "MATCHED" | "EXPIRED" | "CLOSED";
  expiresAt: string;
  responses: ReverseDemandResponse[];
  createdAt: string;
}

export interface AffariOrganisationNode {
  id: string;
  nodeCode: string;
  name: string;
  organisationType: string;
  category: ServiceCategoryId;
  districts: string[];
  branches: string[];
  operatingHours: string;
  registrationNumber: string;
  qualificationSummary: string;
  verified: boolean;
  complianceCleared: boolean;
  suspended: boolean;
  activeCaseCount: number;
  maxCapacity: number;
  avgResponseHours: number;
  completionRatePct: number;
  satisfactionScore: number;
  priceCompetitivenessScore: number;
  serviceCatalogue: Array<{ name: string; indicativeFeeLkr: number }>;
  /** Strictly tenant/admin private — never returned in public directory */
  privateCommercialTerms: {
    negotiatedRateNote: string;
    agreementSignedDate: string;
    contactEmail: string;
    contactPhone: string;
  };
  isLegalNode: boolean;
  createdAt: string;
}

export interface CaseQuotation {
  id: string;
  quoteCode: string;
  nodeId: string;
  providerName: string;
  serviceCategory: ServiceCategoryId;
  scopeSummary: string;
  providerFeeLkr: number;
  affariCoordinationFeeLkr: number; // Always 0 for independent legal services
  governmentAndStatutoryLkr: number;
  totalLkr: number;
  validityDate: string;
  milestones: Array<{ label: string; percent: number }>;
  status: "DRAFT" | "SENT" | "ACCEPTED" | "REVISION_REQUESTED" | "DECLINED";
  termsAcceptedAt?: string;
  createdAt: string;
}

export interface CaseMessage {
  id: string;
  senderName: string;
  senderRole: "customer" | "coordinator" | "partner" | "admin";
  body: string;
  createdAt: string;
}

export interface AffariServiceCase {
  id: string;
  caseCode: string;
  intentionId: string;
  title: string;
  objectiveSummary: string;
  propertyType: string;
  district: string;
  budgetLkr: number;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  assignedCoordinator: string;
  requiredServices: ServiceCategoryId[];
  assignedNodeIds: string[];
  stage: CaseLifecycleStage;
  roadmapSteps: Array<{ id: string; title: string; done: boolean; owner: string }>;
  quotations: CaseQuotation[];
  messages: CaseMessage[];
  qaVerified: boolean;
  qaNotes: string;
  customerAccepted: boolean;
  customerCsatScore?: number | null;
  targetCompletionDate: string;
  createdAt: string;
  updatedAt: string;
}

export interface PropertyPassportRecord {
  id: string;
  recordType: "DOCUMENT" | "VALUATION" | "INSPECTION" | "RENOVATION" | "MAINTENANCE" | "WARRANTY" | "RENTAL";
  title: string;
  date: string;
  expiryDate?: string;
  provider?: string;
  amountLkr?: number;
  verifiedSource: "Owner Uploaded" | "Independent Professional";
  notes: string;
}

export interface DigitalPropertyPassport {
  id: string;
  passportCode: string;
  propertyTitle: string;
  propertyType: PropertyType;
  district: string;
  ownerEmail: string;
  ownerName: string;
  landExtentSummary: string;
  builtAreaSqFt: number;
  utilityAccountsSummary: string;
  insuranceSummary: string;
  records: PropertyPassportRecord[];
  updatedAt: string;
}

export interface WorkflowTemplate {
  id: string;
  name: string;
  intentionId: string;
  version: number;
  active: boolean;
  steps: Array<{
    id: string;
    title: string;
    mode: "SEQUENTIAL" | "PARALLEL";
    category: ServiceCategoryId;
    mandatoryApproval: boolean;
    qaCheckpoint: boolean;
    slaDays: number;
  }>;
  updatedAt: string;
}

export interface FounderExecutionTask {
  id: string;
  title: string;
  stream: "Acquisition" | "Partner Network" | "Operations" | "Compliance" | "Product" | "Finance";
  status: "BACKLOG" | "IN_PROGRESS" | "REVIEW" | "DONE";
  priority: "HIGH" | "MEDIUM" | "LOW";
  owner: string;
  dueDate: string;
  linkedBusinessOutcome: string;
  evidenceNote?: string;
}

export interface OpportunityRecord {
  id: string;
  title: string;
  category:
    | "Unfulfilled Demand"
    | "Vacant Building"
    | "Rental Shortage"
    | "Overseas Owner"
    | "Renovation Gap"
    | "Commercial Fit-Out";
  district: string;
  demandScore: number;
  feasibilityScore: number;
  marginScore: number;
  customerValueScore: number;
  complexityPenalty: number;
  riskPenalty: number;
  compositeScore: number;
  status: "IDENTIFIED" | "VALIDATING" | "ACTIVE_INITIATIVE" | "PARKED";
  notes: string;
}

export interface ResearchEntry {
  id: string;
  title: string;
  domain: string;
  horizon: "2026-2030" | "2031-2040" | "2041-2050" | "2051-2060" | "2061-2076";
  source: string;
  publishedDate: string;
  evidenceQuality: "HIGH" | "MEDIUM" | "EXPLORATORY";
  hypothesis: string;
  findingSummary: string;
  recommendedAction: string;
}

export interface MarketingCampaignRecord {
  id: string;
  name: string;
  channel: "Organic Tools" | "Search" | "Partner Referral" | "Social" | "Direct Outreach";
  spendLkr: number;
  leadsGenerated: number;
  qualifiedLeads: number;
  payingCustomers: number;
  attributedRevenueLkr: number;
  status: "ACTIVE" | "PAUSED" | "COMPLETED";
}

export interface AffariComplaintRecord {
  id: string;
  ticketCode: string;
  complainantName: string;
  complainantEmail: string;
  caseCode?: string;
  category: string;
  description: string;
  status: "OPEN" | "INVESTIGATING" | "RESOLVED";
  createdAt: string;
}

export interface AffariEcosystemState {
  properties: AffariPropertyListing[];
  requirements: ReversePropertyRequirement[];
  nodes: AffariOrganisationNode[];
  cases: AffariServiceCase[];
  passports: DigitalPropertyPassport[];
  serviceCatalog: ServiceCategoryDef[];
  workflows: WorkflowTemplate[];
  first20: First20CustomerRecord[];
  founderTasks: FounderExecutionTask[];
  opportunities: OpportunityRecord[];
  researchEntries: ResearchEntry[];
  campaigns: MarketingCampaignRecord[];
  complaints: AffariComplaintRecord[];
  [key: string]: unknown;
}

const CMS_KEY = "affari_bridge_ecosystem_v1";

function createInitialSeedState(): AffariEcosystemState {
  return {
    properties: [
      {
        id: "prop-001",
        propertyCode: "AB-CMB-1042",
        title: "Architectural 4-Bedroom Courtyard Residence in Colombo 05",
        intent: "BUY",
        propertyType: "Residential House",
        district: "Colombo",
        city: "Nawala / Colombo 05",
        addressSummary: "Private 20ft residential lane off Nawala Road",
        coordinates: { lat: 6.8935, lng: 79.8861 },
        priceLkr: 98_500_000,
        priceUnit: "TOTAL",
        priceHistory: [
          { date: "2026-08-10", priceLkr: 102_000_000, note: "Initial owner ask" },
          { date: "2026-10-18", priceLkr: 98_500_000, note: "Adjusted following valuation review" },
        ],
        areaSqFt: 3450,
        landPerches: 12.5,
        bedrooms: 4,
        bathrooms: 4,
        parkingSpaces: 2,
        condition: "Move-in Ready",
        availabilityStatus: "AVAILABLE",
        ownerProvided: {
          description:
            "Double-height living pavilion with slim-line thermally broken aluminium sliding doors, landscaped courtyard, rooftop solar readiness, and separate maid quarters.",
          utilities: ["3-Phase CEB Power", "NWSDB Pipe Water", "SLT Fibre", "Solar Net-Metering Ready"],
          accessibilityNotes: "Ground-floor guest suite with step-free garden access",
          neighbourhoodHighlights: ["6 min to Nawala Open University", "8 min to Lanka Hospital", "Quiet cul-de-sac"],
          listedByName: "D. Wijesekera",
          listedByRole: "Owner",
          authorizationConfirmed: true,
        },
        independentlyVerified: {
          ownershipStatus: "TITLE_CHECKED_BY_INDEPENDENT_ATTORNEY",
          documentReadiness: "READY",
          inspectionStatus: "ENGINEER_INSPECTED",
          environmentalRiskSummary: "Low flood-risk elevation; municipal drainage cleared in 2026 audit.",
          verifiedAt: "2026-10-22",
        },
        images: ["/assets/reference/reference_villa_main.jpg", "/assets/about/terrace.jpg"],
        expiryDate: "2027-03-31",
        flaggedCount: 0,
        moderationStatus: "APPROVED",
        enquiriesCount: 7,
        createdAt: "2026-10-12T08:30:00Z",
      },
      {
        id: "prop-002",
        propertyCode: "AB-CMB-1089",
        title: "Grade-A Glazed Commercial Office Floor — Colombo 03",
        intent: "COMMERCIAL",
        propertyType: "Office",
        district: "Colombo",
        city: "Kollupitiya / Colombo 03",
        addressSummary: "Galle Road commercial corridor, 6th floor panoramic bay",
        coordinates: { lat: 6.9114, lng: 79.8507 },
        priceLkr: 1_150_000,
        priceUnit: "PER_MONTH",
        priceHistory: [{ date: "2026-10-01", priceLkr: 1_150_000, note: "Standard 3-year commercial lease rate" }],
        areaSqFt: 2800,
        bathrooms: 3,
        parkingSpaces: 4,
        condition: "Excellent",
        availabilityStatus: "AVAILABLE",
        ownerProvided: {
          description:
            "Open-plan commercial floor with acoustic double-glazed partitions, central VRF air conditioning, 100% backup generator, and dual elevator lobby.",
          utilities: ["3-Phase Commercial Tariff", "100% Generator Backup", "Dual Fibre Risers", "24/7 Access Control"],
          accessibilityNotes: "Wheelchair ramp and wide passenger lift",
          neighbourhoodHighlights: ["2 min to Galle Road bus & rail links", "Banking & dining precinct"],
          listedByName: "Metro Commercial Partners",
          listedByRole: "Authorised Agent",
          authorizationConfirmed: true,
        },
        independentlyVerified: {
          ownershipStatus: "TITLE_CHECKED_BY_INDEPENDENT_ATTORNEY",
          documentReadiness: "READY",
          inspectionStatus: "ENGINEER_INSPECTED",
          environmentalRiskSummary: "COC & Fire Safety Clearance verified for commercial occupancy.",
          verifiedAt: "2026-11-02",
        },
        images: ["/assets/products/partition.jpg", "/assets/products/shopfront.jpg"],
        expiryDate: "2027-04-30",
        flaggedCount: 0,
        moderationStatus: "APPROVED",
        enquiriesCount: 5,
        createdAt: "2026-10-20T09:15:00Z",
      },
      {
        id: "prop-003",
        propertyCode: "AB-GMP-2014",
        title: "20-Perch Elevated Residential Land Plot — Pelawatte / Battaramulla",
        intent: "BUY",
        propertyType: "Residential Land",
        district: "Colombo",
        city: "Pelawatte",
        addressSummary: "Gated residential enclave 700m from Parliament Road",
        coordinates: { lat: 6.8902, lng: 79.9324 },
        priceLkr: 3_400_000,
        priceUnit: "PER_PERCH",
        priceHistory: [{ date: "2026-09-25", priceLkr: 3_400_000, note: "Listed per perch (20 perches total)" }],
        landPerches: 20,
        condition: "Brand New",
        availabilityStatus: "AVAILABLE",
        ownerProvided: {
          description:
            "Square, high-ground residential plot with boundary parapet wall, 24ft carpeted access road, ideal for custom contemporary villa build.",
          utilities: ["Pipe Water on Road", "3-Phase Power Available", "Fibre Coverage"],
          accessibilityNotes: "Flat access road suitable for construction logistics",
          neighbourhoodHighlights: ["5 min to Overseas School of Colombo", "Jogging tracks & supermarkets nearby"],
          listedByName: "K. Jayawardena",
          listedByRole: "Owner",
          authorizationConfirmed: true,
        },
        independentlyVerified: {
          ownershipStatus: "IN_REVIEW",
          documentReadiness: "PARTIAL",
          inspectionStatus: "NOT_INSPECTED",
          environmentalRiskSummary: "Survey plan cross-check scheduled via licensed surveyor node.",
        },
        images: ["/assets/about/pavilion.jpg", "/assets/about/facade.jpg"],
        expiryDate: "2027-02-28",
        flaggedCount: 0,
        moderationStatus: "APPROVED",
        enquiriesCount: 4,
        createdAt: "2026-11-01T10:00:00Z",
      },
      {
        id: "prop-004",
        propertyCode: "AB-CMB-1102",
        title: "Fully Furnished 2-Bedroom Sky Condominium — Rajagiriya",
        intent: "RENT",
        propertyType: "Condominium",
        district: "Colombo",
        city: "Rajagiriya",
        addressSummary: "14th Floor overlooking Diyawanna wetland sanctuary",
        coordinates: { lat: 6.9091, lng: 79.8955 },
        priceLkr: 245_000,
        priceUnit: "PER_MONTH",
        priceHistory: [{ date: "2026-10-28", priceLkr: 245_000, note: "Includes management corporation fee" }],
        areaSqFt: 1240,
        bedrooms: 2,
        bathrooms: 2,
        parkingSpaces: 1,
        condition: "Brand New",
        availabilityStatus: "AVAILABLE",
        ownerProvided: {
          description:
            "High-floor modern apartment with acoustic balcony glazing, fitted European pantry, rooftop pool, gym, and 24-hour concierge security.",
          utilities: ["Central Gas", "Backup Power", "High-Speed Fibre", "Dedicated EV Bay Option"],
          accessibilityNotes: "Full elevator & basement parking access",
          neighbourhoodHighlights: ["10 min to Colombo 07", "Direct wetland breeze & walking track"],
          listedByName: "Overseas Owner Portfolio",
          listedByRole: "Authorised Agent",
          authorizationConfirmed: true,
        },
        independentlyVerified: {
          ownershipStatus: "TITLE_CHECKED_BY_INDEPENDENT_ATTORNEY",
          documentReadiness: "READY",
          inspectionStatus: "ENGINEER_INSPECTED",
          environmentalRiskSummary: "Condominium Management Corporation clearance verified.",
          verifiedAt: "2026-11-04",
        },
        images: ["/assets/products/hero-showroom.jpg", "/assets/products/wardrobe-pantry.jpg"],
        expiryDate: "2027-03-15",
        flaggedCount: 0,
        moderationStatus: "APPROVED",
        enquiriesCount: 9,
        createdAt: "2026-11-05T11:30:00Z",
      },
      {
        id: "prop-005",
        propertyCode: "AB-KDY-3019",
        title: "Boutique Hillside Investment Villa & 8-Key Guesthouse — Kandy",
        intent: "INVEST",
        propertyType: "Guesthouse",
        district: "Kandy",
        city: "Hanthana Foothills",
        addressSummary: "12 minutes from Kandy Lake with mountain panorama",
        coordinates: { lat: 7.2741, lng: 80.6305 },
        priceLkr: 125_000_000,
        priceUnit: "TOTAL",
        priceHistory: [{ date: "2026-10-15", priceLkr: 125_000_000, note: "Turnkey hospitality asset" }],
        areaSqFt: 5200,
        landPerches: 38,
        bedrooms: 8,
        bathrooms: 9,
        parkingSpaces: 6,
        condition: "Renovation Opportunity",
        availabilityStatus: "AVAILABLE",
        ownerProvided: {
          description:
            "Established boutique villa ideal for eco-luxury repositioning. Strong upgrade upside via modern aluminium glazing, infinity deck louvers, and solar hot water.",
          utilities: ["3-Phase Power", "Natural Spring + Municipal Water", "SLTDA Registration Eligible"],
          accessibilityNotes: "Carpeted uphill access suitable for tourist vans",
          neighbourhoodHighlights: ["Panoramic Knuckles & Hanthana vistas", "High year-round occupancy belt"],
          listedByName: "Central Highlands Advisory",
          listedByRole: "Authorised Agent",
          authorizationConfirmed: true,
        },
        independentlyVerified: {
          ownershipStatus: "TITLE_CHECKED_BY_INDEPENDENT_ATTORNEY",
          documentReadiness: "READY",
          inspectionStatus: "NOT_INSPECTED",
          environmentalRiskSummary: "NBRO slope stability clearance recommended prior to structural extensions.",
        },
        images: ["/assets/products/roof-skylight.jpg", "/assets/products/louvers.jpg"],
        expiryDate: "2027-05-01",
        flaggedCount: 0,
        moderationStatus: "APPROVED",
        enquiriesCount: 6,
        createdAt: "2026-11-08T14:20:00Z",
      },
      {
        id: "prop-006",
        propertyCode: "AB-GMP-2090",
        title: "14,000 Sq.Ft Logistics Warehouse with 40ft Container Bay — Kelaniya",
        intent: "COMMERCIAL",
        propertyType: "Warehouse",
        district: "Gampaha",
        city: "Kelaniya / Biyagama Corridor",
        addressSummary: "1.4km from Colombo-Katunayake Expressway interchange",
        coordinates: { lat: 6.9553, lng: 79.922 },
        priceLkr: 2_380_000,
        priceUnit: "PER_MONTH",
        priceHistory: [{ date: "2026-11-01", priceLkr: 2_380_000, note: "LKR 170/sqft commercial rate" }],
        areaSqFt: 14000,
        landPerches: 65,
        bathrooms: 4,
        parkingSpaces: 8,
        condition: "Excellent",
        availabilityStatus: "AVAILABLE",
        ownerProvided: {
          description:
            "High-eave insulated steel warehouse with 30ft ridge clearance, heavy-duty epoxy floor, office mezzanine, and dual loading docks.",
          utilities: ["160kVA Transformer", "Fire Hydrant Ring", "24/7 Perimeter Security"],
          accessibilityNotes: "Full 40ft container turning apron",
          neighbourhoodHighlights: ["Direct Port of Colombo & Airport expressway link"],
          listedByName: "Lanka Industrial Nodes",
          listedByRole: "Authorised Agent",
          authorizationConfirmed: true,
        },
        independentlyVerified: {
          ownershipStatus: "TITLE_CHECKED_BY_INDEPENDENT_ATTORNEY",
          documentReadiness: "READY",
          inspectionStatus: "ENGINEER_INSPECTED",
          environmentalRiskSummary: "CEA industrial zone compatibility confirmed; elevated plinth.",
          verifiedAt: "2026-11-10",
        },
        images: ["/assets/products/shopfront.jpg", "/assets/products/door.jpg"],
        expiryDate: "2027-06-01",
        flaggedCount: 0,
        moderationStatus: "APPROVED",
        enquiriesCount: 3,
        createdAt: "2026-11-10T16:00:00Z",
      },
    ],
    requirements: [
      {
        id: "req-101",
        requirementCode: "REQ-2026-041",
        objective: "BUY",
        propertyTypes: ["Residential House", "Residential Land"],
        preferredLocation: "Colombo 05 / Nawala",
        alternativeLocations: ["Nugegoda", "Ethul Kotte"],
        budgetMinLkr: 65_000_000,
        budgetMaxLkr: 95_000_000,
        timeframe: "Within 90 days",
        minBedrooms: 4,
        minAreaSqFt: 2800,
        financingNeeded: true,
        requiredServices: ["property_transactions", "legal_services", "professional_property"],
        notes: "Seeking quiet residential lane with clear 30-year title, minimum 2 covered parking slots, and natural courtyard light.",
        customerName: "Private Family Buyer",
        customerEmail: "buyer.private1@example.lk",
        customerPhone: "+94771112233",
        identityDisclosed: false,
        status: "OPEN",
        expiresAt: "2027-02-15",
        responses: [
          {
            id: "resp-1",
            responderName: "Nawala Direct Owner",
            responderRole: "Owner",
            propertySummary: "Off-market 11-perch 4BR modern home off Koswatta Road with clear deed",
            offeredPriceLkr: 88_000_000,
            location: "Nawala",
            offMarket: true,
            createdAt: "2026-11-14T09:00:00Z",
          },
        ],
        createdAt: "2026-11-11T08:00:00Z",
      },
      {
        id: "req-102",
        requirementCode: "REQ-2026-044",
        objective: "COMMERCIAL",
        propertyTypes: ["Office", "Shared Workspace"],
        preferredLocation: "Colombo 03 / Colombo 02",
        alternativeLocations: ["Colombo 04", "Bambalapitiya"],
        budgetMinLkr: 700_000,
        budgetMaxLkr: 1_200_000,
        timeframe: "Immediate (30 days)",
        minAreaSqFt: 2400,
        financingNeeded: false,
        requiredServices: ["commercial_industrial", "construction_renovation", "legal_services"],
        notes: "Software engineering team of 35 needing acoustic glass meeting rooms, backup generator, and 4 parking bays.",
        customerName: "Confidential Tech Tenant",
        customerEmail: "ops.tenant@example.lk",
        customerPhone: "+94772223344",
        identityDisclosed: false,
        status: "OPEN",
        expiresAt: "2027-01-30",
        responses: [],
        createdAt: "2026-11-15T11:20:00Z",
      },
      {
        id: "req-103",
        requirementCode: "REQ-2026-049",
        objective: "INVEST",
        propertyTypes: ["Student Accommodation", "Boarding House", "Apartment"],
        preferredLocation: "Malabe / SLIIT Corridor",
        alternativeLocations: ["Homagama", "Moratuwa"],
        budgetMinLkr: 35_000_000,
        budgetMaxLkr: 55_000_000,
        timeframe: "3–6 months",
        financingNeeded: false,
        requiredServices: ["property_transactions", "property_management", "construction_renovation"],
        notes: "Overseas Sri Lankan investor targeting 8%+ net rental yield with turnkey property management.",
        customerName: "Diaspora Investor",
        customerEmail: "diaspora.inv@example.lk",
        customerPhone: "+447700900123",
        identityDisclosed: false,
        status: "OPEN",
        expiresAt: "2027-03-20",
        responses: [],
        createdAt: "2026-11-18T14:40:00Z",
      },
    ],
    nodes: [
      {
        id: "node-legal-01",
        nodeCode: "NODE-LEG-001",
        name: "Senanayake & Associates Conveyancing Chambers",
        organisationType: "Independent Legal Practice",
        category: "legal_services",
        districts: ["Colombo", "Gampaha", "Kalutara", "Kandy"],
        branches: ["Colombo 07 (Hulftsdorp / Cinnamon Gardens)"],
        operatingHours: "Mon–Fri · 8:30 AM – 5:00 PM",
        registrationNumber: "BASL-NOTARY-2014-882",
        qualificationSummary: "Senior Attorneys-at-Law & Notaries Public (30-year title searches, deeds, commercial leases)",
        verified: true,
        complianceCleared: true,
        suspended: false,
        activeCaseCount: 4,
        maxCapacity: 12,
        avgResponseHours: 4,
        completionRatePct: 99,
        satisfactionScore: 4.9,
        priceCompetitivenessScore: 86,
        serviceCatalogue: [
          { name: "30-Year Title & Pedigree Report", indicativeFeeLkr: 45000 },
          { name: "Sale Agreement & Deed Execution", indicativeFeeLkr: 55000 },
        ],
        privateCommercialTerms: {
          negotiatedRateNote: "Zero referral commission (strictly compliant with Sri Lankan Bar rules). Direct client fee settlement.",
          agreementSignedDate: "2026-09-12",
          contactEmail: "chambers@senanayakelegal.example.lk",
          contactPhone: "+94112690112",
        },
        isLegalNode: true,
        createdAt: "2026-09-12T08:00:00Z",
      },
      {
        id: "node-val-01",
        nodeCode: "NODE-PRO-002",
        name: "Ceylon Chartered Valuers & Land Surveyors",
        organisationType: "Valuation & Surveying Firm",
        category: "professional_property",
        districts: ["Island-wide"],
        branches: ["Colombo 05", "Kandy", "Galle"],
        operatingHours: "Mon–Sat · 8:30 AM – 5:30 PM",
        registrationNumber: "IVSL-CHARTERED-419",
        qualificationSummary: "IVSL Chartered Valuers & Licensed Surveyors accepted by major Sri Lankan banks",
        verified: true,
        complianceCleared: true,
        suspended: false,
        activeCaseCount: 5,
        maxCapacity: 15,
        avgResponseHours: 3,
        completionRatePct: 97,
        satisfactionScore: 4.85,
        priceCompetitivenessScore: 88,
        serviceCatalogue: [
          { name: "Bank-Accepted Property Valuation", indicativeFeeLkr: 35000 },
          { name: "Boundary Re-Survey & Plan", indicativeFeeLkr: 42000 },
        ],
        privateCommercialTerms: {
          negotiatedRateNote: "Preferred turnaround SLA 72h for Affari Bridge coordinated cases.",
          agreementSignedDate: "2026-09-18",
          contactEmail: "desk@ceylonvaluers.example.lk",
          contactPhone: "+94112584421",
        },
        isLegalNode: false,
        createdAt: "2026-09-18T09:00:00Z",
      },
      {
        id: "node-fab-01",
        nodeCode: "NODE-CON-003",
        name: "Innovista Architectural Aluminium & Renovation Division",
        organisationType: "Specialist Fabrication & Renovation Contractor",
        category: "construction_renovation",
        districts: ["Island-wide"],
        branches: ["Colombo 05 (Nawala Showroom)", "Kaduwela Fabrication Yard"],
        operatingHours: "Mon–Sat · 8:30 AM – 6:00 PM",
        registrationNumber: "CIDA-SP-2021-510",
        qualificationSummary: "Architectural aluminium doors, slim-line windows, curtain walls, partitions, skylights & turnkey renovations",
        verified: true,
        complianceCleared: true,
        suspended: false,
        activeCaseCount: 6,
        maxCapacity: 18,
        avgResponseHours: 2,
        completionRatePct: 98,
        satisfactionScore: 4.92,
        priceCompetitivenessScore: 90,
        serviceCatalogue: [
          { name: "Architectural Aluminium & Glazing Package", indicativeFeeLkr: 185000 },
          { name: "Commercial Acoustic Partition Fit-Out", indicativeFeeLkr: 320000 },
        ],
        privateCommercialTerms: {
          negotiatedRateNote: "Integrated fabrication partner node with milestone QA verification.",
          agreementSignedDate: "2026-09-01",
          contactEmail: "projects@affaribridge.lk",
          contactPhone: "+94760818098",
        },
        isLegalNode: false,
        createdAt: "2026-09-01T08:00:00Z",
      },
      {
        id: "node-pm-01",
        nodeCode: "NODE-PM-004",
        name: "Harbourline Property Care & Overseas Asset Desk",
        organisationType: "Property Management Company",
        category: "property_management",
        districts: ["Colombo", "Gampaha", "Galle"],
        branches: ["Colombo 03", "Galle Fort"],
        operatingHours: "Mon–Sat · 9:00 AM – 6:00 PM",
        registrationNumber: "PV-00294182",
        qualificationSummary: "Turnkey apartment & villa management, quarterly photo inspections & tenant coordination for diaspora owners",
        verified: true,
        complianceCleared: true,
        suspended: false,
        activeCaseCount: 3,
        maxCapacity: 10,
        avgResponseHours: 5,
        completionRatePct: 96,
        satisfactionScore: 4.8,
        priceCompetitivenessScore: 84,
        serviceCatalogue: [
          { name: "Overseas Owner Monthly Care", indicativeFeeLkr: 22000 },
          { name: "Quarterly Condition Audit", indicativeFeeLkr: 15000 },
        ],
        privateCommercialTerms: {
          negotiatedRateNote: "Standard partner coordination fee schedule.",
          agreementSignedDate: "2026-10-04",
          contactEmail: "care@harbourlinepm.example.lk",
          contactPhone: "+94112349901",
        },
        isLegalNode: false,
        createdAt: "2026-10-04T10:00:00Z",
      },
      {
        id: "node-rel-01",
        nodeCode: "NODE-REL-005",
        name: "SwiftMove Lanka Relocations",
        organisationType: "Moving & Facility Services",
        category: "relocation_services",
        districts: ["Colombo", "Gampaha", "Kandy", "Galle"],
        branches: ["Peliyagoda Hub"],
        operatingHours: "Daily · 7:30 AM – 7:00 PM",
        registrationNumber: "PV-00310944",
        qualificationSummary: "Insured household & office relocation, packing, deep cleaning & utility handover",
        verified: true,
        complianceCleared: true,
        suspended: false,
        activeCaseCount: 2,
        maxCapacity: 9,
        avgResponseHours: 4,
        completionRatePct: 95,
        satisfactionScore: 4.75,
        priceCompetitivenessScore: 87,
        serviceCatalogue: [
          { name: "3-Bedroom Home Pack & Move", indicativeFeeLkr: 55000 },
          { name: "Post-Renovation Deep Clean", indicativeFeeLkr: 18000 },
        ],
        privateCommercialTerms: {
          negotiatedRateNote: "Direct customer payment upon signed inventory delivery.",
          agreementSignedDate: "2026-10-12",
          contactEmail: "ops@swiftmovelanka.example.lk",
          contactPhone: "+94775551290",
        },
        isLegalNode: false,
        createdAt: "2026-10-12T10:00:00Z",
      },
    ],
    cases: [
      {
        id: "case-501",
        caseCode: "AB-CASE-2026-001",
        intentionId: "buy",
        title: "Colombo 05 Family Home Acquisition + Pre-Purchase Audit & Glazing Upgrade",
        objectiveSummary: "Purchase 4BR house in Nawala with independent title check, valuation, and courtyard aluminium door upgrade.",
        propertyType: "Residential House",
        district: "Colombo",
        budgetLkr: 98_500_000,
        customerName: "Kasun Perera",
        customerEmail: "kasun.perera@example.lk",
        customerPhone: "+94774123456",
        assignedCoordinator: "Amaya Silva (Senior Coordinator)",
        requiredServices: ["property_transactions", "legal_services", "professional_property", "construction_renovation"],
        assignedNodeIds: ["node-legal-01", "node-val-01", "node-fab-01"],
        stage: "QUOTATION",
        roadmapSteps: [
          { id: "st-1", title: "Requirement & Affordability Profile Approved", done: true, owner: "Affari Coordinator" },
          { id: "st-2", title: "Shortlist Viewing Completed (AB-CMB-1042)", done: true, owner: "Customer + Agent" },
          { id: "st-3", title: "Independent Valuation & Title Check Quotes Issued", done: true, owner: "Partner Nodes" },
          { id: "st-4", title: "Customer Digital Quotation Approval", done: false, owner: "Customer" },
          { id: "st-5", title: "Quality Verification & Customer Sign-Off", done: false, owner: "QA Officer + Customer" },
        ],
        quotations: [
          {
            id: "qt-101",
            quoteCode: "QT-2026-301",
            nodeId: "node-legal-01",
            providerName: "Senanayake & Associates Conveyancing Chambers",
            serviceCategory: "legal_services",
            scopeSummary: "Independent 30-year title pedigree search, Land Registry extracts & Sale Agreement drafting",
            providerFeeLkr: 52_000,
            affariCoordinationFeeLkr: 0,
            governmentAndStatutoryLkr: 8_500,
            totalLkr: 60_500,
            validityDate: "2026-12-15",
            milestones: [
              { label: "Registry Search Initiation", percent: 40 },
              { label: "Final Certified Title Report Delivery", percent: 60 },
            ],
            status: "SENT",
            createdAt: "2026-11-16T09:30:00Z",
          },
          {
            id: "qt-102",
            quoteCode: "QT-2026-302",
            nodeId: "node-val-01",
            providerName: "Ceylon Chartered Valuers & Land Surveyors",
            serviceCategory: "professional_property",
            scopeSummary: "Chartered Market Valuation + Boundary Verification Survey",
            providerFeeLkr: 68_000,
            affariCoordinationFeeLkr: 7_500,
            governmentAndStatutoryLkr: 2_500,
            totalLkr: 78_000,
            validityDate: "2026-12-15",
            milestones: [
              { label: "Site Inspection & Measurements", percent: 50 },
              { label: "Signed Bank-Ready Report", percent: 50 },
            ],
            status: "SENT",
            createdAt: "2026-11-16T11:00:00Z",
          },
        ],
        messages: [
          {
            id: "msg-1",
            senderName: "Amaya Silva",
            senderRole: "coordinator",
            body: "Your independent title check and valuation proposals are ready for review. Note that legal services carry zero Affari Bridge commission and are settled directly with the Attorney-at-Law.",
            createdAt: "2026-11-16T11:15:00Z",
          },
        ],
        qaVerified: false,
        qaNotes: "",
        customerAccepted: false,
        customerCsatScore: null,
        targetCompletionDate: "2026-12-28",
        createdAt: "2026-11-10T08:00:00Z",
        updatedAt: "2026-11-16T11:15:00Z",
      },
    ],
    passports: [
      {
        id: "pass-001",
        passportCode: "AB-PASS-00412",
        propertyTitle: "Courtyard Residence — No. 18, Temple Lane, Nawala",
        propertyType: "Residential House",
        district: "Colombo",
        ownerEmail: "kasun.perera@example.lk",
        ownerName: "Kasun Perera",
        landExtentSummary: "12.5 Perches (Survey Plan #4419/2021)",
        builtAreaSqFt: 3450,
        utilityAccountsSummary: "CEB 3-Phase Net-Plus · NWSDB Domestic · SLT Fibre 300Mbps",
        insuranceSummary: "Comprehensive Home & Fire Policy — Renewal Due 2027-04-15",
        records: [
          {
            id: "rec-1",
            recordType: "DOCUMENT",
            title: "Certified Copy of Survey Plan #4419 & Street Line Certificate",
            date: "2026-10-18",
            expiryDate: "2027-10-18",
            provider: "Licensed Surveyor Node",
            verifiedSource: "Independent Professional",
            notes: "Boundary pegs verified; municipal street line clear.",
          },
          {
            id: "rec-2",
            recordType: "VALUATION",
            title: "Chartered Market Valuation — LKR 98.5M",
            date: "2026-10-20",
            provider: "Ceylon Chartered Valuers",
            amountLkr: 98_500_000,
            verifiedSource: "Independent Professional",
            notes: "Forced sale value LKR 83.7M; replacement cost basis logged.",
          },
          {
            id: "rec-3",
            recordType: "WARRANTY",
            title: "Innovista Slim-Line Thermal Aluminium Sliding Doors (10-Yr Profile Warranty)",
            date: "2026-06-12",
            expiryDate: "2036-06-12",
            provider: "Innovista Fabrication Division",
            amountLkr: 1_450_000,
            verifiedSource: "Independent Professional",
            notes: "Powder-coated architectural matte bronze finish with tempered acoustic glass.",
          },
          {
            id: "rec-4",
            recordType: "MAINTENANCE",
            title: "Rooftop Waterproofing & Gutter Preventive Service",
            date: "2026-11-02",
            expiryDate: "2027-05-02",
            provider: "Harbourline Property Care",
            amountLkr: 64_000,
            verifiedSource: "Owner Uploaded",
            notes: "Pre-monsoon seal inspection passed with photographic log.",
          },
        ],
        updatedAt: "2026-11-12T10:00:00Z",
      },
    ],
    serviceCatalog: DEFAULT_SERVICE_CATALOG,
    workflows: [
      {
        id: "wf-buy-older-home",
        name: "Older Home Acquisition + Structural Audit + Renovation Bundle",
        intentionId: "buy",
        version: 2,
        active: true,
        steps: [
          { id: "w1", title: "Requirement Profiling & Affordability Check", mode: "SEQUENTIAL", category: "property_transactions", mandatoryApproval: false, qaCheckpoint: false, slaDays: 2 },
          { id: "w2", title: "Verified Property Shortlist & Viewings", mode: "SEQUENTIAL", category: "property_transactions", mandatoryApproval: true, qaCheckpoint: false, slaDays: 7 },
          { id: "w3", title: "Independent Attorney 30-Year Title Check", mode: "PARALLEL", category: "legal_services", mandatoryApproval: true, qaCheckpoint: true, slaDays: 10 },
          { id: "w4", title: "Chartered Valuation & Structural Inspection", mode: "PARALLEL", category: "professional_property", mandatoryApproval: true, qaCheckpoint: true, slaDays: 5 },
          { id: "w5", title: "Renovation & Aluminium Glazing Upgrade", mode: "SEQUENTIAL", category: "construction_renovation", mandatoryApproval: true, qaCheckpoint: true, slaDays: 21 },
          { id: "w6", title: "Relocation & Digital Property Passport Handover", mode: "SEQUENTIAL", category: "relocation_services", mandatoryApproval: true, qaCheckpoint: true, slaDays: 3 },
        ],
        updatedAt: "2026-11-01T08:00:00Z",
      },
      {
        id: "wf-commercial-fitout",
        name: "Commercial Space Sourcing + Acoustic Fit-Out",
        intentionId: "commercial",
        version: 1,
        active: true,
        steps: [
          { id: "c1", title: "Utility Capacity & Zoning Assessment", mode: "SEQUENTIAL", category: "commercial_industrial", mandatoryApproval: false, qaCheckpoint: false, slaDays: 3 },
          { id: "c2", title: "Commercial Lease Legal Review", mode: "SEQUENTIAL", category: "legal_services", mandatoryApproval: true, qaCheckpoint: true, slaDays: 4 },
          { id: "c3", title: "Shopfront & Acoustic Glass Partition Installation", mode: "SEQUENTIAL", category: "construction_renovation", mandatoryApproval: true, qaCheckpoint: true, slaDays: 14 },
        ],
        updatedAt: "2026-11-05T08:00:00Z",
      },
    ],
    first20: [
      {
        id: "f20-1",
        customerCode: "AB-F20-01",
        customerName: "R. Wickramasinghe",
        acquisitionSource: "Mortgage Affordability Tool",
        enquiryDate: "2026-09-14",
        objective: "Buy 3BR residence + Title & Valuation coordination",
        qualificationStatus: "CLOSED_WON",
        assignedCoordinator: "Amaya Silva",
        estimatedValueLkr: 420_000,
        revenueLkr: 420_000,
        directCostsLkr: 95_000,
        assignedNodes: ["Senanayake Legal (Direct)", "Ceylon Valuers"],
        stage: "AFTER_SALES_SUPPORT",
        targetCompletionDate: "2026-10-25",
        actualCompletionDate: "2026-10-22",
        csatScore: 4.9,
        hasUnresolvedComplaint: false,
        referralPotential: "HIGH",
        afterSalesFollowUpDone: true,
      },
      {
        id: "f20-2",
        customerCode: "AB-F20-02",
        customerName: "N. De Mel (UK Diaspora)",
        acquisitionSource: "Overseas Property Care Guide",
        enquiryDate: "2026-09-22",
        objective: "Turnkey apartment rental & quarterly management",
        qualificationStatus: "CLOSED_WON",
        assignedCoordinator: "Amaya Silva",
        estimatedValueLkr: 264_000,
        revenueLkr: 264_000,
        directCostsLkr: 62_000,
        assignedNodes: ["Harbourline Property Care"],
        stage: "CASE_CLOSURE",
        targetCompletionDate: "2026-10-28",
        actualCompletionDate: "2026-10-27",
        csatScore: 4.8,
        hasUnresolvedComplaint: false,
        referralPotential: "HIGH",
        afterSalesFollowUpDone: true,
      },
      {
        id: "f20-3",
        customerCode: "AB-F20-03",
        customerName: "LankaTech Solutions (Pvt) Ltd",
        acquisitionSource: "Reverse Marketplace Commercial Brief",
        enquiryDate: "2026-10-04",
        objective: "Colombo 03 office lease + acoustic glass partitions",
        qualificationStatus: "CLOSED_WON",
        assignedCoordinator: "Tharindu Perera",
        estimatedValueLkr: 680_000,
        revenueLkr: 680_000,
        directCostsLkr: 195_000,
        assignedNodes: ["Innovista Fabrication Division"],
        stage: "CASE_CLOSURE",
        targetCompletionDate: "2026-11-12",
        actualCompletionDate: "2026-11-11",
        csatScore: 5.0,
        hasUnresolvedComplaint: false,
        referralPotential: "HIGH",
        afterSalesFollowUpDone: true,
      },
      {
        id: "f20-4",
        customerCode: "AB-F20-04",
        customerName: "M. Fazil",
        acquisitionSource: "Renovation Cost Estimator",
        enquiryDate: "2026-10-19",
        objective: "Home facade renovation & sliding door replacement",
        qualificationStatus: "CLOSED_WON",
        assignedCoordinator: "Tharindu Perera",
        estimatedValueLkr: 310_000,
        revenueLkr: 310_000,
        directCostsLkr: 88_000,
        assignedNodes: ["Innovista Fabrication Division"],
        stage: "CASE_CLOSURE",
        targetCompletionDate: "2026-11-18",
        actualCompletionDate: "2026-11-17",
        csatScore: null, // Honest tracking: customer hasn't submitted survey yet
        hasUnresolvedComplaint: false,
        referralPotential: "MEDIUM",
        afterSalesFollowUpDone: false,
      },
      {
        id: "f20-5",
        customerCode: "AB-F20-05",
        customerName: "Kasun Perera",
        acquisitionSource: "Homepage Intention Engine",
        enquiryDate: "2026-11-10",
        objective: "Colombo 05 house purchase + pre-purchase audit",
        qualificationStatus: "ACTIVE",
        assignedCoordinator: "Amaya Silva",
        estimatedValueLkr: 495_000,
        revenueLkr: 0,
        directCostsLkr: 24_000,
        assignedNodes: ["Senanayake Legal (Direct)", "Ceylon Valuers", "Innovista Fabrication"],
        stage: "QUOTATION",
        targetCompletionDate: "2026-12-28",
        csatScore: null,
        hasUnresolvedComplaint: false,
        referralPotential: "HIGH",
        afterSalesFollowUpDone: false,
      },
    ],
    founderTasks: [
      {
        id: "ft-1",
        title: "Onboard 2 additional IVSL Chartered Valuers in Kandy & Galle",
        stream: "Partner Network",
        status: "IN_PROGRESS",
        priority: "HIGH",
        owner: "Founder",
        dueDate: "2026-12-05",
        linkedBusinessOutcome: "Cut regional valuation SLA from 6 days to 72 hours",
      },
      {
        id: "ft-2",
        title: "Complete Sri Lankan PDPA consent wording audit for Reverse Demand",
        stream: "Compliance",
        status: "REVIEW",
        priority: "HIGH",
        owner: "Compliance Officer",
        dueDate: "2026-12-02",
        linkedBusinessOutcome: "Zero regulatory friction before public campaign scale-up",
      },
      {
        id: "ft-3",
        title: "Close first 10 diaspora Property Passport annual subscriptions",
        stream: "Acquisition",
        status: "IN_PROGRESS",
        priority: "HIGH",
        owner: "Sales & Ops",
        dueDate: "2026-12-20",
        linkedBusinessOutcome: "Recurring predictable LKR 220k/month baseline revenue",
      },
      {
        id: "ft-4",
        title: "Publish Colombo 05 vs Pelawatte Q4 2026 Price-Per-Perch Benchmark",
        stream: "Acquisition",
        status: "BACKLOG",
        priority: "MEDIUM",
        owner: "Marketing",
        dueDate: "2026-12-12",
        linkedBusinessOutcome: "Drive 150+ organic calculator completions",
      },
    ],
    opportunities: [
      {
        id: "opp-1",
        title: "Diaspora Turnkey Apartment Care & Annual Inspection Bundle",
        category: "Overseas Owner",
        district: "Colombo",
        demandScore: 9,
        feasibilityScore: 9,
        marginScore: 8,
        customerValueScore: 9,
        complexityPenalty: 3,
        riskPenalty: 2,
        compositeScore: 9.65,
        status: "ACTIVE_INITIATIVE",
        notes: "Strong recurring demand from UK/Australia/Middle East Sri Lankan apartment owners seeking verified photo audits.",
      },
      {
        id: "opp-2",
        title: "Malabe & Moratuwa Purpose-Built Student Accommodation Supply Gap",
        category: "Rental Shortage",
        district: "Colombo",
        demandScore: 9,
        feasibilityScore: 7,
        marginScore: 8,
        customerValueScore: 8,
        complexityPenalty: 5,
        riskPenalty: 4,
        compositeScore: 8.48,
        status: "VALIDATING",
        notes: "High reverse-marketplace demand from investors + parents seeking safe, modern student studios.",
      },
      {
        id: "opp-3",
        title: "Pre-Purchase Thermal Glazing & Waterproofing Renovation Audits for Older Homes",
        category: "Renovation Gap",
        district: "Colombo",
        demandScore: 8,
        feasibilityScore: 9,
        marginScore: 9,
        customerValueScore: 9,
        complexityPenalty: 3,
        riskPenalty: 2,
        compositeScore: 9.55,
        status: "ACTIVE_INITIATIVE",
        notes: "Direct synergy with Innovista aluminium & structural glazing fabrication division.",
      },
    ],
    researchEntries: [
      {
        id: "res-1",
        title: "Sri Lanka Condominium & Suburban Transit-Oriented Demand Scenario",
        domain: "Urban Development & Housing",
        horizon: "2026-2030",
        source: "CBSL & UDA Western Region Structure Review",
        publishedDate: "2026-09-01",
        evidenceQuality: "HIGH",
        hypothesis: "Suburban nodes within 20 minutes of expressway interchanges will outpace core CBD land appreciation.",
        findingSummary: "Buyer inquiries in Pelawatte, Thalawathugoda, and Kadawatha grew faster than Colombo 03/07 due to affordability.",
        recommendedAction: "Expand Reverse Marketplace land & pre-purchase audit nodes across Kaduwela and Gampaha corridors.",
      },
      {
        id: "res-2",
        title: "Climate-Resilient Envelope & Energy-Efficient Glazing Retrofits",
        domain: "Climate Resilience & Sustainable Construction",
        horizon: "2031-2040",
        source: "GBCSL Green Building Scenarios",
        publishedDate: "2026-10-12",
        evidenceQuality: "MEDIUM",
        hypothesis: "Rising urban heat islands will make double-glazed thermal aluminium envelopes a baseline mortgage valuation factor.",
        findingSummary: "Commercial tenants increasingly audit HVAC cooling load before signing 5-year office leases.",
        recommendedAction: "Embed thermal-efficiency estimates inside the Renovation Cost Estimator and Digital Property Passport.",
      },
      {
        id: "res-3",
        title: "BIM Digital Twins & Autonomous Lifecycle Maintenance Networks",
        domain: "Smart Buildings & Digital Twins",
        horizon: "2041-2050",
        source: "Global PropTech Foresight Scenario Series",
        publishedDate: "2026-10-25",
        evidenceQuality: "EXPLORATORY",
        hypothesis: "Permanent Digital Property Passports with structured maintenance ledgers will become standard for institutional resale.",
        findingSummary: "Treated as a long-term scenario; building structured document/warranty schemas today preserves future interoperability.",
        recommendedAction: "Keep Property Passport records structured with standardized asset codes and verifiable timestamps.",
      },
    ],
    campaigns: [
      {
        id: "cmp-1",
        name: "Free Mortgage & Affordability Calculator Funnel",
        channel: "Organic Tools",
        spendLkr: 45_000,
        leadsGenerated: 62,
        qualifiedLeads: 19,
        payingCustomers: 2,
        attributedRevenueLkr: 730_000,
        status: "ACTIVE",
      },
      {
        id: "cmp-2",
        name: "Reverse Demand Commercial Office Matching",
        channel: "Direct Outreach",
        spendLkr: 35_000,
        leadsGenerated: 24,
        qualifiedLeads: 11,
        payingCustomers: 1,
        attributedRevenueLkr: 680_000,
        status: "ACTIVE",
      },
      {
        id: "cmp-3",
        name: "Diaspora Property Care & Passport Campaign",
        channel: "Search",
        spendLkr: 60_000,
        leadsGenerated: 31,
        qualifiedLeads: 12,
        payingCustomers: 1,
        attributedRevenueLkr: 264_000,
        status: "ACTIVE",
      },
    ],
    complaints: [],
  };
}

let cachedState: AffariEcosystemState | null = null;

export async function getAffariState(): Promise<AffariEcosystemState> {
  const seed = createInitialSeedState();
  const stored = await getCmsDoc<Partial<AffariEcosystemState>>(CMS_KEY, seed);
  const merged: AffariEcosystemState = {
    properties: Array.isArray(stored.properties) && stored.properties.length > 0 ? stored.properties : seed.properties,
    requirements: Array.isArray(stored.requirements) ? stored.requirements : seed.requirements,
    nodes: Array.isArray(stored.nodes) && stored.nodes.length > 0 ? stored.nodes : seed.nodes,
    cases: Array.isArray(stored.cases) ? stored.cases : seed.cases,
    passports: Array.isArray(stored.passports) ? stored.passports : seed.passports,
    serviceCatalog:
      Array.isArray(stored.serviceCatalog) && stored.serviceCatalog.length > 0
        ? stored.serviceCatalog
        : seed.serviceCatalog,
    workflows: Array.isArray(stored.workflows) && stored.workflows.length > 0 ? stored.workflows : seed.workflows,
    first20: Array.isArray(stored.first20) ? stored.first20 : seed.first20,
    founderTasks: Array.isArray(stored.founderTasks) ? stored.founderTasks : seed.founderTasks,
    opportunities: Array.isArray(stored.opportunities) ? stored.opportunities : seed.opportunities,
    researchEntries: Array.isArray(stored.researchEntries) ? stored.researchEntries : seed.researchEntries,
    campaigns: Array.isArray(stored.campaigns) ? stored.campaigns : seed.campaigns,
    complaints: Array.isArray(stored.complaints) ? stored.complaints : seed.complaints,
  };
  cachedState = merged;
  return merged;
}

export async function saveAffariState(next: AffariEcosystemState): Promise<AffariEcosystemState> {
  cachedState = next;
  await setCmsDoc(CMS_KEY, next);
  return next;
}

export function getCachedAffariState(): AffariEcosystemState | null {
  return cachedState;
}

export async function appendDigitalPropertyPassportRecord(params: {
  propertyId: string;
  propertyTitle?: string;
  ownerName?: string;
  ownerEmail?: string;
  record: PropertyPassportRecord;
}): Promise<{ passportId: string; passportCode: string; record: PropertyPassportRecord }> {
  const state = await getAffariState();
  const targetKey = String(params.propertyId || "").trim().toLowerCase();
  const targetTitle = String(params.propertyTitle || "").trim().toLowerCase();

  let passport = state.passports.find(
    (p) =>
      p.id.toLowerCase() === targetKey ||
      p.passportCode.toLowerCase() === targetKey ||
      (targetTitle && p.propertyTitle.toLowerCase() === targetTitle)
  );

  if (!passport) {
    const matchedListing = state.properties.find(
      (pr) =>
        pr.id.toLowerCase() === targetKey ||
        pr.title.toLowerCase() === targetTitle
    );
    const createdId = params.propertyId || `pass-${Date.now().toString(36)}`;
    passport = {
      id: createdId,
      passportCode: `AB-PASS-${String(state.passports.length + 413).padStart(5, "0")}`,
      propertyTitle:
        matchedListing?.title ||
        params.propertyTitle ||
        `Property ${params.propertyId}`,
      propertyType: matchedListing?.propertyType || "Residential House",
      district: matchedListing?.district || "Colombo",
      ownerEmail: params.ownerEmail || matchedListing?.contactEmail || "owner@affari.lk",
      ownerName: params.ownerName || matchedListing?.contactName || "Property Owner",
      landExtentSummary: matchedListing
        ? `${matchedListing.landPerches || 0} Perches`
        : "Verified Property Extent",
      builtAreaSqFt: matchedListing?.sizeSqFt || 2400,
      utilityAccountsSummary: "CEB / NWSDB / Fibre Connected",
      insuranceSummary: "Active Property Protection",
      records: [],
      updatedAt: new Date().toISOString(),
    };
    state.passports.push(passport);
  }

  passport.records.unshift(params.record);
  passport.updatedAt = new Date().toISOString();
  await saveAffariState(state);
  return {
    passportId: passport.id,
    passportCode: passport.passportCode,
    record: params.record,
  };
}

