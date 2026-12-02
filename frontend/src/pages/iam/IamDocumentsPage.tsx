import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  FiUpload,
  FiCheckCircle,
  FiAlertCircle,
  FiShield,
  FiExternalLink,
} from "react-icons/fi";

const DOCUMENT_TYPE_LABELS: Record<string, string> = {
  NATIONAL_ID: "Sri Lankan National Identity Card (NIC)",
  PASSPORT: "International Passport",
  DRIVING_LICENSE: "Driving License",
  BAR_LICENSE: "Supreme Court / Bar Association License (Lawyer)",
  NOTARY_COMMISSION: "Notary Public Warrant / Commission",
  VALUATION_CERT: "Chartered Valuation Certificate (Valuer)",
  SURVEY_COUNCIL: "Surveyor Council Registration (Surveyor)",
  ARCHITECT_BOARD: "Sri Lanka Institute of Architects (SLIA) Card",
  ENGINEER_BOARD: "Institution of Engineers Sri Lanka (IESL) Card",
  BUSINESS_REG: "Business Registration / Certificate of Incorporation",
  BANK_ID: "Official Bank Officer Credential Card",
  INSURANCE_ID: "Insurance Regulatory Commission (IRCSL) Agent Card",
  ESTATE_LICENSE: "Estate Agent License / Chamber Membership",
};

export interface IdentityDocItem {
  id: number;
  userId: number;
  documentType: string;
  documentNumber?: string;
  documentUrl: string;
  fileName?: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  rejectionReason?: string;
  createdAt: string;
}

export default function IamDocumentsPage() {
  const [documents, setDocuments] = useState<IdentityDocItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Form state
  const [documentType, setDocumentType] = useState("NATIONAL_ID");
  const [documentNumber, setDocumentNumber] = useState("");
  const [documentUrl, setDocumentUrl] = useState("");
  const [fileName, setFileName] = useState("");
  const [uploadingFile, setUploadingFile] = useState(false);

  useEffect(() => {
    fetchDocuments();
  }, []);

  const fetchDocuments = async () => {
    setLoading(true);
    try {
      const token = sessionStorage.getItem("accessToken");
      const res = await fetch("/api/v1/users/identity-documents", {
        headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      });
      if (res.ok) {
        const data = await res.json();
        setDocuments(data.documents || []);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingFile(true);
    setNotice(null);

    const formData = new FormData();
    formData.append("file", file);
    formData.append("title", `Identity Document: ${documentType}`);
    formData.append("entityScope", "identity_document");

    try {
      const token = sessionStorage.getItem("accessToken");
      const res = await fetch("/api/upload", {
        method: "POST",
        headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: formData,
      });
      const data = await res.json();
      if (res.ok && data.url) {
        setDocumentUrl(data.url);
        setFileName(file.name);
        setNotice({ type: "success", text: `Uploaded "${file.name}"! Fill document number and submit below.` });
      } else {
        setNotice({ type: "error", text: data.error || data.message || "File upload failed." });
      }
    } catch {
      setNotice({ type: "error", text: "Network error during document upload." });
    } finally {
      setUploadingFile(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!documentUrl) {
      setNotice({ type: "error", text: "Please upload your document file or specify a valid file URL." });
      return;
    }

    setSubmitting(true);
    setNotice(null);

    try {
      const token = sessionStorage.getItem("accessToken");
      const res = await fetch("/api/v1/users/identity-documents", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          documentType,
          documentNumber: documentNumber.trim(),
          documentUrl: documentUrl.trim(),
          fileName: fileName || "document.pdf",
        }),
      });

      const data = await res.json();
      if (res.ok) {
        setNotice({ type: "success", text: "Identity document submitted! It is now pending review." });
        setDocumentNumber("");
        setDocumentUrl("");
        setFileName("");
        await fetchDocuments();
      } else {
        setNotice({ type: "error", text: data.message || "Failed to submit document." });
      }
    } catch {
      setNotice({ type: "error", text: "Network error submitting document." });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 py-10 px-4 sm:px-6 lg:px-8 font-sans">
      <div className="max-w-4xl mx-auto space-y-8">
        {/* Banner */}
        <div className="bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 p-8 rounded-2xl text-white shadow-xl flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-blue-500/20 border border-blue-400/30 flex items-center justify-center">
              <FiShield className="w-6 h-6 text-blue-300" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight">Identity & License Verification</h1>
              <p className="text-xs text-blue-200">
                Upload official credentials for KYC, legal certification, and professional role approvals
              </p>
            </div>
          </div>
          <Link
            to="/iam/profile"
            className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 transition"
          >
            ← Back to Profile
          </Link>
        </div>

        {notice && (
          <div
            className={`p-4 rounded-xl text-xs font-medium flex items-center gap-2.5 ${
              notice.type === "success"
                ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                : "bg-rose-50 text-rose-800 border border-rose-200"
            }`}
          >
            {notice.type === "success" ? <FiCheckCircle className="w-4 h-4 shrink-0" /> : <FiAlertCircle className="w-4 h-4 shrink-0" />}
            <span>{notice.text}</span>
          </div>
        )}

        {/* Upload New Document Card */}
        <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-sm space-y-6">
          <div className="border-b border-slate-100 pb-4">
            <h2 className="font-bold text-sm text-slate-900">Submit Identification or Professional License</h2>
            <p className="text-xs text-slate-500">
              Files are securely encrypted and reviewed only by authorized compliance and administrative officers.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Document Category *</label>
                <select
                  value={documentType}
                  onChange={(e) => setDocumentType(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-blue-600 focus:outline-none"
                >
                  {Object.entries(DOCUMENT_TYPE_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Document / License / NIC Number
                </label>
                <input
                  type="text"
                  value={documentNumber}
                  onChange={(e) => setDocumentNumber(e.target.value)}
                  placeholder="e.g. 199012345678 or BAR-10293"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-mono focus:ring-2 focus:ring-blue-600 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Upload Scanned Document (PDF, PNG, JPG) *
                </label>
                <div className="flex flex-col sm:flex-row items-center gap-3 p-4 bg-slate-50 rounded-xl border-2 border-dashed border-slate-200">
                  <div className="flex items-center gap-3 flex-1">
                    <FiUpload className="w-5 h-5 text-slate-400 shrink-0" />
                    <div>
                      <input
                        type="file"
                        accept=".pdf,.png,.jpg,.jpeg,.webp"
                        onChange={handleFileUpload}
                        disabled={uploadingFile}
                        className="text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 cursor-pointer"
                      />
                      {fileName && <p className="text-[11px] text-emerald-700 font-semibold mt-1">Ready: {fileName}</p>}
                    </div>
                  </div>
                  {uploadingFile && <span className="text-xs text-blue-600 font-medium">Encrypting & uploading...</span>}
                </div>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                disabled={submitting || !documentUrl}
                className="py-2.5 px-6 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold text-xs shadow transition flex items-center gap-2"
              >
                {submitting ? "Submitting for Review..." : "Submit Document for Review"}
              </button>
            </div>
          </form>
        </div>

        {/* Submitted Documents History */}
        <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <div className="border-b border-slate-100 pb-4">
            <h2 className="font-bold text-sm text-slate-900">Your Verification Documents</h2>
            <p className="text-xs text-slate-500">Track real-time review status of all submitted credentials</p>
          </div>

          {loading ? (
            <p className="text-xs text-slate-500 py-4 text-center">Loading document records...</p>
          ) : documents.length === 0 ? (
            <p className="text-xs text-slate-500 italic py-4 text-center">No identity documents submitted yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {documents.map((doc) => {
                const label = DOCUMENT_TYPE_LABELS[doc.documentType] || doc.documentType;
                return (
                  <div key={doc.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900">{label}</span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            doc.status === "APPROVED"
                              ? "bg-emerald-100 text-emerald-800"
                              : doc.status === "PENDING"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-rose-100 text-rose-800"
                          }`}
                        >
                          {doc.status}
                        </span>
                      </div>
                      <p className="text-slate-500 text-[11px]">
                        {doc.documentNumber && <span>No: <code className="font-mono text-slate-700">{doc.documentNumber}</code> • </span>}
                        Submitted on: {new Date(doc.createdAt).toLocaleDateString()}
                      </p>
                      {doc.rejectionReason && (
                        <p className="text-xs text-rose-700 font-medium bg-rose-50 p-2 rounded-lg mt-1">
                          Rejection Reason: {doc.rejectionReason}
                        </p>
                      )}
                    </div>

                    <a
                      href={doc.documentUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-lg border border-slate-200 hover:border-slate-300 text-slate-700 text-xs font-semibold flex items-center gap-1.5 shrink-0 self-start sm:self-auto"
                    >
                      <FiExternalLink className="w-3.5 h-3.5" /> View Upload
                    </a>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
