export type MobileDockKey = "home" | "products" | "quote" | "contact" | "profile";

export type DesktopNavKey =
  | "home"
  | "marketplace"
  | "reverse"
  | "services"
  | "tools"
  | "workspace"
  | "about"
  | "products"
  | "blogs"
  | "news"
  | "resources"
  | "projects"
  | "contact";

export interface ProductQuickCategory {
  label: string;
  description: string;
  to: string;
}

export const ECOSYSTEM_QUICK_LINKS: ProductQuickCategory[] = [
  {
    label: "All 9 Real Estate Services",
    description: "Legal, valuation, finance, construction & care",
    to: "/services",
  },
  {
    label: "Property Viewings & Calendars",
    description: "Book physical/virtual viewings, legal consultations & inspections",
    to: "/appointments",
  },
  {
    label: "Offers, Transactions & Handovers",
    description: "Offer versioning, confidential negotiations & deal closing",
    to: "/transactions",
  },
  {
    label: "Legal Services & Case Portal",
    description: "Sri Lankan lawyers, notaries, deed checks & legal opinions",
    to: "/legal",
  },
  {
    label: "Valuation, Market Intel & Investment",
    description: "Certified appraisals, deed vs asking trends, NPV & IRR",
    to: "/valuations",
  },
  {
    label: "Financing & Bank Partner Desk",
    description: "Loan comparison, versioned stamp duty & consented referrals",
    to: "/financing",
  },
  {
    label: "Rental & Tenancy Lifecycle",
    description: "Applications, monthly invoices, receipts & deposit custody",
    to: "/rentals",
  },
  {
    label: "Professional Partner Marketplace",
    description: "13 verified trades, multi-quote comparisons & transparent fees",
    to: "/partner-marketplace",
  },
  {
    label: "Maintenance, Renovations & Care",
    description: "Issue SLAs, renovation budgets, assets, warranties & Passport sync",
    to: "/maintenance",
  },
  {
    label: "Signature Sri Lankan Locations",
    description: "Colombo 05, Colombo 07 Haven, Galle Coast, Kandy & Pelawatte",
    to: "/locations/colombo-05",
  },
  {
    label: "Affari Partner Node Network",
    description: "Verified lawyers, valuers, builders & agents",
    to: "/partners",
  },
  {
    label: "Architectural Glazing & Fabrication",
    description: "Doors, windows, facades, partitions & skylights",
    to: "/products",
  },
  {
    label: "Completed Projects Portfolio",
    description: "Commercial & residential deliveries across Sri Lanka",
    to: "/projects",
  },
  {
    label: "Insights, Resources & Guides",
    description: "Property research, CAD specs & compliance policies",
    to: "/blogs",
  },
  {
    label: "About Affari Bridge & Compliance",
    description: "Leadership, PDPA privacy, QA & complaint desk",
    to: "/policies",
  },
];

export const PRODUCT_QUICK_CATEGORIES: ProductQuickCategory[] = [
  {
    label: "All Architectural Systems",
    description: "Complete aluminium & glazing catalog",
    to: "/products",
  },
  {
    label: "Sliding & Casement Doors",
    description: "Heavy-duty thermal & patio doors",
    to: "/products/category/doors",
  },
  {
    label: "Architectural Windows",
    description: "Acoustic & storm-rated frames",
    to: "/products/category/windows",
  },
  {
    label: "Partitions & Facades",
    description: "Office glazing, shopfronts & louvers",
    to: "/products/category/partitions",
  },
  {
    label: "Skylights & Roofs",
    description: "Daylighting & structural canopies",
    to: "/products/category/skylights",
  },
];

/**
 * Resolves which bottom dock tab is active on mobile viewports.
 */
export function resolveMobileDockActiveKey(pathname: string): MobileDockKey | null {
  const clean = (pathname || "/").toLowerCase();
  if (clean === "/") return "home";
  if (
    clean.startsWith("/marketplace") ||
    clean.startsWith("/locations") ||
    clean.startsWith("/reverse-marketplace") ||
    clean.startsWith("/services") ||
    clean.startsWith("/partners") ||
    clean.startsWith("/products") ||
    clean.startsWith("/product") ||
    clean.startsWith("/designviwe")
  ) {
    return "products";
  }
  if (
    clean.startsWith("/request-quote") ||
    clean.startsWith("/ordercart") ||
    clean.startsWith("/tools")
  ) {
    return "quote";
  }
  if (clean.startsWith("/contact") || clean.startsWith("/policies")) {
    return "contact";
  }
  if (clean.startsWith("/profile") || clean.startsWith("/workspace")) {
    return "profile";
  }
  return null;
}

/**
 * Resolves which top menu bar link is active on tablet/desktop viewports.
 */
export function resolveDesktopNavActiveKey(pathname: string): DesktopNavKey | null {
  const clean = (pathname || "/").toLowerCase();
  if (clean === "/") return "home";
  if (clean.startsWith("/marketplace") || clean.startsWith("/locations")) return "marketplace";
  if (clean.startsWith("/reverse-marketplace")) return "reverse";
  if (
    clean.startsWith("/services") ||
    clean.startsWith("/partners") ||
    clean.startsWith("/policies") ||
    clean.startsWith("/appointments") ||
    clean.startsWith("/viewings") ||
    clean.startsWith("/calendars") ||
    clean.startsWith("/valuations") ||
    clean.startsWith("/market-intelligence") ||
    clean.startsWith("/investment") ||
    clean.startsWith("/financing") ||
    clean.startsWith("/loans") ||
    clean.startsWith("/rentals") ||
    clean.startsWith("/tenancies") ||
    clean.startsWith("/partner-marketplace") ||
    clean.startsWith("/professional-services") ||
    clean.startsWith("/partner-portal") ||
    clean.startsWith("/maintenance") ||
    clean.startsWith("/renovations") ||
    clean.startsWith("/warranties") ||
    clean.startsWith("/after-sales")
  ) {
    return "services";
  }
  if (clean.startsWith("/tools") || clean.startsWith("/calculators")) return "tools";
  if (clean.startsWith("/workspace")) return "workspace";
  if (clean.startsWith("/about") || clean.startsWith("/milestones")) return "about";
  if (
    clean.startsWith("/products") ||
    clean.startsWith("/product") ||
    clean.startsWith("/designviwe")
  ) {
    return "products";
  }
  if (clean.startsWith("/blogs")) return "blogs";
  if (clean.startsWith("/news")) return "news";
  if (clean.startsWith("/resources")) return "resources";
  if (clean.startsWith("/projects")) return "projects";
  if (clean.startsWith("/contact")) return "contact";
  return null;
}
