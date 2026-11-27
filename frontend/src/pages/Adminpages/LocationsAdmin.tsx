import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  App as AntdApp,
  Button,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Switch,
  Tabs,
  Tooltip,
} from "antd";
import {
  FiArrowDown,
  FiArrowUp,
  FiCheck,
  FiEdit2,
  FiExternalLink,
  FiPlus,
  FiSave,
  FiTrash2,
  FiUpload,
} from "react-icons/fi";
import AxiosConfig from "../../Context/AxiosConfig";
import AdminPortalShell from "../../components/AdminPortalShell";
import {
  DEFAULT_LOCATION_CAROUSEL_SETTINGS,
  LOCATION_DESIGN_PREVIEWS,
  LOCATION_IMAGE_PRESETS,
  slugifyLocation,
  type AffariLocationPage,
  type LocationCarouselSettings,
  type LocationDesignTemplate,
  type LocationHighlightCard,
  type LocationMetricItem,
  type LocationPropertyItem,
} from "../../../../shared/locationPagesHelpers";
import { PROPERTY_TYPES } from "../../../../shared/affariDomain";

interface LocationsCmsResponse {
  settings: LocationCarouselSettings;
  locations: AffariLocationPage[];
}

function buildBlankLocation(order: number): AffariLocationPage {
  const id = `loc-new-${Date.now()}`;
  return {
    id,
    slug: "",
    name: "",
    district: "Colombo",
    regionTag: "Signature Residential Corridor",
    designTemplate: order % 2 === 0 ? "skyline-complex" : "architectural-haven",
    active: true,
    displayOrder: order,
    cardSubtitle:
      "Curated verified residences, architectural plots, and prime investments in this location.",
    cardImage: LOCATION_IMAGE_PRESETS[0].url,
    startingPriceLabel: "From LKR 35,000,000",
    startingPriceLkr: 35_000_000,
    propertyCountLabel: "10 Verified Listings",
    hero: {
      eyebrow: "SIGNATURE PRECINCT",
      displayTitle: "NEW LOCATION",
      subtitle:
        "Verified residences, clear-title land, and bespoke real estate advisory tailored to this neighbourhood.",
      rightQuote: "Turning Dreams into Reality, One Verified Property at a Time",
      ctaLabel: "Browse Properties",
      ctaTarget: "#location-inventory",
      trustText: "Trusted by local & overseas Sri Lankan buyers with independent due diligence",
      tourBadgeText: "3D TOUR · EXPLORE PRECINCT ·",
      heroImage: LOCATION_IMAGE_PRESETS[0].url,
      accentColor: "#1D4ED8",
    },
    highlightCards: [
      {
        id: `hl-${Date.now()}-1`,
        badgeLabel: "Verified Residences",
        title: "Comfortable accommodation",
        description: "Architect-designed homes with 30-year independent title verification.",
        image: LOCATION_IMAGE_PRESETS[0].url,
      },
      {
        id: `hl-${Date.now()}-2`,
        badgeLabel: "Daily Convenience",
        title: "Shops and cafes",
        description: "Supermarkets, dining avenues, schools, and private clinics nearby.",
        image: LOCATION_IMAGE_PRESETS[8].url,
      },
      {
        id: `hl-${Date.now()}-3`,
        badgeLabel: "Parks & Leisure",
        title: "Green parks & trails",
        description: "Calm residential streets, jogging paths, and open family spaces.",
        image: LOCATION_IMAGE_PRESETS[4].url,
      },
      {
        id: `hl-${Date.now()}-4`,
        badgeLabel: "Concierge & Care",
        title: "Service and reception",
        description: "End-to-end transaction coordination and overseas property care.",
        image: LOCATION_IMAGE_PRESETS[7].url,
      },
    ],
    metrics: [
      { id: `m-${Date.now()}-1`, label: "Land Benchmark", value: "LKR 4.5M – 8.0M", detail: "Per perch (indicative)" },
      { id: `m-${Date.now()}-2`, label: "Rental Yield", value: "6.5% – 8.0%", detail: "Long-term annual estimate" },
      { id: `m-${Date.now()}-3`, label: "Connectivity", value: "15 mins", detail: "To central commercial hub" },
      { id: `m-${Date.now()}-4`, label: "Due Diligence", value: "100% Independent", detail: "Attorney & engineer checks" },
    ],
    neighbourhood: {
      overview:
        "Describe this neighbourhood's lifestyle appeal, buyer profile, zoning strengths, and investment trajectory.",
      lifestyleHighlights: [
        "Quiet residential avenues with modern family amenities",
        "Strong capital preservation and resale liquidity",
      ],
      infrastructureHighlights: [
        "Carpeted road access with reliable water, CEB power, and fibre internet",
        "Close to expressway interchanges, international schools, and healthcare",
      ],
      legalAdvisoryNote:
        "All title checks are performed by independent Sri Lankan Attorneys-at-Law with zero referral commissions charged by Affari Bridge.",
    },
    properties: [
      {
        id: `lp-${Date.now()}-1`,
        code: "AB-LOC-101",
        title: "Contemporary 4-Bedroom Architectural Residence",
        intent: "BUY",
        propertyType: "Residential House",
        priceLkr: 65_000_000,
        priceLabel: "LKR 65,000,000",
        bedrooms: 4,
        bathrooms: 4,
        areaSqFt: 3400,
        landPerches: 12,
        verificationStatus: "Attorney Title Checked",
        summary: "Modern architectural villa with double-glazed sliding doors, landscaped garden, and clear title.",
        image: LOCATION_IMAGE_PRESETS[0].url,
        featured: true,
      },
    ],
    updatedAt: new Date().toISOString(),
  };
}

export default function LocationsAdmin() {
  const { message } = AntdApp.useApp();
  const [locations, setLocations] = useState<AffariLocationPage[]>([]);
  const [settings, setSettings] = useState<LocationCarouselSettings>(
    DEFAULT_LOCATION_CAROUSEL_SETTINGS
  );
  const [loading, setLoading] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);
  const [searchText, setSearchText] = useState("");

  // Editor modal state
  const [editorOpen, setEditorOpen] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [draft, setDraft] = useState<AffariLocationPage | null>(null);
  const [savingDraft, setSavingDraft] = useState(false);
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);

  const loadLocations = useCallback(async () => {
    setLoading(true);
    try {
      const res = await AxiosConfig.get<LocationsCmsResponse>(
        "/api/affari/locations?includeInactive=1"
      );
      if (res.data?.locations) setLocations(res.data.locations);
      if (res.data?.settings) setSettings(res.data.settings);
    } catch {
      message.error("Failed to load location pages.");
    } finally {
      setLoading(false);
    }
  }, [message]);

  useEffect(() => {
    void loadLocations();
  }, [loadLocations]);

  const uploadImage = async (file: File, key: string, onUrl: (url: string) => void) => {
    setUploadingKey(key);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await AxiosConfig.post<{ secure_url?: string; url?: string }>(
        "/api/upload",
        fd
      );
      const uploadedUrl = res.data?.secure_url || res.data?.url;
      if (uploadedUrl) {
        onUrl(uploadedUrl);
        message.success("Image uploaded.");
        return;
      }
      throw new Error("No upload URL returned");
    } catch {
      // Fallback to data URL preview if upload proxy unavailable
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          onUrl(reader.result);
          message.info("Image loaded locally.");
        }
      };
      reader.readAsDataURL(file);
    } finally {
      setUploadingKey(null);
    }
  };

  const openCreateModal = () => {
    setIsCreating(true);
    setDraft(buildBlankLocation(locations.length));
    setEditorOpen(true);
  };

  const openEditModal = (loc: AffariLocationPage) => {
    setIsCreating(false);
    setDraft(JSON.parse(JSON.stringify(loc)) as AffariLocationPage);
    setEditorOpen(true);
  };

  const handleSaveDraft = async () => {
    if (!draft) return;
    if (!draft.name.trim()) {
      message.warning("Please enter a Location Name.");
      return;
    }
    setSavingDraft(true);
    try {
      if (isCreating) {
        const res = await AxiosConfig.post<{ message?: string; locations?: AffariLocationPage[] }>(
          "/api/affari/locations",
          draft
        );
        if (res.data?.locations) setLocations(res.data.locations);
        message.success(res.data?.message || "Location page created.");
      } else {
        const res = await AxiosConfig.put<{ message?: string; locations?: AffariLocationPage[] }>(
          `/api/affari/locations/${encodeURIComponent(draft.id)}`,
          draft
        );
        if (res.data?.locations) setLocations(res.data.locations);
        message.success(res.data?.message || "Location page saved.");
      }
      setEditorOpen(false);
      setDraft(null);
    } catch {
      message.error("Could not save location page.");
    } finally {
      setSavingDraft(false);
    }
  };

  const handleQuickTemplateToggle = async (
    loc: AffariLocationPage,
    nextTemplate: LocationDesignTemplate
  ) => {
    try {
      const res = await AxiosConfig.put<{ locations?: AffariLocationPage[] }>(
        `/api/affari/locations/${encodeURIComponent(loc.id)}`,
        { ...loc, designTemplate: nextTemplate }
      );
      if (res.data?.locations) setLocations(res.data.locations);
      message.success(`Switched "${loc.name}" to ${LOCATION_DESIGN_PREVIEWS[nextTemplate].label}`);
    } catch {
      message.error("Failed to switch design template.");
    }
  };

  const handleToggleActive = async (loc: AffariLocationPage, nextActive: boolean) => {
    try {
      const res = await AxiosConfig.put<{ locations?: AffariLocationPage[] }>(
        `/api/affari/locations/${encodeURIComponent(loc.id)}`,
        { ...loc, active: nextActive }
      );
      if (res.data?.locations) setLocations(res.data.locations);
      message.success(nextActive ? "Location published." : "Location hidden from front page.");
    } catch {
      message.error("Failed to update visibility.");
    }
  };

  const handleMove = async (fromIndex: number, toIndex: number) => {
    if (toIndex < 0 || toIndex >= locations.length) return;
    try {
      const res = await AxiosConfig.put<{ locations?: AffariLocationPage[] }>(
        "/api/affari/locations/reorder",
        { fromIndex, toIndex }
      );
      if (res.data?.locations) setLocations(res.data.locations);
      message.success("Carousel order updated.");
    } catch {
      message.error("Failed to reorder locations.");
    }
  };

  const handleDelete = async (loc: AffariLocationPage) => {
    try {
      const res = await AxiosConfig.delete<{ message?: string; locations?: AffariLocationPage[] }>(
        `/api/affari/locations/${encodeURIComponent(loc.id)}`
      );
      if (res.data?.locations) setLocations(res.data.locations);
      message.success(res.data?.message || "Location deleted.");
    } catch (err: unknown) {
      const errMsg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        "Could not delete location.";
      message.error(errMsg);
    }
  };

  const handleSaveSettings = async () => {
    setSavingSettings(true);
    try {
      const res = await AxiosConfig.put<{
        message?: string;
        settings?: LocationCarouselSettings;
      }>("/api/affari/locations/settings", settings);
      if (res.data?.settings) setSettings(res.data.settings);
      message.success(res.data?.message || "Front-page carousel settings saved.");
    } catch {
      message.error("Failed to save carousel settings.");
    } finally {
      setSavingSettings(false);
    }
  };

  const filtered = locations.filter((l) => {
    const q = searchText.trim().toLowerCase();
    if (!q) return true;
    return (
      l.name.toLowerCase().includes(q) ||
      l.district.toLowerCase().includes(q) ||
      l.slug.toLowerCase().includes(q)
    );
  });

  const skylineCount = locations.filter((l) => l.designTemplate === "skyline-complex").length;
  const havenCount = locations.filter((l) => l.designTemplate === "architectural-haven").length;
  const totalProperties = locations.reduce((acc, l) => acc + l.properties.length, 0);

  return (
    <AdminPortalShell
      sectionTitle="Locations"
      stats={[
        { label: "Total Locations", value: locations.length },
        {
          label: "Live Active",
          value: locations.filter((l) => l.active !== false).length,
          tone: "green",
        },
        { label: "Skyline (D1) / Haven (D2)", value: `${skylineCount} / ${havenCount}`, tone: "navy" },
        { label: "Included Properties", value: totalProperties },
      ]}
      primaryAction={{
        label: "Add Location",
        icon: <FiPlus />,
        onClick: openCreateModal,
        testId: "add-location-btn",
      }}
    >
      <Tabs
        defaultActiveKey="locations"
        items={[
          {
            key: "locations",
            label: "Locations & Landing Pages",
            children: (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <Input
                    placeholder="Filter locations by name, district, or slug..."
                    value={searchText}
                    onChange={(e) => setSearchText(e.target.value)}
                    allowClear
                    className="sm:max-w-sm"
                  />
                  <p className="text-xs text-slate-500 m-0">
                    Reorder items to change their sequence in the front-page sliding coverflow carousel.
                  </p>
                </div>

                {loading ? (
                  <div className="py-12 text-center text-sm text-slate-500">
                    Loading location pages...
                  </div>
                ) : (
                  <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
                    {filtered.map((loc, idx) => (
                      <div
                        key={loc.id}
                        className="p-4 bg-white hover:bg-slate-50/70 transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                      >
                        <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                          <img
                            src={loc.cardImage || loc.hero.heroImage}
                            alt={loc.name}
                            className="w-20 h-16 rounded-xl object-cover border border-slate-200 shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-sm font-bold text-[#0F1E3D] m-0 truncate">
                                {loc.name}
                              </h3>
                              <span className="text-[11px] font-mono text-slate-500">
                                /locations/{loc.slug}
                              </span>
                            </div>
                            <p className="text-xs text-slate-600 m-0 mt-0.5">
                              {loc.district} · {loc.startingPriceLabel} · {loc.properties.length}{" "}
                              properties · {loc.highlightCards.length} highlight cards
                            </p>

                            {/* Quick Design Template Switcher */}
                            <div className="mt-2 flex flex-wrap items-center gap-2">
                              <span className="text-[11px] font-semibold text-slate-500">
                                Design:
                              </span>
                              {(["skyline-complex", "architectural-haven"] as const).map((tpl) => {
                                const activeTpl = loc.designTemplate === tpl;
                                return (
                                  <button
                                    key={tpl}
                                    type="button"
                                    onClick={() =>
                                      !activeTpl && handleQuickTemplateToggle(loc, tpl)
                                    }
                                    className={`px-2.5 py-0.5 rounded-md text-[11px] font-semibold border transition-colors cursor-pointer ${
                                      activeTpl
                                        ? "bg-[#0F1E3D] text-white border-[#0F1E3D]"
                                        : "bg-white text-slate-600 border-slate-200 hover:border-[#1D4ED8]"
                                    }`}
                                  >
                                    {tpl === "skyline-complex"
                                      ? "Design 1 · Skyline"
                                      : "Design 2 · Haven"}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        </div>

                        {/* Actions */}
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <Tooltip title="Show / Hide on Front Page">
                            <Switch
                              size="small"
                              checked={loc.active !== false}
                              onChange={(val) => handleToggleActive(loc, val)}
                            />
                          </Tooltip>

                          <div className="flex items-center border border-slate-200 rounded-lg overflow-hidden">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => handleMove(idx, idx - 1)}
                              aria-label="Move up"
                              className="w-8 h-8 flex items-center justify-center bg-white hover:bg-slate-100 text-slate-600 disabled:opacity-35 cursor-pointer border-0"
                            >
                              <FiArrowUp className="text-xs" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === filtered.length - 1}
                              onClick={() => handleMove(idx, idx + 1)}
                              aria-label="Move down"
                              className="w-8 h-8 flex items-center justify-center bg-white hover:bg-slate-100 text-slate-600 disabled:opacity-35 cursor-pointer border-0 border-l border-slate-200"
                            >
                              <FiArrowDown className="text-xs" />
                            </button>
                          </div>

                          <Link
                            to={`/locations/${loc.slug}`}
                            className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:border-[#1D4ED8] text-xs font-semibold text-slate-700 hover:text-[#1D4ED8] no-underline"
                          >
                            <FiExternalLink className="text-xs" />
                            <span>View</span>
                          </Link>

                          <Button
                            size="small"
                            type="primary"
                            icon={<FiEdit2 />}
                            onClick={() => openEditModal(loc)}
                          >
                            Edit All
                          </Button>

                          <Popconfirm
                            title={`Delete "${loc.name}"?`}
                            description="This removes the location card and its dedicated landing page."
                            onConfirm={() => handleDelete(loc)}
                            okText="Delete"
                            okButtonProps={{ danger: true }}
                          >
                            <Button size="small" danger icon={<FiTrash2 />} />
                          </Popconfirm>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ),
          },
          {
            key: "carousel-settings",
            label: "Front-Page Carousel Settings",
            children: (
              <div className="max-w-2xl space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Section Eyebrow
                  </label>
                  <Input
                    value={settings.sectionEyebrow}
                    onChange={(e) =>
                      setSettings({ ...settings, sectionEyebrow: e.target.value })
                    }
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Section Heading
                  </label>
                  <Input
                    value={settings.sectionTitle}
                    onChange={(e) =>
                      setSettings({ ...settings, sectionTitle: e.target.value })
                    }
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Section Subtitle
                  </label>
                  <Input.TextArea
                    rows={3}
                    value={settings.sectionSubtitle}
                    onChange={(e) =>
                      setSettings({ ...settings, sectionSubtitle: e.target.value })
                    }
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  <div className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200 bg-slate-50">
                    <div>
                      <p className="text-xs font-bold text-[#0F1E3D] m-0">Auto-Slide Carousel</p>
                      <p className="text-[11px] text-slate-500 m-0">
                        Automatically rotate featured location cards
                      </p>
                    </div>
                    <Switch
                      checked={settings.autoSlide}
                      onChange={(checked) => setSettings({ ...settings, autoSlide: checked })}
                    />
                  </div>
                  <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50">
                    <label className="block text-xs font-bold text-[#0F1E3D] mb-1">
                      Slide Interval (ms)
                    </label>
                    <InputNumber
                      min={2500}
                      max={15000}
                      step={500}
                      value={settings.autoSlideMs}
                      onChange={(val) =>
                        setSettings({ ...settings, autoSlideMs: Number(val) || 5500 })
                      }
                      className="w-full"
                    />
                  </div>
                </div>
                <Button
                  type="primary"
                  icon={<FiSave />}
                  loading={savingSettings}
                  onClick={handleSaveSettings}
                >
                  Save Carousel Settings
                </Button>
              </div>
            ),
          },
        ]}
      />

      {/* Full Location CMS Editor Modal */}
      <Modal
        open={editorOpen && Boolean(draft)}
        onCancel={() => {
          setEditorOpen(false);
          setDraft(null);
        }}
        title={
          <span className="font-bold text-[#0F1E3D]">
            {isCreating ? "Create New Location Page" : `Edit Location · ${draft?.name || ""}`}
          </span>
        }
        width="min(1060px, calc(100vw - 24px))"
        centered
        footer={[
          <Button
            key="cancel"
            onClick={() => {
              setEditorOpen(false);
              setDraft(null);
            }}
          >
            Cancel
          </Button>,
          <Button
            key="save"
            type="primary"
            icon={<FiSave />}
            loading={savingDraft}
            onClick={handleSaveDraft}
          >
            {isCreating ? "Create Location Page" : "Save All Changes"}
          </Button>,
        ]}
      >
        {draft && (
          <Tabs
            defaultActiveKey="identity"
            items={[
              {
                key: "identity",
                label: "1. Identity & Design Style",
                children: (
                  <div className="space-y-5 max-h-[65vh] overflow-y-auto pr-1">
                    {/* Visual Design Template Picker Showing Both Uploaded References */}
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                        Location Landing Page Design Template (Switch Anytime)
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {(["skyline-complex", "architectural-haven"] as const).map((tplKey) => {
                          const meta = LOCATION_DESIGN_PREVIEWS[tplKey];
                          const selected = draft.designTemplate === tplKey;
                          return (
                            <button
                              key={tplKey}
                              type="button"
                              onClick={() => setDraft({ ...draft, designTemplate: tplKey })}
                              className={`text-left rounded-2xl border-2 overflow-hidden transition-all cursor-pointer bg-white p-0 ${
                                selected
                                  ? "border-[#1D4ED8] shadow-md ring-2 ring-[#1D4ED8]/20"
                                  : "border-slate-200 hover:border-slate-300"
                              }`}
                            >
                              <div className="relative h-40 bg-slate-100 overflow-hidden">
                                <img
                                  src={meta.previewImage}
                                  alt={meta.label}
                                  className="w-full h-full object-cover object-top"
                                />
                                {selected && (
                                  <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#1D4ED8] text-white text-[11px] font-bold">
                                    <FiCheck /> Selected
                                  </span>
                                )}
                              </div>
                              <div className="p-3.5">
                                <p className="text-sm font-bold text-[#0F1E3D] m-0">{meta.label}</p>
                                <p className="text-xs text-slate-500 mt-1 mb-0 leading-relaxed">
                                  {meta.description}
                                </p>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Location Name *
                        </label>
                        <Input
                          value={draft.name}
                          onChange={(e) => {
                            const val = e.target.value;
                            setDraft({
                              ...draft,
                              name: val,
                              slug: isCreating ? slugifyLocation(val) : draft.slug,
                            });
                          }}
                          placeholder="e.g., Colombo 05 · Nawala & Havelock"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          URL Slug
                        </label>
                        <Input
                          value={draft.slug}
                          onChange={(e) =>
                            setDraft({ ...draft, slug: slugifyLocation(e.target.value) })
                          }
                          addonBefore="/locations/"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          District
                        </label>
                        <Input
                          value={draft.district}
                          onChange={(e) => setDraft({ ...draft, district: e.target.value })}
                          placeholder="Colombo, Galle, Kandy..."
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Region Tagline
                        </label>
                        <Input
                          value={draft.regionTag}
                          onChange={(e) => setDraft({ ...draft, regionTag: e.target.value })}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Starting Price Label
                        </label>
                        <Input
                          value={draft.startingPriceLabel}
                          onChange={(e) =>
                            setDraft({ ...draft, startingPriceLabel: e.target.value })
                          }
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Property Count Label
                        </label>
                        <Input
                          value={draft.propertyCountLabel}
                          onChange={(e) =>
                            setDraft({ ...draft, propertyCountLabel: e.target.value })
                          }
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Front-Page Card Subtitle
                      </label>
                      <Input.TextArea
                        rows={2}
                        value={draft.cardSubtitle}
                        onChange={(e) => setDraft({ ...draft, cardSubtitle: e.target.value })}
                      />
                    </div>

                    {/* Card Cover Image Picker & Uploader */}
                    <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3">
                      <div className="flex items-center justify-between gap-3">
                        <label className="text-xs font-bold text-slate-700">
                          Front-Page Carousel Cover Image
                        </label>
                        <label className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer hover:border-[#1D4ED8]">
                          <FiUpload />
                          <span>{uploadingKey === "cardImage" ? "Uploading..." : "Upload Image"}</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) {
                                void uploadImage(file, "cardImage", (url) =>
                                  setDraft((prev) => (prev ? { ...prev, cardImage: url } : prev))
                                );
                              }
                            }}
                          />
                        </label>
                      </div>
                      <div className="flex flex-col sm:flex-row gap-3 items-center">
                        <img
                          src={draft.cardImage}
                          alt="Card preview"
                          className="w-28 h-20 rounded-lg object-cover border border-slate-200 shrink-0"
                        />
                        <div className="flex-1 w-full space-y-2">
                          <Input
                            value={draft.cardImage}
                            onChange={(e) => setDraft({ ...draft, cardImage: e.target.value })}
                            placeholder="/assets/..."
                          />
                          <Select
                            placeholder="Or pick from verified architectural presets"
                            className="w-full"
                            onChange={(val) => setDraft({ ...draft, cardImage: val })}
                            options={LOCATION_IMAGE_PRESETS.map((p) => ({
                              label: p.label,
                              value: p.url,
                            }))}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                ),
              },
              {
                key: "hero",
                label: "2. Hero & Banner",
                children: (
                  <div className="space-y-4 max-h-[65vh] overflow-y-auto pr-1">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Hero Eyebrow
                        </label>
                        <Input
                          value={draft.hero.eyebrow}
                          onChange={(e) =>
                            setDraft({ ...draft, hero: { ...draft.hero, eyebrow: e.target.value } })
                          }
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Giant Display Wordmark Title
                        </label>
                        <Input
                          value={draft.hero.displayTitle}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              hero: { ...draft.hero, displayTitle: e.target.value },
                            })
                          }
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Primary CTA Button Label
                        </label>
                        <Input
                          value={draft.hero.ctaLabel}
                          onChange={(e) =>
                            setDraft({ ...draft, hero: { ...draft.hero, ctaLabel: e.target.value } })
                          }
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Circular 3D Tour Badge Text (Design 1)
                        </label>
                        <Input
                          value={draft.hero.tourBadgeText}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              hero: { ...draft.hero, tourBadgeText: e.target.value },
                            })
                          }
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Hero Subtitle / Foreground Statement
                      </label>
                      <Input.TextArea
                        rows={2}
                        value={draft.hero.subtitle}
                        onChange={(e) =>
                          setDraft({ ...draft, hero: { ...draft.hero, subtitle: e.target.value } })
                        }
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Top-Right Editorial Quote (Design 2)
                        </label>
                        <Input
                          value={draft.hero.rightQuote}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              hero: { ...draft.hero, rightQuote: e.target.value },
                            })
                          }
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Family Social-Proof Text (Design 1)
                        </label>
                        <Input
                          value={draft.hero.trustText}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              hero: { ...draft.hero, trustText: e.target.value },
                            })
                          }
                        />
                      </div>
                    </div>

                    {/* Hero Image Picker & Uploader */}
                    <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3">
                      <div className="flex items-center justify-between gap-3">
                        <label className="text-xs font-bold text-slate-700">
                          Hero Background Architectural Photo
                        </label>
                        <label className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer hover:border-[#1D4ED8]">
                          <FiUpload />
                          <span>{uploadingKey === "heroImage" ? "Uploading..." : "Upload Image"}</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) {
                                void uploadImage(file, "heroImage", (url) =>
                                  setDraft((prev) =>
                                    prev ? { ...prev, hero: { ...prev.hero, heroImage: url } } : prev
                                  )
                                );
                              }
                            }}
                          />
                        </label>
                      </div>
                      <div className="flex flex-col sm:flex-row gap-3 items-center">
                        <img
                          src={draft.hero.heroImage}
                          alt="Hero preview"
                          className="w-32 h-20 rounded-lg object-cover border border-slate-200 shrink-0"
                        />
                        <div className="flex-1 w-full space-y-2">
                          <Input
                            value={draft.hero.heroImage}
                            onChange={(e) =>
                              setDraft({
                                ...draft,
                                hero: { ...draft.hero, heroImage: e.target.value },
                              })
                            }
                          />
                          <Select
                            placeholder="Select a preset architectural hero image"
                            className="w-full"
                            onChange={(val) =>
                              setDraft({ ...draft, hero: { ...draft.hero, heroImage: val } })
                            }
                            options={LOCATION_IMAGE_PRESETS.map((p) => ({
                              label: p.label,
                              value: p.url,
                            }))}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                ),
              },
              {
                key: "highlights",
                label: `3. Highlight Cards (${draft.highlightCards.length})`,
                children: (
                  <div className="space-y-4 max-h-[65vh] overflow-y-auto pr-1">
                    <div className="flex items-center justify-between">
                      <p className="text-xs text-slate-500 m-0">
                        Customize the 4 tall portrait feature cards displayed directly beneath the hero banner.
                      </p>
                      <Button
                        size="small"
                        icon={<FiPlus />}
                        onClick={() => {
                          const nextCard: LocationHighlightCard = {
                            id: `hl-${Date.now()}`,
                            badgeLabel: "Location Feature",
                            title: "New Highlight Card",
                            description: "Highlight neighbourhood infrastructure or lifestyle benefits.",
                            image: LOCATION_IMAGE_PRESETS[draft.highlightCards.length % LOCATION_IMAGE_PRESETS.length].url,
                          };
                          setDraft({
                            ...draft,
                            highlightCards: [...draft.highlightCards, nextCard],
                          });
                        }}
                      >
                        Add Highlight Card
                      </Button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {draft.highlightCards.map((card, cIdx) => (
                        <div
                          key={card.id}
                          className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[#0F1E3D]">
                              Card #{cIdx + 1}
                            </span>
                            <Button
                              size="small"
                              danger
                              icon={<FiTrash2 />}
                              disabled={draft.highlightCards.length <= 1}
                              onClick={() =>
                                setDraft({
                                  ...draft,
                                  highlightCards: draft.highlightCards.filter((_, i) => i !== cIdx),
                                })
                              }
                            />
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <Input
                              placeholder="Top badge label"
                              value={card.badgeLabel}
                              onChange={(e) => {
                                const next = [...draft.highlightCards];
                                next[cIdx] = { ...card, badgeLabel: e.target.value };
                                setDraft({ ...draft, highlightCards: next });
                              }}
                            />
                            <Input
                              placeholder="Card bold title"
                              value={card.title}
                              onChange={(e) => {
                                const next = [...draft.highlightCards];
                                next[cIdx] = { ...card, title: e.target.value };
                                setDraft({ ...draft, highlightCards: next });
                              }}
                            />
                          </div>
                          <Input.TextArea
                            rows={2}
                            placeholder="Short description"
                            value={card.description}
                            onChange={(e) => {
                              const next = [...draft.highlightCards];
                              next[cIdx] = { ...card, description: e.target.value };
                              setDraft({ ...draft, highlightCards: next });
                            }}
                          />
                          <div className="flex items-center gap-2.5">
                            <img
                              src={card.image}
                              alt={card.title}
                              className="w-16 h-14 rounded-lg object-cover border border-slate-200 shrink-0"
                            />
                            <div className="flex-1 space-y-1.5">
                              <Select
                                size="small"
                                className="w-full"
                                value={card.image}
                                onChange={(val) => {
                                  const next = [...draft.highlightCards];
                                  next[cIdx] = { ...card, image: val };
                                  setDraft({ ...draft, highlightCards: next });
                                }}
                                options={LOCATION_IMAGE_PRESETS.map((p) => ({
                                  label: p.label,
                                  value: p.url,
                                }))}
                              />
                              <label className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1D4ED8] cursor-pointer">
                                <FiUpload />
                                <span>
                                  {uploadingKey === `hl-${cIdx}`
                                    ? "Uploading..."
                                    : "Upload custom photo"}
                                </span>
                                <input
                                  type="file"
                                  accept="image/*"
                                  className="hidden"
                                  onChange={(e) => {
                                    const file = e.target.files?.[0];
                                    if (file) {
                                      void uploadImage(file, `hl-${cIdx}`, (url) => {
                                        setDraft((prev) => {
                                          if (!prev) return prev;
                                          const next = [...prev.highlightCards];
                                          next[cIdx] = { ...next[cIdx], image: url };
                                          return { ...prev, highlightCards: next };
                                        });
                                      });
                                    }
                                  }}
                                />
                              </label>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ),
              },
              {
                key: "properties",
                label: `4. Properties (${draft.properties.length})`,
                children: (
                  <div className="space-y-4 max-h-[65vh] overflow-y-auto pr-1">
                    <div className="flex items-center justify-between">
                      <p className="text-xs text-slate-500 m-0">
                        Add or edit multiple properties featured directly on this location landing page.
                      </p>
                      <Button
                        type="primary"
                        size="small"
                        icon={<FiPlus />}
                        onClick={() => {
                          const nextProp: LocationPropertyItem = {
                            id: `lp-${Date.now()}`,
                            code: `AB-${(draft.district || "LOC").slice(0, 3).toUpperCase()}-${
                              200 + draft.properties.length
                            }`,
                            title: "New Featured Property",
                            intent: "BUY",
                            propertyType: "Residential House",
                            priceLkr: 55_000_000,
                            priceLabel: "LKR 55,000,000",
                            bedrooms: 3,
                            bathrooms: 3,
                            areaSqFt: 2800,
                            landPerches: 10,
                            verificationStatus: "Attorney Title Checked",
                            summary: "Architect-designed residence with verified title deed.",
                            image:
                              LOCATION_IMAGE_PRESETS[
                                draft.properties.length % LOCATION_IMAGE_PRESETS.length
                              ].url,
                            featured: true,
                          };
                          setDraft({ ...draft, properties: [nextProp, ...draft.properties] });
                        }}
                      >
                        Add Property
                      </Button>
                    </div>

                    <div className="space-y-4">
                      {draft.properties.map((prop, pIdx) => (
                        <div
                          key={prop.id}
                          className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[#0F1E3D]">
                              Property #{pIdx + 1} · {prop.code}
                            </span>
                            <Button
                              size="small"
                              danger
                              icon={<FiTrash2 />}
                              onClick={() =>
                                setDraft({
                                  ...draft,
                                  properties: draft.properties.filter((_, i) => i !== pIdx),
                                })
                              }
                            >
                              Remove
                            </Button>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            <Input
                              placeholder="Property Title"
                              value={prop.title}
                              onChange={(e) => {
                                const next = [...draft.properties];
                                next[pIdx] = { ...prop, title: e.target.value };
                                setDraft({ ...draft, properties: next });
                              }}
                              className="sm:col-span-2"
                            />
                            <Input
                              placeholder="Property Code"
                              value={prop.code}
                              onChange={(e) => {
                                const next = [...draft.properties];
                                next[pIdx] = { ...prop, code: e.target.value };
                                setDraft({ ...draft, properties: next });
                              }}
                            />
                            <Select
                              value={prop.intent}
                              onChange={(val) => {
                                const next = [...draft.properties];
                                next[pIdx] = { ...prop, intent: val };
                                setDraft({ ...draft, properties: next });
                              }}
                              options={[
                                { label: "BUY", value: "BUY" },
                                { label: "RENT", value: "RENT" },
                                { label: "COMMERCIAL", value: "COMMERCIAL" },
                                { label: "INVEST", value: "INVEST" },
                              ]}
                            />
                            <Select
                              value={prop.propertyType}
                              onChange={(val) => {
                                const next = [...draft.properties];
                                next[pIdx] = { ...prop, propertyType: val };
                                setDraft({ ...draft, properties: next });
                              }}
                              options={PROPERTY_TYPES.map((t) => ({ label: t, value: t }))}
                            />
                            <Select
                              value={prop.verificationStatus}
                              onChange={(val) => {
                                const next = [...draft.properties];
                                next[pIdx] = { ...prop, verificationStatus: val };
                                setDraft({ ...draft, properties: next });
                              }}
                              options={[
                                { label: "Attorney Title Checked", value: "Attorney Title Checked" },
                                { label: "Engineer Inspected", value: "Engineer Inspected" },
                                { label: "Owner Provided", value: "Owner Provided" },
                              ]}
                            />
                            <InputNumber
                              className="w-full"
                              placeholder="Price LKR"
                              value={prop.priceLkr}
                              onChange={(val) => {
                                const num = Number(val) || 0;
                                const next = [...draft.properties];
                                next[pIdx] = {
                                  ...prop,
                                  priceLkr: num,
                                  priceLabel: `LKR ${new Intl.NumberFormat("en-US").format(num)}`,
                                };
                                setDraft({ ...draft, properties: next });
                              }}
                            />
                            <Input
                              placeholder="Display Price Label"
                              value={prop.priceLabel}
                              onChange={(e) => {
                                const next = [...draft.properties];
                                next[pIdx] = { ...prop, priceLabel: e.target.value };
                                setDraft({ ...draft, properties: next });
                              }}
                            />
                            <div className="grid grid-cols-2 gap-1.5">
                              <InputNumber
                                placeholder="Beds"
                                value={prop.bedrooms}
                                onChange={(val) => {
                                  const next = [...draft.properties];
                                  next[pIdx] = { ...prop, bedrooms: Number(val) || undefined };
                                  setDraft({ ...draft, properties: next });
                                }}
                              />
                              <InputNumber
                                placeholder="Sq Ft"
                                value={prop.areaSqFt}
                                onChange={(val) => {
                                  const next = [...draft.properties];
                                  next[pIdx] = { ...prop, areaSqFt: Number(val) || undefined };
                                  setDraft({ ...draft, properties: next });
                                }}
                              />
                            </div>
                          </div>

                          <Input.TextArea
                            rows={2}
                            placeholder="Property highlights & architectural summary"
                            value={prop.summary}
                            onChange={(e) => {
                              const next = [...draft.properties];
                              next[pIdx] = { ...prop, summary: e.target.value };
                              setDraft({ ...draft, properties: next });
                            }}
                          />

                          <div className="flex items-center gap-3">
                            <img
                              src={prop.image}
                              alt={prop.title}
                              className="w-16 h-12 rounded-lg object-cover border border-slate-200 shrink-0"
                            />
                            <Select
                              size="small"
                              className="flex-1"
                              value={prop.image}
                              onChange={(val) => {
                                const next = [...draft.properties];
                                next[pIdx] = { ...prop, image: val };
                                setDraft({ ...draft, properties: next });
                              }}
                              options={LOCATION_IMAGE_PRESETS.map((p) => ({
                                label: p.label,
                                value: p.url,
                              }))}
                            />
                            <label className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md bg-white border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer shrink-0">
                              <FiUpload />
                              <span>{uploadingKey === `prop-${pIdx}` ? "..." : "Upload"}</span>
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (file) {
                                    void uploadImage(file, `prop-${pIdx}`, (url) => {
                                      setDraft((prev) => {
                                        if (!prev) return prev;
                                        const next = [...prev.properties];
                                        next[pIdx] = { ...next[pIdx], image: url };
                                        return { ...prev, properties: next };
                                      });
                                    });
                                  }
                                }}
                              />
                            </label>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ),
              },
              {
                key: "neighbourhood",
                label: "5. Neighbourhood & Metrics",
                children: (
                  <div className="space-y-5 max-h-[65vh] overflow-y-auto pr-1">
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <label className="text-xs font-bold text-slate-700">
                          Key Location Metrics (4-Column Strip)
                        </label>
                        <Button
                          size="small"
                          icon={<FiPlus />}
                          onClick={() => {
                            const nextMetric: LocationMetricItem = {
                              id: `m-${Date.now()}`,
                              label: "New Metric",
                              value: "Value",
                              detail: "Context detail",
                            };
                            setDraft({ ...draft, metrics: [...draft.metrics, nextMetric] });
                          }}
                        >
                          Add Metric
                        </Button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {draft.metrics.map((m, mIdx) => (
                          <div
                            key={m.id}
                            className="p-3 rounded-xl border border-slate-200 bg-slate-50 space-y-2"
                          >
                            <div className="flex items-center gap-2">
                              <Input
                                size="small"
                                placeholder="Label"
                                value={m.label}
                                onChange={(e) => {
                                  const next = [...draft.metrics];
                                  next[mIdx] = { ...m, label: e.target.value };
                                  setDraft({ ...draft, metrics: next });
                                }}
                              />
                              <Button
                                size="small"
                                danger
                                icon={<FiTrash2 />}
                                disabled={draft.metrics.length <= 1}
                                onClick={() =>
                                  setDraft({
                                    ...draft,
                                    metrics: draft.metrics.filter((_, i) => i !== mIdx),
                                  })
                                }
                              />
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <Input
                                size="small"
                                placeholder="Value"
                                value={m.value}
                                onChange={(e) => {
                                  const next = [...draft.metrics];
                                  next[mIdx] = { ...m, value: e.target.value };
                                  setDraft({ ...draft, metrics: next });
                                }}
                              />
                              <Input
                                size="small"
                                placeholder="Detail"
                                value={m.detail}
                                onChange={(e) => {
                                  const next = [...draft.metrics];
                                  next[mIdx] = { ...m, detail: e.target.value };
                                  setDraft({ ...draft, metrics: next });
                                }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Neighbourhood Overview
                      </label>
                      <Input.TextArea
                        rows={3}
                        value={draft.neighbourhood.overview}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            neighbourhood: { ...draft.neighbourhood, overview: e.target.value },
                          })
                        }
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Lifestyle Highlights (one per line)
                        </label>
                        <Input.TextArea
                          rows={4}
                          value={draft.neighbourhood.lifestyleHighlights.join("\n")}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              neighbourhood: {
                                ...draft.neighbourhood,
                                lifestyleHighlights: e.target.value
                                  .split("\n")
                                  .map((s) => s.trim())
                                  .filter(Boolean),
                              },
                            })
                          }
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Infrastructure &amp; Connectivity (one per line)
                        </label>
                        <Input.TextArea
                          rows={4}
                          value={draft.neighbourhood.infrastructureHighlights.join("\n")}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              neighbourhood: {
                                ...draft.neighbourhood,
                                infrastructureHighlights: e.target.value
                                  .split("\n")
                                  .map((s) => s.trim())
                                  .filter(Boolean),
                              },
                            })
                          }
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Sri Lankan Legal &amp; Due Diligence Advisory Note
                      </label>
                      <Input.TextArea
                        rows={2}
                        value={draft.neighbourhood.legalAdvisoryNote}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            neighbourhood: {
                              ...draft.neighbourhood,
                              legalAdvisoryNote: e.target.value,
                            },
                          })
                        }
                      />
                    </div>
                  </div>
                ),
              },
            ]}
          />
        )}
      </Modal>
    </AdminPortalShell>
  );
}
