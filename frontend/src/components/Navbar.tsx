import { NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  useState,
  useRef,
  useEffect,
  type TouchEvent as ReactTouchEvent,
} from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import {
  FiArrowUpRight,
  FiBookOpen,
  FiBox,
  FiCalendar,
  FiChevronDown,
  FiChevronRight,
  FiCompass,
  FiDollarSign,
  FiFileText,
  FiHome,
  FiInfo,
  FiKey,
  FiLayers,
  FiLogOut,
  FiMail,
  FiMessageCircle,
  FiPlus,
  FiSearch,
  FiSend,
  FiSettings,
  FiShield,
  FiSliders,
  FiTool,
  FiTrendingUp,
  FiUser,
  FiUsers,
  FiX,
} from "react-icons/fi";
import { AiFillHome } from "react-icons/ai";
import { App as AntdApp, Dropdown, Avatar } from "antd";
import type { MenuProps } from "antd";
import {
  UserOutlined,
  LogoutOutlined,
  DashboardOutlined,
  ShoppingOutlined,
  SettingOutlined,
  FileTextOutlined,
  CalendarOutlined,
  CompassOutlined,
  LockOutlined,
  SafetyCertificateOutlined,
} from "@ant-design/icons";
import AffariLogo from "./AffariLogo";
import styles from "../cssModules/Navbar.module.css";
import { useAuth } from "../Context/AuthContext";
import { detectHorizontalSwipe } from "../utils/touchGestureHelpers";
import {
  ECOSYSTEM_QUICK_LINKS,
  resolveDesktopNavActiveKey,
  resolveMobileDockActiveKey,
  type DesktopNavKey,
  type MobileDockKey,
} from "../utils/mobileNavHelpers";
import { AFFARI_LOGO_URL } from "../../../shared/affariDomain";

interface DesktopNavItem {
  key: DesktopNavKey;
  to: string;
  label: string;
  hasDropdown?: boolean;
}

// Strict 3-Zone Top Bar Contract: Logo Left | 5 Concise Single-Line Links | Account + 1 CTA Right
const DESKTOP_NAV_ITEMS: DesktopNavItem[] = [
  { key: "marketplace", to: "/marketplace", label: "Properties" },
  { key: "reverse", to: "/reverse-marketplace", label: "Reverse Demand" },
  { key: "services", to: "/services", label: "Services", hasDropdown: true },
  { key: "tools", to: "/tools", label: "Tools" },
  { key: "workspace", to: "/workspace", label: "Workspace" },
];

interface DrawerMenuItem {
  to: string;
  label: string;
  subtitle: string;
  Icon: typeof FiHome;
  exact?: boolean;
}

const DRAWER_EXPLORE_ITEMS: DrawerMenuItem[] = [
  {
    to: "/",
    label: "Home & Intention Wizard",
    subtitle: "Start with your real estate goal in EN / SI / TA",
    Icon: FiHome,
    exact: true,
  },
  {
    to: "/marketplace",
    label: "Property Marketplace",
    subtitle: "Buy, rent, commercial & land across Sri Lanka",
    Icon: FiCompass,
  },
  {
    to: "/reverse-marketplace",
    label: "Reverse Property Demand",
    subtitle: "Post anonymous requirements; owners respond directly",
    Icon: FiUsers,
  },
  {
    to: "/services",
    label: "9-Category Services",
    subtitle: "Legal, valuation, finance, construction & care",
    Icon: FiLayers,
  },
  {
    to: "/tools",
    label: "Calculators & Tools",
    subtitle: "Mortgage, yield, rent-vs-buy & document checker",
    Icon: FiSliders,
  },
  {
    to: "/appointments",
    label: "Viewings & Appointments",
    subtitle: "Physical/virtual property viewings, consultations & inspections",
    Icon: FiCalendar,
  },
  {
    to: "/transactions",
    label: "Offers & Transactions",
    subtitle: "Offer versioning, negotiations, reservations & handovers",
    Icon: FiFileText,
  },
  {
    to: "/legal",
    label: "Legal Services & Counsel",
    subtitle: "Verified Sri Lankan lawyers, notaries & deed opinions",
    Icon: FiShield,
  },
  {
    to: "/valuations",
    label: "Valuations, Intel & IRR",
    subtitle: "Market indices, certified appraisals & investment analysis",
    Icon: FiTrendingUp,
  },
  {
    to: "/financing",
    label: "Financing & Bank Partners",
    subtitle: "Loan comparisons, stamp duty & consented referrals",
    Icon: FiDollarSign,
  },
  {
    to: "/rentals",
    label: "Rentals & Tenancies",
    subtitle: "Consent screening, invoices, receipts & deposit custody",
    Icon: FiKey,
  },
  {
    to: "/partner-marketplace",
    label: "Partner Marketplace",
    subtitle: "13 verified trades, multi-quote comparisons & service orders",
    Icon: FiUsers,
  },
  {
    to: "/maintenance",
    label: "Maintenance & Renovations",
    subtitle: "Emergency/SLA repairs, schedules, assets, warranties & Passport sync",
    Icon: FiTool,
  },
  {
    to: "/workspace",
    label: "Cases & Property Passport",
    subtitle: "14-stage case tracking & permanent property records",
    Icon: FiFileText,
  },
];

const DRAWER_COMPANY_ITEMS: DrawerMenuItem[] = [
  {
    to: "/partners",
    label: "Affari Node Network",
    subtitle: "Verified lawyers, valuers, builders & partner onboarding",
    Icon: FiShield,
  },
  {
    to: "/products",
    label: "Architectural Glazing & Fabrication",
    subtitle: "Doors, windows, facades, partitions & skylights",
    Icon: FiBox,
  },
  {
    to: "/projects",
    label: "Completed Projects",
    subtitle: "Commercial & residential deliveries",
    Icon: FiLayers,
  },
  {
    to: "/blogs",
    label: "Insights & Blogs",
    subtitle: "Sri Lankan real estate & architectural guides",
    Icon: FiBookOpen,
  },
  {
    to: "/about",
    label: "About Affari Bridge",
    subtitle: "Governance, engineering division & leadership",
    Icon: FiInfo,
  },
  {
    to: "/policies",
    label: "Compliance, PDPA & Complaints",
    subtitle: "Privacy, legal independence & quality guarantees",
    Icon: FiShield,
  },
  {
    to: "/contact",
    label: "Contact Desks",
    subtitle: "Reach our advisors or schedule a site visit",
    Icon: FiMail,
  },
];

export default function Navbar() {
  const [isOpen, setIsOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [hoveredDesktopKey, setHoveredDesktopKey] = useState<DesktopNavKey | null>(null);
  const [servicesMenuOpen, setServicesMenuOpen] = useState(false);

  const menuRef = useRef<HTMLDivElement>(null);
  const servicesCloseTimerRef = useRef<number | null>(null);
  const drawerTouchRef = useRef<{ x: number; y: number; t: number } | null>(null);

  const navigate = useNavigate();
  const location = useLocation();
  const { message } = AntdApp.useApp();
  const { user, isLoggedIn, logout } = useAuth();

  const activeDesktopKey = resolveDesktopNavActiveKey(location.pathname);
  const activeMobileDockKey = resolveMobileDockActiveKey(location.pathname);

  const profileMenuItems: MenuProps["items"] = [
    {
      key: "workspace",
      icon: <CompassOutlined />,
      label: "Service Cases & Passport",
      onClick: () => navigate("/workspace"),
    },
    {
      key: "profile",
      icon: <UserOutlined />,
      label: "Customer Portal",
      onClick: () => navigate("/profile"),
    },
    {
      key: "orders",
      icon: <ShoppingOutlined />,
      label: "My Orders",
      onClick: () => navigate("/profile?tab=orders"),
    },
    {
      key: "rfqs",
      icon: <FileTextOutlined />,
      label: "Request for Quotations",
      onClick: () => navigate("/profile?tab=rfqs"),
    },
    {
      key: "appointments",
      icon: <CalendarOutlined />,
      label: "Property Viewings & Calendar",
      onClick: () => navigate("/appointments"),
    },
    {
      key: "site-visits",
      icon: <CalendarOutlined />,
      label: "Site Visit Schedules",
      onClick: () => navigate("/profile?tab=site-visits"),
    },
    {
      key: "settings",
      icon: <SettingOutlined />,
      label: "Edit Profile Details",
      onClick: () => navigate("/profile?tab=settings"),
    },
    {
      key: "iam-profile",
      icon: <UserOutlined />,
      label: "IAM Identity & Roles",
      onClick: () => navigate("/iam/profile"),
    },
    {
      key: "iam-security",
      icon: <LockOutlined />,
      label: "2FA Security & Sessions",
      onClick: () => navigate("/iam/security"),
    },
    {
      key: "iam-documents",
      icon: <FileTextOutlined />,
      label: "Identity Documents & KYC",
      onClick: () => navigate("/iam/documents"),
    },
    ...(user?.role === "admin"
      ? [
          {
            key: "admin-appointments",
            icon: <CalendarOutlined />,
            label: "Scheduling & Inspections Admin",
            onClick: () => navigate("/admin/appointments"),
          },
          {
            key: "admin-iam",
            icon: <SafetyCertificateOutlined />,
            label: "IAM Center (RBAC & Approvals)",
            onClick: () => navigate("/admin/iam"),
          },
          {
            key: "affari-founder",
            icon: <CompassOutlined />,
            label: "Affari HQ Founder Console",
            onClick: () => navigate("/AffariFounder"),
          },
          {
            key: "admin-home",
            icon: <DashboardOutlined />,
            label: "Admin Management Portal",
            onClick: () => navigate("/admin-home"),
          },
        ]
      : []),
    {
      type: "divider" as const,
    },
    {
      key: "logout",
      icon: <LogoutOutlined />,
      danger: true,
      label: "Sign Out",
      onClick: () => {
        logout();
        message.success("Signed out successfully.");
        navigate("/");
      },
    },
  ];

  // Track scroll for frosted glass menu bar elevation
  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Close menus on route transitions
  useEffect(() => {
    setIsOpen(false);
    setServicesMenuOpen(false);
    setHoveredDesktopKey(null);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!isOpen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const handleDrawerTouchStart = (e: ReactTouchEvent<HTMLDivElement>) => {
    const touch = e.changedTouches[0];
    if (!touch) return;
    drawerTouchRef.current = { x: touch.clientX, y: touch.clientY, t: Date.now() };
  };

  const handleDrawerTouchEnd = (e: ReactTouchEvent<HTMLDivElement>) => {
    const start = drawerTouchRef.current;
    drawerTouchRef.current = null;
    const touch = e.changedTouches[0];
    if (!start || !touch) return;
    const dir = detectHorizontalSwipe(
      start.x,
      start.y,
      touch.clientX,
      touch.clientY,
      Date.now() - start.t
    );
    if (dir === "right") {
      setIsOpen(false);
    }
  };

  const handleLinkClick = () => {
    setIsOpen(false);
    setServicesMenuOpen(false);
  };

  const handleQuoteClick = () => {
    setIsOpen(false);
    setServicesMenuOpen(false);
    navigate("/request-quote");
  };

  const openServicesDropdown = () => {
    if (servicesCloseTimerRef.current) {
      window.clearTimeout(servicesCloseTimerRef.current);
      servicesCloseTimerRef.current = null;
    }
    setServicesMenuOpen(true);
  };

  const scheduleCloseServicesDropdown = () => {
    if (servicesCloseTimerRef.current) {
      window.clearTimeout(servicesCloseTimerRef.current);
    }
    servicesCloseTimerRef.current = window.setTimeout(() => {
      setServicesMenuOpen(false);
    }, 150);
  };

  const mobileDockTabs: Array<{
    key: MobileDockKey;
    label: string;
    to: string;
  }> = [
    { key: "home", label: "Home", to: "/" },
    { key: "products", label: "Explore", to: "/marketplace" },
    {
      key: "quote",
      label: "Tools",
      to: "/tools",
    },
    { key: "contact", label: "Contact", to: "/contact" },
    {
      key: "profile",
      label: isLoggedIn ? "Cases" : "Sign In",
      to: isLoggedIn ? "/workspace" : "/profile-login",
    },
  ];

  const renderDockIcon = (key: MobileDockKey, active: boolean) => {
    switch (key) {
      case "home":
        return active ? (
          <AiFillHome className="text-[19px] text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.2)]" />
        ) : (
          <FiHome className="text-[18px] text-white/90 stroke-[2]" />
        );
      case "products":
        return (
          <FiSearch
            className={`text-[18px] text-white ${active ? "stroke-[2.6]" : "stroke-[2] opacity-90"}`}
          />
        );
      case "quote":
        return (
          <FiPlus
            className={`text-[21px] text-white ${active ? "stroke-[2.8]" : "stroke-[2.2] opacity-95"}`}
          />
        );
      case "contact":
        return (
          <FiMessageCircle
            className={`text-[18px] text-white ${active ? "stroke-[2.5]" : "stroke-[2] opacity-90"}`}
          />
        );
      case "profile":
        return isLoggedIn &&
          user?.logo &&
          !user.logo.toLowerCase().includes(".svg") &&
          !user.logo.includes("/assets/logos/") ? (
          <img
            src={user.logo}
            alt={user.name || "Profile"}
            className={`w-[20px] h-[20px] rounded-full object-cover border ${
              active ? "border-white ring-2 ring-white/40" : "border-white/75"
            }`}
          />
        ) : (
          <FiUser
            className={`text-[18px] text-white ${active ? "stroke-[2.6]" : "stroke-[2] opacity-90"}`}
          />
        );
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <header
        className={`${styles.navbarOuter} ${
          isScrolled ? styles.navbarOuterScrolled : ""
        }`}
      >
        <nav className={styles.navbar} aria-label="Primary navigation">
          {/* Zone 1: Brand Identity (Affari Bridge Realtors Logo) */}
          <NavLink
            to="/"
            className={styles.logoContainer}
            aria-label="Affari Bridge Realtors Home"
          >
            <AffariLogo size="md" priority />
          </NavLink>

          {/* Zone 2: Floating Frosted-Glass Pill Rail with Makarovsky Dot Separators */}
          <div
            className={styles.links}
            onMouseLeave={() => setHoveredDesktopKey(null)}
          >
            {DESKTOP_NAV_ITEMS.map((item, idx) => {
              const isActive =
                activeDesktopKey === item.key ||
                (item.key === "services" &&
                  (activeDesktopKey === "products" ||
                    activeDesktopKey === "projects" ||
                    activeDesktopKey === "blogs" ||
                    activeDesktopKey === "about"));
              const isHovered = hoveredDesktopKey === item.key;

              if (item.hasDropdown) {
                return (
                  <div
                    key={item.key}
                    className="relative flex items-center"
                    onMouseEnter={() => {
                      setHoveredDesktopKey(item.key);
                      openServicesDropdown();
                    }}
                    onMouseLeave={scheduleCloseServicesDropdown}
                  >
                    {idx > 0 && <span aria-hidden="true" className={styles.navDot} />}
                    <NavLink
                      to={item.to}
                      className={`relative px-4 py-2 rounded-full no-underline inline-flex items-center gap-1.5 transition-colors duration-150 ${
                        isActive
                          ? "!text-[#0F1E3D] font-semibold"
                          : isHovered || servicesMenuOpen
                            ? "!text-[#1D4ED8] font-medium"
                            : "!text-[#334155] hover:!text-[#0F1E3D]"
                      }`}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="desktop-nav-active-pill"
                          aria-hidden="true"
                          transition={{ type: "spring", stiffness: 460, damping: 34 }}
                          className="absolute inset-0 rounded-full bg-white shadow-[0_2px_10px_rgba(15,23,42,0.08)] border border-slate-200/70 -z-0"
                        />
                      )}
                      <span className="relative z-10">{item.label}</span>
                      <motion.span
                        animate={{ rotate: servicesMenuOpen ? 180 : 0 }}
                        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                        className="relative z-10 inline-flex items-center text-[13px]"
                      >
                        <FiChevronDown />
                      </motion.span>
                    </NavLink>

                    {/* Animated Affari Ecosystem & Fabrication Mega-Popover */}
                    <AnimatePresence>
                      {servicesMenuOpen && (
                        <motion.div
                          initial={{ opacity: 0, y: 10, scale: 0.97 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: 8, scale: 0.97 }}
                          transition={{ type: "spring", stiffness: 420, damping: 30 }}
                          onMouseEnter={openServicesDropdown}
                          onMouseLeave={scheduleCloseServicesDropdown}
                          role="menu"
                          aria-label="Affari Bridge services and divisions"
                          className="absolute top-full left-1/2 -translate-x-1/2 mt-3 w-[368px] rounded-[22px] bg-white/98 backdrop-blur-xl border border-slate-200/90 shadow-[0_24px_50px_-14px_rgba(15,30,61,0.22)] p-2.5 z-[1100]"
                        >
                          <div className="px-3 py-1.5 text-[11px] font-semibold text-slate-400 tracking-wide">
                            Affari Bridge Ecosystem &amp; Divisions
                          </div>
                          <div className="space-y-1">
                            {ECOSYSTEM_QUICK_LINKS.map((cat, cIdx) => {
                              const PopIcon =
                                cIdx === 0
                                  ? FiLayers
                                  : cIdx === 1
                                    ? FiShield
                                    : cIdx === 2
                                      ? FiBox
                                      : cIdx === 3
                                        ? FiCompass
                                        : cIdx === 4
                                          ? FiBookOpen
                                          : FiFileText;
                              return (
                                <motion.div
                                  key={cat.to}
                                  initial={{ opacity: 0, x: -6 }}
                                  animate={{ opacity: 1, x: 0 }}
                                  transition={{ delay: cIdx * 0.025, duration: 0.16 }}
                                >
                                  <NavLink
                                    to={cat.to}
                                    onClick={handleLinkClick}
                                    role="menuitem"
                                    className={({ isActive: catActive }) =>
                                      `group flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-2xl no-underline transition-colors ${
                                        catActive
                                          ? "bg-[#1D4ED8]/10 !text-[#1D4ED8]"
                                          : "hover:bg-slate-50 !text-slate-800"
                                      }`
                                    }
                                  >
                                    {({ isActive: catActive }) => (
                                      <>
                                        <span className="flex items-center gap-2.5 min-w-0">
                                          <span
                                            className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                                              catActive
                                                ? "bg-[#1D4ED8] text-white"
                                                : "bg-slate-100 text-[#0D9488] group-hover:bg-blue-50 group-hover:text-[#1D4ED8]"
                                            }`}
                                          >
                                            <PopIcon className="text-sm" />
                                          </span>
                                          <span className="min-w-0">
                                            <span
                                              className={`block text-[13px] font-semibold leading-tight truncate ${
                                                catActive ? "text-[#1D4ED8]" : "text-[#0F1E3D]"
                                              }`}
                                            >
                                              {cat.label}
                                            </span>
                                            <span className="block text-[11px] text-slate-500 truncate mt-0.5">
                                              {cat.description}
                                            </span>
                                          </span>
                                        </span>
                                        <FiChevronRight className="text-slate-400 text-sm shrink-0" />
                                      </>
                                    )}
                                  </NavLink>
                                </motion.div>
                              );
                            })}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              }

              return (
                <div key={item.key} className="flex items-center">
                  {idx > 0 && <span aria-hidden="true" className={styles.navDot} />}
                  <NavLink
                    to={item.to}
                    onMouseEnter={() => setHoveredDesktopKey(item.key)}
                    className={`relative px-4 py-2 rounded-full no-underline inline-flex items-center transition-colors duration-150 ${
                      isActive
                        ? "!text-[#0F1E3D] font-semibold"
                        : isHovered
                          ? "!text-[#1D4ED8] font-medium"
                          : "!text-[#334155] hover:!text-[#0F1E3D]"
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="desktop-nav-active-pill"
                        aria-hidden="true"
                        transition={{ type: "spring", stiffness: 460, damping: 34 }}
                        className="absolute inset-0 rounded-full bg-white shadow-[0_2px_10px_rgba(15,23,42,0.08)] border border-slate-200/70 -z-0"
                      />
                    )}
                    <span className="relative z-10">{item.label}</span>
                  </NavLink>
                </div>
              );
            })}
          </div>

          {/* Zone 3: Right Controls (Account Menu + Obsidian Pill Primary CTA) */}
          <div className="hidden min-[1121px]:flex items-center gap-2.5 shrink-0">
            {isLoggedIn && user ? (
              <Dropdown
                menu={{ items: profileMenuItems }}
                placement="bottomRight"
                arrow
                trigger={["click"]}
              >
                <button
                  type="button"
                  aria-label="Customer Profile Menu"
                  title={user.name}
                  data-testid="navbar-profile-icon"
                  className="w-10 h-10 rounded-full flex items-center justify-center cursor-pointer bg-[#0F1E3D] hover:bg-[#1D4ED8] text-white border border-[#0F1E3D] transition-all p-0 shrink-0 overflow-hidden shadow-xs"
                >
                  {user.logo &&
                  !user.logo.toLowerCase().includes(".svg") &&
                  !user.logo.includes("/assets/logos/") ? (
                    <Avatar
                      size={38}
                      src={user.logo}
                      icon={<UserOutlined />}
                      className="bg-[#0F1E3D] text-white shrink-0"
                    />
                  ) : (
                    <FiUser className="text-[18px]" />
                  )}
                </button>
              </Dropdown>
            ) : (
              <NavLink
                to="/profile-login"
                aria-label="Customer Sign In or Profile"
                title="Customer & Partner Sign In"
                data-testid="navbar-profile-icon"
                className={({ isActive }) =>
                  `inline-flex items-center gap-2 h-10 px-4 rounded-full text-[13px] font-semibold border transition-all no-underline shrink-0 ${
                    isActive
                      ? "bg-[#1D4ED8] text-white border-[#1D4ED8] shadow-sm"
                      : "bg-slate-50/90 text-[#0F1E3D] border-slate-200/90 hover:bg-white hover:border-[#1D4ED8]/50 hover:text-[#1D4ED8] hover:shadow-xs"
                  }`
                }
              >
                <FiUser className="text-[15px]" />
                <span>Login</span>
              </NavLink>
            )}

            <button
              type="button"
              className={styles.quoteBtn}
              onClick={handleQuoteClick}
            >
              <span>Request Quote</span>
              <span className={styles.quoteBtnIcon} aria-hidden="true">
                <FiArrowUpRight className="text-[15px]" />
              </span>
            </button>
          </div>

          {/* Mobile & Tablet Top-Right Controls (Profile + Animated Morphing Menu Trigger) */}
          <div className={styles.mobileControls}>
            <NavLink
              to={isLoggedIn && user ? "/profile" : "/profile-login"}
              aria-label={isLoggedIn ? "Customer Portal" : "Customer Sign In or Profile"}
              data-testid="mobile-navbar-profile-icon"
              className={`w-11 h-11 rounded-full border flex items-center justify-center no-underline overflow-hidden transition-all ${
                isLoggedIn && user
                  ? "bg-[#1D4ED8] border-[#1D4ED8] text-white shadow-xs"
                  : "bg-white border-slate-200 text-[#0F1E3D] hover:border-[#1D4ED8]"
              }`}
            >
              {isLoggedIn &&
              user &&
              user.logo &&
              !user.logo.toLowerCase().includes(".svg") &&
              !user.logo.includes("/assets/logos/") ? (
                <Avatar
                  size={36}
                  src={user.logo}
                  icon={<UserOutlined />}
                  className="bg-[#1D4ED8] text-white"
                />
              ) : (
                <FiUser className="text-[19px]" />
              )}
            </NavLink>

            <motion.button
              type="button"
              whileTap={{ scale: 0.92 }}
              aria-label={isOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={isOpen}
              data-testid="mobile-menu-toggle-btn"
              className={styles.showButton}
              onClick={() => setIsOpen((prev) => !prev)}
            >
              <span className="relative w-5 h-4 flex flex-col justify-between items-center">
                <motion.span
                  animate={isOpen ? { rotate: 45, y: 7 } : { rotate: 0, y: 0 }}
                  transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                  className="w-5 h-[2px] rounded-full bg-[#0F1E3D] block origin-center"
                />
                <motion.span
                  animate={isOpen ? { opacity: 0, scaleX: 0 } : { opacity: 1, scaleX: 1 }}
                  transition={{ duration: 0.15 }}
                  className="w-4 h-[2px] rounded-full bg-[#0D9488] block self-end"
                />
                <motion.span
                  animate={isOpen ? { rotate: -45, y: -7 } : { rotate: 0, y: 0 }}
                  transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                  className="w-5 h-[2px] rounded-full bg-[#0F1E3D] block origin-center"
                />
              </span>
            </motion.button>
          </div>
        </nav>
      </header>

      {/* Spring-Animated Slide-Out Menu Bar / Navigation Drawer */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="min-[1121px]:hidden fixed inset-0 z-[1300] bg-slate-950/45 backdrop-blur-sm flex justify-end"
          >
            <motion.aside
              ref={menuRef}
              role="dialog"
              aria-modal="true"
              aria-label="Site navigation"
              data-testid="enhanced-menu-drawer"
              onTouchStart={handleDrawerTouchStart}
              onTouchEnd={handleDrawerTouchEnd}
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", stiffness: 390, damping: 36 }}
              className="w-[min(88vw,360px)] h-full bg-white shadow-[-14px_0_40px_rgba(15,30,61,0.22)] flex flex-col overflow-hidden"
            >
              {/* Drawer Top Header */}
              <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-200/80 bg-white/95 backdrop-blur-md shrink-0">
                <AffariLogo size="sm" />
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.9 }}
                  aria-label="Close navigation menu"
                  onClick={() => setIsOpen(false)}
                  className="w-11 h-11 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center cursor-pointer shrink-0"
                >
                  <FiX className="text-xl" />
                </motion.button>
              </div>

              {/* Scrollable Drawer Body */}
              <div className="flex-1 overflow-y-auto overscroll-contain px-3.5 py-4 space-y-5">
                {/* User Portal / Sign-In Card */}
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.04, duration: 0.2 }}
                >
                  {isLoggedIn && user ? (
                    <div className="bg-slate-50/90 p-3.5 rounded-2xl border border-slate-200/80 space-y-2.5">
                      <div className="flex items-center gap-3">
                        <Avatar
                          size={42}
                          src={user.logo}
                          icon={<UserOutlined />}
                          className="bg-[#1D4ED8] shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="font-bold text-[#0F1E3D] text-sm truncate">
                            {user.name}
                          </div>
                          <div className="text-xs text-slate-500 truncate">
                            {user.company || user.email}
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-1.5 pt-2 border-t border-slate-200/80">
                        <NavLink
                          to="/workspace"
                          onClick={handleLinkClick}
                          className="min-h-[42px] px-2.5 py-2 rounded-xl bg-white border border-slate-200/70 text-xs font-semibold text-slate-700 hover:text-[#1D4ED8] flex items-center gap-2 no-underline"
                        >
                          <FiCompass className="text-[#1D4ED8] shrink-0" />
                          <span className="truncate">Cases</span>
                        </NavLink>
                        <NavLink
                          to="/profile"
                          onClick={handleLinkClick}
                          className="min-h-[42px] px-2.5 py-2 rounded-xl bg-white border border-slate-200/70 text-xs font-semibold text-slate-700 hover:text-[#1D4ED8] flex items-center gap-2 no-underline"
                        >
                          <FiUser className="text-[#0D9488] shrink-0" />
                          <span className="truncate">Portal</span>
                        </NavLink>
                        <NavLink
                          to="/profile?tab=rfqs"
                          onClick={handleLinkClick}
                          className="min-h-[42px] px-2.5 py-2 rounded-xl bg-white border border-slate-200/70 text-xs font-semibold text-slate-700 hover:text-[#1D4ED8] flex items-center gap-2 no-underline"
                        >
                          <FiFileText className="text-[#1D4ED8] shrink-0" />
                          <span className="truncate">My RFQs</span>
                        </NavLink>
                        <NavLink
                          to="/profile?tab=site-visits"
                          onClick={handleLinkClick}
                          className="min-h-[42px] px-2.5 py-2 rounded-xl bg-white border border-slate-200/70 text-xs font-semibold text-slate-700 hover:text-[#1D4ED8] flex items-center gap-2 no-underline"
                        >
                          <FiCalendar className="text-[#0D9488] shrink-0" />
                          <span className="truncate">Visits</span>
                        </NavLink>
                      </div>

                      {user.role === "admin" && (
                        <div className="flex flex-col gap-1 pt-1.5 border-t border-slate-200/80">
                          <NavLink
                            to="/AffariFounder"
                            onClick={handleLinkClick}
                            className="min-h-[42px] px-3 py-2 rounded-xl bg-[#1D4ED8]/10 text-[#1D4ED8] text-xs font-semibold flex items-center justify-between no-underline"
                          >
                            <span className="flex items-center gap-2">
                              <FiCompass className="shrink-0" />
                              <span>Affari HQ Founder Console</span>
                            </span>
                            <FiChevronRight />
                          </NavLink>
                          <NavLink
                            to="/admin-home"
                            onClick={handleLinkClick}
                            className="min-h-[42px] px-3 py-2 rounded-xl bg-white border border-slate-200/70 text-slate-700 text-xs font-semibold flex items-center justify-between no-underline"
                          >
                            <span className="flex items-center gap-2">
                              <FiSettings className="shrink-0 text-[#0D9488]" />
                              <span>Admin Management Portal</span>
                            </span>
                            <FiChevronRight className="text-slate-400" />
                          </NavLink>
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          logout();
                          setIsOpen(false);
                          message.success("Signed out");
                          navigate("/");
                        }}
                        className="w-full min-h-[42px] flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs text-rose-700 font-semibold cursor-pointer bg-rose-50/70 border border-rose-100 hover:bg-rose-100/80 transition-colors"
                      >
                        <FiLogOut className="shrink-0" />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  ) : (
                    <NavLink
                      to="/profile-login"
                      onClick={handleLinkClick}
                      className="min-h-[52px] flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-gradient-to-r from-slate-50 to-teal-50/60 border border-slate-200/90 !text-[#0F1E3D] no-underline hover:border-[#1D4ED8]/40 transition-colors"
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#1D4ED8] to-[#0D9488] text-white flex items-center justify-center shrink-0">
                          <FiUser className="text-base" />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-sm font-semibold text-[#0F1E3D] leading-tight">
                            Client, Partner &amp; Admin Sign In
                          </span>
                          <span className="block text-[11px] text-slate-500 leading-snug mt-0.5">
                            Cases, quotations &amp; property passport
                          </span>
                        </span>
                      </span>
                      <FiChevronRight className="text-slate-400 shrink-0" />
                    </NavLink>
                  )}
                </motion.div>

                {/* Grouped Section 1: Affari Bridge Core Modules */}
                <div className="space-y-1.5">
                  <div className="px-2 text-[11px] font-semibold text-slate-400">
                    Real Estate &amp; Lifecycle
                  </div>
                  {DRAWER_EXPLORE_ITEMS.map(({ to, label, subtitle, Icon, exact }, idx) => (
                    <motion.div
                      key={to}
                      initial={{ opacity: 0, x: 16 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{
                        delay: 0.05 + idx * 0.03,
                        duration: 0.2,
                        ease: [0.16, 1, 0.3, 1],
                      }}
                    >
                      <NavLink
                        to={to}
                        end={exact}
                        onClick={handleLinkClick}
                        className={({ isActive }) =>
                          `min-h-[52px] flex items-center justify-between gap-3 px-2.5 py-2 rounded-2xl no-underline transition-colors ${
                            isActive
                              ? "bg-[#1D4ED8]/10 !text-[#1D4ED8]"
                              : "!text-slate-800 hover:bg-slate-50"
                          }`
                        }
                      >
                        {({ isActive }) => (
                          <>
                            <span className="flex items-center gap-3 min-w-0">
                              <span
                                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                                  isActive
                                    ? "bg-gradient-to-br from-[#1D4ED8] to-[#0D9488] text-white shadow-xs"
                                    : "bg-slate-100 text-slate-600"
                                }`}
                              >
                                <Icon className="text-base" />
                              </span>
                              <span className="min-w-0">
                                <span
                                  className={`block text-sm font-semibold leading-tight ${
                                    isActive ? "text-[#1D4ED8]" : "text-[#0F1E3D]"
                                  }`}
                                >
                                  {label}
                                </span>
                                <span className="block text-[11px] text-slate-500 leading-snug mt-0.5">
                                  {subtitle}
                                </span>
                              </span>
                            </span>
                            <FiChevronRight
                              className={`text-sm shrink-0 ${
                                isActive ? "text-[#1D4ED8]" : "text-slate-300"
                              }`}
                            />
                          </>
                        )}
                      </NavLink>
                    </motion.div>
                  ))}
                </div>

                {/* Grouped Section 2: Divisions, Compliance & Support */}
                <div className="space-y-1.5 pt-1 border-t border-slate-100">
                  <div className="px-2 pt-2 text-[11px] font-semibold text-slate-400">
                    Divisions &amp; Governance
                  </div>
                  {DRAWER_COMPANY_ITEMS.map(({ to, label, subtitle, Icon }, idx) => (
                    <motion.div
                      key={to}
                      initial={{ opacity: 0, x: 16 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{
                        delay: 0.16 + idx * 0.03,
                        duration: 0.2,
                        ease: [0.16, 1, 0.3, 1],
                      }}
                    >
                      <NavLink
                        to={to}
                        onClick={handleLinkClick}
                        className={({ isActive }) =>
                          `min-h-[52px] flex items-center justify-between gap-3 px-2.5 py-2 rounded-2xl no-underline transition-colors ${
                            isActive
                              ? "bg-[#0D9488]/10 !text-[#0D9488]"
                              : "!text-slate-800 hover:bg-slate-50"
                          }`
                        }
                      >
                        {({ isActive }) => (
                          <>
                            <span className="flex items-center gap-3 min-w-0">
                              <span
                                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                                  isActive
                                    ? "bg-[#0D9488] text-white shadow-xs"
                                    : "bg-slate-100 text-slate-600"
                                }`}
                              >
                                <Icon className="text-base" />
                              </span>
                              <span className="min-w-0">
                                <span
                                  className={`block text-sm font-semibold leading-tight ${
                                    isActive ? "text-[#0D9488]" : "text-[#0F1E3D]"
                                  }`}
                                >
                                  {label}
                                </span>
                                <span className="block text-[11px] text-slate-500 leading-snug mt-0.5">
                                  {subtitle}
                                </span>
                              </span>
                            </span>
                            <FiChevronRight
                              className={`text-sm shrink-0 ${
                                isActive ? "text-[#0D9488]" : "text-slate-300"
                              }`}
                            />
                          </>
                        )}
                      </NavLink>
                    </motion.div>
                  ))}
                </div>
              </div>

              {/* Pinned Bottom CTA in Menu Drawer */}
              <div className="p-3.5 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] border-t border-slate-200/80 bg-white shrink-0">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.98 }}
                  className={`${styles.mobileQuoteBtn} flex items-center justify-center gap-2`}
                  onClick={handleQuoteClick}
                >
                  <FiSend className="text-base" />
                  <span>Request Custom Quote</span>
                </motion.button>
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {/* MOBILE-ONLY FLOATING AFFARI BRIDGE CAPSULE NAVIGATION DOCK */}
      <nav
        aria-label="Mobile quick navigation"
        data-testid="mobile-floating-dock"
        className="md:hidden fixed bottom-[calc(10px+env(safe-area-inset-bottom,0px))] left-2.5 right-2.5 mx-auto max-w-[420px] h-[60px] rounded-full z-50 pl-2 pr-2.5 py-1.5 flex items-center bg-gradient-to-r from-[#0F1E3D] via-[#1D4ED8] to-[#0D9488] border border-white/20 shadow-[0_14px_30px_-6px_rgba(15,30,61,0.48),0_4px_12px_rgba(15,23,42,0.18)]"
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-6 top-[1px] h-[1px] rounded-full bg-white/35"
        />

        {/* Left Circular White Brand Emblem Badge */}
        <motion.button
          type="button"
          whileHover={{ scale: 1.04 }}
          whileTap={{ scale: 0.9 }}
          transition={{ type: "spring", stiffness: 500, damping: 28 }}
          aria-label="Affari Bridge Home"
          data-testid="mobile-dock-brand-btn"
          onClick={() => {
            navigate("/");
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
          className="w-[46px] h-[46px] rounded-full bg-white shrink-0 flex items-center justify-center p-1 shadow-[0_3px_10px_rgba(0,0,0,0.22)] cursor-pointer border-0 overflow-hidden"
        >
          <img
            src={AFFARI_LOGO_URL}
            alt="Affari Bridge"
            className="w-full h-full object-contain scale-[1.15]"
          />
        </motion.button>

        {/* 5 Distributed Dock Tabs */}
        <div className="grid grid-cols-5 flex-1 items-center h-full ml-1.5">
          {mobileDockTabs.map((tab) => {
            const isActive = activeMobileDockKey === tab.key;
            return (
              <motion.button
                key={tab.key}
                type="button"
                whileTap={{ scale: 0.88 }}
                transition={{ type: "spring", stiffness: 500, damping: 30 }}
                data-testid={`mobile-dock-tab-${tab.key}`}
                aria-current={isActive ? "page" : undefined}
                onClick={() => navigate(tab.to)}
                className="relative h-full min-h-[46px] flex flex-col items-center justify-center bg-transparent border-0 cursor-pointer px-0.5 select-none"
              >
                {isActive && (
                  <motion.span
                    layoutId="mobile-dock-active-arch"
                    aria-hidden="true"
                    transition={{ type: "spring", stiffness: 440, damping: 32 }}
                    className="absolute inset-x-0.5 -top-[3px] -bottom-[2px] rounded-t-[18px] rounded-b-[14px] bg-white/18 border border-white/15 shadow-[inset_0_1px_1px_rgba(255,255,255,0.28),0_4px_10px_rgba(0,0,0,0.16)]"
                  />
                )}

                <span className="relative z-10 flex flex-col items-center justify-center leading-none -mt-[1px]">
                  <motion.span
                    animate={{ y: isActive ? -1 : 0, scale: isActive ? 1.05 : 1 }}
                    transition={{ type: "spring", stiffness: 450, damping: 28 }}
                    className="inline-flex items-center justify-center"
                  >
                    {renderDockIcon(tab.key, isActive)}
                  </motion.span>
                  <span
                    className={`mt-[3px] text-[10px] tracking-tight whitespace-nowrap leading-none ${
                      isActive ? "font-semibold text-white" : "font-medium text-white/90"
                    }`}
                  >
                    {tab.label}
                  </span>
                  {isActive && (
                    <motion.span
                      layoutId="mobile-dock-active-dot"
                      aria-hidden="true"
                      transition={{ type: "spring", stiffness: 460, damping: 32 }}
                      className="mt-[3px] w-1.5 h-1.5 rounded-full bg-white shadow-[0_0_6px_rgba(255,255,255,0.75)]"
                    />
                  )}
                </span>
              </motion.button>
            );
          })}
        </div>
      </nav>
    </MotionConfig>
  );
}
