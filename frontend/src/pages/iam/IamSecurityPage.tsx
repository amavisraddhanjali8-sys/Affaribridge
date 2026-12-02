import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../Context/AuthContext";
import {
  FiShield,
  FiSmartphone,
  FiMonitor,
  FiCheckCircle,
  FiAlertCircle,
  FiTrash2,
} from "react-icons/fi";

interface IamSessionItem {
  id: number;
  userId: number;
  sessionTokenHash?: string;
  ipAddress: string;
  userAgent: string;
  deviceLabel?: string;
  mfaVerified?: boolean;
  createdAt: string;
  lastActivityAt: string;
  expiresAt: string;
}

interface IamTrustedDeviceItem {
  id: number;
  userId: number;
  deviceFingerprint: string;
  deviceName: string;
  browser?: string;
  trustedUntil: string;
  createdAt: string;
}

export default function IamSecurityPage() {
  const { user } = useAuth();

  const [sessions, setSessions] = useState<IamSessionItem[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<number | null>(null);
  const [trustedDevices, setTrustedDevices] = useState<IamTrustedDeviceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // MFA Setup State
  const [mfaActive, setMfaActive] = useState(Boolean(user?.totpEnabled));
  const [showMfaModal, setShowMfaModal] = useState(false);
  const [mfaData, setMfaData] = useState<{
    secret: string;
    otpauthUrl: string;
    qrDataUrl: string;
    recoveryCodes: string[];
  } | null>(null);
  const [totpVerifyCode, setTotpVerifyCode] = useState("");
  const [verifyingMfa, setVerifyingMfa] = useState(false);

  // Disable MFA modal
  const [showDisableMfaModal, setShowDisableMfaModal] = useState(false);
  const [disablePassword, setDisablePassword] = useState("");
  const [disablingMfa, setDisablingMfa] = useState(false);

  useEffect(() => {
    fetchSecurityOverview();
  }, []);

  const fetchSecurityOverview = async () => {
    setLoading(true);
    try {
      const token = sessionStorage.getItem("accessToken");
      const headers = { ...(token ? { Authorization: `Bearer ${token}` } : {}) };

      const [sessRes, devRes, histRes] = await Promise.all([
        fetch("/api/v1/users/sessions", { headers }),
        fetch("/api/v1/users/trusted-devices", { headers }),
        fetch("/api/v1/auth/me", { headers }),
      ]);

      if (sessRes.ok) {
        const sData = await sessRes.json();
        setSessions(sData.sessions || []);
        setCurrentSessionId(sData.currentSessionId || null);
      }
      if (devRes.ok) {
        const dData = await devRes.json();
        setTrustedDevices(dData.devices || []);
      }
      if (histRes.ok) {
        const meData = await histRes.json();
        setMfaActive(Boolean(meData.mfaEnabled));
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  const handleStartMfaSetup = async () => {
    setNotice(null);
    try {
      const token = sessionStorage.getItem("accessToken");
      const res = await fetch("/api/v1/auth/mfa/setup", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      const data = await res.json();
      if (res.ok) {
        setMfaData(data);
        setShowMfaModal(true);
      } else {
        setNotice({ type: "error", text: data.message || "Failed to initiate MFA setup." });
      }
    } catch {
      setNotice({ type: "error", text: "Network error initiating MFA setup." });
    }
  };

  const handleConfirmMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    setVerifyingMfa(true);
    try {
      const token = sessionStorage.getItem("accessToken");
      const res = await fetch("/api/v1/auth/mfa/verify", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ code: totpVerifyCode.trim() }),
      });
      const data = await res.json();
      if (res.ok) {
        setShowMfaModal(false);
        setMfaActive(true);
        setMfaData(null);
        setTotpVerifyCode("");
        setNotice({ type: "success", text: "Two-factor authentication successfully enabled!" });
      } else {
        setNotice({ type: "error", text: data.message || "Invalid verification code." });
      }
    } catch {
      setNotice({ type: "error", text: "Network error confirming MFA." });
    } finally {
      setVerifyingMfa(false);
    }
  };

  const handleDisableMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    setDisablingMfa(true);
    try {
      const token = sessionStorage.getItem("accessToken");
      const res = await fetch("/api/v1/auth/mfa/disable", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ password: disablePassword }),
      });
      const data = await res.json();
      if (res.ok) {
        setShowDisableMfaModal(false);
        setMfaActive(false);
        setDisablePassword("");
        setNotice({ type: "success", text: "Two-factor authentication disabled." });
      } else {
        setNotice({ type: "error", text: data.message || "Invalid password." });
      }
    } catch {
      setNotice({ type: "error", text: "Network error disabling MFA." });
    } finally {
      setDisablingMfa(false);
    }
  };

  const handleRevokeSession = async (id: number) => {
    try {
      const token = sessionStorage.getItem("accessToken");
      const res = await fetch(`/api/v1/users/sessions/${id}`, {
        method: "DELETE",
        headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      });
      if (res.ok) {
        setSessions(sessions.filter((s) => s.id !== id));
        setNotice({ type: "success", text: "Session revoked." });
      }
    } catch {
      setNotice({ type: "error", text: "Failed to revoke session." });
    }
  };

  const handleRevokeAllOtherSessions = async () => {
    try {
      const token = sessionStorage.getItem("accessToken");
      const res = await fetch("/api/v1/users/sessions", {
        method: "DELETE",
        headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      });
      const data = await res.json();
      if (res.ok) {
        setNotice({ type: "success", text: data.message });
        await fetchSecurityOverview();
      }
    } catch {
      setNotice({ type: "error", text: "Failed to revoke other sessions." });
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
              <h1 className="text-2xl font-bold tracking-tight">Security & Access Management</h1>
              <p className="text-xs text-blue-200">
                Multi-factor authentication, active login sessions, and trusted device protection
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

        {loading && (
          <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-800 text-center">
            Loading active sessions and security settings...
          </div>
        )}

        {/* 1. Two-Factor Authentication (2FA) Section */}
        <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center">
                <FiSmartphone className="w-5 h-5 text-indigo-600" />
              </div>
              <div>
                <h2 className="font-bold text-sm text-slate-900">Google Authenticator / TOTP 2FA</h2>
                <p className="text-xs text-slate-500">
                  Adds a strong cryptographic verification layer to safeguard your real estate operations
                </p>
              </div>
            </div>
            {mfaActive ? (
              <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 font-semibold text-xs flex items-center gap-1.5">
                <FiCheckCircle className="w-3.5 h-3.5" /> 2FA Active
              </span>
            ) : (
              <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-600 font-semibold text-xs">
                Disabled
              </span>
            )}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
            <p className="text-xs text-slate-600 max-w-xl">
              When enabled, signing in requires your master password plus a 6-digit rolling security code from Google Authenticator, Authy, or Microsoft Authenticator.
            </p>
            {!mfaActive ? (
              <button
                type="button"
                onClick={handleStartMfaSetup}
                className="py-2.5 px-5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow transition shrink-0"
              >
                Set Up Two-Factor Authentication
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowDisableMfaModal(true)}
                className="py-2.5 px-4 border border-rose-200 text-rose-700 hover:bg-rose-50 rounded-xl text-xs font-semibold transition shrink-0"
              >
                Disable 2FA
              </button>
            )}
          </div>
        </div>

        {/* 2. Active Sessions & Device History */}
        <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center">
                <FiMonitor className="w-5 h-5 text-blue-600" />
              </div>
              <div>
                <h2 className="font-bold text-sm text-slate-900">Active Login Sessions</h2>
                <p className="text-xs text-slate-500">Currently active sessions across your browsers and devices</p>
              </div>
            </div>
            {sessions.length > 1 && (
              <button
                type="button"
                onClick={handleRevokeAllOtherSessions}
                className="px-3 py-1.5 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-semibold transition flex items-center gap-1.5"
              >
                <FiTrash2 className="w-3.5 h-3.5" /> Revoke Other Sessions
              </button>
            )}
          </div>

          <div className="divide-y divide-slate-100">
            {sessions.map((sess) => {
              const isCurrent = sess.id === currentSessionId;
              return (
                <div key={sess.id} className="py-3 flex items-center justify-between gap-4 text-xs">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-600">
                      <FiMonitor className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900">{sess.deviceLabel || "Standard Device"}</span>
                        {isCurrent && (
                          <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 text-[10px] font-bold">
                            Current Session
                          </span>
                        )}
                        {sess.mfaVerified && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-semibold">
                            2FA Verified
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        IP: <code className="font-mono text-slate-700">{sess.ipAddress}</code> • Last activity:{" "}
                        {new Date(sess.lastActivityAt).toLocaleTimeString()}
                      </p>
                    </div>
                  </div>

                  {!isCurrent && (
                    <button
                      type="button"
                      onClick={() => handleRevokeSession(sess.id)}
                      className="px-3 py-1 rounded bg-slate-100 hover:bg-rose-600 hover:text-white text-slate-600 text-xs font-medium transition"
                    >
                      Revoke
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* 3. Trusted Devices Deck */}
        <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center">
              <FiCheckCircle className="w-5 h-5 text-emerald-600" />
            </div>
            <div>
              <h2 className="font-bold text-sm text-slate-900">Trusted Devices</h2>
              <p className="text-xs text-slate-500">Browsers marked as trusted for 30 days during login</p>
            </div>
          </div>

          {trustedDevices.length === 0 ? (
            <p className="text-xs text-slate-500 italic py-2">No trusted devices registered yet.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {trustedDevices.map((dev) => (
                <div key={dev.id} className="p-3.5 rounded-xl border border-slate-200 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-800">{dev.deviceName}</span>
                    <span className="text-[10px] bg-slate-100 px-2 py-0.5 rounded text-slate-600 font-mono">
                      {dev.browser}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Trusted until: {new Date(dev.trustedUntil).toLocaleDateString()}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* MFA Setup Modal */}
      {showMfaModal && mfaData && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-slate-100">
            <div className="flex items-center gap-2.5 pb-2 border-b border-slate-100">
              <FiSmartphone className="w-5 h-5 text-blue-600" />
              <h3 className="font-bold text-sm text-slate-900">Set Up Google Authenticator</h3>
            </div>

            <p className="text-xs text-slate-600">
              1. Scan this QR code using Google Authenticator, Authy, or your password manager.
            </p>

            <div className="flex justify-center p-3 bg-slate-50 rounded-xl border border-slate-200">
              <img src={mfaData.qrDataUrl} alt="2FA QR Code" className="w-44 h-44 rounded" />
            </div>

            <div className="text-xs">
              <p className="text-slate-500 mb-1">Or enter manual key:</p>
              <code className="block bg-slate-100 p-2 rounded text-center font-mono font-bold text-blue-800 tracking-wider">
                {mfaData.secret}
              </code>
            </div>

            <div>
              <p className="text-xs font-semibold text-slate-700 mb-1">
                Emergency Backup Recovery Codes (Save these in a secure vault):
              </p>
              <div className="grid grid-cols-2 gap-1.5 p-2 bg-slate-50 rounded-xl border border-slate-200 font-mono text-[11px] text-slate-700">
                {mfaData.recoveryCodes.map((code, idx) => (
                  <span key={idx} className="bg-white px-2 py-0.5 rounded text-center">
                    {code}
                  </span>
                ))}
              </div>
            </div>

            <form onSubmit={handleConfirmMfa} className="space-y-3 pt-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  2. Enter 6-Digit Authenticator Code to Confirm
                </label>
                <input
                  type="text"
                  required
                  maxLength={6}
                  value={totpVerifyCode}
                  onChange={(e) => setTotpVerifyCode(e.target.value)}
                  placeholder="123456"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-center text-sm font-mono tracking-widest font-bold focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowMfaModal(false)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={verifyingMfa || totpVerifyCode.length !== 6}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl text-xs font-semibold shadow"
                >
                  {verifyingMfa ? "Verifying..." : "Verify & Enable 2FA"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Disable MFA Modal */}
      {showDisableMfaModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-2xl border border-slate-100">
            <h3 className="font-bold text-sm text-slate-900">Disable Two-Factor Authentication</h3>
            <p className="text-xs text-slate-600">
              Enter your master account password to confirm disabling 2FA protection.
            </p>
            <form onSubmit={handleDisableMfa} className="space-y-3">
              <input
                type="password"
                required
                value={disablePassword}
                onChange={(e) => setDisablePassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-blue-600"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowDisableMfaModal(false)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-semibold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={disablingMfa || !disablePassword}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-semibold shadow"
                >
                  {disablingMfa ? "Disabling..." : "Confirm Disable"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
