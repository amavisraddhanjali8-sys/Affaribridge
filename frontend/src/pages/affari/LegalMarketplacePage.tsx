import React, { useCallback, useEffect, useState } from "react";
import { App as AntdApp, Empty, Modal, Skeleton } from "antd";
import {
  FiCheckSquare,
  FiFileText,
  FiLock,
  FiPlus,
  FiShield,
  FiUserCheck,
} from "react-icons/fi";
import AxiosConfig from "../../Context/AxiosConfig";
import { useAuth } from "../../Context/AuthContext";
import {
  SRI_LANKA_LEGAL_COMPLIANCE_NOTICE,
  type LegalCaseCommunicationRecord,
  type LegalCaseDocumentRecord,
  type LegalCaseRecord,
  type LegalChecklistRecord,
  type LegalInvoiceRecord,
  type LegalOpinionRecord,
  type LegalProviderRecord,
  type LegalServiceCategoryKey,
  type LegalServiceDefinition,
} from "../../../../shared/legalServiceDomain";

type LegalTab = "marketplace" | "cases" | "counsel-portal";

interface LegalCaseBundle {
  legalCase: LegalCaseRecord;
  checklists: LegalChecklistRecord[];
  opinions: LegalOpinionRecord[];
  communications: LegalCaseCommunicationRecord[];
  confidentialAccessGranted: boolean;
  confidentialAccessReason: string | null;
  documents: LegalCaseDocumentRecord[];
  invoices: LegalInvoiceRecord[];
  sriLankanLawNotice: string;
}

export default function LegalMarketplacePage() {
  const { message } = AntdApp.useApp();
  const { user } = useAuth();

  const [tab, setTab] = useState<LegalTab>("marketplace");
  const [loading, setLoading] = useState(true);
  const [services, setServices] = useState<LegalServiceDefinition[]>([]);
  const [providers, setProviders] = useState<LegalProviderRecord[]>([]);
  const [cases, setCases] = useState<LegalCaseRecord[]>([]);
  const [selectedCaseId, setSelectedCaseId] = useState<number | null>(null);
  const [caseBundle, setCaseBundle] = useState<LegalCaseBundle | null>(null);

  // Forms
  const [requestOpen, setRequestOpen] = useState(false);
  const [caseForm, setCaseForm] = useState({
    serviceKey: "TITLE_INVESTIGATION" as LegalServiceCategoryKey,
    propertyId: "prop-01",
    propertyTitle: "Cinnamon Gardens Colonial Manor Residence",
    preferredProviderId: "",
    isIndependentOpinionRequest: false,
    customerConsentGranted: false,
    summaryNonConfidential: "",
  });

  const [commText, setCommText] = useState("");
  const [commSubject, setCommSubject] = useState("");

  const [opinionForm, setOpinionForm] = useState({
    conclusion: "CLEAR_TITLE" as LegalOpinionRecord["conclusion"],
    executiveSummary: "",
    detailedLegalAnalysis: "",
    reviewedUnderSriLankanLaw: true,
    authorIsLicensedHumanLawyer: true,
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [svcRes, provRes] = await Promise.all([
        AxiosConfig.get<{ services: LegalServiceDefinition[] }>("/v1/legal/services"),
        AxiosConfig.get<{ providers: LegalProviderRecord[] }>("/v1/legal/providers"),
      ]);
      setServices(svcRes.data.services || []);
      setProviders(provRes.data.providers || []);

      if (user) {
        try {
          const casesRes = await AxiosConfig.get<{ cases: LegalCaseRecord[] }>("/v1/legal/cases");
          const list = casesRes.data.cases || [];
          setCases(list);
          if (list.length > 0 && !selectedCaseId) {
            setSelectedCaseId(list[0].id);
          }
        } catch {
          setCases([]);
        }
      }
    } catch {
      message.error("Unable to load legal marketplace.");
    } finally {
      setLoading(false);
    }
  }, [message, selectedCaseId, user]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const loadCaseBundle = useCallback(async (caseId: number) => {
    try {
      const res = await AxiosConfig.get<LegalCaseBundle>(`/v1/legal/cases/${caseId}`);
      setCaseBundle(res.data);
    } catch {
      setCaseBundle(null);
    }
  }, []);

  useEffect(() => {
    if (selectedCaseId && user) {
      void loadCaseBundle(selectedCaseId);
    }
  }, [loadCaseBundle, selectedCaseId, user]);

  const handleOpenLegalCase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      message.warning("Please sign in to engage legal counsel.");
      return;
    }
    try {
      const res = await AxiosConfig.post<{ legalCase: LegalCaseRecord }>("/v1/legal/cases", {
        serviceKey: caseForm.serviceKey,
        propertyId: caseForm.propertyId,
        propertyTitle: caseForm.propertyTitle,
        preferredProviderId: caseForm.preferredProviderId ? Number(caseForm.preferredProviderId) : null,
        isIndependentOpinionRequest: caseForm.isIndependentOpinionRequest,
        customerConsentGranted: caseForm.customerConsentGranted,
        summaryNonConfidential: caseForm.summaryNonConfidential,
      });
      message.success(`Confidential case ${res.data.legalCase.caseCode} created.`);
      setRequestOpen(false);
      await loadData();
      setSelectedCaseId(res.data.legalCase.id);
      setTab("cases");
    } catch (err: unknown) {
      const errMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || "Failed to create legal matter.";
      message.error(errMsg);
    }
  };

  const handleAcceptQuote = async (caseId: number) => {
    try {
      await AxiosConfig.post(`/v1/legal/cases/${caseId}/quote-accept`, {});
      message.success("Legal fee quotation accepted.");
      await loadCaseBundle(caseId);
    } catch (err: unknown) {
      const errMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || "Cannot accept quote.";
      message.error(errMsg);
    }
  };

  const handlePostComm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCaseId || !commText.trim()) return;
    try {
      await AxiosConfig.post(`/v1/legal/cases/${selectedCaseId}/communications`, {
        subject: commSubject.trim() || "Privileged Case Correspondence",
        body: commText.trim(),
        messageType: "CLIENT_QUERY",
      });
      setCommText("");
      setCommSubject("");
      await loadCaseBundle(selectedCaseId);
    } catch (err: unknown) {
      const errMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || "Blocked by privilege isolation policy.";
      message.error(errMsg);
    }
  };

  const handleIssueOpinion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCaseId) return;
    try {
      await AxiosConfig.post(`/v1/legal/cases/${selectedCaseId}/opinions`, {
        conclusion: opinionForm.conclusion,
        executiveSummary: opinionForm.executiveSummary,
        detailedLegalAnalysis: opinionForm.detailedLegalAnalysis,
        reviewedUnderSriLankanLaw: opinionForm.reviewedUnderSriLankanLaw,
        authorIsLicensedHumanLawyer: opinionForm.authorIsLicensedHumanLawyer,
        authoredByAi: false,
      });
      message.success("Formal legal opinion signed and issued.");
      setOpinionForm({
        conclusion: "CLEAR_TITLE",
        executiveSummary: "",
        detailedLegalAnalysis: "",
        reviewedUnderSriLankanLaw: true,
        authorIsLicensedHumanLawyer: true,
      });
      await loadCaseBundle(selectedCaseId);
    } catch (err: unknown) {
      const errMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || "Could not issue legal opinion.";
      message.error(errMsg);
    }
  };

  const isLegalPractitioner =
    user?.role === "lawyer" ||
    user?.role === "notary";

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-6 border-b border-slate-200 pb-6 mb-6">
          <div>
            <p className="text-xs font-medium text-slate-500">
              Affari Legal Panel · BASL & Notary Public Practice Network
            </p>
            <h1 className="text-3xl font-semibold tracking-tight text-slate-900 mt-1">
              Legal Services Marketplace & Privileged Case Portal
            </h1>
          </div>

          <button
            type="button"
            onClick={() => setRequestOpen(true)}
            className="px-4 py-2 text-sm font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <FiPlus />
            Engage Counsel / Request Opinion
          </button>
        </div>

        {/* Statutory Sri Lankan Law Compliance Notice */}
        <div className="mb-6 bg-slate-900 text-slate-100 rounded-xl px-5 py-4 text-xs leading-relaxed flex items-start gap-3">
          <FiShield className="text-base text-emerald-400 mt-0.5 shrink-0" />
          <span>{SRI_LANKA_LEGAL_COMPLIANCE_NOTICE}</span>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-fit mb-6">
          <button
            type="button"
            onClick={() => setTab("marketplace")}
            className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              tab === "marketplace" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Legal Services & Verified Panel ({services.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("cases")}
            className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              tab === "cases" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Client Legal Cases & Opinions ({cases.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("counsel-portal")}
            className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              tab === "counsel-portal" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Restricted Lawyer / Notary Portal
          </button>
        </div>

        {loading ? (
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <Skeleton active paragraph={{ rows: 5 }} />
          </div>
        ) : null}

        {/* ================================================================ */}
        {/* TAB 1: 11 LEGAL SERVICES & VERIFIED SRI LANKAN PANEL             */}
        {/* ================================================================ */}
        {!loading && tab === "marketplace" && (
          <div className="space-y-8">
            <div>
              <h2 className="text-base font-semibold text-slate-900 mb-3">
                11 Approved Sri Lankan Legal & Notarial Service Categories
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {services.map((svc) => (
                  <div
                    key={svc.serviceKey}
                    className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between text-xs text-slate-500">
                        <span>SLA {svc.slaTargetHours}h</span>
                        <span>{svc.requiresNotaryWarrant ? "Notary Warrant Required" : "Attorney Review"}</span>
                      </div>
                      <h3 className="text-sm font-semibold text-slate-900 mt-2">{svc.title}</h3>
                      <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{svc.description}</p>
                      <div className="text-[11px] text-slate-500 mt-3">
                        Required Docs: {svc.requiredDocuments.join(" · ")}
                      </div>
                    </div>
                    <div className="flex items-center justify-between pt-4 mt-4 border-t border-slate-100">
                      <span className="text-sm font-semibold font-mono tabular-nums text-slate-900">
                        LKR {svc.defaultFeeLkr.toLocaleString()}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setCaseForm({
                            ...caseForm,
                            serviceKey: svc.serviceKey,
                            isIndependentOpinionRequest: svc.serviceKey === "LEGAL_CONSULTATION",
                          });
                          setRequestOpen(true);
                        }}
                        className="px-3 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800"
                      >
                        Request Service
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Verified Providers */}
            <div>
              <h2 className="text-base font-semibold text-slate-900 mb-3">
                Credential-Verified Lawyers & Notaries Public
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {providers.map((p) => (
                  <div key={p.id} className="bg-white border border-slate-200 rounded-xl p-5">
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="text-xs text-slate-500 flex items-center gap-2">
                          <span className="font-mono">{p.providerCode}</span>
                          <span>·</span>
                          <span>{p.providerType}</span>
                          <span>·</span>
                          <span className="text-green-700 font-medium flex items-center gap-1">
                            <FiUserCheck /> {p.credentialStatus}
                          </span>
                        </div>
                        <h3 className="text-base font-semibold text-slate-900 mt-1">{p.fullName}</h3>
                        <p className="text-xs text-slate-600">{p.firmName}</p>
                      </div>
                      <span className="text-xs font-mono tabular-nums text-slate-700">
                        {p.yearsExperience} yrs
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-3 leading-relaxed">{p.bio}</p>
                    <div className="mt-3 text-xs text-slate-500">
                      BASL Roll: <span className="font-mono text-slate-700">{p.barEnrollmentNumber}</span>
                      {p.notaryWarrantNumber && (
                        <>
                          {" "}
                          · Notary Warrant: <span className="font-mono text-slate-700">{p.notaryWarrantNumber}</span>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ================================================================ */}
        {/* TAB 2: CLIENT CASES, CONSENT, CONFIDENTIAL COMMS & OPINIONS      */}
        {/* ================================================================ */}
        {!loading && tab === "cases" && (
          !user ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
              <FiLock className="mx-auto text-2xl text-slate-400 mb-2" />
              <p className="text-sm font-medium text-slate-800">
                Sign in to access confidential legal matters and independent legal opinions.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
                <div className="px-4 py-3 font-semibold text-sm text-slate-900">Your Authorized Legal Matters</div>
                {cases.length === 0 ? (
                  <div className="p-6">
                    <Empty description="No accessible legal cases" />
                  </div>
                ) : (
                  cases.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSelectedCaseId(c.id)}
                      className={`w-full text-left px-4 py-3.5 text-xs transition-colors ${
                        c.id === selectedCaseId ? "bg-slate-100" : "hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex items-center justify-between text-slate-500">
                        <span className="font-mono">{c.caseCode}</span>
                        <span>{c.status.replace(/_/g, " ")}</span>
                      </div>
                      <div className="text-sm font-medium text-slate-900 mt-1">{c.propertyTitle}</div>
                      <div className="text-slate-600 mt-0.5">
                        {c.serviceKey.replace(/_/g, " ")} · LKR {c.quotedFeeLkr.toLocaleString()}
                      </div>
                    </button>
                  ))
                )}
              </div>

              <div className="lg:col-span-8 space-y-6">
                {caseBundle ? (
                  <>
                    <div className="bg-white border border-slate-200 rounded-xl p-6">
                      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
                        <div>
                          <div className="text-xs text-slate-500">
                            {caseBundle.legalCase.caseCode} ·{" "}
                            {caseBundle.legalCase.isIndependentOpinionRequest
                              ? "Independent Legal Opinion"
                              : "Conveyance Case"}
                          </div>
                          <h2 className="text-xl font-semibold text-slate-900 mt-1">
                            {caseBundle.legalCase.propertyTitle}
                          </h2>
                          <p className="text-xs text-slate-600 mt-1">
                            Counsel: {caseBundle.legalCase.assignedProviderName || "Pending Assignment"}
                          </p>
                        </div>
                        {!caseBundle.legalCase.quotationAccepted && (
                          <button
                            type="button"
                            onClick={() => void handleAcceptQuote(caseBundle.legalCase.id)}
                            className="px-4 py-2 text-xs font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800"
                          >
                            Accept Quote (LKR {caseBundle.legalCase.quotedFeeLkr.toLocaleString()})
                          </button>
                        )}
                      </div>

                      {/* Privileged Communications Isolation Status */}
                      <div className="pt-4">
                        <h3 className="text-sm font-semibold text-slate-900 mb-3 flex items-center gap-2">
                          <FiLock />
                          Confidential Client–Counsel Communications
                        </h3>
                        {!caseBundle.confidentialAccessGranted ? (
                          <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-xs text-red-900">
                            {caseBundle.confidentialAccessReason ||
                              "Confidential legal communications are isolated from ordinary agents and unauthorized administrators."}
                          </div>
                        ) : (
                          <>
                            <div className="space-y-3 mb-4">
                              {caseBundle.communications.map((msg) => (
                                <div key={msg.id} className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 text-xs">
                                  <div className="flex items-center justify-between text-slate-500">
                                    <span className="font-semibold text-slate-900">
                                      {msg.senderName} ({msg.senderRole})
                                    </span>
                                    <span className="font-mono tabular-nums">
                                      {new Date(msg.createdAt).toLocaleDateString()}
                                    </span>
                                  </div>
                                  <div className="font-medium text-slate-800 mt-1">{msg.subject}</div>
                                  <p className="text-slate-700 mt-1 leading-relaxed">{msg.body}</p>
                                </div>
                              ))}
                            </div>
                            <form onSubmit={handlePostComm} className="space-y-2">
                              <input
                                type="text"
                                value={commSubject}
                                onChange={(e) => setCommSubject(e.target.value)}
                                placeholder="Subject"
                                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                              />
                              <div className="flex gap-2">
                                <input
                                  type="text"
                                  value={commText}
                                  onChange={(e) => setCommText(e.target.value)}
                                  placeholder="Write confidential message to assigned lawyer/notary..."
                                  className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg"
                                  required
                                />
                                <button
                                  type="submit"
                                  className="px-4 py-2 text-xs font-medium bg-slate-900 text-white rounded-lg"
                                >
                                  Send
                                </button>
                              </div>
                            </form>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Checklists & Opinions */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="bg-white border border-slate-200 rounded-xl p-5">
                        <h3 className="text-sm font-semibold text-slate-900 mb-3 flex items-center gap-2">
                          <FiCheckSquare />
                          Sri Lankan Statutory Checklist
                        </h3>
                        <div className="space-y-2.5 text-xs">
                          {caseBundle.checklists.map((ch) => (
                            <div key={ch.id} className="border-b border-slate-100 pb-2">
                              <div className="font-medium text-slate-900">{ch.itemLabel}</div>
                              <div className="text-slate-500 mt-0.5">
                                {ch.statuteOrRule} ·{" "}
                                <span className={ch.status === "VERIFIED" ? "text-green-700 font-medium" : "text-amber-700 font-medium"}>
                                  {ch.status}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="bg-white border border-slate-200 rounded-xl p-5">
                        <h3 className="text-sm font-semibold text-slate-900 mb-3 flex items-center gap-2">
                          <FiFileText />
                          Shared Case Documents ({caseBundle.documents.length})
                        </h3>
                        <div className="space-y-2.5 text-xs">
                          {caseBundle.documents.map((doc) => (
                            <div key={doc.id} className="border-b border-slate-100 pb-2">
                              <div className="font-medium text-slate-900">{doc.title}</div>
                              <div className="text-slate-500">
                                Scope: {doc.accessScope.replace(/_/g, " ")} · {doc.documentCategory}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    {caseBundle.opinions.length > 0 && (
                      <div className="bg-white border border-slate-200 rounded-xl p-6">
                        <h3 className="text-sm font-semibold text-slate-900 mb-3">
                          Qualified Human Attorney Legal Opinion
                        </h3>
                        {caseBundle.opinions.map((op) => (
                          <div key={op.id} className="text-xs space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="font-mono font-semibold text-slate-900">
                                {op.opinionCode} · {op.conclusion.replace(/_/g, " ")}
                              </span>
                              <span className="text-slate-500">
                                Signed by {op.authorName} ({op.authorBarLicense})
                              </span>
                            </div>
                            <p className="font-medium text-slate-800">{op.executiveSummary}</p>
                            <p className="text-slate-600 leading-relaxed">{op.detailedLegalAnalysis}</p>
                            <div className="text-[11px] text-slate-500">
                              Reviewed Statutes: {op.applicableSriLankanStatutes.join(" · ")}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                ) : (
                  <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
                    Select a legal case to review statutory checklists, document permissions, and opinions.
                  </div>
                )}
              </div>
            </div>
          )
        )}

        {/* ================================================================ */}
        {/* TAB 3: RESTRICTED LAWYER / NOTARY PORTAL                         */}
        {/* ================================================================ */}
        {!loading && tab === "counsel-portal" && (
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            {!user || (!isLegalPractitioner && user.role !== "admin") ? (
              <div className="py-10 text-center max-w-md mx-auto">
                <FiLock className="mx-auto text-3xl text-slate-400 mb-3" />
                <h3 className="text-base font-semibold text-slate-900">
                  Restricted Lawyer & Notary Practice Portal
                </h3>
                <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                  Only credential-approved Attorneys-at-Law and Notaries Public may sign statutory checklists and issue formal Sri Lankan legal opinions. Ordinary agents and unauthorized administrators are excluded.
                </p>
              </div>
            ) : (
              <form onSubmit={handleIssueOpinion} className="max-w-2xl space-y-4 text-xs">
                <h3 className="text-base font-semibold text-slate-900">
                  Issue Qualified Sri Lankan Legal Opinion ({selectedCaseId ? `Case #${selectedCaseId}` : "Select Case First"})
                </h3>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Legal Conclusion</label>
                  <select
                    value={opinionForm.conclusion}
                    onChange={(e) =>
                      setOpinionForm({
                        ...opinionForm,
                        conclusion: e.target.value as LegalOpinionRecord["conclusion"],
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  >
                    <option value="CLEAR_TITLE">CLEAR TITLE</option>
                    <option value="CONDITIONAL_CLEARANCE">CONDITIONAL CLEARANCE</option>
                    <option value="DEFECTIVE_TITLE">DEFECTIVE TITLE</option>
                    <option value="REQUIRES_COURT_REMEDY">REQUIRES COURT REMEDY</option>
                    <option value="AGREEMENT_APPROVED">AGREEMENT APPROVED</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Executive Legal Summary</label>
                  <input
                    type="text"
                    value={opinionForm.executiveSummary}
                    onChange={(e) => setOpinionForm({ ...opinionForm, executiveSummary: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    placeholder="Minimum 15 characters summarizing title/agreement finding..."
                    required
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Detailed Statutory Analysis</label>
                  <textarea
                    rows={4}
                    value={opinionForm.detailedLegalAnalysis}
                    onChange={(e) => setOpinionForm({ ...opinionForm, detailedLegalAnalysis: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    required
                  />
                </div>
                <label className="flex items-center gap-2 font-medium text-slate-800">
                  <input
                    type="checkbox"
                    checked={opinionForm.reviewedUnderSriLankanLaw}
                    onChange={(e) =>
                      setOpinionForm({ ...opinionForm, reviewedUnderSriLankanLaw: e.target.checked })
                    }
                    required
                  />
                  I attest this legal opinion was personally reviewed against applicable Sri Lankan law (no AI substitution).
                </label>
                <button
                  type="submit"
                  className="px-4 py-2 bg-slate-900 text-white rounded-lg font-medium hover:bg-slate-800"
                >
                  Sign & Issue Formal Opinion
                </button>
              </form>
            )}
          </div>
        )}
      </div>

      {/* Modal: Engage Legal Counsel */}
      <Modal
        open={requestOpen}
        onCancel={() => setRequestOpen(false)}
        title="Engage Approved Legal Service Provider"
        footer={null}
      >
        <form onSubmit={handleOpenLegalCase} className="space-y-3 text-xs">
          <div>
            <label className="block font-medium text-slate-700 mb-1">Legal Service Category</label>
            <select
              value={caseForm.serviceKey}
              onChange={(e) =>
                setCaseForm({
                  ...caseForm,
                  serviceKey: e.target.value as LegalServiceCategoryKey,
                })
              }
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            >
              {services.map((s) => (
                <option key={s.serviceKey} value={s.serviceKey}>
                  {s.title} (LKR {s.defaultFeeLkr.toLocaleString()})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Select Approved Lawyer / Notary</label>
            <select
              value={caseForm.preferredProviderId}
              onChange={(e) => setCaseForm({ ...caseForm, preferredProviderId: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            >
              <option value="">Assign Later</option>
              {providers.map((p) => (
                <option key={p.id} value={String(p.id)}>
                  {p.fullName} ({p.providerType})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Property Reference</label>
            <input
              type="text"
              value={caseForm.propertyTitle}
              onChange={(e) => setCaseForm({ ...caseForm, propertyTitle: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              required
            />
          </div>
          <label className="flex items-center gap-2 font-medium text-slate-700">
            <input
              type="checkbox"
              checked={caseForm.isIndependentOpinionRequest}
              onChange={(e) =>
                setCaseForm({ ...caseForm, isIndependentOpinionRequest: e.target.checked })
              }
            />
            Independent Legal Opinion Request (isolated from selling agent)
          </label>
          <label className="flex items-start gap-2 font-medium text-slate-800 bg-slate-50 border border-slate-200 p-2.5 rounded-lg">
            <input
              type="checkbox"
              checked={caseForm.customerConsentGranted}
              onChange={(e) =>
                setCaseForm({ ...caseForm, customerConsentGranted: e.target.checked })
              }
              className="mt-0.5"
              required
            />
            <span>
              I grant explicit customer consent to share property documents with my chosen approved Sri Lankan counsel.
            </span>
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setRequestOpen(false)}
              className="px-3 py-2 border border-slate-300 rounded-lg"
            >
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 bg-slate-900 text-white rounded-lg">
              Create Privileged Matter
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
