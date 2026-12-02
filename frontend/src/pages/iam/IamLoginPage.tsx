import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../Context/AuthContext";
import { FiLock, FiMail, FiShield, FiKey, FiAlertCircle, FiCheckCircle, FiArrowRight, FiSmartphone } from "react-icons/fi";
import GoogleSignInButton from "../../components/GoogleSignInButton";

export default function IamLoginPage() {
  const navigate = useNavigate();
  const { loginIam } = useAuth();

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [mfaCode, setMfaCode] = useState("");
  const [trustDevice, setTrustDevice] = useState(true);
  const [mfaRequired, setMfaRequired] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setLoading(true);

    try {
      const res = await fetch("/api/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier: identifier.trim(),
          password,
          mfaCode: mfaCode.trim(),
          trustDevice,
          deviceName: navigator.userAgent.includes("Mobile") ? "Mobile Device" : "Workstation Browser",
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        if (data.error === "ACCOUNT_LOCKED") {
          setError(data.message || "Account locked due to excessive failed attempts.");
        } else if (data.error === "ACCOUNT_SUSPENDED") {
          setError(data.message || "Account is suspended by compliance.");
        } else {
          setError(data.message || "Invalid credentials. Please verify and try again.");
        }
        setLoading(false);
        return;
      }

      if (data.mfaRequired) {
        setMfaRequired(true);
        setSuccess("Password verified. Enter your 6-digit Google Authenticator code.");
        setLoading(false);
        return;
      }

      // Successful login
      loginIam(data.user, data.tokens);
      setSuccess("Authentication verified! Redirecting to workspace...");
      setTimeout(() => {
        if (data.user.approvedRoles?.includes("super_admin") || data.user.approvedRoles?.includes("admin")) {
          navigate("/admin/iam");
        } else {
          navigate("/iam/profile");
        }
      }, 700);
    } catch {
      setError("Network or server connection failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSuccess = async (googleUser: { email: string; name?: string; uid?: string; photoURL?: string }) => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch("/api/v1/auth/google", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: googleUser.email,
          name: googleUser.name,
          uid: googleUser.uid || `google-${Date.now()}`,
          avatarUrl: googleUser.photoURL,
        }),
      });
      const data = await res.json();
      if (res.ok && data.tokens) {
        loginIam(data.user, data.tokens);
        setSuccess("Signed in with Google! Redirecting...");
        setTimeout(() => navigate("/iam/profile"), 600);
      } else {
        setError(data.message || "Google sign-in failed.");
      }
    } catch {
      setError("Failed to complete Google authentication.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 sm:p-6 lg:p-8 font-sans">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-xl border border-slate-100 overflow-hidden">
        {/* Header Banner */}
        <div className="bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 p-8 text-white relative">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-xl bg-blue-500/20 border border-blue-400/30 flex items-center justify-center">
              <FiShield className="w-5 h-5 text-blue-300" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight">Affari Bridge IAM</h1>
              <p className="text-xs text-blue-200">Identity & Access Management Portal</p>
            </div>
          </div>
          <p className="text-xs text-slate-300 mt-2">
            Secure multi-role gateway for buyers, investors, legal authorities, and verified ecosystem partners.
          </p>
        </div>

        {/* Content */}
        <div className="p-8">
          {error && (
            <div className="mb-6 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-3">
              <FiAlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Authentication Notice</p>
                <p className="text-xs text-rose-700 mt-0.5">{error}</p>
              </div>
            </div>
          )}

          {success && (
            <div className="mb-6 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-start gap-3">
              <FiCheckCircle className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <p className="font-medium text-xs text-emerald-700">{success}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            {!mfaRequired ? (
              <>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                    Email, Username, or User ID
                  </label>
                  <div className="relative">
                    <FiMail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
                    <input
                      type="text"
                      required
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="e.g. user@affaribridge.lk or superadmin"
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-transparent transition"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                      Password
                    </label>
                    <Link
                      to="/iam/reset-password"
                      className="text-xs text-blue-600 hover:text-blue-800 font-medium transition"
                    >
                      Forgot password?
                    </Link>
                  </div>
                  <div className="relative">
                    <FiLock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••••••"
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-transparent transition"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-600">
                    <input
                      type="checkbox"
                      checked={trustDevice}
                      onChange={(e) => setTrustDevice(e.target.checked)}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 w-4 h-4"
                    />
                    <span>Trust this device for 30 days</span>
                  </label>
                </div>
              </>
            ) : (
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-4">
                <div className="flex items-center gap-2.5 text-blue-900 font-semibold text-sm">
                  <FiSmartphone className="w-5 h-5 text-blue-600" />
                  <span>Two-Factor Authentication Required</span>
                </div>
                <p className="text-xs text-slate-600">
                  Open your Google Authenticator or TOTP app and enter the 6-digit code or an 8-character recovery code.
                </p>
                <div className="relative">
                  <FiKey className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
                  <input
                    type="text"
                    required
                    autoFocus
                    value={mfaCode}
                    onChange={(e) => setMfaCode(e.target.value)}
                    placeholder="123456 or RECOVERY-CODE"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-base font-mono tracking-widest text-center focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-transparent"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMfaRequired(false);
                    setMfaCode("");
                  }}
                  className="text-xs text-slate-500 hover:text-slate-800 underline block"
                >
                  ← Back to password sign in
                </button>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold text-sm shadow-md shadow-blue-600/20 transition flex items-center justify-center gap-2"
            >
              {loading ? (
                <span>Verifying credentials...</span>
              ) : (
                <>
                  <span>{mfaRequired ? "Confirm 2FA Code" : "Sign In to Workspace"}</span>
                  <FiArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {!mfaRequired && (
            <div className="mt-6 pt-6 border-t border-slate-100">
              <div className="relative mb-5 text-center">
                <span className="bg-white px-3 text-xs text-slate-400 uppercase tracking-wider">or sign in with</span>
              </div>
              <GoogleSignInButton
                onSuccess={(user) =>
                  handleGoogleSuccess({
                    email: user.email || "",
                    name: user.displayName || "",
                    uid: user.uid,
                    photoURL: user.photoURL || undefined,
                  })
                }
              />
            </div>
          )}

          <div className="mt-6 text-center text-xs text-slate-500 space-y-2">
            <p>
              Don't have an account?{" "}
              <Link to="/iam/register" className="text-blue-600 font-semibold hover:underline">
                Register with your role
              </Link>
            </p>
            <p>
              Need to verify email or phone?{" "}
              <Link to="/iam/verify" className="text-slate-600 hover:underline">
                Verification Center
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
