import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../Context/AuthContext";
import { IAM_ACCOUNT_TYPES } from "../../../../shared/iamDomain";
import {
  FiUser,
  FiMail,
  FiLock,
  FiPhone,
  FiBriefcase,
  FiCheckCircle,
  FiAlertCircle,
  FiShield,
  FiArrowRight,
  FiInfo,
} from "react-icons/fi";

export default function IamRegisterPage() {
  const navigate = useNavigate();
  const { loginIam } = useAuth();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [phone, setPhone] = useState("");
  const [company, setCompany] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [primaryRoleKey, setPrimaryRoleKey] = useState("buyer");
  const [additionalRoles, setAdditionalRoles] = useState<string[]>([]);
  const [consentTerms, setConsentTerms] = useState(true);
  const [consentIdentity, setConsentIdentity] = useState(true);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successResult, setSuccessResult] = useState<{
    message: string;
    emailToken?: string;
    mobileCode?: string;
  } | null>(null);

  // Available roles for self-registration (excluding system super_admin and internal governance)
  const registrationRoles = IAM_ACCOUNT_TYPES.filter(
    (r) => r.key !== "super_admin" && r.key !== "admin"
  );

  const selectedRoleMeta = registrationRoles.find((r) => r.key === primaryRoleKey);

  // Password checks
  const hasMinLength = password.length >= 8;
  const hasUppercase = /[A-Z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSpecial = /[!@#$%^&*(),.?":{}|<>]/.test(password);
  const passwordMatch = password === confirmPassword && password.length > 0;
  const isPasswordStrong = hasMinLength && hasUppercase && hasNumber && hasSpecial;

  const toggleAdditionalRole = (key: string) => {
    if (additionalRoles.includes(key)) {
      setAdditionalRoles(additionalRoles.filter((k) => k !== key));
    } else {
      setAdditionalRoles([...additionalRoles, key]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!isPasswordStrong) {
      setError("Please ensure your password meets all complexity rules.");
      return;
    }
    if (!passwordMatch) {
      setError("Passwords do not match.");
      return;
    }
    if (!consentTerms) {
      setError("You must agree to the Terms of Service and Privacy Policy.");
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/api/v1/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          username: username.trim() || undefined,
          phone: phone.trim() || undefined,
          company: company.trim() || undefined,
          password,
          roleKey: primaryRoleKey,
          additionalRoles,
          consentAgreed: true,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.message || "Registration failed.");
        setLoading(false);
        return;
      }

      setSuccessResult({
        message: data.message,
        emailToken: data.verificationPreview?.emailVerificationToken,
        mobileCode: data.verificationPreview?.mobileSmsCode,
      });

      if (data.tokens) {
        loginIam(data.user, data.tokens);
      }
    } catch {
      setError("Network connection failed during registration.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 py-10 px-4 sm:px-6 lg:px-8 font-sans">
      <div className="max-w-3xl mx-auto bg-white rounded-2xl shadow-xl border border-slate-100 overflow-hidden">
        {/* Banner */}
        <div className="bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 p-8 text-white">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-xl bg-blue-500/20 border border-blue-400/30 flex items-center justify-center">
              <FiShield className="w-5 h-5 text-blue-300" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight">Create Your Affari Bridge Account</h1>
              <p className="text-xs text-blue-200">Select your primary role and join Sri Lanka's verified property ecosystem</p>
            </div>
          </div>
        </div>

        <div className="p-8">
          {error && (
            <div className="mb-6 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-3">
              <FiAlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-xs">Registration Issue</p>
                <p className="text-xs text-rose-700 mt-0.5">{error}</p>
              </div>
            </div>
          )}

          {successResult ? (
            <div className="p-6 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 space-y-4">
              <div className="flex items-center gap-3">
                <FiCheckCircle className="w-8 h-8 text-emerald-600 shrink-0" />
                <div>
                  <h3 className="font-bold text-base text-emerald-950">Registration Complete!</h3>
                  <p className="text-xs text-emerald-800">{successResult.message}</p>
                </div>
              </div>

              <div className="bg-white p-4 rounded-xl border border-emerald-200 text-xs text-slate-700 space-y-2">
                <p className="font-semibold text-slate-900">Verification Details (Dev / Preview Sandbox):</p>
                {successResult.emailToken && (
                  <p>
                    <span className="font-medium text-slate-600">Email Verification Code:</span>{" "}
                    <code className="bg-slate-100 px-2 py-0.5 rounded text-blue-700 font-mono">
                      {successResult.emailToken.slice(0, 12)}...
                    </code>
                  </p>
                )}
                {successResult.mobileCode && (
                  <p>
                    <span className="font-medium text-slate-600">Mobile SMS Code:</span>{" "}
                    <code className="bg-slate-100 px-2 py-0.5 rounded text-emerald-700 font-mono font-bold">
                      {successResult.mobileCode}
                    </code>
                  </p>
                )}
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => navigate("/iam/verify")}
                  className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold shadow transition"
                >
                  Go to Verification Center
                </button>
                <button
                  type="button"
                  onClick={() => navigate("/iam/profile")}
                  className="px-4 py-2.5 bg-slate-800 hover:bg-slate-900 text-white rounded-xl text-xs font-semibold shadow transition"
                >
                  Open User Profile
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Step 1: Role Selection */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-2">
                  1. Choose Your Primary Account Type
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-60 overflow-y-auto p-2 bg-slate-50 rounded-xl border border-slate-200">
                  {registrationRoles.map((role) => {
                    const isSelected = primaryRoleKey === role.key;
                    return (
                      <button
                        type="button"
                        key={role.key}
                        onClick={() => {
                          setPrimaryRoleKey(role.key);
                          setAdditionalRoles(additionalRoles.filter((k) => k !== role.key));
                        }}
                        className={`p-3 rounded-xl text-left border transition text-xs flex flex-col justify-between ${
                          isSelected
                            ? "bg-blue-600 text-white border-blue-600 shadow-md shadow-blue-500/20"
                            : "bg-white text-slate-800 border-slate-200 hover:border-blue-300 hover:bg-blue-50/50"
                        }`}
                      >
                        <span className="font-bold">{role.name}</span>
                        <div className="mt-1 flex items-center gap-1.5">
                          <span
                            className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${
                              isSelected
                                ? "bg-blue-500 text-white"
                                : role.requiresApproval
                                ? "bg-amber-100 text-amber-800"
                                : "bg-emerald-100 text-emerald-800"
                            }`}
                          >
                            {role.requiresApproval ? "Approval Required" : "Instant Access"}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {selectedRoleMeta && (
                  <div className="mt-3 p-3.5 bg-blue-50 rounded-xl border border-blue-100 text-xs text-blue-900 flex items-start gap-2.5">
                    <FiInfo className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold">{selectedRoleMeta.name} ({selectedRoleMeta.category})</p>
                      <p className="text-blue-800 mt-0.5">{selectedRoleMeta.description}</p>
                      {selectedRoleMeta.requiresApproval && (
                        <p className="text-amber-800 font-medium mt-1">
                          Note: This role requires professional credentials / license verification before full commercial activation.
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Step 1B: Multiple Auxiliary Roles (Optional) */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1.5">
                  Hold Multiple Roles? (Select additional roles you operate as)
                </label>
                <div className="flex flex-wrap gap-2">
                  {registrationRoles
                    .filter((r) => r.key !== primaryRoleKey)
                    .map((r) => {
                      const isChecked = additionalRoles.includes(r.key);
                      return (
                        <button
                          type="button"
                          key={r.key}
                          onClick={() => toggleAdditionalRole(r.key)}
                          className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition ${
                            isChecked
                              ? "bg-indigo-600 text-white border-indigo-600"
                              : "bg-white text-slate-700 border-slate-200 hover:border-slate-300"
                          }`}
                        >
                          {isChecked ? "✓ " : "+ "}
                          {r.name}
                        </button>
                      );
                    })}
                </div>
              </div>

              {/* Step 2: Personal & Contact Information */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-3">
                  2. Personal & Contact Information
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs text-slate-600 mb-1 font-medium">Full Legal Name *</label>
                    <div className="relative">
                      <FiUser className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g. Priyantha Jayawardena"
                        className="w-full pl-10 pr-3 py-2 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-blue-600 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs text-slate-600 mb-1 font-medium">Email Address *</label>
                    <div className="relative">
                      <FiMail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="priyantha@example.com"
                        className="w-full pl-10 pr-3 py-2 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-blue-600 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs text-slate-600 mb-1 font-medium">Username (Optional)</label>
                    <div className="relative">
                      <FiUser className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
                      <input
                        type="text"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="e.g. priyantha_realtor"
                        className="w-full pl-10 pr-3 py-2 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-blue-600 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs text-slate-600 mb-1 font-medium">Mobile Phone (for SMS Verification)</label>
                    <div className="relative">
                      <FiPhone className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+94 77 123 4567"
                        className="w-full pl-10 pr-3 py-2 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-blue-600 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs text-slate-600 mb-1 font-medium">Company or Firm Name (Optional)</label>
                    <div className="relative">
                      <FiBriefcase className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
                      <input
                        type="text"
                        value={company}
                        onChange={(e) => setCompany(e.target.value)}
                        placeholder="e.g. Colombo Prime Properties / Jayawardena Law Chambers"
                        className="w-full pl-10 pr-3 py-2 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-blue-600 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Step 3: Password & Security */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-3">
                  3. Security & Password Configuration
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs text-slate-600 mb-1 font-medium">Create Password *</label>
                    <div className="relative">
                      <FiLock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
                      <input
                        type="password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••••••"
                        className="w-full pl-10 pr-3 py-2 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-blue-600 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs text-slate-600 mb-1 font-medium">Confirm Password *</label>
                    <div className="relative">
                      <FiLock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
                      <input
                        type="password"
                        required
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="••••••••••••"
                        className="w-full pl-10 pr-3 py-2 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-blue-600 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                {/* Password Policy Meter */}
                <div className="mt-3 p-3 bg-slate-50 rounded-xl border border-slate-200 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                  <span className={`flex items-center gap-1.5 ${hasMinLength ? "text-emerald-700 font-semibold" : "text-slate-400"}`}>
                    {hasMinLength ? "✓" : "○"} At least 8 chars
                  </span>
                  <span className={`flex items-center gap-1.5 ${hasUppercase ? "text-emerald-700 font-semibold" : "text-slate-400"}`}>
                    {hasUppercase ? "✓" : "○"} Uppercase (A-Z)
                  </span>
                  <span className={`flex items-center gap-1.5 ${hasNumber ? "text-emerald-700 font-semibold" : "text-slate-400"}`}>
                    {hasNumber ? "✓" : "○"} Number (0-9)
                  </span>
                  <span className={`flex items-center gap-1.5 ${hasSpecial ? "text-emerald-700 font-semibold" : "text-slate-400"}`}>
                    {hasSpecial ? "✓" : "○"} Special symbol
                  </span>
                </div>
              </div>

              {/* Step 4: Consents */}
              <div className="space-y-2 pt-2 border-t border-slate-100 text-xs text-slate-600">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={consentTerms}
                    onChange={(e) => setConsentTerms(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500 w-4 h-4"
                  />
                  <span>
                    I accept the <a href="/#/affari/policies" className="text-blue-600 hover:underline">Terms of Service</a> and <a href="/#/affari/policies" className="text-blue-600 hover:underline">Privacy Policy</a> governing property transactions and digital identity verification.
                  </span>
                </label>

                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={consentIdentity}
                    onChange={(e) => setConsentIdentity(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500 w-4 h-4"
                  />
                  <span>
                    I consent to identity document verification and professional accreditation validation under Sri Lankan law.
                  </span>
                </label>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold text-sm shadow-md shadow-blue-600/20 transition flex items-center justify-center gap-2"
              >
                {loading ? (
                  <span>Provisioning Account & Generating Verification Tokens...</span>
                ) : (
                  <>
                    <span>Complete Registration</span>
                    <FiArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>

              <p className="text-center text-xs text-slate-500">
                Already have an account?{" "}
                <Link to="/iam/login" className="text-blue-600 font-semibold hover:underline">
                  Sign in to your account
                </Link>
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
