import { useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { App as AntdApp } from "antd";
import AxiosConfig from "../../Context/AxiosConfig";
import PageMetadata from "../../components/PageMetadata";

export default function PoliciesAndHelpPage() {
  const { message } = AntdApp.useApp();
  const [searchParams] = useSearchParams();
  const [activeSection, setActiveSection] = useState<"policies" | "faq" | "complaints">(
    searchParams.get("tab") === "complaints" ? "complaints" : "policies"
  );

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [caseCode, setCaseCode] = useState("");
  const [category, setCategory] = useState("Service Quality");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleComplaint = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await AxiosConfig.post("/api/affari/complaints", {
        name,
        email,
        caseCode,
        category,
        description,
      });
      message.success(res.data?.message || "Complaint submitted for QA review.");
      setName("");
      setEmail("");
      setCaseCode("");
      setDescription("");
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        "Please fill in all required fields.";
      message.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
      <PageMetadata
        title="Governance, Privacy, Terms & Complaint Procedure | Affari Bridge Realtors"
        description="Affari Bridge Sri Lankan PDPA privacy notice, legal service independence policy, financial non-adviser disclosure, FAQ, and Quality Assurance complaint procedure."
        canonicalPath="/policies"
      />

      <div className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-6">
        <div className="pb-5 border-b border-slate-200 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#1D4ED8] m-0">
              Trust, Compliance &amp; Customer Protection
            </p>
            <h1
              style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
              className="text-2xl sm:text-4xl font-extrabold tracking-tight text-[#0F1E3D] mt-1 mb-0"
            >
              Policies, Disclosures &amp; Complaint Resolution
            </h1>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl">
            {(
              [
                { key: "policies", label: "Legal & Privacy Policies" },
                { key: "faq", label: "Frequently Asked Questions" },
                { key: "complaints", label: "Lodge a Complaint" },
              ] as const
            ).map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveSection(item.key)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer border-0 whitespace-nowrap ${
                  activeSection === item.key
                    ? "bg-white text-[#0F1E3D] shadow-xs"
                    : "bg-transparent text-slate-600"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {activeSection === "policies" && (
          <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6 text-sm text-slate-700 leading-relaxed">
            <section className="space-y-2">
              <h2 className="text-lg font-bold text-[#0F1E3D] m-0">
                01. Independent Legal Services &amp; Professional Conduct Compliance
              </h2>
              <p className="m-0">
                All title investigations, deeds, lease reviews, and legal consultations are delivered strictly by independent Sri Lankan Attorneys-at-Law and Notaries Public. Affari Bridge does not charge legal referral fees, does not deduct commissions from legal fees, and enforces strict access controls so platform administrators cannot inspect privileged attorney-client files.
              </p>
            </section>

            <section className="space-y-2 pt-4 border-t border-slate-100">
              <h2 className="text-lg font-bold text-[#0F1E3D] m-0">
                02. Financial, Valuation &amp; Non-Custody Disclosure
              </h2>
              <p className="m-0">
                Affari Bridge is an asset-light real estate coordination platform and is NOT a licensed commercial bank, financial adviser, insurance broker, or escrow custodian. Customers settle direct payments with independent service providers unless regulated custodial infrastructure is formally licensed. Online calculators provide indicative simulations only and never substitute for certified IVSL valuations.
              </p>
            </section>

            <section className="space-y-2 pt-4 border-t border-slate-100">
              <h2 className="text-lg font-bold text-[#0F1E3D] m-0">
                03. Personal Data Protection &amp; Reverse Marketplace Anonymity
              </h2>
              <p className="m-0">
                In alignment with Sri Lanka&apos;s Personal Data Protection Act (PDPA), customer contact information in the Reverse Property Marketplace is masked by default and disclosed only upon explicit customer consent. Users may request data export or deletion via their account portal.
              </p>
            </section>

            <section className="space-y-2 pt-4 border-t border-slate-100">
              <h2 className="text-lg font-bold text-[#0F1E3D] m-0">
                04. Quality Verification &amp; Service Closure Policy
              </h2>
              <p className="m-0">
                No service case is marked closed merely because a partner submits a completion notice. Every service delivery requires independent QA checklist sign-off and explicit Customer Acceptance before closure.
              </p>
            </section>
          </div>
        )}

        {activeSection === "faq" && (
          <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-5">
            {[
              {
                q: "How is Affari Bridge different from a classifieds listing site?",
                a: "Instead of leaving you with unverified ads, Affari Bridge starts from your objective, separates owner claims from independent verification, and orchestrates legal, valuation, survey, renovation, and relocation nodes in one tracked Service Case.",
              },
              {
                q: "Are my personal details exposed when I post a Reverse Property Requirement?",
                a: "No. Owners and agents only see your anonymous demand brief (location, budget band, property type). Your contact details remain protected until you choose to disclose them.",
              },
              {
                q: "Can I use the calculators and educational tools without creating an account?",
                a: "Yes. All mortgage, affordability, rental yield, rent-vs-buy, renovation, and document readiness tools work immediately with zero registration barriers.",
              },
            ].map((item) => (
              <div key={item.q} className="pb-4 border-b border-slate-100 last:border-0 last:pb-0">
                <h2 className="text-base font-bold text-[#0F1E3D] m-0">{item.q}</h2>
                <p className="text-sm text-slate-600 mt-1.5 mb-0">{item.a}</p>
              </div>
            ))}
          </div>
        )}

        {activeSection === "complaints" && (
          <form
            onSubmit={handleComplaint}
            className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 max-w-2xl space-y-4"
          >
            <h2 className="text-xl font-bold text-[#0F1E3D] m-0">
              Formal Quality Assurance &amp; Complaint Procedure
            </h2>
            <p className="text-xs text-slate-600 m-0">
              We never suppress legitimate complaints. Every logged ticket is tracked honestly on our executive quality dashboard and investigated by our Quality Assurance Officer within 24 hours.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="c-name" className="block text-xs font-semibold text-slate-700 mb-1">
                  Your Name
                </label>
                <input
                  id="c-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label htmlFor="c-email" className="block text-xs font-semibold text-slate-700 mb-1">
                  Email Address
                </label>
                <input
                  id="c-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="c-case" className="block text-xs font-semibold text-slate-700 mb-1">
                  Case Code (Optional)
                </label>
                <input
                  id="c-case"
                  type="text"
                  value={caseCode}
                  onChange={(e) => setCaseCode(e.target.value)}
                  placeholder="e.g. AB-CASE-2026-001"
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm font-mono"
                />
              </div>
              <div>
                <label htmlFor="c-cat" className="block text-xs font-semibold text-slate-700 mb-1">
                  Category
                </label>
                <select
                  id="c-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  <option value="Service Quality">Service Quality / Rework</option>
                  <option value="Fee Transparency">Fee Transparency</option>
                  <option value="Listing Accuracy">Listing Accuracy</option>
                  <option value="Partner Conduct">Partner Conduct</option>
                  <option value="Privacy & Data">Privacy &amp; Data Protection</option>
                </select>
              </div>
            </div>
            <div>
              <label htmlFor="c-desc" className="block text-xs font-semibold text-slate-700 mb-1">
                Detailed Description
              </label>
              <textarea
                id="c-desc"
                rows={4}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[42px] px-5 py-2 rounded-xl bg-[#0F1E3D] text-white text-sm font-semibold cursor-pointer border-0"
            >
              {submitting ? "Submitting..." : "Submit Complaint Ticket"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
