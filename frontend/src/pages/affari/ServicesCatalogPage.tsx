import { useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { App as AntdApp } from "antd";
import { FiArrowRight, FiCheck, FiShield } from "react-icons/fi";
import AxiosConfig from "../../Context/AxiosConfig";
import { useAuth } from "../../Context/AuthContext";
import PageMetadata from "../../components/PageMetadata";
import {
  DEFAULT_SERVICE_CATALOG,
  formatLkr,
  type ServiceCategoryId,
} from "../../../../shared/affariDomain";

export default function ServicesCatalogPage() {
  const { message } = AntdApp.useApp();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const initialCat = (searchParams.get("category") as ServiceCategoryId | null) || null;
  const [selectedCategories, setSelectedCategories] = useState<ServiceCategoryId[]>(
    initialCat ? [initialCat] : ["property_transactions", "legal_services", "professional_property"]
  );
  const [district, setDistrict] = useState("Colombo");
  const [customerName, setCustomerName] = useState(user?.name || "");
  const [customerEmail, setCustomerEmail] = useState(user?.email || "");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const toggleCategory = (id: ServiceCategoryId) => {
    setSelectedCategories((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleCreateBundleCase = async (e: FormEvent) => {
    e.preventDefault();
    if (selectedCategories.length === 0) {
      message.warning("Select at least one service category to bundle.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await AxiosConfig.post("/api/affari/cases", {
        intentionId: "find_professional",
        title: `Custom Service Bundle (${selectedCategories.length} categories) — ${district}`,
        objectiveSummary:
          notes.trim() ||
          `Multi-service property orchestration covering ${selectedCategories.join(", ")} in ${district}.`,
        district,
        customerName: customerName.trim(),
        customerEmail: customerEmail.trim(),
        requiredServices: selectedCategories,
      });
      message.success(res.data?.message || "Service Case created.");
      navigate("/workspace");
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        "Please provide your name and valid email.";
      message.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
      <PageMetadata
        title="Comprehensive Property Services | Affari Bridge Realtors"
        description="Orchestrate property transactions, independent Sri Lankan legal services, chartered valuations, surveys, architectural glazing, renovation, property management, and relocation."
        canonicalPath="/services"
      />

      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
        {/* Makarovsky–Inspired Luminous Architectural Hero Banner */}
        <section className="relative rounded-[28px] sm:rounded-[34px] overflow-hidden shadow-[0_26px_60px_-24px_rgba(29,78,216,0.32)] bg-gradient-to-b from-[#2784FF] via-[#58ABFF] to-[#0F1E3D]">
          <img
            src="/assets/about/pavilion.jpg"
            alt="Architectural coastal pavilion"
            className="absolute inset-0 w-full h-full object-cover object-center opacity-85"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#0F2C6B]/85 via-[#1E64D8]/58 to-[#0B1528]/72"
          />

          <div className="relative z-10 px-6 sm:px-10 py-7 sm:py-9 flex flex-col lg:flex-row lg:items-end justify-between gap-5">
            <div className="max-w-2xl">
              <h1
                style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                className="text-[clamp(1.9rem,4.5vw,3.3rem)] font-extrabold tracking-[-0.03em] leading-[1.04] text-white uppercase m-0 drop-shadow-xs"
              >
                PROPERTY SERVICES
              </h1>
              <p className="text-sm sm:text-[15px] text-white/92 mt-2 mb-0 max-w-xl leading-relaxed">
                Bundle legal checks, valuations, building, glazing, and management in one simple request.
              </p>
            </div>

            <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/95 backdrop-blur-md text-[#0F1E3D] text-xs font-bold shadow-lg shrink-0">
              <span className="w-2 h-2 rounded-full bg-[#0D9488]" />
              <span>{selectedCategories.length} Selected</span>
            </div>
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* 9 Service Categories */}
          <div className="lg:col-span-8 space-y-4">
            {DEFAULT_SERVICE_CATALOG.map((cat, idx) => {
              const selected = selectedCategories.includes(cat.id);
              return (
                <section
                  key={cat.id}
                  className={`bg-white rounded-2xl border p-5 sm:p-6 transition-colors ${
                    selected ? "border-[#1D4ED8]" : "border-slate-200"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="text-xs font-mono font-semibold text-slate-400">
                        0{idx + 1}.
                      </div>
                      <h2 className="text-lg font-bold text-[#0F1E3D] mt-0.5 mb-0">
                        {cat.name}
                      </h2>
                      <p className="text-sm text-slate-600 mt-1.5 mb-0 max-w-2xl">
                        {cat.description}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleCategory(cat.id)}
                      className={`min-h-[38px] px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer border transition-all whitespace-nowrap inline-flex items-center gap-1.5 ${
                        selected
                          ? "bg-[#0F172A] text-white border-[#0F172A] shadow-xs"
                          : "bg-white text-slate-700 border-slate-300 hover:border-[#1D4ED8] hover:text-[#1D4ED8]"
                      }`}
                    >
                      {selected && <FiCheck />}
                      <span>{selected ? "Selected in Package" : "Add to Package"}</span>
                    </button>
                  </div>

                  {cat.complianceNotice && (
                    <div className="mt-4 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 flex items-start gap-2.5">
                      <FiShield className="text-[#0D9488] text-base shrink-0 mt-0.5" />
                      <span>{cat.complianceNotice}</span>
                    </div>
                  )}

                  <div className="mt-4 divide-y divide-slate-100 border-t border-slate-100">
                    {cat.services.map((srv) => (
                      <div
                        key={srv.code}
                        className="py-3 flex flex-wrap items-center justify-between gap-3 text-sm"
                      >
                        <div>
                          <div className="font-semibold text-slate-900">{srv.name}</div>
                          <div className="text-xs text-slate-500 mt-0.5">
                            Code {srv.code} · Typical timeline: {srv.typicalTimeline}
                          </div>
                        </div>
                        <div className="flex items-center gap-4">
                          <span className="font-mono text-xs sm:text-sm font-semibold text-slate-800 tabular-nums">
                            {srv.startingIndicativeLkr > 0
                              ? `From ${formatLkr(srv.startingIndicativeLkr)}`
                              : "Partner quoted"}
                          </span>
                          {srv.linkedRoute && (
                            <Link
                              to={srv.linkedRoute}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:text-[#0F1E3D] no-underline whitespace-nowrap"
                            >
                              <span>View Catalog</span>
                              <FiArrowRight />
                            </Link>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              );
            })}
          </div>

          {/* Sticky Package Builder Sidebar */}
          <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 lg:sticky lg:top-24 space-y-4">
            <h2 className="text-lg font-bold text-[#0F1E3D] m-0">
              Orchestrated Service Package
            </h2>
            <p className="text-xs text-slate-600 m-0">
              Selected categories ({selectedCategories.length}):{" "}
              <span className="font-semibold text-slate-900">
                {selectedCategories
                  .map((id) => DEFAULT_SERVICE_CATALOG.find((c) => c.id === id)?.name)
                  .filter(Boolean)
                  .join(" · ") || "None selected"}
              </span>
            </p>

            <form onSubmit={handleCreateBundleCase} className="space-y-3 pt-2 border-t border-slate-100">
              <div>
                <label htmlFor="srv-district" className="block text-xs font-semibold text-slate-700 mb-1">
                  Property District
                </label>
                <select
                  id="srv-district"
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm"
                >
                  <option value="Colombo">Colombo</option>
                  <option value="Gampaha">Gampaha</option>
                  <option value="Kalutara">Kalutara</option>
                  <option value="Kandy">Kandy</option>
                  <option value="Galle">Galle</option>
                </select>
              </div>
              <div>
                <label htmlFor="srv-name" className="block text-xs font-semibold text-slate-700 mb-1">
                  Your Name
                </label>
                <input
                  id="srv-name"
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label htmlFor="srv-email" className="block text-xs font-semibold text-slate-700 mb-1">
                  Email Address
                </label>
                <input
                  id="srv-email"
                  type="email"
                  required
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label htmlFor="srv-notes" className="block text-xs font-semibold text-slate-700 mb-1">
                  Scope Notes
                </label>
                <textarea
                  id="srv-notes"
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Share property details, desired timeline, or specific inspections needed..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[46px] px-5 rounded-full bg-[#0F172A] hover:bg-gradient-to-r hover:from-[#1D4ED8] hover:to-[#0D9488] text-white text-sm font-semibold cursor-pointer border-0 transition-all shadow-md"
              >
                {submitting ? "Creating Case..." : "Launch Multi-Service Case"}
              </button>
            </form>
          </aside>
        </div>
      </div>
    </div>
  );
}
