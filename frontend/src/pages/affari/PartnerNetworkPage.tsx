import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { App as AntdApp } from "antd";
import { FiCheckCircle, FiClock, FiMapPin, FiShield } from "react-icons/fi";
import AxiosConfig from "../../Context/AxiosConfig";
import PageMetadata from "../../components/PageMetadata";
import {
  DEFAULT_SERVICE_CATALOG,
  formatLkr,
  type ServiceCategoryId,
} from "../../../../shared/affariDomain";

interface PublicPartnerNode {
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
  activeCaseCount: number;
  maxCapacity: number;
  avgResponseHours: number;
  completionRatePct: number;
  satisfactionScore: number;
  serviceCatalogue: Array<{ name: string; indicativeFeeLkr: number }>;
  isLegalNode: boolean;
}

export default function PartnerNetworkPage() {
  const { message } = AntdApp.useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const [tab, setTab] = useState<"directory" | "register">(
    searchParams.get("tab") === "register" ? "register" : "directory"
  );
  const [nodes, setNodes] = useState<PublicPartnerNode[]>([]);
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [loading, setLoading] = useState(true);

  // Registration form
  const [orgName, setOrgName] = useState("");
  const [orgType, setOrgType] = useState("Chartered Valuation Firm");
  const [orgCategory, setOrgCategory] = useState<ServiceCategoryId>("professional_property");
  const [regNumber, setRegNumber] = useState("");
  const [district, setDistrict] = useState("Colombo");
  const [qualification, setQualification] = useState("");
  const [primaryService, setPrimaryService] = useState("");
  const [indicativeFee, setIndicativeFee] = useState("35000");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadNodes = useCallback(async () => {
    setLoading(true);
    try {
      const res = await AxiosConfig.get<{ data?: PublicPartnerNode[] }>("/api/affari/nodes", {
        params: { category: categoryFilter },
      });
      setNodes(Array.isArray(res.data?.data) ? res.data.data : []);
    } catch {
      message.error("Could not load Affari Node Network directory.");
    } finally {
      setLoading(false);
    }
  }, [categoryFilter, message]);

  useEffect(() => {
    loadNodes();
  }, [loadNodes]);

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await AxiosConfig.post("/api/affari/nodes/register", {
        name: orgName,
        organisationType: orgType,
        category: orgCategory,
        registrationNumber: regNumber,
        district,
        qualificationSummary: qualification,
        primaryServiceName: primaryService,
        indicativeFeeLkr: Number(indicativeFee) || 0,
        contactEmail,
        contactPhone,
      });
      message.success(res.data?.message || "Partner Node application submitted.");
      setOrgName("");
      setRegNumber("");
      setQualification("");
      setPrimaryService("");
      setContactEmail("");
      setContactPhone("");
      setTab("directory");
      setSearchParams({});
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        "Please fill all required business verification fields.";
      message.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
      <PageMetadata
        title="Affari Node Network & Partner Onboarding | Affari Bridge Realtors"
        description="Explore verified independent Sri Lankan real estate professionals, legal chambers, surveyors, valuers, contractors, and property management nodes."
        canonicalPath="/partners"
      />

      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-slate-200">
          <div>
            <p className="text-xs font-semibold text-[#16A34A] m-0">
              Distributed Organisation Node Network · Strict Tenant Isolation
            </p>
            <h1
              style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
              className="text-2xl sm:text-4xl font-extrabold tracking-tight text-[#0F1E3D] mt-1 mb-0 text-balance"
            >
              Verified Independent Professional &amp; Service Nodes
            </h1>
            <p className="text-sm text-slate-600 mt-2 mb-0 max-w-3xl">
              Every partner operates as an independent organisation with dedicated workspace isolation. Legal nodes operate strictly under Sri Lankan professional conduct rules with zero referral commissions.
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl shrink-0">
            <button
              type="button"
              onClick={() => {
                setTab("directory");
                setSearchParams({});
              }}
              className={`px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer border-0 whitespace-nowrap ${
                tab === "directory" ? "bg-white text-[#0F1E3D] shadow-xs" : "bg-transparent text-slate-600"
              }`}
            >
              Verified Nodes ({nodes.length})
            </button>
            <button
              type="button"
              data-testid="tab-become-partner"
              onClick={() => {
                setTab("register");
                setSearchParams({ tab: "register" });
              }}
              className={`px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer border-0 whitespace-nowrap ${
                tab === "register" ? "bg-white text-[#0F1E3D] shadow-xs" : "bg-transparent text-slate-600"
              }`}
            >
              Become a Partner Node
            </button>
          </div>
        </div>

        {tab === "directory" ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filter partner nodes by category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-800"
              >
                <option value="all">All Service Disciplines</option>
                {DEFAULT_SERVICE_CATALOG.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            {loading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {[1, 2].map((n) => (
                  <div key={n} className="h-52 rounded-2xl bg-slate-200/70 animate-pulse" />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {nodes.map((node) => (
                  <article
                    key={node.id}
                    className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                      <span className="font-mono font-semibold text-slate-700">
                        {node.nodeCode} · {node.organisationType}
                      </span>
                      <span className="inline-flex items-center gap-1 font-semibold text-[#16A34A]">
                        <FiCheckCircle />
                        <span>Verified Node</span>
                      </span>
                    </div>

                    <h2 className="text-lg font-bold text-[#0F1E3D] m-0">{node.name}</h2>
                    <p className="text-xs text-slate-600 m-0 leading-relaxed">
                      {node.qualificationSummary}
                    </p>

                    <div className="grid grid-cols-2 gap-3 pt-2 text-xs text-slate-600">
                      <div className="inline-flex items-center gap-1.5">
                        <FiMapPin className="text-[#0D9488] shrink-0" />
                        <span>{node.districts.join(", ")}</span>
                      </div>
                      <div className="inline-flex items-center gap-1.5">
                        <FiClock className="text-[#1D4ED8] shrink-0" />
                        <span className="tabular-nums">
                          Avg response ~{node.avgResponseHours}h · Capacity{" "}
                          {Math.max(0, node.maxCapacity - node.activeCaseCount)} open
                        </span>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-100 space-y-1.5">
                      {node.serviceCatalogue.map((item) => (
                        <div key={item.name} className="flex items-center justify-between text-xs">
                          <span className="text-slate-700 font-medium">{item.name}</span>
                          <span className="font-mono font-semibold text-slate-900 tabular-nums">
                            {formatLkr(item.indicativeFeeLkr)}
                          </span>
                        </div>
                      ))}
                    </div>

                    {node.isLegalNode && (
                      <div className="text-[11px] text-[#0D9488] font-medium flex items-center gap-1.5 pt-1">
                        <FiShield className="shrink-0" />
                        <span>Independent Legal Practice · Zero referral commission · Privileged workspace</span>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </div>
        ) : (
          <form
            onSubmit={handleRegister}
            data-testid="partner-registration-form"
            className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 max-w-3xl space-y-4"
          >
            <h2 className="text-xl font-bold text-[#0F1E3D] m-0">
              Register Your Independent Organisation Node
            </h2>
            <p className="text-xs text-slate-600 m-0">
              Submit your business registration and professional qualification credentials. Our Compliance Officer verifies every node before activating case routing.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="p-name" className="block text-xs font-semibold text-slate-700 mb-1">
                  Organisation / Practice Name
                </label>
                <input
                  id="p-name"
                  type="text"
                  required
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                  placeholder="e.g. Perera Structural Consultants"
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label htmlFor="p-type" className="block text-xs font-semibold text-slate-700 mb-1">
                  Organisation Type
                </label>
                <input
                  id="p-type"
                  type="text"
                  required
                  value={orgType}
                  onChange={(e) => setOrgType(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="p-cat" className="block text-xs font-semibold text-slate-700 mb-1">
                  Service Discipline
                </label>
                <select
                  id="p-cat"
                  value={orgCategory}
                  onChange={(e) => setOrgCategory(e.target.value as ServiceCategoryId)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  {DEFAULT_SERVICE_CATALOG.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="p-reg" className="block text-xs font-semibold text-slate-700 mb-1">
                  BR / Professional License No.
                </label>
                <input
                  id="p-reg"
                  type="text"
                  required
                  value={regNumber}
                  onChange={(e) => setRegNumber(e.target.value)}
                  placeholder="e.g. PV-001928 / IESL / IVSL"
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label htmlFor="p-dist" className="block text-xs font-semibold text-slate-700 mb-1">
                  Primary Coverage District
                </label>
                <input
                  id="p-dist"
                  type="text"
                  required
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm"
                />
              </div>
            </div>

            <div>
              <label htmlFor="p-qual" className="block text-xs font-semibold text-slate-700 mb-1">
                Qualifications &amp; Scope Summary
              </label>
              <textarea
                id="p-qual"
                rows={3}
                value={qualification}
                onChange={(e) => setQualification(e.target.value)}
                placeholder="Describe chartered credentials, CIDA grades, BASL membership, equipment or service capacity..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="p-srv" className="block text-xs font-semibold text-slate-700 mb-1">
                  Flagship Service Item
                </label>
                <input
                  id="p-srv"
                  type="text"
                  value={primaryService}
                  onChange={(e) => setPrimaryService(e.target.value)}
                  placeholder="e.g. Structural Pre-Purchase Audit"
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label htmlFor="p-fee" className="block text-xs font-semibold text-slate-700 mb-1">
                  Indicative Fee (LKR)
                </label>
                <input
                  id="p-fee"
                  type="number"
                  value={indicativeFee}
                  onChange={(e) => setIndicativeFee(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm font-mono tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="p-email" className="block text-xs font-semibold text-slate-700 mb-1">
                  Business Email (Private)
                </label>
                <input
                  id="p-email"
                  type="email"
                  required
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label htmlFor="p-phone" className="block text-xs font-semibold text-slate-700 mb-1">
                  Business Phone (Private)
                </label>
                <input
                  id="p-phone"
                  type="tel"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              data-testid="submit-partner-node-btn"
              className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#0F1E3D] hover:bg-[#1D4ED8] text-white text-sm font-semibold cursor-pointer border-0"
            >
              {submitting ? "Submitting Application..." : "Submit Partner Node Application"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
