import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { App as AntdApp } from "antd";
import { FiCheckCircle, FiDownload, FiFileText, FiShield } from "react-icons/fi";
import AxiosConfig from "../../Context/AxiosConfig";
import { useAuth } from "../../Context/AuthContext";
import PageMetadata from "../../components/PageMetadata";
import {
  formatLkr,
  getCaseProgressPercent,
  type CaseLifecycleStage,
} from "../../../../shared/affariDomain";

interface ServiceCase {
  id: string;
  caseCode: string;
  title: string;
  objectiveSummary: string;
  district: string;
  propertyType: string;
  budgetLkr: number;
  assignedCoordinator: string;
  stage: CaseLifecycleStage;
  roadmapSteps: Array<{ id: string; title: string; done: boolean; owner: string }>;
  quotations: Array<{
    id: string;
    quoteCode: string;
    providerName: string;
    serviceCategory: string;
    scopeSummary: string;
    providerFeeLkr: number;
    affariCoordinationFeeLkr: number;
    governmentAndStatutoryLkr: number;
    totalLkr: number;
    validityDate: string;
    status: string;
  }>;
  messages: Array<{ id: string; senderName: string; senderRole: string; body: string; createdAt: string }>;
  qaVerified: boolean;
  customerAccepted: boolean;
  targetCompletionDate: string;
}

interface PropertyPassport {
  id: string;
  passportCode: string;
  propertyTitle: string;
  propertyType: string;
  district: string;
  landExtentSummary: string;
  builtAreaSqFt: number;
  utilityAccountsSummary: string;
  insuranceSummary: string;
  records: Array<{
    id: string;
    recordType: string;
    title: string;
    date: string;
    expiryDate?: string;
    provider?: string;
    amountLkr?: number;
    verifiedSource: string;
    notes: string;
  }>;
}

export default function CustomerWorkspacePage() {
  const { message } = AntdApp.useApp();
  const { isLoggedIn } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [tab, setTab] = useState<"cases" | "passport">(
    searchParams.get("tab") === "passport" ? "passport" : "cases"
  );

  const [cases, setCases] = useState<ServiceCase[]>([]);
  const [passports, setPassports] = useState<PropertyPassport[]>([]);
  const [isPreview, setIsPreview] = useState(false);
  const [loading, setLoading] = useState(true);

  // Add Passport Record form
  const [recTitle, setRecTitle] = useState("");
  const [recType, setRecType] = useState("MAINTENANCE");
  const [recNotes, setRecNotes] = useState("");
  const [recAmount, setRecAmount] = useState("");
  const [savingRecord, setSavingRecord] = useState(false);

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    try {
      const [casesRes, passRes] = await Promise.all([
        AxiosConfig.get<{ data?: ServiceCase[]; isDemoPreview?: boolean }>("/api/affari/cases"),
        AxiosConfig.get<{ data?: PropertyPassport[]; isDemoPreview?: boolean }>("/api/affari/passports"),
      ]);
      setCases(Array.isArray(casesRes.data?.data) ? casesRes.data.data : []);
      setPassports(Array.isArray(passRes.data?.data) ? passRes.data.data : []);
      setIsPreview(Boolean(casesRes.data?.isDemoPreview || passRes.data?.isDemoPreview));
    } catch {
      message.error("Could not load customer workspace.");
    } finally {
      setLoading(false);
    }
  }, [message]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  const handleQuoteAction = async (
    caseId: string,
    quoteId: string,
    status: "ACCEPTED" | "REVISION_REQUESTED"
  ) => {
    if (!isLoggedIn) {
      message.info("Please sign in to digitally accept or request revision on quotations.");
      return;
    }
    try {
      const res = await AxiosConfig.patch(`/api/affari/cases/${caseId}/quotations/${quoteId}`, {
        status,
      });
      message.success(res.data?.message || "Quotation updated.");
      loadWorkspace();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        "Could not update quotation.";
      message.error(msg);
    }
  };

  const handleAddPassportRecord = async (e: FormEvent, passportId: string) => {
    e.preventDefault();
    if (!isLoggedIn) {
      message.info("Sign in as the property owner to append permanent passport records.");
      return;
    }
    setSavingRecord(true);
    try {
      await AxiosConfig.post(`/api/affari/passports/${passportId}/records`, {
        title: recTitle,
        recordType: recType,
        notes: recNotes,
        amountLkr: recAmount ? Number(recAmount) : undefined,
      });
      message.success("Record added to Digital Property Passport.");
      setRecTitle("");
      setRecNotes("");
      setRecAmount("");
      loadWorkspace();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        "Could not save passport record.";
      message.error(msg);
    } finally {
      setSavingRecord(false);
    }
  };

  const exportPassportJson = (passport: PropertyPassport) => {
    const blob = new Blob([JSON.stringify(passport, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${passport.passportCode}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
      <PageMetadata
        title="Customer Lifecycle Workspace & Property Passport | Affari Bridge Realtors"
        description="Track active real estate service cases, compare transparent itemised quotations, verify QA checkpoints, and maintain your permanent Digital Property Passport."
        canonicalPath="/workspace"
      />

      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-slate-200">
          <div>
            <p className="text-xs font-semibold text-[#1D4ED8] m-0">
              Customer Lifecycle Dashboard &amp; Digital Property Passport
            </p>
            <h1
              style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
              className="text-2xl sm:text-4xl font-extrabold tracking-tight text-[#0F1E3D] mt-1 mb-0"
            >
              Track Every Stage, Fee &amp; Property Record
            </h1>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl">
            <button
              type="button"
              onClick={() => {
                setTab("cases");
                setSearchParams({});
              }}
              className={`px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer border-0 whitespace-nowrap ${
                tab === "cases" ? "bg-white text-[#0F1E3D] shadow-xs" : "bg-transparent text-slate-600"
              }`}
            >
              Active Service Cases ({cases.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setTab("passport");
                setSearchParams({ tab: "passport" });
              }}
              className={`px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer border-0 whitespace-nowrap ${
                tab === "passport"
                  ? "bg-white text-[#0F1E3D] shadow-xs"
                  : "bg-transparent text-slate-600"
              }`}
            >
              Digital Property Passport ({passports.length})
            </button>
          </div>
        </div>

        {isPreview && !isLoggedIn && (
          <div className="p-4 rounded-xl bg-white border border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-700">
            <span>
              Viewing an anonymised workspace walkthrough. Sign in to manage your private Service Cases, accept quotations digitally, and store records in your own Digital Property Passport.
            </span>
            <Link
              to="/profile-login"
              className="px-3.5 py-1.5 rounded-lg bg-[#0F1E3D] text-white font-semibold no-underline whitespace-nowrap"
            >
              Sign In / Create Account
            </Link>
          </div>
        )}

        {loading ? (
          <div className="h-64 rounded-2xl bg-slate-200/70 animate-pulse" />
        ) : tab === "cases" ? (
          <div className="space-y-6">
            {cases.map((c) => {
              const pct = getCaseProgressPercent(c.stage);
              return (
                <article
                  key={c.id}
                  className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-100">
                    <div>
                      <div className="text-xs font-mono text-slate-500">
                        {c.caseCode} · {c.district} · {c.propertyType} · Coordinator:{" "}
                        <span className="font-sans font-semibold text-slate-800">
                          {c.assignedCoordinator}
                        </span>
                      </div>
                      <h2 className="text-lg font-bold text-[#0F1E3D] mt-1 mb-0">{c.title}</h2>
                      <p className="text-xs text-slate-600 mt-1 mb-0">{c.objectiveSummary}</p>
                    </div>
                    <div className="text-right">
                      <div className="text-xs text-slate-500">Lifecycle Stage</div>
                      <div className="font-mono text-sm font-bold text-[#1D4ED8] mt-0.5">
                        {c.stage.replace(/_/g, " ")} ({pct}%)
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                        Target: {c.targetCompletionDate}
                      </div>
                    </div>
                  </div>

                  {/* Linear Progress Track */}
                  <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#1D4ED8] via-[#0D9488] to-[#16A34A]"
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  {/* Roadmap & Quality Gates */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    <div className="lg:col-span-5 space-y-2">
                      <h3 className="text-xs font-semibold text-slate-500 m-0">
                        Case Roadmap &amp; Accountability
                      </h3>
                      {c.roadmapSteps.map((st, idx) => (
                        <div
                          key={st.id}
                          className="flex items-start justify-between gap-2 text-xs py-1.5 border-b border-slate-100 last:border-0"
                        >
                          <span className="flex items-start gap-2 text-slate-800">
                            <FiCheckCircle
                              className={`shrink-0 mt-0.5 ${
                                st.done ? "text-[#16A34A]" : "text-slate-300"
                              }`}
                            />
                            <span>
                              0{idx + 1}. {st.title}
                            </span>
                          </span>
                          <span className="text-slate-400 whitespace-nowrap">{st.owner}</span>
                        </div>
                      ))}
                    </div>

                    {/* Itemised Transparent Quotations */}
                    <div className="lg:col-span-7 space-y-3">
                      <h3 className="text-xs font-semibold text-slate-500 m-0">
                        Itemised Quotations &amp; Fee Transparency
                      </h3>
                      {c.quotations.length === 0 ? (
                        <p className="text-xs text-slate-500 m-0">
                          Partner quotations will appear here once matched organisation nodes respond.
                        </p>
                      ) : (
                        <div className="space-y-3">
                          {c.quotations.map((q) => (
                            <div
                              key={q.id}
                              className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                <span className="font-bold text-[#0F1E3D]">
                                  {q.quoteCode} · {q.providerName}
                                </span>
                                <span className="font-mono font-semibold text-[#1D4ED8]">
                                  {q.status}
                                </span>
                              </div>
                              <p className="text-xs text-slate-600 m-0">{q.scopeSummary}</p>
                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-200 text-[11px] tabular-nums">
                                <div>
                                  <span className="text-slate-500 block">Provider Fee</span>
                                  <strong className="font-mono">{formatLkr(q.providerFeeLkr)}</strong>
                                </div>
                                <div>
                                  <span className="text-slate-500 block">Affari Bridge Fee</span>
                                  <strong className="font-mono">
                                    {q.affariCoordinationFeeLkr === 0
                                      ? "LKR 0 (Direct Legal)"
                                      : formatLkr(q.affariCoordinationFeeLkr)}
                                  </strong>
                                </div>
                                <div>
                                  <span className="text-slate-500 block">Statutory / Govt</span>
                                  <strong className="font-mono">
                                    {formatLkr(q.governmentAndStatutoryLkr)}
                                  </strong>
                                </div>
                                <div>
                                  <span className="text-slate-500 block">Total Payable</span>
                                  <strong className="font-mono text-[#0F1E3D]">
                                    {formatLkr(q.totalLkr)}
                                  </strong>
                                </div>
                              </div>
                              {q.status === "SENT" && (
                                <div className="flex flex-wrap gap-2 pt-2">
                                  <button
                                    type="button"
                                    onClick={() => handleQuoteAction(c.id, q.id, "ACCEPTED")}
                                    className="px-3 py-1.5 rounded-lg bg-[#16A34A] text-white text-xs font-semibold cursor-pointer border-0"
                                  >
                                    Digitally Accept Proposal
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleQuoteAction(c.id, q.id, "REVISION_REQUESTED")
                                    }
                                    className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 text-xs font-semibold cursor-pointer"
                                  >
                                    Request Revision
                                  </button>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="space-y-6">
            {/* Mandatory Legal Disclaimer for Digital Property Passport */}
            <div className="p-4 rounded-xl bg-white border border-slate-300 flex items-start gap-3 text-xs text-slate-700">
              <FiShield className="text-lg text-[#0D9488] shrink-0 mt-0.5" />
              <span>
                <strong>Official Notice:</strong> The Affari Bridge Digital Property Passport is a structured lifecycle repository for owners and authorised stakeholders. It is{" "}
                <strong>NOT</strong> an official government ownership certificate, title deed, or substitute for an independent Sri Lankan Attorney-at-Law title investigation.
              </span>
            </div>

            {passports.map((pass) => (
              <section
                key={pass.id}
                className="bg-white border border-slate-200 rounded-2xl p-6 space-y-6"
              >
                <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-100">
                  <div>
                    <div className="text-xs font-mono font-semibold text-[#0D9488]">
                      {pass.passportCode} · {pass.propertyType} · {pass.district}
                    </div>
                    <h2 className="text-xl font-bold text-[#0F1E3D] mt-1 mb-0">
                      {pass.propertyTitle}
                    </h2>
                    <div className="text-xs text-slate-600 mt-1.5 flex flex-wrap gap-x-4 gap-y-1">
                      <span>Land: {pass.landExtentSummary}</span>
                      <span>Built Area: {pass.builtAreaSqFt.toLocaleString()} sq.ft</span>
                      <span>Utilities: {pass.utilityAccountsSummary}</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => exportPassportJson(pass)}
                    className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800 hover:border-[#1D4ED8] cursor-pointer whitespace-nowrap"
                  >
                    <FiDownload />
                    <span>Export Property History</span>
                  </button>
                </div>

                {/* Records Table */}
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs sm:text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-2 pr-4 font-semibold">Category</th>
                        <th className="py-2 pr-4 font-semibold">Record</th>
                        <th className="py-2 pr-4 font-semibold">Date / Expiry</th>
                        <th className="py-2 pr-4 font-semibold">Source</th>
                        <th className="py-2 text-right font-semibold">Value / Cost</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {pass.records.map((rec) => (
                        <tr key={rec.id} className="hover:bg-slate-50/70">
                          <td className="py-3 pr-4 font-mono text-xs text-[#1D4ED8] font-semibold">
                            {rec.recordType}
                          </td>
                          <td className="py-3 pr-4">
                            <div className="font-semibold text-slate-900 inline-flex items-center gap-1.5">
                              <FiFileText className="text-slate-400 shrink-0" />
                              <span>{rec.title}</span>
                            </div>
                            <div className="text-xs text-slate-500 mt-0.5">{rec.notes}</div>
                          </td>
                          <td className="py-3 pr-4 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                            <div>{rec.date}</div>
                            {rec.expiryDate && (
                              <div className="text-amber-700">Exp: {rec.expiryDate}</div>
                            )}
                          </td>
                          <td className="py-3 pr-4 text-xs text-slate-700">{rec.verifiedSource}</td>
                          <td className="py-3 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                            {rec.amountLkr ? formatLkr(rec.amountLkr) : "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Append Record Form */}
                <form
                  onSubmit={(e) => handleAddPassportRecord(e, pass.id)}
                  className="pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
                >
                  <div className="sm:col-span-3">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Record Type
                    </label>
                    <select
                      value={recType}
                      onChange={(e) => setRecType(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-xs"
                    >
                      <option value="DOCUMENT">Ownership / Survey Document</option>
                      <option value="VALUATION">Valuation Report</option>
                      <option value="INSPECTION">Inspection Report</option>
                      <option value="RENOVATION">Renovation Log</option>
                      <option value="MAINTENANCE">Maintenance Service</option>
                      <option value="WARRANTY">Equipment / Glazing Warranty</option>
                      <option value="RENTAL">Lease / Rental Record</option>
                    </select>
                  </div>
                  <div className="sm:col-span-4">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Record Title
                    </label>
                    <input
                      type="text"
                      required
                      value={recTitle}
                      onChange={(e) => setRecTitle(e.target.value)}
                      placeholder="e.g. Solar Inverter 5-Yr Warranty Certificate"
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 text-xs"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Cost / Valuation (LKR, optional)
                    </label>
                    <input
                      type="number"
                      value={recAmount}
                      onChange={(e) => setRecAmount(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 text-xs font-mono tabular-nums"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <button
                      type="submit"
                      disabled={savingRecord}
                      className="w-full h-10 rounded-lg bg-[#0F1E3D] text-white text-xs font-semibold cursor-pointer border-0"
                    >
                      {savingRecord ? "Saving..." : "Add Record"}
                    </button>
                  </div>
                </form>
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
