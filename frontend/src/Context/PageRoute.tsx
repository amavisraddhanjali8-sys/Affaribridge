import { Suspense, lazy, type ReactNode } from "react";
import { HashRouter as Router, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { App as AntdApp, ConfigProvider, Spin } from "antd";
import { MotionConfig, motion } from "framer-motion";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import ScrollToTop from "../components/ScrollToTop";
import FloatingChatbotWidget from "../components/FloatingChatbotWidget";
import InnovistaLoader, { InnovistaSpinIndicator } from "../components/InnovistaLoader";
import Home from "../pages/Home";
import { AuthProvider, useAuth } from "./AuthContext";
import { SiteSettingsProvider } from "./SiteSettingsContext";
import { SiteVisitSlotProvider } from "./SiteVisitSlotContext";
import BookingToastContainer from "../components/BookingToastContainer";
import { isAdminPortalPath } from "../utils/adminPortalHelpers";

Spin.setDefaultIndicator(<InnovistaSpinIndicator />);

const Products = lazy(() => import("../pages/Products"));
const Blogs = lazy(() => import("../pages/Blogs"));
const Projects = lazy(() => import("../pages/Projects"));
const About = lazy(() => import("../pages/About"));
const News = lazy(() => import("../pages/News"));
const Resources = lazy(() => import("../pages/Resources"));
const Contact = lazy(() => import("../pages/Contact"));
const AdminLogin = lazy(() => import("../pages/Adminpages/AdminLogin"));
const AdminHome = lazy(() => import("../pages/Adminpages/AdminHome"));
const DesignAdded = lazy(() => import("../pages/DesignAdded"));
const ViewAllDesigns = lazy(() => import("../pages/ViewAllDesigns"));
const CustomerManager = lazy(() => import("../pages/CustomerManager"));
const CustomerVerify = lazy(() => import("../pages/CustomerVerify"));
const OrdermanageAdmin = lazy(() => import("../pages/Adminpages/OrdermanageAdmin"));
const AdminFeedback = lazy(() => import("../pages/Adminpages/AdminFeedback"));
const Notification = lazy(() => import("../pages/Adminpages/Notification"));
const ProductDetails = lazy(() => import("../pages/ProductDetails"));
const AddProjects = lazy(() => import("../pages/Adminpages/AddProjects"));
const CategoryLanding = lazy(() => import("../pages/CategoryLanding"));
const ProductCategoriesAdmin = lazy(() => import("../pages/Adminpages/ProductCategoriesAdmin"));
const PageAdsAdmin = lazy(() => import("../pages/Adminpages/PageAdsAdmin"));
const PortalsAdmin = lazy(() => import("../pages/Adminpages/PortalsAdmin"));
const OrderCart = lazy(() => import("../pages/OrderCart"));
const Milestones = lazy(() => import("../pages/Milestones"));
const RequestQuotePage = lazy(() => import("../pages/RequestQuotePage"));
const EditVisionMission = lazy(() => import("../pages/Adminpages/EditVisionMission"));
const BlogsAdmin = lazy(() => import("../pages/Adminpages/BlogsAdmin"));
const ProfileLogin = lazy(() => import("../pages/ProfileLogin"));
const UserProfile = lazy(() => import("../pages/UserProfile"));
const NotFound = lazy(() => import("../pages/NotFound"));
const ChatbotAdmin = lazy(() => import("../pages/Adminpages/ChatbotAdmin"));
const AdminSecurityAudit = lazy(() => import("../pages/Adminpages/AdminSecurityAudit"));
const MarketplacePage = lazy(() => import("../pages/affari/MarketplacePage"));
const ReverseMarketplacePage = lazy(() => import("../pages/affari/ReverseMarketplacePage"));
const ServicesCatalogPage = lazy(() => import("../pages/affari/ServicesCatalogPage"));
const PropertyToolsPage = lazy(() => import("../pages/affari/PropertyToolsPage"));
const PartnerNetworkPage = lazy(() => import("../pages/affari/PartnerNetworkPage"));
const CustomerWorkspacePage = lazy(() => import("../pages/affari/CustomerWorkspacePage"));
const PoliciesAndHelpPage = lazy(() => import("../pages/affari/PoliciesAndHelpPage"));
const LocationLandingPage = lazy(() => import("../pages/affari/LocationLandingPage"));
const AffariFounderAdmin = lazy(() => import("../pages/Adminpages/AffariFounderAdmin"));
const LocationsAdmin = lazy(() => import("../pages/Adminpages/LocationsAdmin"));
const IamLoginPage = lazy(() => import("../pages/iam/IamLoginPage"));
const IamRegisterPage = lazy(() => import("../pages/iam/IamRegisterPage"));
const IamVerificationPage = lazy(() => import("../pages/iam/IamVerificationPage"));
const IamPasswordResetPage = lazy(() => import("../pages/iam/IamPasswordResetPage"));
const IamProfilePage = lazy(() => import("../pages/iam/IamProfilePage"));
const IamSecurityPage = lazy(() => import("../pages/iam/IamSecurityPage"));
const IamDocumentsPage = lazy(() => import("../pages/iam/IamDocumentsPage"));
const IamCenterAdmin = lazy(() => import("../pages/Adminpages/IamCenterAdmin"));
const AffariAdminPortal = lazy(() => import("../pages/Adminpages/AffariAdminPortal"));
const AppointmentsPage = lazy(() => import("../pages/affari/AppointmentsPage"));
const AppointmentsAdmin = lazy(() => import("../pages/Adminpages/AppointmentsAdmin"));
const TransactionsPage = lazy(() => import("../pages/affari/TransactionsPage"));
const LegalMarketplacePage = lazy(() => import("../pages/affari/LegalMarketplacePage"));
const TransactionsAndLegalAdmin = lazy(() => import("../pages/Adminpages/TransactionsAndLegalAdmin"));
const ValuationInvestmentPage = lazy(() => import("../pages/affari/ValuationInvestmentPage"));
const FinancingPage = lazy(() => import("../pages/affari/FinancingPage"));
const RentalsPage = lazy(() => import("../pages/affari/RentalsPage"));
const IntelligenceFinanceRentalAdmin = lazy(
  () => import("../pages/Adminpages/IntelligenceFinanceRentalAdmin")
);
const PartnerMarketplacePage = lazy(() => import("../pages/affari/PartnerMarketplacePage"));
const MaintenanceLifecyclePage = lazy(() => import("../pages/affari/MaintenanceLifecyclePage"));
const PartnersAndLifecycleAdmin = lazy(
  () => import("../pages/Adminpages/PartnersAndLifecycleAdmin")
);

function RouteFallback() {
  return (
    <div
      className="flex-1 flex items-center justify-center min-h-[45vh] w-full"
      aria-busy="true"
      aria-label="Loading page"
    >
      <InnovistaLoader size="lg" />
    </div>
  );
}

function RequireAdminRoute({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  if (!user || user.role !== "admin") {
    return <Navigate to="/admin-login" replace />;
  }
  return <>{children}</>;
}

function RequireAuthRoute({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  if (!user) {
    return <Navigate to="/profile-login" replace />;
  }
  return <>{children}</>;
}

function MainContent() {
  const location = useLocation();
  const isAuthPage =
    location.pathname === "/profile-login" ||
    location.pathname === "/admin-login";
  const isAdminPortal = isAdminPortalPath(location.pathname);

  return (
    <div style={{ position: "relative", minHeight: "100vh", display: "flex", flexDirection: "column", width: "100%", overflowX: "clip" }}>
      {!isAdminPortal && <Navbar />}
      <main style={{ flex: 1, display: "flex", flexDirection: "column", width: "100%", minWidth: 0 }}>
        <MotionConfig reducedMotion="user">
          <motion.div
            key={location.pathname}
            initial={false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            style={{ flex: 1, display: "flex", flexDirection: "column", width: "100%", minWidth: 0 }}
          >
            <Suspense fallback={<RouteFallback />}>
              <Routes location={location}>
                <Route path="/" element={<Home />} />
                <Route path="/marketplace" element={<MarketplacePage />} />
                <Route path="/reverse-marketplace" element={<ReverseMarketplacePage />} />
                <Route path="/requirements" element={<ReverseMarketplacePage />} />
                <Route path="/requirements-marketplace" element={<ReverseMarketplacePage />} />
                <Route path="/services" element={<ServicesCatalogPage />} />
                <Route path="/tools" element={<PropertyToolsPage />} />
                <Route path="/partners" element={<PartnerNetworkPage />} />
                <Route path="/workspace" element={<CustomerWorkspacePage />} />
                <Route path="/appointments" element={<AppointmentsPage />} />
                <Route path="/viewings" element={<AppointmentsPage />} />
                <Route path="/calendars" element={<AppointmentsPage />} />
                <Route path="/transactions" element={<TransactionsPage />} />
                <Route path="/offers" element={<TransactionsPage />} />
                <Route path="/handovers" element={<TransactionsPage />} />
                <Route path="/legal" element={<LegalMarketplacePage />} />
                <Route path="/legal-services" element={<LegalMarketplacePage />} />
                <Route path="/legal-portal" element={<LegalMarketplacePage />} />
                <Route path="/valuations" element={<ValuationInvestmentPage />} />
                <Route path="/market-intelligence" element={<ValuationInvestmentPage />} />
                <Route path="/investment" element={<ValuationInvestmentPage />} />
                <Route path="/financing" element={<FinancingPage />} />
                <Route path="/loans" element={<FinancingPage />} />
                <Route path="/calculators" element={<FinancingPage />} />
                <Route path="/rentals" element={<RentalsPage />} />
                <Route path="/tenancies" element={<RentalsPage />} />
                <Route path="/landlord" element={<RentalsPage />} />
                <Route path="/tenant" element={<RentalsPage />} />
                <Route path="/partner-marketplace" element={<PartnerMarketplacePage />} />
                <Route path="/professional-services" element={<PartnerMarketplacePage />} />
                <Route path="/partner-portal" element={<PartnerMarketplacePage />} />
                <Route path="/maintenance" element={<MaintenanceLifecyclePage />} />
                <Route path="/renovations" element={<MaintenanceLifecyclePage />} />
                <Route path="/warranties" element={<MaintenanceLifecyclePage />} />
                <Route path="/after-sales" element={<MaintenanceLifecyclePage />} />
                <Route path="/policies" element={<PoliciesAndHelpPage />} />
                <Route path="/locations" element={<LocationLandingPage />} />
                <Route path="/locations/:slug" element={<LocationLandingPage />} />
                <Route path="/about" element={<About />} />
                <Route path="/products" element={<Products />} />
                <Route path="/products/category/:slug" element={<CategoryLanding />} />
                <Route path="/products/:designId" element={<ProductDetails />} />
                <Route path="/product/:designId" element={<ProductDetails />} />
                <Route path="/blogs" element={<Blogs />} />
                <Route path="/news" element={<News />} />
                <Route path="/resources" element={<Resources />} />
                <Route path="/contact" element={<Contact />} />
                <Route path="/projects" element={<Projects />} />
                <Route path="/profile-login" element={<ProfileLogin />} />
                <Route path="/profile" element={<RequireAuthRoute><UserProfile /></RequireAuthRoute>} />
                <Route path="/admin-login" element={<AdminLogin />} />
                <Route path="/admin-home" element={<RequireAdminRoute><AdminHome /></RequireAdminRoute>} />
                <Route path="/AffariFounder" element={<RequireAdminRoute><AffariFounderAdmin /></RequireAdminRoute>} />
                <Route path="/LocationsAdmin" element={<RequireAdminRoute><LocationsAdmin /></RequireAdminRoute>} />
                <Route path="/admin-register" element={<RequireAdminRoute><AdminHome defaultMode="register" /></RequireAdminRoute>} />
                <Route path="/ManageAllAdmins" element={<RequireAdminRoute><AdminHome defaultMode="team" /></RequireAdminRoute>} />
                <Route path="/DesignAdded" element={<RequireAdminRoute><DesignAdded /></RequireAdminRoute>} />
                <Route path="/ViewAllDesigns" element={<RequireAdminRoute><ViewAllDesigns /></RequireAdminRoute>} />
                <Route path="/ProductCategoriesAdmin" element={<RequireAdminRoute><ProductCategoriesAdmin /></RequireAdminRoute>} />
                <Route path="/PageAdsAdmin" element={<RequireAdminRoute><PageAdsAdmin /></RequireAdminRoute>} />
                <Route path="/PortalsAdmin" element={<RequireAdminRoute><PortalsAdmin /></RequireAdminRoute>} />
                <Route path="/CustomerManager" element={<RequireAdminRoute><CustomerManager /></RequireAdminRoute>} />
                <Route path="/CustomerVerify" element={<CustomerVerify />} />
                <Route path="/OrdermanageAdmin" element={<RequireAdminRoute><OrdermanageAdmin /></RequireAdminRoute>} />
                <Route path="/AdminFeedback" element={<RequireAdminRoute><AdminFeedback /></RequireAdminRoute>} />
                <Route path="/Notification" element={<RequireAdminRoute><Notification /></RequireAdminRoute>} />
                <Route path="/product-details" element={<ProductDetails />} />
                <Route path="/AddProjects" element={<RequireAdminRoute><AddProjects /></RequireAdminRoute>} />
                <Route path="/DesignViwe" element={<CategoryLanding />} />
                <Route path="/OrderCart" element={<OrderCart />} />
                <Route path="/milestones" element={<Milestones />} />
                <Route path="/request-quote" element={<RequestQuotePage />} />
                <Route path="/EditVisionMission" element={<RequireAdminRoute><EditVisionMission /></RequireAdminRoute>} />
                <Route path="/BlogsAdmin" element={<RequireAdminRoute><BlogsAdmin /></RequireAdminRoute>} />
                <Route path="/ChatbotAdmin" element={<RequireAdminRoute><ChatbotAdmin /></RequireAdminRoute>} />
                <Route path="/AdminSecurity" element={<RequireAdminRoute><AdminSecurityAudit /></RequireAdminRoute>} />
                <Route path="/iam/login" element={<IamLoginPage />} />
                <Route path="/iam/register" element={<IamRegisterPage />} />
                <Route path="/iam/verify" element={<IamVerificationPage />} />
                <Route path="/iam/reset-password" element={<IamPasswordResetPage />} />
                <Route path="/iam/profile" element={<RequireAuthRoute><IamProfilePage /></RequireAuthRoute>} />
                <Route path="/iam/security" element={<RequireAuthRoute><IamSecurityPage /></RequireAuthRoute>} />
                <Route path="/iam/documents" element={<RequireAuthRoute><IamDocumentsPage /></RequireAuthRoute>} />
                <Route path="/admin/iam" element={<RequireAdminRoute><IamCenterAdmin /></RequireAdminRoute>} />
                <Route path="/AdminIAM" element={<RequireAdminRoute><IamCenterAdmin /></RequireAdminRoute>} />
                <Route path="/AdminPortal" element={<RequireAdminRoute><AffariAdminPortal /></RequireAdminRoute>} />
                <Route path="/admin/affari" element={<RequireAdminRoute><AffariAdminPortal /></RequireAdminRoute>} />
                <Route path="/admin/crm" element={<RequireAdminRoute><AffariAdminPortal /></RequireAdminRoute>} />
                <Route path="/admin/properties" element={<RequireAdminRoute><AffariAdminPortal /></RequireAdminRoute>} />
                <Route path="/admin/settings" element={<RequireAdminRoute><AffariAdminPortal /></RequireAdminRoute>} />
                <Route path="/admin/appointments" element={<RequireAdminRoute><AppointmentsAdmin /></RequireAdminRoute>} />
                <Route path="/AppointmentsAdmin" element={<RequireAdminRoute><AppointmentsAdmin /></RequireAdminRoute>} />
                <Route path="/admin/transactions" element={<RequireAdminRoute><TransactionsAndLegalAdmin /></RequireAdminRoute>} />
                <Route path="/admin/legal" element={<RequireAdminRoute><TransactionsAndLegalAdmin /></RequireAdminRoute>} />
                <Route path="/TransactionsLegalAdmin" element={<RequireAdminRoute><TransactionsAndLegalAdmin /></RequireAdminRoute>} />
                <Route path="/admin/intelligence-finance-rentals" element={<RequireAdminRoute><IntelligenceFinanceRentalAdmin /></RequireAdminRoute>} />
                <Route path="/admin/valuation" element={<RequireAdminRoute><IntelligenceFinanceRentalAdmin /></RequireAdminRoute>} />
                <Route path="/admin/financing" element={<RequireAdminRoute><IntelligenceFinanceRentalAdmin /></RequireAdminRoute>} />
                <Route path="/admin/rentals" element={<RequireAdminRoute><IntelligenceFinanceRentalAdmin /></RequireAdminRoute>} />
                <Route path="/admin/partners-marketplace" element={<RequireAdminRoute><PartnersAndLifecycleAdmin /></RequireAdminRoute>} />
                <Route path="/admin/maintenance" element={<RequireAdminRoute><PartnersAndLifecycleAdmin /></RequireAdminRoute>} />
                <Route path="/admin/lifecycle" element={<RequireAdminRoute><PartnersAndLifecycleAdmin /></RequireAdminRoute>} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
          </motion.div>
        </MotionConfig>
      </main>
      {!isAuthPage && !isAdminPortal && <Footer />}
      {!isAuthPage && !isAdminPortal && <FloatingChatbotWidget />}
      <BookingToastContainer />
    </div>
  );
}

function PageRoute() {
  return (
    <ConfigProvider
      theme={{
        token: {
          colorPrimary: "#1D4ED8",
          colorLink: "#0D9488",
          borderRadius: 10,
          fontFamily: "'DM Sans', 'Plus Jakarta Sans', system-ui, sans-serif",
        },
      }}
    >
      <AntdApp>
        <AuthProvider>
          <SiteSettingsProvider>
            <SiteVisitSlotProvider>
              <Router>
                <ScrollToTop />
                <MainContent />
              </Router>
            </SiteVisitSlotProvider>
          </SiteSettingsProvider>
        </AuthProvider>
      </AntdApp>
    </ConfigProvider>
  );
}

export default PageRoute;
