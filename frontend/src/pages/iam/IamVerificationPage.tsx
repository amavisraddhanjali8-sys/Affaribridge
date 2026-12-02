import React, { useState, useEffect, useCallback } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { useAuth } from "../../Context/AuthContext";
import { FiMail, FiSmartphone, FiCheckCircle, FiAlertCircle, FiShield, FiArrowRight } from "react-icons/fi";

export default function IamVerificationPage() {
  const [searchParams] = useSearchParams();
  const { user, updateUser } = useAuth();

  const [email, setEmail] = useState(searchParams.get("email") || user?.email || "");
  const [emailToken, setEmailToken] = useState(searchParams.get("token") || "");
  const [emailStatus, setEmailStatus] = useState<"idle" | "verifying" | "success" | "error">("idle");
  const [emailMessage, setEmailMessage] = useState("");

  const [phone, setPhone] = useState(user?.phone || "");
  const [smsCode, setSmsCode] = useState("");
  const [codePreview, setCodePreview] = useState<string | null>(null);
  const [phoneStatus, setPhoneStatus] = useState<"idle" | "sending" | "sent" | "verifying" | "success" | "error">("idle");
  const [phoneMessage, setPhoneMessage] = useState("");

  const handleVerifyEmail = useCallback(async (targetEmail?: string, targetToken?: string) => {
    const finalEmail = targetEmail || email;
    const finalToken = targetToken || emailToken;
    if (!finalEmail || !finalToken) {
      setEmailStatus("error");
      setEmailMessage("Please provide both email address and verification token.");
      return;
    }

    setEmailStatus("verifying");
    setEmailMessage("");

    try {
      const res = await fetch("/api/v1/auth/verify-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: finalEmail.trim(), token: finalToken.trim() }),
      });
      const data = await res.json();
      if (res.ok) {
        setEmailStatus("success");
        setEmailMessage(data.message || "Email verified successfully!");
        updateUser({ emailVerified: true });
      } else {
        setEmailStatus("error");
        setEmailMessage(data.message || "Failed to verify email token.");
      }
    } catch {
      setEmailStatus("error");
      setEmailMessage("Network connection error. Try again.");
    }
  }, [email, emailToken, updateUser]);

  // Auto-verify if token and email provided in URL query
  useEffect(() => {
    const urlToken = searchParams.get("token");
    const urlEmail = searchParams.get("email");
    if (urlToken && urlEmail && emailStatus === "idle") {
      handleVerifyEmail(urlEmail, urlToken);
    }
  }, [searchParams, emailStatus, handleVerifyEmail]);

  const handleSendSmsCode = async () => {
    if (!phone || phone.length < 8) {
      setPhoneStatus("error");
      setPhoneMessage("Please enter a valid mobile number.");
      return;
    }

    setPhoneStatus("sending");
    setPhoneMessage("");
    setCodePreview(null);

    try {
      const token = sessionStorage.getItem("accessToken");
      const res = await fetch("/api/v1/auth/send-mobile-code", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ phone: phone.trim() }),
      });
      const data = await res.json();
      if (res.ok) {
        setPhoneStatus("sent");
        setPhoneMessage(data.message || `SMS code dispatched to ${phone}!`);
        if (data.codePreview) {
          setCodePreview(data.codePreview);
        }
      } else {
        setPhoneStatus("error");
        setPhoneMessage(data.message || "Failed to send SMS code.");
      }
    } catch {
      setPhoneStatus("error");
      setPhoneMessage("Network connection error.");
    }
  };

  const handleVerifySmsCode = async () => {
    if (!smsCode) {
      setPhoneStatus("error");
      setPhoneMessage("Please enter the 6-digit code received.");
      return;
    }

    setPhoneStatus("verifying");
    setPhoneMessage("");

    try {
      const token = sessionStorage.getItem("accessToken");
      const res = await fetch("/api/v1/auth/verify-mobile", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ code: smsCode.trim() }),
      });
      const data = await res.json();
      if (res.ok) {
        setPhoneStatus("success");
        setPhoneMessage("Mobile number successfully verified!");
        updateUser({ phoneVerified: true });
      } else {
        setPhoneStatus("error");
        setPhoneMessage(data.message || "Invalid or expired SMS code.");
      }
    } catch {
      setPhoneStatus("error");
      setPhoneMessage("Network connection error.");
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 py-12 px-4 sm:px-6 lg:px-8 font-sans">
      <div className="max-w-2xl mx-auto space-y-8">
        {/* Banner */}
        <div className="bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 p-8 rounded-2xl text-white shadow-xl">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-blue-500/20 border border-blue-400/30 flex items-center justify-center">
              <FiShield className="w-6 h-6 text-blue-300" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight">Identity Verification Center</h1>
              <p className="text-xs text-blue-200">
                Confirm your contact channels to unlock verified real estate marketplace access
              </p>
            </div>
          </div>
        </div>

        {/* Channel 1: Email Address Verification */}
        <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center">
                <FiMail className="w-5 h-5 text-blue-600" />
              </div>
              <div>
                <h2 className="font-bold text-sm text-slate-900">Email Address Verification</h2>
                <p className="text-xs text-slate-500">Confirms your account recovery and notification channel</p>
              </div>
            </div>
            {user?.emailVerified ? (
              <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 font-semibold text-xs flex items-center gap-1.5">
                <FiCheckCircle className="w-3.5 h-3.5" /> Verified
              </span>
            ) : (
              <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-800 font-semibold text-xs">
                Pending Verification
              </span>
            )}
          </div>

          {emailMessage && (
            <div
              className={`p-3.5 rounded-xl text-xs flex items-center gap-2 ${
                emailStatus === "success"
                  ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                  : "bg-rose-50 text-rose-800 border border-rose-200"
              }`}
            >
              {emailStatus === "success" ? <FiCheckCircle className="w-4 h-4 shrink-0" /> : <FiAlertCircle className="w-4 h-4 shrink-0" />}
              <span>{emailMessage}</span>
            </div>
          )}

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Verification Token / Code
              </label>
              <input
                type="text"
                value={emailToken}
                onChange={(e) => setEmailToken(e.target.value)}
                placeholder="Paste code or token from your verification email"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-mono focus:ring-2 focus:ring-blue-600 focus:outline-none"
              />
            </div>
            <button
              type="button"
              disabled={emailStatus === "verifying" || !emailToken}
              onClick={() => handleVerifyEmail()}
              className="py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold shadow transition"
            >
              {emailStatus === "verifying" ? "Validating Token..." : "Confirm Email Address"}
            </button>
          </div>
        </div>

        {/* Channel 2: Mobile Number SMS Verification */}
        <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center">
                <FiSmartphone className="w-5 h-5 text-indigo-600" />
              </div>
              <div>
                <h2 className="font-bold text-sm text-slate-900">Mobile SMS Verification</h2>
                <p className="text-xs text-slate-500">Required for 2FA SMS and urgent property showing notifications</p>
              </div>
            </div>
            {user?.phoneVerified ? (
              <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 font-semibold text-xs flex items-center gap-1.5">
                <FiCheckCircle className="w-3.5 h-3.5" /> Verified
              </span>
            ) : (
              <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-800 font-semibold text-xs">
                Unverified
              </span>
            )}
          </div>

          {phoneMessage && (
            <div
              className={`p-3.5 rounded-xl text-xs flex items-center gap-2 ${
                phoneStatus === "success" || phoneStatus === "sent"
                  ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                  : "bg-rose-50 text-rose-800 border border-rose-200"
              }`}
            >
              {phoneStatus === "success" || phoneStatus === "sent" ? (
                <FiCheckCircle className="w-4 h-4 shrink-0" />
              ) : (
                <FiAlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{phoneMessage}</span>
            </div>
          )}

          {codePreview && (
            <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-xs text-amber-900">
              <span className="font-bold">Sandbox SMS Code Preview:</span>{" "}
              <code className="bg-white px-2 py-0.5 rounded font-mono font-bold text-amber-800">{codePreview}</code>
            </div>
          )}

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Mobile Phone Number</label>
              <div className="flex gap-2">
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+94 77 123 4567"
                  className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-blue-600 focus:outline-none"
                />
                <button
                  type="button"
                  disabled={phoneStatus === "sending" || !phone}
                  onClick={handleSendSmsCode}
                  className="py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-900 disabled:opacity-50 text-white text-xs font-semibold shadow transition shrink-0"
                >
                  {phoneStatus === "sending" ? "Sending..." : "Send SMS Code"}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Enter 6-Digit SMS Code</label>
              <input
                type="text"
                maxLength={6}
                value={smsCode}
                onChange={(e) => setSmsCode(e.target.value)}
                placeholder="123456"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-mono tracking-widest text-center text-sm font-bold focus:ring-2 focus:ring-blue-600 focus:outline-none"
              />
            </div>

            <button
              type="button"
              disabled={phoneStatus === "verifying" || !smsCode}
              onClick={handleVerifySmsCode}
              className="py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-semibold shadow transition"
            >
              {phoneStatus === "verifying" ? "Verifying..." : "Confirm Mobile Number"}
            </button>
          </div>
        </div>

        {/* Footer Navigation */}
        <div className="flex items-center justify-between text-xs text-slate-600 pt-2">
          <Link to="/iam/profile" className="flex items-center gap-1.5 font-semibold text-blue-600 hover:underline">
            ← Return to Profile
          </Link>
          <Link to="/iam/security" className="flex items-center gap-1.5 font-semibold text-slate-800 hover:underline">
            Two-Factor Security Settings <FiArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
