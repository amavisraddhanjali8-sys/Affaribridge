import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../Context/AuthContext";
import { IAM_ACCOUNT_TYPES } from "../../../../shared/iamDomain";
import {
  FiCheckCircle,
  FiAlertCircle,
  FiEdit2,
  FiPlus,
  FiLock,
  FiFileText,
} from "react-icons/fi";

export interface UserProfileData {
  id?: number;
  displayName?: string;
  bio?: string;
  companyName?: string;
  jobTitle?: string;
  licenseNumber?: string;
  taxId?: string;
  addressLine1?: string;
  city?: string;
}

export interface UserRoleItem {
  id: number;
  userId: number;
  roleId: number;
  roleKey: string;
  roleName: string;
  status: "PENDING" | "APPROVED" | "REJECTED" | "REVOKED";
  isPrimary: boolean;
  notes?: string;
}

export default function IamProfilePage() {
  const { user, activeRole, approvedRoles, switchActiveRole, updateUser } = useAuth();

  const [profile, setProfile] = useState<UserProfileData | null>(null);
  const [allUserRoles, setAllUserRoles] = useState<UserRoleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Edit form state
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [licenseNumber, setLicenseNumber] = useState("");
  const [taxId, setTaxId] = useState("");
  const [addressLine1, setAddressLine1] = useState("");
  const [city, setCity] = useState("");

  // Role Request modal
  const [showRoleModal, setShowRoleModal] = useState(false);
  const [requestRoleKey, setRequestRoleKey] = useState("lawyer");
  const [requestNotes, setRequestNotes] = useState("");
  const [requestingRole, setRequestingRole] = useState(false);

  useEffect(() => {
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    setLoading(true);
    try {
      const token = sessionStorage.getItem("accessToken");
      const res = await fetch("/api/v1/users/profile", {
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      if (res.ok) {
        const data = await res.json();
        setProfile(data.profile);
        setAllUserRoles(data.roles || []);
        if (data.profile) {
          setDisplayName(data.profile.displayName || data.user.name || "");
          setBio(data.profile.bio || "");
          setCompanyName(data.profile.companyName || data.user.company || "");
          setJobTitle(data.profile.jobTitle || "");
          setLicenseNumber(data.profile.licenseNumber || "");
          setTaxId(data.profile.taxId || "");
          setAddressLine1(data.profile.addressLine1 || "");
          setCity(data.profile.city || "");
        }
      }
    } catch {
      // fallback
    } finally {
      setLoading(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const token = sessionStorage.getItem("accessToken");
      const res = await fetch("/api/v1/users/profile", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          displayName,
          bio,
          companyName,
          jobTitle,
          licenseNumber,
          taxId,
          addressLine1,
          city,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setProfile(data.profile);
        setEditing(false);
        setNotice({ type: "success", text: "Profile details updated successfully!" });
        updateUser({ name: displayName || user?.name });
      } else {
        setNotice({ type: "error", text: data.message || "Failed to update profile." });
      }
    } catch {
      setNotice({ type: "error", text: "Network error saving profile." });
    } finally {
      setSaving(false);
    }
  };

  const handleRequestRole = async (e: React.FormEvent) => {
    e.preventDefault();
    setRequestingRole(true);
    try {
      const token = sessionStorage.getItem("accessToken");
      const res = await fetch("/api/v1/users/request-role", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ roleKey: requestRoleKey, notes: requestNotes }),
      });
      const data = await res.json();
      if (res.ok) {
        setShowRoleModal(false);
        setRequestNotes("");
        setNotice({ type: "success", text: data.message });
        await fetchProfile();
      } else {
        setNotice({ type: "error", text: data.message || "Failed to submit role request." });
      }
    } catch {
      setNotice({ type: "error", text: "Network error submitting role request." });
    } finally {
      setRequestingRole(false);
    }
  };

  const activeRoleDefinition = IAM_ACCOUNT_TYPES.find((r) => r.key === activeRole);

  return (
    <div className="min-h-screen bg-slate-50 py-10 px-4 sm:px-6 lg:px-8 font-sans">
      <div className="max-w-4xl mx-auto space-y-8">
        {/* Banner */}
        <div className="bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 p-8 rounded-2xl text-white shadow-xl relative overflow-hidden">
          <div className="relative z-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-white/10 border border-white/20 overflow-hidden flex items-center justify-center font-bold text-xl text-white shadow-inner">
                {user?.logo ? (
                  <img src={user.logo} alt={user.name} className="w-full h-full object-cover" />
                ) : (
                  user?.name?.[0] || "U"
                )}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-2xl font-bold tracking-tight">{user?.name || "Affari User"}</h1>
                  {user?.verified && (
                    <span className="p-1 rounded-full bg-blue-500/20 text-blue-300">
                      <FiCheckCircle className="w-4 h-4" />
                    </span>
                  )}
                </div>
                <p className="text-xs text-blue-200 mt-0.5">{user?.email}</p>
                <div className="flex flex-wrap items-center gap-2 mt-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-blue-500/30 text-blue-200 text-[11px] font-semibold border border-blue-400/30">
                    Active Role: {activeRoleDefinition?.name || activeRole}
                  </span>
                  <span className="text-[11px] text-slate-300">
                    • Holds {approvedRoles.length} Approved Role(s)
                  </span>
                  {profile?.taxId && (
                    <span className="text-[11px] text-blue-200">
                      • TIN: {profile.taxId}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Quick Actions */}
            <div className="flex flex-wrap gap-2">
              <Link
                to="/iam/security"
                className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-semibold text-white transition flex items-center gap-1.5"
              >
                <FiLock className="w-3.5 h-3.5" /> Security & 2FA
              </Link>
              <Link
                to="/iam/documents"
                className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-semibold text-white transition flex items-center gap-1.5"
              >
                <FiFileText className="w-3.5 h-3.5" /> Identity Documents
              </Link>
            </div>
          </div>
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

        {loading ? (
          <div className="p-8 bg-white rounded-2xl border border-slate-200 text-center text-xs text-slate-500">
            Loading profile information...
          </div>
        ) : (
          <>
            {/* Multi-Role Switcher & Management Deck */}
            <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                <div>
                  <h2 className="font-bold text-sm text-slate-900">Assigned Ecosystem Roles</h2>
                  <p className="text-xs text-slate-500">
                    You can hold multiple approved roles and toggle your active operating perspective.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowRoleModal(true)}
                  className="px-3 py-1.5 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 text-xs font-semibold transition flex items-center gap-1.5 shrink-0"
                >
                  <FiPlus className="w-3.5 h-3.5" /> Request Additional Role
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {allUserRoles.map((ur) => {
                  const roleMeta = IAM_ACCOUNT_TYPES.find((r) => r.key === ur.roleKey);
                  const isActive = activeRole === ur.roleKey;
                  const isApproved = ur.status === "APPROVED";

                  return (
                    <div
                      key={ur.id}
                      className={`p-4 rounded-xl border text-xs transition space-y-2 ${
                        isActive
                          ? "border-blue-600 bg-blue-50/40 ring-2 ring-blue-600/20"
                          : "border-slate-200 bg-white"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-900">{ur.roleName || roleMeta?.name || ur.roleKey}</span>
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                            isApproved
                              ? "bg-emerald-100 text-emerald-800"
                              : ur.status === "PENDING"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-rose-100 text-rose-800"
                          }`}
                        >
                          {ur.status}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 line-clamp-2">
                        {roleMeta?.description || "Platform access role."}
                      </p>
                      <div className="pt-2 flex items-center justify-between">
                        {isApproved ? (
                          isActive ? (
                            <span className="text-[11px] font-bold text-blue-700">● Active Persona</span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => switchActiveRole(ur.roleKey)}
                              className="px-2.5 py-1 rounded bg-slate-100 hover:bg-blue-600 hover:text-white font-medium text-[11px] text-slate-700 transition"
                            >
                              Switch to this role
                            </button>
                          )
                        ) : (
                          <span className="text-[10px] text-amber-700 italic">Review in progress</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Profile Details Form */}
            <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-sm space-y-6">
              <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                <div>
                  <h2 className="font-bold text-sm text-slate-900">Personal & Professional Information</h2>
                  <p className="text-xs text-slate-500">Public directory information and verified professional badges</p>
                </div>
                {!editing ? (
                  <button
                    type="button"
                    onClick={() => setEditing(true)}
                    className="px-3.5 py-1.5 rounded-lg border border-slate-200 hover:border-slate-300 text-slate-700 text-xs font-semibold flex items-center gap-1.5"
                  >
                    <FiEdit2 className="w-3.5 h-3.5" /> Edit Profile
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setEditing(false)}
                    className="text-xs text-slate-500 hover:text-slate-800 underline"
                  >
                    Cancel
                  </button>
                )}
              </div>

              <form onSubmit={handleSaveProfile} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Display Name</label>
                    <input
                      type="text"
                      disabled={!editing}
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs disabled:bg-slate-50 disabled:text-slate-600 focus:ring-2 focus:ring-blue-600 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Company / Firm Name</label>
                    <input
                      type="text"
                      disabled={!editing}
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs disabled:bg-slate-50 disabled:text-slate-600 focus:ring-2 focus:ring-blue-600 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Professional Job Title</label>
                    <input
                      type="text"
                      disabled={!editing}
                      value={jobTitle}
                      onChange={(e) => setJobTitle(e.target.value)}
                      placeholder="e.g. Senior Partner / Principal Broker"
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs disabled:bg-slate-50 disabled:text-slate-600 focus:ring-2 focus:ring-blue-600 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Official License / Registration No.</label>
                    <input
                      type="text"
                      disabled={!editing}
                      value={licenseNumber}
                      onChange={(e) => setLicenseNumber(e.target.value)}
                      placeholder="e.g. BAR-8821 / VAL-4402"
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs disabled:bg-slate-50 disabled:text-slate-600 focus:ring-2 focus:ring-blue-600 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Tax / VAT Identification</label>
                    <input
                      type="text"
                      disabled={!editing}
                      value={taxId}
                      onChange={(e) => setTaxId(e.target.value)}
                      placeholder="TIN-0019283"
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs disabled:bg-slate-50 disabled:text-slate-600 focus:ring-2 focus:ring-blue-600 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Operating City / Region</label>
                    <input
                      type="text"
                      disabled={!editing}
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="e.g. Colombo / Kandy"
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs disabled:bg-slate-50 disabled:text-slate-600 focus:ring-2 focus:ring-blue-600 focus:outline-none"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-600 mb-1">Address Line</label>
                    <input
                      type="text"
                      disabled={!editing}
                      value={addressLine1}
                      onChange={(e) => setAddressLine1(e.target.value)}
                      placeholder="123 Galle Road, Colombo 03"
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs disabled:bg-slate-50 disabled:text-slate-600 focus:ring-2 focus:ring-blue-600 focus:outline-none"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-600 mb-1">Professional Bio / Scope</label>
                    <textarea
                      rows={3}
                      disabled={!editing}
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      placeholder="Brief summary of your professional expertise and services offered."
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs disabled:bg-slate-50 disabled:text-slate-600 focus:ring-2 focus:ring-blue-600 focus:outline-none"
                    />
                  </div>
                </div>

                {editing && (
                  <div className="pt-2 flex justify-end">
                    <button
                      type="submit"
                      disabled={saving}
                      className="py-2.5 px-6 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs shadow transition"
                    >
                      {saving ? "Saving Changes..." : "Save Profile Details"}
                    </button>
                  </div>
                )}
              </form>
            </div>
          </>
        )}
      </div>

      {/* Request Role Modal */}
      {showRoleModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl border border-slate-100">
            <h3 className="font-bold text-sm text-slate-900">Request Additional Ecosystem Role</h3>
            <p className="text-xs text-slate-600">
              Select the professional or commercial role you wish to operate as. Professional roles will require submitting license documents for verification.
            </p>

            <form onSubmit={handleRequestRole} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Target Role</label>
                <select
                  value={requestRoleKey}
                  onChange={(e) => setRequestRoleKey(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-blue-600"
                >
                  {IAM_ACCOUNT_TYPES.filter(
                    (r) => r.key !== "super_admin" && !approvedRoles.includes(r.key)
                  ).map((r) => (
                    <option key={r.key} value={r.key}>
                      {r.name} ({r.category})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Statement of Qualifications</label>
                <textarea
                  rows={3}
                  value={requestNotes}
                  onChange={(e) => setRequestNotes(e.target.value)}
                  placeholder="Detail your registration number, firm affiliation, or relevant credentials for reviewer assessment."
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowRoleModal(false)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={requestingRole}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow"
                >
                  {requestingRole ? "Submitting..." : "Submit Request"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
