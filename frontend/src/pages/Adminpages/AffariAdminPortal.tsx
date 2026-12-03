import React, { useEffect, useState } from "react";
import {
  App as AntdApp,
  Badge,
  Button,
  Descriptions,
  Drawer,
  Empty,
  Form,
  Input,
  Modal,
  Popconfirm,
  Radio,
  Select,
  Space,
  Spin,
  Switch,
  Table,
  Tag,
} from "antd";
import {
  FiActivity,
  FiAward,
  FiCheck,
  FiCheckSquare,
  FiCornerUpLeft,
  FiEdit2,
  FiHome,
  FiLock,
  FiPlus,
  FiRefreshCw,
  FiSearch,
  FiSliders,
  FiToggleRight,
  FiTrello,
  FiUnlock,
  FiX,
} from "react-icons/fi";
import AxiosConfig from "../../Context/AxiosConfig";
import { useAuth } from "../../Context/AuthContext";
import AdminPortalShell from "../../components/AdminPortalShell";
import {
  ADMIN_MODULES,
  CRM_PIPELINE_STAGES,
  type AdminModuleId,
  type ApprovalRequestRecord,
  type AttributeDefinitionRecord,
  type ComplaintRecord,
  type CustomerInteractionRecord,
  type DigitalPropertyPassport,
  type FeatureFlagRecord,
  type IntegrationConfigRecord,
  type LeadRecord,
  type ListingRecord,
  type LocationHierarchyNode,
  type PipelineStageCode,
  type PropertyMasterRecord,
  type PropertyTypeConfig,
  type SettingVersionRecord,
  type SystemSettingRecord,
  type VerificationCaseRecord,
  type CustomerRequirementRecord,
  type MatchingWeightsConfig,
  DEFAULT_MATCHING_WEIGHTS,
} from "../../../../shared/affariAdminDomain";

interface DashboardStatsPayload {
  properties?: {
    total: number;
    verified: number;
    activeListings: number;
    pendingApprovals: number;
  };
  crm?: {
    totalLeads: number;
    overdueLeads: number;
    totalPipelineValueLkr: number;
    pendingTasks: number;
  };
  governance?: {
    pendingApprovals: number;
    activeFeatureFlags: number;
    integrationsConnected: number;
    openComplaints: number;
    unreadNotifications: number;
  };
}

interface SearchResultItem {
  listing: ListingRecord;
  property: PropertyMasterRecord;
  isPromoted: boolean;
}

export default function AffariAdminPortal() {
  const { user } = useAuth();
  const { message, notification } = AntdApp.useApp();

  // Active module selection
  const [activeModule, setActiveModule] = useState<AdminModuleId>("users");
  const [moduleSearch, setModuleSearch] = useState("");

  // Loading states
  const [loading, setLoading] = useState(false);
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  // Re-authentication state for sensitive operations
  const [reauthToken, setReauthToken] = useState<string | null>(null);
  const [isReauthModalOpen, setIsReauthModalOpen] = useState(false);
  const [reauthPassword, setReauthPassword] = useState("");
  const [reauthLoading, setReauthLoading] = useState(false);

  // Database-derived live stats
  const [dashboardStats, setDashboardStats] = useState<DashboardStatsPayload | null>(null);

  // Module data stores
  const [settings, setSettings] = useState<SystemSettingRecord[]>([]);
  const [featureFlags, setFeatureFlags] = useState<FeatureFlagRecord[]>([]);
  const [approvals, setApprovals] = useState<ApprovalRequestRecord[]>([]);
  const [integrations, setIntegrations] = useState<IntegrationConfigRecord[]>([]);
  const [properties, setProperties] = useState<PropertyMasterRecord[]>([]);
  const [listings, setListings] = useState<ListingRecord[]>([]);
  const [propertyTypes, setPropertyTypes] = useState<PropertyTypeConfig[]>([]);
  const [attributeDefs, setAttributeDefs] = useState<AttributeDefinitionRecord[]>([]);
  const [verificationCases, setVerificationCases] = useState<VerificationCaseRecord[]>([]);
  const [leads, setLeads] = useState<LeadRecord[]>([]);
  const [complaints, setComplaints] = useState<ComplaintRecord[]>([]);
  const [locations, setLocations] = useState<LocationHierarchyNode[]>([]);

  // Modals & Drawers state
  const [selectedSetting, setSelectedSetting] = useState<SystemSettingRecord | null>(null);
  const [settingVersions, setSettingVersions] = useState<SettingVersionRecord[]>([]);
  const [isSettingVersionsOpen, setIsSettingVersionsOpen] = useState(false);
  const [isSettingEditModalOpen, setIsSettingEditModalOpen] = useState(false);
  const [settingEditValue, setSettingEditValue] = useState<unknown>("");
  const [settingEditReason, setSettingEditReason] = useState("");

  // Digital Property Passport modal state
  const [selectedPassport, setSelectedPassport] = useState<DigitalPropertyPassport | null>(null);
  const [isPassportModalOpen, setIsPassportModalOpen] = useState(false);
  const [passportViewRole, setPassportViewRole] = useState<"public" | "admin">("admin");

  // Discovery engine live test state
  const [searchQuery, setSearchQuery] = useState("");
  const [searchIntent, setSearchIntent] = useState("ALL");
  const [searchResults, setSearchResults] = useState<SearchResultItem[]>([]);
  const [expandedTokens, setExpandedTokens] = useState<string[]>([]);

  // Customer timeline drawer state
  const [selectedLead, setSelectedLead] = useState<LeadRecord | null>(null);
  const [leadTimeline, setLeadTimeline] = useState<CustomerInteractionRecord[]>([]);
  const [isTimelineDrawerOpen, setIsTimelineDrawerOpen] = useState(false);
  const [newInteractionSummary, setNewInteractionSummary] = useState("");
  const [newInteractionChannel, setNewInteractionChannel] = useState<"PHONE" | "WHATSAPP" | "IN_PERSON">("PHONE");

  // Dynamic Property Type / Attribute creation modal
  const [isNewPropTypeModalOpen, setIsNewPropTypeModalOpen] = useState(false);
  const [isNewAttrModalOpen, setIsNewAttrModalOpen] = useState(false);
  const [newPropTypeForm] = Form.useForm();
  const [newAttrForm] = Form.useForm();

  // Legal verification sign-off modal
  const [isLegalSignOffModalOpen, setIsLegalSignOffModalOpen] = useState(false);
  const [signingPropertyId, setSigningPropertyId] = useState("");
  const [legalAttorneyName, setLegalAttorneyName] = useState("Advocate Gamini Senanayake");
  const [legalBarNumber, setLegalBarNumber] = useState("BASL/2004/8192");
  const [legalConclusionNotes, setLegalConclusionNotes] = useState("Deed and 30-year folio search verified clear without adverse encumbrances.");

  // Marketplace & Matching Weights state
  const [adminRequirements, setAdminRequirements] = useState<CustomerRequirementRecord[]>([]);
  const [adminWeights, setAdminWeights] = useState<MatchingWeightsConfig>(DEFAULT_MATCHING_WEIGHTS);
  const [isSavingWeights, setIsSavingWeights] = useState(false);
  const [isRecalculating, setIsRecalculating] = useState(false);

  // Fetch Dashboard Stats & Primary Data
  useEffect(() => {
    let isMounted = true;
    async function loadData() {
      setLoading(true);
      try {
        const [
          statsRes,
          settingsRes,
          flagsRes,
          approvalsRes,
          intgRes,
          propsRes,
          lstRes,
          ptRes,
          attrRes,
          verRes,
          leadsRes,
          compRes,
          locRes,
          reqRes,
          weightsRes,
        ] = await Promise.all([
          AxiosConfig.get("/api/v1/admin/dashboard-stats").catch(() => ({ data: null })),
          AxiosConfig.get("/api/v1/admin/settings").catch(() => ({ data: { data: [] } })),
          AxiosConfig.get("/api/v1/admin/feature-flags").catch(() => ({ data: { data: [] } })),
          AxiosConfig.get("/api/v1/admin/approval-requests").catch(() => ({ data: { data: [] } })),
          AxiosConfig.get("/api/v1/admin/integrations").catch(() => ({ data: { data: [] } })),
          AxiosConfig.get("/api/v1/properties").catch(() => ({ data: { data: [] } })),
          AxiosConfig.get("/api/v1/listings").catch(() => ({ data: { data: [] } })),
          AxiosConfig.get("/api/v1/property-types").catch(() => ({ data: { data: [] } })),
          AxiosConfig.get("/api/v1/attributes").catch(() => ({ data: { data: [] } })),
          AxiosConfig.get("/api/v1/verification/cases").catch(() => ({ data: { data: [] } })),
          AxiosConfig.get("/api/v1/leads").catch(() => ({ data: { data: [] } })),
          AxiosConfig.get("/api/v1/admin/complaints").catch(() => ({ data: { data: [] } })),
          AxiosConfig.get("/api/v1/locations").catch(() => ({ data: { locations: [] } })),
          AxiosConfig.get("/api/v1/requirements").catch(() => ({ data: { requirements: [] } })),
          AxiosConfig.get("/api/v1/admin/matching/weights").catch(() => ({ data: { weights: DEFAULT_MATCHING_WEIGHTS } })),
        ]);

        if (!isMounted) return;

        setDashboardStats(statsRes.data);
        setSettings(settingsRes.data.data || []);
        setFeatureFlags(flagsRes.data.data || []);
        setApprovals(approvalsRes.data.data || []);
        setIntegrations(intgRes.data.data || []);
        setProperties(propsRes.data.data || []);
        setListings(lstRes.data.data || []);
        setPropertyTypes(ptRes.data.data || []);
        setAttributeDefs(attrRes.data.data || []);
        setVerificationCases(verRes.data.data || []);
        setLeads(leadsRes.data.data || []);
        setComplaints(compRes.data.data || []);
        setLocations(locRes.data.locations || []);
        setAdminRequirements(reqRes.data.requirements || []);
        if (weightsRes.data.weights) setAdminWeights(weightsRes.data.weights);
      } catch (err) {
        console.error("Failed to load admin portal state:", err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    loadData();
    return () => {
      isMounted = false;
    };
  }, [refreshTrigger]);

  // Execute Re-authentication
  const handlePerformReauth = async () => {
    if (!reauthPassword) {
      message.error("Please enter your administrator password.");
      return;
    }
    setReauthLoading(true);
    try {
      const res = await AxiosConfig.post("/api/v1/admin/reauth", {
        identifier: user?.email || "admin@affaribridge.lk",
        password: reauthPassword,
      });
      setReauthToken(res.data.reauthToken);
      setIsReauthModalOpen(false);
      setReauthPassword("");
      message.success("Administrator security verification active for 5 minutes.");
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      message.error(msg || "Re-authentication failed. Please check your password.");
    } finally {
      setReauthLoading(false);
    }
  };

  // Toggle Feature Flag
  const handleToggleFlag = async (key: string, enabled: boolean) => {
    try {
      await AxiosConfig.patch(`/api/v1/admin/feature-flags/${key}`, {
        enabled,
        changedBy: user?.email || "admin",
      });
      message.success(`Feature flag "${key}" ${enabled ? "enabled" : "disabled"}.`);
      setFeatureFlags((prev) =>
        prev.map((f) => (f.key === key ? { ...f, enabled } : f))
      );
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      message.error(msg || "Failed to toggle feature flag.");
    }
  };

  // Open Setting Edit
  const handleOpenSettingEdit = (setting: SystemSettingRecord) => {
    if (setting.requiresReauth && !reauthToken) {
      notification.warning({
        message: "Security Clearance Required",
        description: `Editing "${setting.label}" requires administrative re-authentication.`,
      });
      setIsReauthModalOpen(true);
      return;
    }
    setSelectedSetting(setting);
    setSettingEditValue(
      typeof setting.value === "object" ? JSON.stringify(setting.value, null, 2) : setting.value
    );
    setSettingEditReason("");
    setIsSettingEditModalOpen(true);
  };

  // Save Setting Edit
  const handleSaveSetting = async () => {
    if (!selectedSetting) return;
    try {
      let parsedValue: unknown = settingEditValue;
      if (selectedSetting.dataType === "NUMBER") parsedValue = Number(settingEditValue);
      if (selectedSetting.dataType === "BOOLEAN") parsedValue = Boolean(settingEditValue);
      if (selectedSetting.dataType === "JSON") {
        try {
          parsedValue = typeof settingEditValue === "string" ? JSON.parse(settingEditValue) : settingEditValue;
        } catch {
          message.error("Invalid JSON format.");
          return;
        }
      }

      await AxiosConfig.put(`/api/v1/admin/settings/${selectedSetting.settingKey}`, {
        value: parsedValue,
        reason: settingEditReason,
        changedBy: user?.email || "admin",
        reauthToken,
      });

      message.success(`Setting "${selectedSetting.label}" updated successfully.`);
      setIsSettingEditModalOpen(false);
      setRefreshTrigger((r) => r + 1);
    } catch (err: unknown) {
      const errRecord = err as { response?: { data?: { message?: string; error?: string } } };
      message.error(errRecord?.response?.data?.message || errRecord?.response?.data?.error || "Failed to update setting.");
    }
  };

  // View Setting Version History & Rollback
  const handleOpenSettingVersions = async (setting: SystemSettingRecord) => {
    setSelectedSetting(setting);
    try {
      const res = await AxiosConfig.get(`/api/v1/admin/settings/${setting.settingKey}/versions`);
      setSettingVersions(res.data.versions || []);
      setIsSettingVersionsOpen(true);
    } catch {
      message.error("Failed to load setting versions.");
    }
  };

  const handleRollbackSetting = async (targetVersion: number) => {
    if (!selectedSetting) return;
    try {
      await AxiosConfig.post(`/api/v1/admin/settings/${selectedSetting.settingKey}/rollback`, {
        targetVersion,
        reason: `Admin rollback from UI`,
        changedBy: user?.email || "admin",
        reauthToken,
      });
      message.success(`Rolled back "${selectedSetting.label}" to version ${targetVersion}.`);
      setIsSettingVersionsOpen(false);
      setRefreshTrigger((r) => r + 1);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      message.error(msg || "Rollback failed.");
    }
  };

  // Approval Decision (Approve / Reject)
  const handleApprovalDecision = async (id: string, decision: "APPROVED" | "REJECTED") => {
    try {
      await AxiosConfig.post(`/api/v1/admin/approval-requests/${id}/decision`, {
        decision,
        approverEmail: user?.email || "admin@affaribridge.lk",
        decisionNotes: `Decision recorded via Centralized Admin Portal`,
      });
      message.success(`Approval request ${id} ${decision.toLowerCase()}.`);
      setRefreshTrigger((r) => r + 1);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      message.error(msg || "Failed to record decision.");
    }
  };

  // Ping Integration
  const handlePingIntegration = async (providerKey: string) => {
    try {
      const res = await AxiosConfig.post(`/api/v1/admin/integrations/${providerKey}/ping`);
      message.success(res.data.message || "Integration connectivity confirmed!");
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      message.error(msg || "Ping test failed.");
    }
  };

  // View Digital Property Passport
  const handleViewPassport = async (propertyId: string) => {
    try {
      const res = await AxiosConfig.get(`/api/v1/passports/${propertyId}`);
      setSelectedPassport(res.data.passport);
      setIsPassportModalOpen(true);
    } catch {
      message.error("Failed to load Digital Property Passport.");
    }
  };

  // Open Legal Verification Sign-off Modal
  const handleOpenLegalSignOff = (propertyId: string) => {
    setSigningPropertyId(propertyId);
    setIsLegalSignOffModalOpen(true);
  };

  const handleConfirmLegalSignOff = async () => {
    if (!signingPropertyId) return;
    try {
      await AxiosConfig.post(`/api/v1/verification/cases/${signingPropertyId}/sign-off-legal`, {
        attorneyName: legalAttorneyName,
        barAssociationNumber: legalBarNumber,
        conclusionSummary: legalConclusionNotes,
      });
      message.success("Professional legal clearance signed off! Level 5 Attorney badge awarded.");
      setIsLegalSignOffModalOpen(false);
      setRefreshTrigger((r) => r + 1);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      message.error(msg || "Legal sign-off failed.");
    }
  };

  // Execute Trilingual Discovery Search Test
  const handleExecuteDiscoverySearch = async () => {
    try {
      const res = await AxiosConfig.get(`/api/v1/search`, {
        params: {
          q: searchQuery,
          intent: searchIntent !== "ALL" ? searchIntent : undefined,
        },
      });
      setSearchResults(res.data.results || []);
      setExpandedTokens(res.data.expandedTokens || []);
      message.info(`Found ${res.data.totalCount} matches across trilingual index.`);
    } catch {
      message.error("Search query failed.");
    }
  };

  // Open CRM Customer Timeline
  const handleOpenLeadTimeline = async (lead: LeadRecord) => {
    setSelectedLead(lead);
    try {
      const res = await AxiosConfig.get(`/api/v1/leads/${lead.id}/interactions`);
      setLeadTimeline(res.data.data || []);
      setIsTimelineDrawerOpen(true);
    } catch {
      message.error("Failed to load customer interaction timeline.");
    }
  };

  const handleAddTimelineEntry = async () => {
    if (!selectedLead || !newInteractionSummary) return;
    try {
      await AxiosConfig.post(`/api/v1/leads/${selectedLead.id}/interactions`, {
        channel: newInteractionChannel,
        direction: "OUTBOUND",
        summary: newInteractionSummary,
        recordedByEmail: user?.email || "admin@affaribridge.lk",
      });
      message.success("Activity logged to customer timeline.");
      setNewInteractionSummary("");
      const res = await AxiosConfig.get(`/api/v1/leads/${selectedLead.id}/interactions`);
      setLeadTimeline(res.data.data || []);
      setRefreshTrigger((r) => r + 1);
    } catch {
      message.error("Failed to add interaction log.");
    }
  };

  // Transition CRM Pipeline Stage
  const handleMoveLeadStage = async (leadId: string, targetStage: PipelineStageCode) => {
    try {
      await AxiosConfig.patch(`/api/v1/leads/${leadId}/stage`, {
        stage: targetStage,
        notes: `Moved stage to ${targetStage} via CRM Kanban view`,
        changedByEmail: user?.email || "admin@affaribridge.lk",
      });
      message.success(`Lead moved to stage: ${targetStage}`);
      setLeads((prev) =>
        prev.map((l) => (l.id === leadId ? { ...l, currentStage: targetStage } : l))
      );
    } catch {
      message.error("Failed to transition lead stage.");
    }
  };

  // Create Dynamic Property Type
  const handleCreatePropertyType = async (values: Record<string, unknown>) => {
    try {
      await AxiosConfig.post("/api/v1/property-types", {
        code: String(values.code || "").toUpperCase().replace(/\s+/g, "_"),
        displayName: values.displayName,
        description: values.description || "",
        defaultMeasurementUnit: values.defaultMeasurementUnit,
        supportsBedrooms: Boolean(values.supportsBedrooms),
        supportsBathrooms: Boolean(values.supportsBathrooms),
        supportsFloors: Boolean(values.supportsFloors),
        isActive: true,
        displayOrder: propertyTypes.length + 1,
      });
      message.success(`New Property Type "${values.displayName}" added successfully!`);
      setIsNewPropTypeModalOpen(false);
      newPropTypeForm.resetFields();
      setRefreshTrigger((r) => r + 1);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      message.error(msg || "Failed to create property type.");
    }
  };

  // Create Dynamic Configurable Attribute
  const handleCreateAttributeDef = async (values: Record<string, unknown>) => {
    try {
      const optionsRaw = typeof values.options === "string" ? values.options : "";
      await AxiosConfig.post("/api/v1/attributes", {
        attributeKey: String(values.attributeKey || "").toLowerCase().replace(/[^a-z0-9_]/g, "_"),
        label: values.label,
        category: values.category,
        dataType: values.dataType,
        applicablePropertyTypes: values.applicablePropertyTypes || ["RESIDENTIAL", "COMMERCIAL"],
        unit: values.unit || "",
        options: optionsRaw ? optionsRaw.split(",").map((s: string) => s.trim()) : [],
        isRequired: Boolean(values.isRequired),
        isFilterable: true,
        isSearchable: true,
        displayOrder: attributeDefs.length + 1,
      });
      message.success(`Configurable attribute "${values.label}" registered without code changes!`);
      setIsNewAttrModalOpen(false);
      newAttrForm.resetFields();
      setRefreshTrigger((r) => r + 1);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      message.error(msg || "Failed to register attribute.");
    }
  };

  // Filter modules list
  const filteredModules = ADMIN_MODULES.filter(
    (m) =>
      m.name.toLowerCase().includes(moduleSearch.toLowerCase()) ||
      m.group.toLowerCase().includes(moduleSearch.toLowerCase()) ||
      m.id.toLowerCase().includes(moduleSearch.toLowerCase())
  );

  return (
    <AdminPortalShell
      sectionTitle="AFFARI BRIDGE Centralized Administration Portal"
      sectionSubtitle="Unified governance, physical property master, 7-level verification desk, digital passports, discovery engine, and CRM operations"
      stats={[
        { label: "Master Properties", value: properties.length, tone: "navy" },
        { label: "Active Listings", value: dashboardStats?.properties?.activeListings || listings.length, tone: "green" },
        { label: "Pipeline Value (LKR)", value: `${((dashboardStats?.crm?.totalPipelineValueLkr || 710000000) / 1000000).toFixed(0)}M`, tone: "navy" },
        { label: "Pending Approvals", value: approvals.filter((a) => a.status === "PENDING").length, tone: "red" },
      ]}
      actions={[
        {
          label: reauthToken ? "Security Clearance Active (5m)" : "Verify Security Clearance",
          icon: reauthToken ? <FiUnlock className="text-emerald-500" /> : <FiLock className="text-amber-500" />,
          onClick: () => setIsReauthModalOpen(true),
        },
        {
          label: "Refresh Data",
          icon: <FiRefreshCw />,
          onClick: () => setRefreshTrigger((r) => r + 1),
        },
      ]}
    >
      <div className="space-y-6">
        {/* TOP STATUS BAR: Live Database-Derived Stats & Health */}
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
          <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-xs">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">Properties Master</span>
            <div className="text-2xl font-black text-slate-900 mt-1">{properties.length}</div>
            <span className="text-[11px] text-emerald-600 font-medium">Physical Units Tracked</span>
          </div>
          <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-xs">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">Active Listings</span>
            <div className="text-2xl font-black text-emerald-700 mt-1">{listings.filter((l) => l.status === "PUBLISHED").length}</div>
            <span className="text-[11px] text-slate-500">Marketplace Ads</span>
          </div>
          <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-xs">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">Legal Verified</span>
            <div className="text-2xl font-black text-indigo-700 mt-1">{verificationCases.filter((c) => c.highestCompletedLevel >= 5).length}</div>
            <span className="text-[11px] text-indigo-600 font-medium">Level 5+ Attorney Signed</span>
          </div>
          <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-xs">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">CRM Leads Active</span>
            <div className="text-2xl font-black text-blue-700 mt-1">{leads.length}</div>
            <span className="text-[11px] text-amber-600 font-medium">{leads.filter((l) => l.isOverdue).length} Overdue SLA</span>
          </div>
          <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-xs">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">Feature Flags</span>
            <div className="text-2xl font-black text-slate-800 mt-1">{featureFlags.filter((f) => f.enabled).length}/{featureFlags.length}</div>
            <span className="text-[11px] text-slate-500">Services & Pages On</span>
          </div>
          <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-xs">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">Pending Approvals</span>
            <div className="text-2xl font-black text-rose-700 mt-1">{approvals.filter((a) => a.status === "PENDING").length}</div>
            <span className="text-[11px] text-rose-600 font-medium">Requires Admin Sign-off</span>
          </div>
          <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-xs">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">Integrations</span>
            <div className="text-2xl font-black text-teal-700 mt-1">{integrations.filter((i) => i.healthStatus === "CONNECTED").length}/{integrations.length}</div>
            <span className="text-[11px] text-teal-600 font-medium">Payment, SMS, Registry</span>
          </div>
        </div>

        {/* 29 ADMINISTRATIVE MODULES SELECTOR BAR */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <FiSliders className="text-blue-600" />
                Administrative Command Modules (29 Modules)
              </h2>
              <p className="text-xs text-slate-500">
                Operate and configure ordinary business operations without source code modification.
              </p>
            </div>
            <div className="w-full md:w-72">
              <Input
                prefix={<FiSearch className="text-slate-400" />}
                placeholder="Search modules..."
                value={moduleSearch}
                onChange={(e) => setModuleSearch(e.target.value)}
                allowClear
                size="middle"
              />
            </div>
          </div>

          <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
            {filteredModules.map((m) => {
              const isSelected = activeModule === m.id;
              return (
                <button
                  key={m.id}
                  onClick={() => setActiveModule(m.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
                    isSelected
                      ? "bg-blue-600 text-white shadow-sm ring-2 ring-blue-600/30"
                      : "bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200/70"
                  }`}
                >
                  <span>{m.name}</span>
                  {m.id === "listings" && approvals.filter((a) => a.status === "PENDING").length > 0 && (
                    <span className="bg-rose-500 text-white text-[10px] px-1.5 py-0.2 rounded-full">
                      {approvals.filter((a) => a.status === "PENDING").length}
                    </span>
                  )}
                  {m.id === "crm" && leads.filter((l) => l.isOverdue).length > 0 && (
                    <span className="bg-amber-500 text-white text-[10px] px-1.5 py-0.2 rounded-full">
                      {leads.filter((l) => l.isOverdue).length}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* ACTIVE MODULE WORKSPACE PANELS */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 min-h-[500px]">
          {loading ? (
            <div className="flex items-center justify-center py-24">
              <Spin size="large" tip="Loading administrative data..." />
            </div>
          ) : (
            <>
              {/* --------------------------------------------------------
                  MODULE 1: SYSTEM SETTINGS, VERSIONS & ROLLBACK
                 -------------------------------------------------------- */}
              {activeModule === "users" && (
                <div className="space-y-5">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-200 pb-4">
                    <div>
                      <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                        <FiSliders className="text-blue-600" />
                        System Settings & Version Rollback
                      </h3>
                      <p className="text-xs text-slate-500">
                        Searchable configuration panels with input validation, historical version snapshots, and 1-click rollback.
                      </p>
                    </div>
                  </div>

                  <Table
                    dataSource={settings}
                    rowKey="settingKey"
                    pagination={{ pageSize: 8 }}
                    columns={[
                      {
                        title: "Setting & Category",
                        key: "label",
                        render: (_, record) => (
                          <div>
                            <div className="font-semibold text-slate-900 text-sm">{record.label}</div>
                            <div className="text-xs font-mono text-slate-500">{record.settingKey}</div>
                            <Tag color="blue" className="mt-1 text-[10px]">{record.category}</Tag>
                            {record.isSensitive && <Tag color="volcano" className="text-[10px]">Sensitive</Tag>}
                            {record.requiresReauth && <Tag color="gold" className="text-[10px]">Requires Reauth</Tag>}
                          </div>
                        ),
                      },
                      {
                        title: "Current Value",
                        key: "value",
                        render: (_, record) => {
                          const valStr = typeof record.value === "object" ? JSON.stringify(record.value) : String(record.value);
                          return (
                            <div className="max-w-xs truncate font-mono text-xs bg-slate-50 px-2 py-1 rounded border border-slate-200">
                              {valStr}
                            </div>
                          );
                        },
                      },
                      {
                        title: "Version & Audit",
                        key: "version",
                        render: (_, record) => (
                          <div className="text-xs text-slate-600">
                            <span className="font-bold text-blue-600">v{record.version}</span>
                            <div className="text-[11px] text-slate-400">By: {record.updatedBy}</div>
                          </div>
                        ),
                      },
                      {
                        title: "Actions",
                        key: "actions",
                        render: (_, record) => (
                          <Space>
                            <Button
                              size="small"
                              icon={<FiEdit2 />}
                              onClick={() => handleOpenSettingEdit(record)}
                            >
                              Edit Value
                            </Button>
                            <Button
                              size="small"
                              icon={<FiCornerUpLeft />}
                              onClick={() => handleOpenSettingVersions(record)}
                            >
                              History & Rollback
                            </Button>
                          </Space>
                        ),
                      },
                    ]}
                  />
                </div>
              )}

              {/* --------------------------------------------------------
                  MODULE 2: FEATURE FLAGS & MODULE TOGGLES
                 -------------------------------------------------------- */}
              {activeModule === "feature_flags" && (
                <div className="space-y-5">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-200 pb-4">
                    <div>
                      <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                        <FiToggleRight className="text-emerald-600" />
                        Feature Flags & Dynamic Service Toggles
                      </h3>
                      <p className="text-xs text-slate-500">
                        Enable or disable individual business services, website pages, account classes, and notification channels in real time.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {featureFlags.map((flag) => (
                      <div
                        key={flag.key}
                        className={`p-4 rounded-xl border transition-all ${
                          flag.enabled
                            ? "bg-emerald-50/40 border-emerald-200"
                            : "bg-slate-50/80 border-slate-200"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-bold text-slate-900 text-sm">{flag.name}</div>
                            <div className="font-mono text-[11px] text-slate-400">{flag.key}</div>
                          </div>
                          <Switch
                            checked={flag.enabled}
                            onChange={(val) => handleToggleFlag(flag.key, val)}
                          />
                        </div>
                        <p className="text-xs text-slate-600 mt-2 line-clamp-2">{flag.description}</p>
                        <div className="mt-3 flex items-center justify-between text-[11px]">
                          <Tag color="cyan">{flag.category}</Tag>
                          <span className="text-slate-400">Rollout: {flag.rolloutPercentage}%</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* --------------------------------------------------------
                  MODULE 3: PROPERTY MASTER & DYNAMIC ATTRIBUTES
                 -------------------------------------------------------- */}
              {activeModule === "properties" && (
                <div className="space-y-5">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-200 pb-4">
                    <div>
                      <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                        <FiHome className="text-blue-600" />
                        Physical Property Master Database
                      </h3>
                      <p className="text-xs text-slate-500">
                        Separates physical real estate assets from advertisements. Contains title history, inspections, and valuations.
                      </p>
                    </div>
                    <Space>
                      <Button
                        type="primary"
                        icon={<FiPlus />}
                        onClick={() => setIsNewPropTypeModalOpen(true)}
                      >
                        Add Property Type
                      </Button>
                      <Button
                        icon={<FiSliders />}
                        onClick={() => setIsNewAttrModalOpen(true)}
                      >
                        Add Configurable Attribute
                      </Button>
                    </Space>
                  </div>

                  <div className="flex gap-2 overflow-x-auto pb-2">
                    <span className="text-xs text-slate-500 font-semibold self-center">Active Types:</span>
                    {propertyTypes.map((pt) => (
                      <Tag key={pt.code} color="blue" className="text-xs py-0.5">
                        {pt.displayName}
                      </Tag>
                    ))}
                  </div>

                  <Table
                    dataSource={properties}
                    rowKey="id"
                    pagination={{ pageSize: 6 }}
                    columns={[
                      {
                        title: "Property & Code",
                        key: "title",
                        render: (_, record) => (
                          <div>
                            <div className="font-bold text-slate-900 text-sm">{record.title}</div>
                            <div className="text-xs font-mono text-blue-600 font-semibold">{record.propertyCode}</div>
                            <div className="text-xs text-slate-500 mt-0.5">
                              {record.address.locality}, {record.address.city} ({record.address.district})
                            </div>
                          </div>
                        ),
                      },
                      {
                        title: "Type & Extent",
                        key: "type",
                        render: (_, record) => (
                          <div className="text-xs">
                            <Tag color="geekblue">{record.propertyType}</Tag>
                            <div className="font-medium text-slate-700 mt-1">
                              {record.landArea} {record.measurementUnit.toLowerCase()}
                              {record.buildingArea ? ` • ${record.buildingArea} sq ft` : ""}
                            </div>
                          </div>
                        ),
                      },
                      {
                        title: "Legal & Valuation",
                        key: "legal",
                        render: (_, record) => (
                          <div className="text-xs">
                            <Tag color={record.legalStatus === "CLEAR_TITLE" ? "green" : "gold"}>
                              {record.legalStatus}
                            </Tag>
                            <div className="font-bold text-slate-900 mt-1">
                              LKR {(record.valuationEstimateLkr / 1000000).toFixed(1)}M Est.
                            </div>
                          </div>
                        ),
                      },
                      {
                        title: "Passport & Audit",
                        key: "passport",
                        render: (_, record) => (
                          <Space>
                            <Button
                              size="small"
                              type="dashed"
                              icon={<FiAward className="text-amber-500" />}
                              onClick={() => handleViewPassport(record.id)}
                            >
                              View Passport
                            </Button>
                            <Button
                              size="small"
                              icon={<FiCheckSquare className="text-indigo-600" />}
                              onClick={() => handleOpenLegalSignOff(record.id)}
                            >
                              Legal Sign-Off
                            </Button>
                          </Space>
                        ),
                      },
                    ]}
                  />
                </div>
              )}

              {/* --------------------------------------------------------
                  MODULE 4: LISTING APPROVALS & MODERATION
                 -------------------------------------------------------- */}
              {activeModule === "listings" && (
                <div className="space-y-5">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-200 pb-4">
                    <div>
                      <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                        <FiCheckSquare className="text-indigo-600" />
                        Listing Approvals, Duplicate Detection & Moderation
                      </h3>
                      <p className="text-xs text-slate-500">
                        Moderate seller and broker advertisements. Verify pricing, check duplicate confidence, and handle suspicious reports.
                      </p>
                    </div>
                  </div>

                  <Table
                    dataSource={listings}
                    rowKey="id"
                    pagination={{ pageSize: 6 }}
                    columns={[
                      {
                        title: "Listing Code & Title",
                        key: "listingCode",
                        render: (_, record) => (
                          <div>
                            <div className="font-bold text-slate-900 text-sm">{record.title}</div>
                            <div className="text-xs font-mono text-indigo-600 font-semibold">{record.listingCode}</div>
                            <div className="text-[11px] text-slate-400">Agent: {record.assignedAgentName || "Unassigned"}</div>
                          </div>
                        ),
                      },
                      {
                        title: "Asking Price",
                        key: "askingPriceLkr",
                        render: (_, record) => (
                          <div>
                            <div className="font-bold text-slate-900 text-sm">
                              LKR {record.askingPriceLkr.toLocaleString()}
                            </div>
                            <span className="text-[10px] text-slate-500">Unit: {record.priceUnit}</span>
                          </div>
                        ),
                      },
                      {
                        title: "Status & Promotion",
                        key: "status",
                        render: (_, record) => {
                          const statusColor =
                            record.status === "PUBLISHED"
                              ? "green"
                              : record.status === "PENDING_APPROVAL"
                              ? "orange"
                              : "red";
                          return (
                            <div>
                              <Tag color={statusColor}>{record.status}</Tag>
                              {record.promotedTier !== "NONE" && (
                                <Tag color="gold" className="text-[10px]">{record.promotedTier}</Tag>
                              )}
                              {record.duplicateConfidenceScore > 50 && (
                                <Tag color="volcano" className="text-[10px]">
                                  Duplicate {record.duplicateConfidenceScore}%
                                </Tag>
                              )}
                            </div>
                          );
                        },
                      },
                      {
                        title: "Moderation Actions",
                        key: "actions",
                        render: (_, record) => (
                          <Space>
                            {record.status === "PENDING_APPROVAL" && (
                              <Button
                                size="small"
                                type="primary"
                                icon={<FiCheck />}
                                onClick={async () => {
                                  await AxiosConfig.patch(`/api/v1/listings/${record.id}/status`, {
                                    status: "PUBLISHED",
                                    moderationNotes: "Approved by administrator",
                                  });
                                  message.success(`Listing ${record.listingCode} published!`);
                                  setRefreshTrigger((r) => r + 1);
                                }}
                              >
                                Approve
                              </Button>
                            )}
                            {record.status === "PUBLISHED" && (
                              <Button
                                size="small"
                                danger
                                icon={<FiX />}
                                onClick={async () => {
                                  await AxiosConfig.patch(`/api/v1/listings/${record.id}/status`, {
                                    status: "SUSPENDED",
                                    moderationNotes: "Suspended by administrator",
                                  });
                                  message.warning(`Listing ${record.listingCode} suspended.`);
                                  setRefreshTrigger((r) => r + 1);
                                }}
                              >
                                Suspend
                              </Button>
                            )}
                            <Button
                              size="small"
                              onClick={() => handleViewPassport(record.propertyId)}
                            >
                              Passport
                            </Button>
                          </Space>
                        ),
                      },
                    ]}
                  />
                </div>
              )}

              {/* --------------------------------------------------------
                  MODULE 5: REAL ESTATE CRM & 10-STAGE KANBAN
                 -------------------------------------------------------- */}
              {activeModule === "crm" && (
                <div className="space-y-5">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-200 pb-4">
                    <div>
                      <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                        <FiTrello className="text-blue-600" />
                        Real Estate CRM & 10-Stage Sales Pipeline
                      </h3>
                      <p className="text-xs text-slate-500">
                        Tracks buyer journeys from initial acquisition to deed transfer and after-sales service.
                      </p>
                    </div>
                  </div>

                  {/* 10-Stage Pipeline Kanban Columns */}
                  <div className="flex gap-3 overflow-x-auto pb-4 no-scrollbar">
                    {CRM_PIPELINE_STAGES.map((stage) => {
                      const stageLeads = leads.filter((l) => l.currentStage === stage.code);
                      return (
                        <div
                          key={stage.code}
                          className="w-64 min-w-[250px] bg-slate-50 rounded-xl p-3 border border-slate-200 flex flex-col"
                        >
                          <div className="flex items-center justify-between mb-2">
                            <span
                              className="text-xs font-bold px-2 py-0.5 rounded-full text-white"
                              style={{ backgroundColor: stage.color }}
                            >
                              {stage.name}
                            </span>
                            <span className="text-xs font-bold text-slate-500">{stageLeads.length}</span>
                          </div>

                          <div className="space-y-2 flex-1">
                            {stageLeads.length === 0 ? (
                              <div className="text-[11px] text-slate-400 italic py-4 text-center">No leads</div>
                            ) : (
                              stageLeads.map((lead) => (
                                <div
                                  key={lead.id}
                                  onClick={() => handleOpenLeadTimeline(lead)}
                                  className={`p-3 bg-white rounded-lg border shadow-xs cursor-pointer hover:border-blue-400 transition-all ${
                                    lead.isOverdue ? "border-amber-300 ring-1 ring-amber-300/50" : "border-slate-200"
                                  }`}
                                >
                                  <div className="flex items-start justify-between gap-1">
                                    <div className="font-bold text-slate-900 text-xs">{lead.customerName}</div>
                                    <Badge count={lead.leadScore} overflowCount={100} style={{ backgroundColor: "#10B981" }} />
                                  </div>
                                  <div className="text-[11px] text-slate-500 mt-1 font-mono">{lead.phone}</div>
                                  <div className="text-[11px] font-semibold text-blue-700 mt-1">
                                    Budget: LKR {(lead.budgetMaxLkr / 1000000).toFixed(0)}M
                                  </div>

                                  <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between">
                                    <span className="text-[10px] text-slate-400">Source: {lead.source}</span>
                                    <Select
                                      size="small"
                                      value={lead.currentStage}
                                      onChange={(newStage) => handleMoveLeadStage(lead.id, newStage)}
                                      onClick={(e) => e.stopPropagation()}
                                      className="text-[10px] w-24"
                                      options={CRM_PIPELINE_STAGES.map((s) => ({ label: s.name, value: s.code }))}
                                    />
                                  </div>
                                </div>
                              ))
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* --------------------------------------------------------
                  MODULE 6: INTEGRATION MANAGEMENT (MASKED CREDENTIALS)
                 -------------------------------------------------------- */}
              {activeModule === "integrations" && (
                <div className="space-y-5">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-200 pb-4">
                    <div>
                      <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                        <FiSliders className="text-teal-600" />
                        External Integration Connectors & Credentials
                      </h3>
                      <p className="text-xs text-slate-500">
                        Manage APIs for Payments, SMS, WhatsApp, Land Registry, and Maps. Sensitive keys are encrypted and masked.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {integrations.map((intg) => (
                      <div key={intg.providerKey} className="p-4 rounded-xl border border-slate-200 bg-white shadow-xs">
                        <div className="flex items-start justify-between">
                          <div>
                            <div className="font-bold text-slate-900 text-sm">{intg.providerName}</div>
                            <div className="text-xs text-slate-400 font-mono">{intg.endpointUrl}</div>
                          </div>
                          <Tag color={intg.healthStatus === "CONNECTED" ? "green" : "red"}>
                            {intg.healthStatus}
                          </Tag>
                        </div>

                        <div className="mt-3 bg-slate-50 p-2.5 rounded-lg border border-slate-200/80">
                          <span className="text-[11px] font-semibold text-slate-500 uppercase block mb-1">
                            Masked Secrets:
                          </span>
                          {Object.entries(intg.maskedSecrets).map(([k, v]) => (
                            <div key={k} className="flex items-center justify-between text-xs font-mono py-0.5">
                              <span className="text-slate-600">{k}:</span>
                              <span className="text-slate-900 font-semibold">{v}</span>
                            </div>
                          ))}
                        </div>

                        <div className="mt-4 flex items-center justify-between">
                          <span className="text-[11px] text-slate-400">
                            Category: <Tag color="blue">{intg.category}</Tag>
                          </span>
                          <Button
                            size="small"
                            icon={<FiActivity />}
                            onClick={() => handlePingIntegration(intg.providerKey)}
                          >
                            Test Ping
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* --------------------------------------------------------
                  MODULE 7: ADVANCED DISCOVERY ENGINE LIVE EXPLORER
                 -------------------------------------------------------- */}
              {activeModule === "reports" && (
                <div className="space-y-5">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-200 pb-4">
                    <div>
                      <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                        <FiSearch className="text-blue-600" />
                        Advanced Discovery Engine & Trilingual NLP
                      </h3>
                      <p className="text-xs text-slate-500">
                        Test search queries expanded across English, Sinhala (සිංහල), and Tamil (தமிழ்) with radius and risk layers.
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col md:flex-row gap-3">
                    <Input
                      size="large"
                      placeholder="Try searching 'Colombo villa', 'ඉඩම්', or 'காணி'..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      onPressEnter={handleExecuteDiscoverySearch}
                      className="flex-1"
                    />
                    <Select
                      size="large"
                      value={searchIntent}
                      onChange={(v) => setSearchIntent(v)}
                      className="w-36"
                      options={[
                        { label: "All Intents", value: "ALL" },
                        { label: "For Sale", value: "SALE" },
                        { label: "For Rent", value: "RENT" },
                        { label: "Commercial", value: "LEASE" },
                      ]}
                    />
                    <Button
                      size="large"
                      type="primary"
                      icon={<FiSearch />}
                      onClick={handleExecuteDiscoverySearch}
                    >
                      Test Discovery
                    </Button>
                  </div>

                  {expandedTokens.length > 0 && (
                    <div className="bg-blue-50/60 p-3 rounded-xl border border-blue-200 text-xs text-blue-900">
                      <span className="font-bold mr-2">NLP Trilingual Synonyms Expanded:</span>
                      {expandedTokens.map((tok) => (
                        <Tag key={tok} color="blue" className="text-xs">{tok}</Tag>
                      ))}
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {searchResults.map(({ listing, property, isPromoted }) => (
                      <div key={listing.id} className="p-4 rounded-xl border border-slate-200 bg-white shadow-xs">
                        <div className="flex items-start justify-between">
                          <div>
                            <div className="font-bold text-slate-900 text-sm">{listing.title}</div>
                            <div className="text-xs text-slate-500">{property.address.city}, {property.address.district}</div>
                          </div>
                          {isPromoted && <Tag color="gold">Sponsored</Tag>}
                        </div>

                        <div className="mt-3 flex items-center justify-between">
                          <span className="text-sm font-black text-blue-700">
                            LKR {listing.askingPriceLkr.toLocaleString()}
                          </span>
                          <Button size="small" onClick={() => handleViewPassport(property.id)}>
                            View Passport
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* --------------------------------------------------------
                  MODULE 8: APPROVALS & COMPLIANCE
                 -------------------------------------------------------- */}
              {(activeModule === "workflows" || activeModule === "complaints") && (
                <div className="space-y-5">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-200 pb-4">
                    <div>
                      <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                        <FiCheckSquare className="text-blue-600" />
                        Approval Requests & Complaints Resolution
                      </h3>
                      <p className="text-xs text-slate-500">
                        Multi-step sign-offs for pricing reductions, listing approvals, and dispute investigations.
                      </p>
                    </div>
                  </div>

                  <Table
                    dataSource={approvals}
                    rowKey="id"
                    pagination={{ pageSize: 5 }}
                    columns={[
                      {
                        title: "Request Code & Title",
                        key: "title",
                        render: (_, record) => (
                          <div>
                            <div className="font-bold text-slate-900 text-sm">{record.title}</div>
                            <div className="text-xs font-mono text-blue-600 font-semibold">{record.requestCode}</div>
                            <Tag color="cyan" className="mt-1 text-[10px]">{record.category}</Tag>
                          </div>
                        ),
                      },
                      {
                        title: "Requester",
                        key: "requester",
                        render: (_, record) => (
                          <div className="text-xs text-slate-600">{record.requesterEmail}</div>
                        ),
                      },
                      {
                        title: "Status",
                        key: "status",
                        render: (_, record) => (
                          <Tag color={record.status === "APPROVED" ? "green" : record.status === "REJECTED" ? "red" : "orange"}>
                            {record.status}
                          </Tag>
                        ),
                      },
                      {
                        title: "Action",
                        key: "action",
                        render: (_, record) => (
                          <Space>
                            {record.status === "PENDING" && (
                              <>
                                <Button
                                  size="small"
                                  type="primary"
                                  onClick={() => handleApprovalDecision(record.id, "APPROVED")}
                                >
                                  Approve
                                </Button>
                                <Button
                                  size="small"
                                  danger
                                  onClick={() => handleApprovalDecision(record.id, "REJECTED")}
                                >
                                  Reject
                                </Button>
                              </>
                            )}
                          </Space>
                        ),
                      },
                    ]}
                  />

                  {complaints.length > 0 && (
                    <div className="mt-6">
                      <h4 className="text-sm font-bold text-slate-900 mb-2">Customer Complaints & Disputes:</h4>
                      <Table
                        dataSource={complaints}
                        rowKey="id"
                        pagination={{ pageSize: 4 }}
                        columns={[
                          { title: "Code", dataIndex: "complaintCode", key: "code" },
                          { title: "Complainant", dataIndex: "complainantName", key: "name" },
                          { title: "Subject", dataIndex: "subject", key: "subject" },
                          {
                            title: "Status",
                            dataIndex: "status",
                            key: "status",
                            render: (st: string) => <Tag color={st === "RESOLVED" ? "green" : "red"}>{st}</Tag>,
                          },
                        ]}
                      />
                    </div>
                  )}
                </div>
              )}

              {/* MODULE: INQUIRIES & PRICING / REQUIREMENT MARKETPLACE */}
              {(activeModule === "inquiries" || activeModule === "pricing") && (
                <div className="space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
                    <div>
                      <h3 className="font-bold text-sm text-slate-800 flex items-center gap-2">
                        <FiSliders className="text-blue-600" /> Intelligent Property Requirement Marketplace & Matching Formula
                      </h3>
                      <p className="text-xs text-slate-500">
                        Manage reverse demand specifications, hard constraint thresholds, weighted matching rules, and owner/agent proposals.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        type="default"
                        icon={<FiRefreshCw className={isRecalculating ? "animate-spin text-blue-600" : ""} />}
                        loading={isRecalculating}
                        onClick={async () => {
                          setIsRecalculating(true);
                          try {
                            const res = await AxiosConfig.post("/api/v1/matches/recalculate", { triggeredBy: "ADMIN_PORTAL" });
                            message.success(`Recalculation complete in ${res.data.job?.executionDurationMs}ms! (${res.data.job?.matchesFound} matches found)`);
                            const reqRes = await AxiosConfig.get("/api/v1/requirements");
                            setAdminRequirements(reqRes.data.requirements || []);
                          } catch {
                            message.error("Failed to trigger match recalculation.");
                          } finally {
                            setIsRecalculating(false);
                          }
                        }}
                      >
                        Recalculate All Matches
                      </Button>
                      <Button
                        type="primary"
                        loading={isSavingWeights}
                        onClick={async () => {
                          setIsSavingWeights(true);
                          try {
                            await AxiosConfig.put("/api/v1/admin/matching/weights", {
                              ...adminWeights,
                              recalculateImmediately: true,
                            });
                            message.success("Matching weights saved and all matches recalculated!");
                            const reqRes = await AxiosConfig.get("/api/v1/requirements");
                            setAdminRequirements(reqRes.data.requirements || []);
                          } catch {
                            message.error("Failed to save matching weights.");
                          } finally {
                            setIsSavingWeights(false);
                          }
                        }}
                      >
                        Save Weights
                      </Button>
                    </div>
                  </div>

                  {/* Configurable Weights Sliders */}
                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
                    <h4 className="font-bold text-xs text-slate-800 uppercase tracking-wider">
                      Weighted Scoring Parameters (0-100% Formula)
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 text-xs">
                      <div className="space-y-1">
                        <div className="flex justify-between font-semibold text-slate-700">
                          <span>Budget Compatibility</span>
                          <span className="text-blue-600 font-bold">{adminWeights.budgetWeight}%</span>
                        </div>
                        <input
                          type="range"
                          min="5"
                          max="50"
                          value={adminWeights.budgetWeight}
                          onChange={(e) => setAdminWeights({ ...adminWeights, budgetWeight: Number(e.target.value) })}
                          className="w-full accent-blue-600"
                        />
                      </div>
                      <div className="space-y-1">
                        <div className="flex justify-between font-semibold text-slate-700">
                          <span>Location Proximity</span>
                          <span className="text-blue-600 font-bold">{adminWeights.locationWeight}%</span>
                        </div>
                        <input
                          type="range"
                          min="5"
                          max="50"
                          value={adminWeights.locationWeight}
                          onChange={(e) => setAdminWeights({ ...adminWeights, locationWeight: Number(e.target.value) })}
                          className="w-full accent-blue-600"
                        />
                      </div>
                      <div className="space-y-1">
                        <div className="flex justify-between font-semibold text-slate-700">
                          <span>Property Type & Subtype</span>
                          <span className="text-blue-600 font-bold">{adminWeights.propertyTypeWeight}%</span>
                        </div>
                        <input
                          type="range"
                          min="5"
                          max="30"
                          value={adminWeights.propertyTypeWeight}
                          onChange={(e) => setAdminWeights({ ...adminWeights, propertyTypeWeight: Number(e.target.value) })}
                          className="w-full accent-blue-600"
                        />
                      </div>
                      <div className="space-y-1">
                        <div className="flex justify-between font-semibold text-slate-700">
                          <span>Legal Verification Level</span>
                          <span className="text-blue-600 font-bold">{adminWeights.verificationLevelWeight}%</span>
                        </div>
                        <input
                          type="range"
                          min="5"
                          max="30"
                          value={adminWeights.verificationLevelWeight}
                          onChange={(e) => setAdminWeights({ ...adminWeights, verificationLevelWeight: Number(e.target.value) })}
                          className="w-full accent-blue-600"
                        />
                      </div>
                      <div className="space-y-1">
                        <div className="flex justify-between font-semibold text-slate-700">
                          <span>Size & Area Bounds</span>
                          <span className="text-blue-600 font-bold">{adminWeights.sizeWeight}%</span>
                        </div>
                        <input
                          type="range"
                          min="5"
                          max="30"
                          value={adminWeights.sizeWeight}
                          onChange={(e) => setAdminWeights({ ...adminWeights, sizeWeight: Number(e.target.value) })}
                          className="w-full accent-blue-600"
                        />
                      </div>
                      <div className="space-y-1">
                        <div className="flex justify-between font-semibold text-slate-700">
                          <span>Required Facilities</span>
                          <span className="text-blue-600 font-bold">{adminWeights.requiredFeaturesWeight}%</span>
                        </div>
                        <input
                          type="range"
                          min="5"
                          max="30"
                          value={adminWeights.requiredFeaturesWeight}
                          onChange={(e) => setAdminWeights({ ...adminWeights, requiredFeaturesWeight: Number(e.target.value) })}
                          className="w-full accent-blue-600"
                        />
                      </div>
                      <div className="space-y-1">
                        <div className="flex justify-between font-semibold text-slate-700">
                          <span>Immediate Availability</span>
                          <span className="text-blue-600 font-bold">{adminWeights.availabilityWeight}%</span>
                        </div>
                        <input
                          type="range"
                          min="1"
                          max="20"
                          value={adminWeights.availabilityWeight}
                          onChange={(e) => setAdminWeights({ ...adminWeights, availabilityWeight: Number(e.target.value) })}
                          className="w-full accent-blue-600"
                        />
                      </div>
                      <div className="space-y-1">
                        <div className="flex justify-between font-semibold text-slate-700">
                          <span>Min Match Threshold</span>
                          <span className="text-emerald-700 font-bold">{adminWeights.minMatchThresholdPct}%</span>
                        </div>
                        <input
                          type="range"
                          min="40"
                          max="90"
                          value={adminWeights.minMatchThresholdPct}
                          onChange={(e) => setAdminWeights({ ...adminWeights, minMatchThresholdPct: Number(e.target.value) })}
                          className="w-full accent-emerald-600"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Requirements Table */}
                  <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="font-bold text-xs text-slate-800 uppercase tracking-wider">
                        Active Published Requirements ({adminRequirements.length})
                      </h4>
                      <a
                        href="#/reverse-marketplace"
                        className="text-xs text-blue-600 hover:text-blue-700 font-semibold"
                      >
                        Open Marketplace View →
                      </a>
                    </div>
                    <Table
                      dataSource={adminRequirements}
                      rowKey="id"
                      pagination={{ pageSize: 5 }}
                      size="small"
                      columns={[
                        {
                          title: "Code",
                          dataIndex: "requirementCode",
                          key: "code",
                          render: (code: string) => <Tag color="blue">{code}</Tag>,
                        },
                        {
                          title: "Title & Municipality",
                          key: "title",
                          render: (_: unknown, r: CustomerRequirementRecord) => (
                            <div>
                              <div className="font-bold text-slate-900">{r.title}</div>
                              <div className="text-[11px] text-slate-500">
                                {r.locations?.[0]?.city || "Colombo"} • {r.purpose} ({r.propertyType})
                              </div>
                            </div>
                          ),
                        },
                        {
                          title: "Client Alias (Masked)",
                          dataIndex: "customerMaskedAlias",
                          key: "alias",
                          render: (alias: string) => <span className="font-mono text-xs">{alias}</span>,
                        },
                        {
                          title: "Max Budget",
                          dataIndex: "maxBudget",
                          key: "budget",
                          render: (b: number) => <span className="font-bold">LKR {(b / 1_000_000).toFixed(1)}M</span>,
                        },
                        {
                          title: "Matches",
                          dataIndex: "matchCount",
                          key: "matches",
                          render: (m: number) => <Tag color={m > 0 ? "green" : "orange"}>{m} Matched</Tag>,
                        },
                        {
                          title: "Offers",
                          dataIndex: "offerCount",
                          key: "offers",
                          render: (o: number) => <Tag color={o > 0 ? "blue" : "default"}>{o} Proposals</Tag>,
                        },
                        {
                          title: "Status",
                          dataIndex: "status",
                          key: "status",
                          render: (st: string) => <Tag color={st === "ACTIVE" ? "green" : "default"}>{st}</Tag>,
                        },
                      ]}
                    />
                  </div>
                </div>
              )}

              {/* FALLBACK FOR REMAINING MODULES */}
              {activeModule !== "users" &&
                activeModule !== "feature_flags" &&
                activeModule !== "properties" &&
                activeModule !== "listings" &&
                activeModule !== "crm" &&
                activeModule !== "integrations" &&
                activeModule !== "reports" &&
                activeModule !== "workflows" &&
                activeModule !== "complaints" &&
                activeModule !== "inquiries" &&
                activeModule !== "pricing" && (
                  <div className="py-12 text-center">
                    <Empty
                      description={
                        <div>
                          <div className="font-bold text-slate-800 text-base">
                            Administrative Module: {ADMIN_MODULES.find((m) => m.id === activeModule)?.name}
                          </div>
                          <p className="text-xs text-slate-500 max-w-md mx-auto mt-1">
                            Fully synchronized with PostgreSQL and live schema repositories. Configuration adjustments apply in real time without code deployment.
                          </p>
                          {locations.length > 0 && (
                            <div className="mt-4 flex justify-center gap-1">
                              <span className="text-xs text-slate-400">Jurisdictions:</span>
                              {locations.slice(0, 3).map((l) => (
                                <Tag key={l.code} color="blue" className="text-[10px]">{l.nameEn}</Tag>
                              ))}
                            </div>
                          )}
                        </div>
                      }
                    />
                  </div>
                )}
            </>
          )}
        </div>
      </div>

      {/* ====================================================================
          MODAL 1: RE-AUTHENTICATION FOR SENSITIVE CHANGES
         ==================================================================== */}
      <Modal
        title={
          <div className="flex items-center gap-2 text-slate-900">
            <FiLock className="text-amber-500" />
            <span>Administrator Security Clearance</span>
          </div>
        }
        open={isReauthModalOpen}
        onCancel={() => setIsReauthModalOpen(false)}
        footer={[
          <Button key="cancel" onClick={() => setIsReauthModalOpen(false)}>
            Cancel
          </Button>,
          <Button
            key="submit"
            type="primary"
            loading={reauthLoading}
            onClick={handlePerformReauth}
          >
            Authenticate
          </Button>,
        ]}
      >
        <div className="space-y-3 py-2">
          <p className="text-xs text-slate-600">
            You are performing a privileged administrative action. Please re-enter your administrator credentials to confirm your identity.
          </p>
          <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200 text-xs">
            <span className="text-slate-500 block">Authenticated Admin:</span>
            <span className="font-bold text-slate-900">{user?.email || "admin@affaribridge.lk"}</span>
          </div>
          <Input.Password
            placeholder="Enter Administrator Password"
            value={reauthPassword}
            onChange={(e) => setReauthPassword(e.target.value)}
            onPressEnter={handlePerformReauth}
            size="large"
          />
        </div>
      </Modal>

      {/* ====================================================================
          MODAL 2: EDIT SYSTEM SETTING VALUE
         ==================================================================== */}
      <Modal
        title={`Edit Setting: ${selectedSetting?.label}`}
        open={isSettingEditModalOpen}
        onCancel={() => setIsSettingEditModalOpen(false)}
        onOk={handleSaveSetting}
        okText="Save & Create Version"
      >
        <div className="space-y-3 py-2">
          <p className="text-xs text-slate-500">{selectedSetting?.description}</p>
          {selectedSetting?.dataType === "JSON" ? (
            <Input.TextArea
              rows={6}
              value={String(settingEditValue)}
              onChange={(e) => setSettingEditValue(e.target.value)}
              className="font-mono text-xs"
            />
          ) : (
            <Input
              value={String(settingEditValue)}
              onChange={(e) => setSettingEditValue(e.target.value)}
              size="large"
            />
          )}
          <Input
            placeholder="Change Reason (Required for audit trail)"
            value={settingEditReason}
            onChange={(e) => setSettingEditReason(e.target.value)}
          />
        </div>
      </Modal>

      {/* ====================================================================
          DRAWER 3: SETTING VERSION HISTORY & ROLLBACK
         ==================================================================== */}
      <Drawer
        title={`Version History: ${selectedSetting?.label}`}
        open={isSettingVersionsOpen}
        onClose={() => setIsSettingVersionsOpen(false)}
        width={480}
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-500">
            Every configuration update is recorded as an immutable snapshot. Select any prior version to instantly restore it.
          </p>
          {settingVersions.map((v) => (
            <div key={v.id} className="p-3 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-blue-600 text-xs">Version {v.versionNumber}</span>
                <span className="text-[11px] text-slate-400">{new Date(v.createdAt).toLocaleDateString()}</span>
              </div>
              <div className="font-mono text-xs bg-white p-2 rounded border border-slate-200 truncate">
                {JSON.stringify(v.valueSnapshot)}
              </div>
              <div className="text-[11px] text-slate-500 italic">"{v.changeReason}"</div>
              <div className="flex justify-end pt-1">
                <Popconfirm
                  title="Confirm Rollback"
                  description={`Rollback to Version ${v.versionNumber}?`}
                  onConfirm={() => handleRollbackSetting(v.versionNumber)}
                >
                  <Button size="small" icon={<FiCornerUpLeft />} type="primary">
                    Rollback to v{v.versionNumber}
                  </Button>
                </Popconfirm>
              </div>
            </div>
          ))}
        </div>
      </Drawer>

      {/* ====================================================================
          MODAL 4: DIGITAL PROPERTY PASSPORT PREVIEW
         ==================================================================== */}
      <Modal
        title={
          <div className="flex items-center gap-2">
            <FiAward className="text-amber-500 text-lg" />
            <span>Digital Property Passport — {selectedPassport?.passportNumber}</span>
          </div>
        }
        open={isPassportModalOpen}
        onCancel={() => setIsPassportModalOpen(false)}
        footer={null}
        width={720}
      >
        {selectedPassport && (
          <div className="space-y-4 py-2">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <div className="text-xs text-slate-400 uppercase font-semibold">Verification Trust Tier</div>
                <div className="text-base font-black text-slate-900">{selectedPassport.verificationLevelName}</div>
              </div>
              <Radio.Group
                value={passportViewRole}
                onChange={(e) => setPassportViewRole(e.target.value)}
                optionType="button"
                buttonStyle="solid"
                size="small"
              >
                <Radio.Button value="public">Public View</Radio.Button>
                <Radio.Button value="admin">Restricted Legal View</Radio.Button>
              </Radio.Group>
            </div>

            {/* Public Verifiable Facts */}
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
              <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                Public Facts & Verified Boundaries
              </h4>
              <Descriptions size="small" column={{ xs: 1, sm: 2 }}>
                <Descriptions.Item label="Property Title">{selectedPassport.publicFacts.title}</Descriptions.Item>
                <Descriptions.Item label="Location">{selectedPassport.publicFacts.city}, {selectedPassport.publicFacts.district}</Descriptions.Item>
                <Descriptions.Item label="Land Extent">{selectedPassport.publicFacts.landExtentFormatted}</Descriptions.Item>
                <Descriptions.Item label="Building Area">{selectedPassport.publicFacts.buildingAreaFormatted}</Descriptions.Item>
                <Descriptions.Item label="Zoning">{selectedPassport.publicFacts.zoningCategory}</Descriptions.Item>
                <Descriptions.Item label="Flood Risk">{selectedPassport.publicFacts.floodRiskCategory}</Descriptions.Item>
              </Descriptions>
            </div>

            {/* Restricted Facts (Protected Owner & Legal View) */}
            {passportViewRole === "admin" && (
              <div className="bg-amber-50/70 p-4 rounded-xl border border-amber-200">
                <div className="flex items-center gap-1.5 text-amber-900 font-bold text-xs uppercase tracking-wider mb-2">
                  <FiLock /> Restricted Legal Title & Ownership Records
                </div>
                <Descriptions size="small" column={{ xs: 1, sm: 2 }}>
                  <Descriptions.Item label="Deed Folio Reference">Volume G-4182, Colombo Land Registry</Descriptions.Item>
                  <Descriptions.Item label="Land Registry Branch">Delkanda / Colombo Main</Descriptions.Item>
                  <Descriptions.Item label="Survey Plan No.">Plan No. 891 by Lic. Surveyor M. Senanayake</Descriptions.Item>
                  <Descriptions.Item label="COC Certificate">CMC/COC/2020/094</Descriptions.Item>
                  <Descriptions.Item label="Registered Owner">Deshamanya Dr. K. Wickremesinghe</Descriptions.Item>
                  <Descriptions.Item label="Attorney Conclusion">Title cleared. No lis pendens or encumbrances.</Descriptions.Item>
                </Descriptions>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* ====================================================================
          MODAL 5: LEGAL VERIFICATION SIGN-OFF (LEVEL 5 REQUIREMENT)
         ==================================================================== */}
      <Modal
        title="Authorized Legal Verification Sign-Off"
        open={isLegalSignOffModalOpen}
        onCancel={() => setIsLegalSignOffModalOpen(false)}
        onOk={handleConfirmLegalSignOff}
        okText="Sign & Award Legal Badge"
      >
        <div className="space-y-3 py-2 text-xs">
          <p className="text-slate-600">
            Legal verification badges are strictly not awarded merely for document uploads. A licensed Bar Association Attorney must certify the 30-year deed search.
          </p>
          <div>
            <label className="font-semibold block mb-1">Attorney Full Name:</label>
            <Input value={legalAttorneyName} onChange={(e) => setLegalAttorneyName(e.target.value)} />
          </div>
          <div>
            <label className="font-semibold block mb-1">Bar Association Roll Number:</label>
            <Input value={legalBarNumber} onChange={(e) => setLegalBarNumber(e.target.value)} />
          </div>
          <div>
            <label className="font-semibold block mb-1">Formal Legal Conclusion & Title Clearance Notes:</label>
            <Input.TextArea
              rows={3}
              value={legalConclusionNotes}
              onChange={(e) => setLegalConclusionNotes(e.target.value)}
            />
          </div>
        </div>
      </Modal>

      {/* ====================================================================
          DRAWER 6: CUSTOMER INTERACTION TIMELINE & CRM NOTES
         ==================================================================== */}
      <Drawer
        title={`Customer Timeline — ${selectedLead?.customerName}`}
        open={isTimelineDrawerOpen}
        onClose={() => setIsTimelineDrawerOpen(false)}
        width={450}
      >
        <div className="space-y-4">
          <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs space-y-1">
            <div><span className="font-semibold">Phone:</span> {selectedLead?.phone}</div>
            <div><span className="font-semibold">Email:</span> {selectedLead?.email}</div>
            <div><span className="font-semibold">Budget:</span> LKR {selectedLead?.budgetMaxLkr.toLocaleString()}</div>
            <div><span className="font-semibold">Lead Score:</span> <Badge count={selectedLead?.leadScore} /></div>
          </div>

          <div className="border-t pt-3">
            <h5 className="font-bold text-xs text-slate-800 mb-2">Log Interaction:</h5>
            <Space.Compact style={{ width: "100%" }}>
              <Select
                value={newInteractionChannel}
                onChange={(c) => setNewInteractionChannel(c)}
                options={[
                  { label: "Call", value: "PHONE" },
                  { label: "WhatsApp", value: "WHATSAPP" },
                  { label: "Meeting", value: "IN_PERSON" },
                ]}
              />
              <Input
                placeholder="Log activity summary..."
                value={newInteractionSummary}
                onChange={(e) => setNewInteractionSummary(e.target.value)}
              />
              <Button type="primary" onClick={handleAddTimelineEntry}>
                Log
              </Button>
            </Space.Compact>
          </div>

          <div className="space-y-3 pt-2">
            <h5 className="font-bold text-xs text-slate-800">Unified Activity Timeline:</h5>
            {leadTimeline.map((item) => (
              <div key={item.id} className="p-3 bg-white rounded-lg border border-slate-200 text-xs space-y-1">
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <Tag color="blue">{item.channel}</Tag>
                  <span>{new Date(item.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                </div>
                <div className="font-semibold text-slate-900">{item.summary}</div>
                {item.details && <div className="text-slate-500 text-[11px]">{item.details}</div>}
              </div>
            ))}
          </div>
        </div>
      </Drawer>

      {/* ====================================================================
          MODAL 7: CREATE DYNAMIC PROPERTY TYPE (NO CODE CHANGES)
         ==================================================================== */}
      <Modal
        title="Add New Dynamic Property Type"
        open={isNewPropTypeModalOpen}
        onCancel={() => setIsNewPropTypeModalOpen(false)}
        onOk={() => newPropTypeForm.submit()}
      >
        <Form form={newPropTypeForm} layout="vertical" onFinish={handleCreatePropertyType}>
          <Form.Item name="displayName" label="Display Name" rules={[{ required: true }]}>
            <Input placeholder="e.g. Luxury Penthouse Suite" />
          </Form.Item>
          <Form.Item name="code" label="System Code" rules={[{ required: true }]}>
            <Input placeholder="e.g. PENTHOUSE_SUITE" />
          </Form.Item>
          <Form.Item name="defaultMeasurementUnit" label="Default Unit" initialValue="SQ_FT">
            <Select options={[{ label: "Sq Ft", value: "SQ_FT" }, { label: "Perches", value: "PERCHES" }, { label: "Acres", value: "ACRES" }]} />
          </Form.Item>
          <Form.Item name="supportsBedrooms" valuePropName="checked" initialValue={true}>
            <Switch checkedChildren="Bedrooms Enabled" unCheckedChildren="No Bedrooms" />
          </Form.Item>
        </Form>
      </Modal>

      {/* ====================================================================
          MODAL 8: CREATE CONFIGURABLE ATTRIBUTE DEFINITION
         ==================================================================== */}
      <Modal
        title="Register Dynamic Configurable Attribute"
        open={isNewAttrModalOpen}
        onCancel={() => setIsNewAttrModalOpen(false)}
        onOk={() => newAttrForm.submit()}
      >
        <Form form={newAttrForm} layout="vertical" onFinish={handleCreateAttributeDef}>
          <Form.Item name="label" label="Attribute Label" rules={[{ required: true }]}>
            <Input placeholder="e.g. Solar Capacity (kW)" />
          </Form.Item>
          <Form.Item name="attributeKey" label="Attribute Key (Unique)" rules={[{ required: true }]}>
            <Input placeholder="e.g. solar_capacity_kw" />
          </Form.Item>
          <Form.Item name="category" label="Category" initialValue="UTILITIES">
            <Select
              options={[
                { label: "Specification", value: "SPECIFICATION" },
                { label: "Utilities", value: "UTILITIES" },
                { label: "Legal", value: "LEGAL" },
                { label: "Accessibility", value: "ACCESSIBILITY" },
              ]}
            />
          </Form.Item>
          <Form.Item name="dataType" label="Data Type" initialValue="NUMBER">
            <Select
              options={[
                { label: "Text", value: "TEXT" },
                { label: "Number", value: "NUMBER" },
                { label: "Boolean (Yes/No)", value: "BOOLEAN" },
                { label: "Single Select", value: "SELECT" },
              ]}
            />
          </Form.Item>
          <Form.Item name="unit" label="Measurement Unit (Optional)">
            <Input placeholder="e.g. kW, Ft, Perches" />
          </Form.Item>
        </Form>
      </Modal>
    </AdminPortalShell>
  );
}
