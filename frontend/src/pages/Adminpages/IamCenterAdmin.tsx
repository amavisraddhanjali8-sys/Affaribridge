import React, { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { IAM_ACCOUNT_TYPES, IAM_PERMISSIONS, type IamSystemPolicies } from "../../../../shared/iamDomain";
import {
  FiShield,
  FiUsers,
  FiCheckSquare,
  FiFileText,
  FiSliders,
  FiBriefcase,
  FiActivity,
  FiSearch,
  FiCheck,
  FiX,
  FiLock,
  FiRefreshCw,
  FiCheckCircle,
  FiPlus,
  FiExternalLink,
  FiUserCheck,
  FiKey,
  FiAlertCircle,
} from "react-icons/fi";

export type IamAdminTabId =
  | "users"
  | "approvals"
  | "documents"
  | "matrix"
  | "orgs"
  | "policies"
  | "audits";

export interface IamAdminUserRole {
  id?: number;
  roleKey: string;
  roleName?: string;
  status: "PENDING" | "APPROVED" | "REJECTED" | "REVOKED";
  isPrimary?: boolean;
}

export interface IamAdminUserItem {
  id: number;
  email: string;
  name?: string;
  phone?: string;
  accountType?: string;
  status: "ACTIVE" | "PENDING_APPROVAL" | "SUSPENDED" | "LOCKED" | "REVOKED";
  emailVerified?: boolean;
  phoneVerified?: boolean;
  totpEnabled?: boolean;
  createdAt: string;
  roles?: IamAdminUserRole[];
}

export interface IamApprovalQueueItem {
  user: {
    id: number;
    email: string;
    name: string;
    accountType?: string;
    status: string;
    approvalStatus?: string;
  };
  roleRequests: Array<{
    id: number;
    roleKey: string;
    roleName?: string;
    status: string;
    notes?: string;
  }>;
  identityDocs: Array<{
    id: number;
    documentType: string;
    documentUrl: string;
    status: string;
  }>;
}

export interface IamDocQueueItem {
  id: number;
  userId: number;
  userName?: string;
  userEmail?: string;
  documentType: string;
  documentNumber?: string;
  documentUrl: string;
  status: string;
  createdAt: string;
}

export interface IamRoleMatrixItem {
  id: number;
  key: string;
  name: string;
  description?: string;
  category: string;
  requiresApproval: boolean;
  isSystem: boolean;
  createdAt: string;
}

export interface IamOrgItem {
  id: number;
  name: string;
  legalName?: string;
  businessRegistrationNumber?: string;
  industryType?: string;
  status: string;
  address?: string;
  createdAt: string;
}

export interface IamAuditLogItem {
  id: number;
  actorUserId?: number | null;
  actorEmail?: string | null;
  actorRole?: string | null;
  action: string;
  targetType?: string | null;
  targetId?: string | null;
  severity: "INFO" | "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  details?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  createdAt: string;
}

export interface IamAccessReviewResult {
  reviewId: number;
  certifiedBy: string;
  timestamp: string;
  summary: {
    totalUsers: number;
    activeUsers: number;
    suspendedUsers: number;
    privilegedUsers: number;
  };
}

export default function IamCenterAdmin() {
  const [activeTab, setActiveTab] = useState<IamAdminTabId>("users");

  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Privileged Sudo Modal State
  const [showSudoModal, setShowSudoModal] = useState(false);
  const [sudoPassword, setSudoPassword] = useState("");
  const [sudoTotp, setSudoTotp] = useState("");
  const [sudoAction, setSudoAction] = useState<(() => Promise<void>) | null>(null);
  const [sudoTitle, setSudoTitle] = useState("");

  // Tab 1: Users State
  const [usersList, setUsersList] = useState<IamAdminUserItem[]>([]);
  const [userSearch, setUserSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [selectedUser, setSelectedUser] = useState<IamAdminUserItem | null>(null);
  const [showUserRolesModal, setShowUserRolesModal] = useState(false);
  const [newRoleToAdd, setNewRoleToAdd] = useState("buyer");
  const [showSuspendModal, setShowSuspendModal] = useState(false);
  const [suspendReason, setSuspendReason] = useState("");

  // Tab 2: Approvals State
  const [approvalQueue, setApprovalQueue] = useState<IamApprovalQueueItem[]>([]);
  const [decisionNotes, setDecisionNotes] = useState("");

  // Tab 3: Documents State
  const [docQueue, setDocQueue] = useState<IamDocQueueItem[]>([]);
  const [rejectReason, setRejectReason] = useState("");

  // Tab 4: Roles & Permissions Matrix
  const [rolesList, setRolesList] = useState<IamRoleMatrixItem[]>([]);
  const [selectedMatrixRole, setSelectedMatrixRole] = useState<string>("real_estate_agent");
  const [matrixRolePerms, setMatrixRolePerms] = useState<string[]>([]);
  const [savingMatrix, setSavingMatrix] = useState(false);
  const [showCreateRoleModal, setShowCreateRoleModal] = useState(false);
  const [newRoleKey, setNewRoleKey] = useState("");
  const [newRoleName, setNewRoleName] = useState("");
  const [newRoleCategory, setNewRoleCategory] = useState("Commercial");
  const [newRoleApproval, setNewRoleApproval] = useState(true);

  // Tab 5: Organizations State
  const [orgsList, setOrgsList] = useState<IamOrgItem[]>([]);

  // Tab 6: Policies State
  const [policies, setPolicies] = useState<IamSystemPolicies | null>(null);
  const [savingPolicies, setSavingPolicies] = useState(false);

  // Tab 7: Audits State
  const [auditLogs, setAuditLogs] = useState<IamAuditLogItem[]>([]);
  const [accessReviewResult, setAccessReviewResult] = useState<IamAccessReviewResult | null>(null);

  const getAuthHeaders = useCallback(() => {
    const token = sessionStorage.getItem("accessToken");
    return {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(sudoPassword ? { "x-sudo-password": sudoPassword } : {}),
      ...(sudoTotp ? { "x-sudo-totp": sudoTotp } : {}),
    };
  }, [sudoPassword, sudoTotp]);

  const fetchInitialData = useCallback(async () => {
    setLoading(true);
    try {
      if (activeTab === "users") {
        let url = "/api/v1/admin/iam/users?";
        if (userSearch) url += `search=${encodeURIComponent(userSearch)}&`;
        if (roleFilter) url += `roleKey=${encodeURIComponent(roleFilter)}&`;
        if (statusFilter) url += `status=${encodeURIComponent(statusFilter)}&`;
        const res = await fetch(url, { headers: getAuthHeaders() });
        if (res.ok) {
          const data = await res.json();
          setUsersList(data.users || []);
        }
      } else if (activeTab === "approvals") {
        const res = await fetch("/api/v1/admin/iam/approval-queue", { headers: getAuthHeaders() });
        if (res.ok) {
          const data = await res.json();
          setApprovalQueue(data.queue || []);
        }
      } else if (activeTab === "documents") {
        const res = await fetch("/api/v1/admin/iam/document-queue", { headers: getAuthHeaders() });
        if (res.ok) {
          const data = await res.json();
          setDocQueue(data.documents || []);
        }
      } else if (activeTab === "matrix") {
        const [rRes, pRes] = await Promise.all([
          fetch("/api/v1/roles", { headers: getAuthHeaders() }),
          fetch(`/api/v1/roles/${selectedMatrixRole}`, { headers: getAuthHeaders() }),
        ]);
        if (rRes.ok) {
          const rData = await rRes.json();
          setRolesList(rData.roles || []);
        }
        if (pRes.ok) {
          const pData = await pRes.json();
          setMatrixRolePerms(pData.permissions || []);
        }
      } else if (activeTab === "orgs") {
        const res = await fetch("/api/v1/organizations", { headers: getAuthHeaders() });
        if (res.ok) {
          const data = await res.json();
          setOrgsList(data.organizations || []);
        }
      } else if (activeTab === "policies") {
        const res = await fetch("/api/v1/admin/iam/policies", { headers: getAuthHeaders() });
        if (res.ok) {
          const data = await res.json();
          setPolicies(data.policies);
        }
      } else if (activeTab === "audits") {
        const res = await fetch("/api/v1/admin/iam/audit-logs", { headers: getAuthHeaders() });
        if (res.ok) {
          const data = await res.json();
          setAuditLogs(data.logs || []);
        }
      }
    } catch {
      // fallback
    } finally {
      setLoading(false);
    }
  }, [activeTab, userSearch, roleFilter, statusFilter, selectedMatrixRole, getAuthHeaders]);

  useEffect(() => {
    fetchInitialData();
  }, [fetchInitialData]);

  const triggerPrivilegedAction = (title: string, action: () => Promise<void>) => {
    setSudoTitle(title);
    setSudoAction(() => action);
    setShowSudoModal(true);
  };

  const executeSudoConfirmed = async () => {
    if (sudoAction) {
      await sudoAction();
    }
    setShowSudoModal(false);
    setSudoPassword("");
    setSudoTotp("");
  };

  // --- Handlers for Users ---
  const handleAssignRole = async (roleKey: string, isPrimary = false) => {
    if (!selectedUser) return;
    try {
      const res = await fetch(`/api/v1/admin/iam/users/${selectedUser.id}/roles`, {
        method: "PUT",
        headers: getAuthHeaders(),
        body: JSON.stringify({ roleKey, status: "APPROVED", isPrimary, sudoPassword }),
      });
      const data = await res.json();
      if (res.ok) {
        setNotice({ type: "success", text: `Assigned role "${roleKey}" to ${selectedUser.name}.` });
        await fetchInitialData();
        setShowUserRolesModal(false);
      } else {
        setNotice({ type: "error", text: data.message || "Failed to assign role." });
      }
    } catch {
      setNotice({ type: "error", text: "Network error assigning role." });
    }
  };

  const handleRevokeRole = async (roleKey: string) => {
    if (!selectedUser) return;
    try {
      const res = await fetch(`/api/v1/admin/iam/users/${selectedUser.id}/roles`, {
        method: "PUT",
        headers: getAuthHeaders(),
        body: JSON.stringify({ roleKey, status: "REVOKED", sudoPassword }),
      });
      if (res.ok) {
        setNotice({ type: "success", text: `Revoked role "${roleKey}".` });
        await fetchInitialData();
        setShowUserRolesModal(false);
      }
    } catch {
      setNotice({ type: "error", text: "Network error revoking role." });
    }
  };

  const handleSuspendAccount = async () => {
    if (!selectedUser) return;
    try {
      const res = await fetch(`/api/v1/admin/iam/users/${selectedUser.id}/suspend`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({ reason: suspendReason || "Compliance review suspension", sudoPassword }),
      });
      const data = await res.json();
      if (res.ok) {
        setNotice({ type: "success", text: `Account ${selectedUser.email} has been suspended.` });
        setShowSuspendModal(false);
        setSuspendReason("");
        await fetchInitialData();
      } else {
        setNotice({ type: "error", text: data.message || "Failed to suspend account." });
      }
    } catch {
      setNotice({ type: "error", text: "Network error suspending account." });
    }
  };

  const handleRestoreAccount = async (targetUserId: number) => {
    try {
      const res = await fetch(`/api/v1/admin/iam/users/${targetUserId}/restore`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({ sudoPassword }),
      });
      if (res.ok) {
        setNotice({ type: "success", text: "Account successfully restored to ACTIVE status!" });
        await fetchInitialData();
      }
    } catch {
      setNotice({ type: "error", text: "Network error restoring account." });
    }
  };

  // --- Handlers for Approval Queue ---
  const handleReviewDecision = async (userId: number, roleKey: string, decision: "APPROVED" | "REJECTED") => {
    try {
      const res = await fetch(`/api/v1/admin/iam/approval-queue/${userId}/decision`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({ decision, roleKey, notes: decisionNotes }),
      });
      if (res.ok) {
        setNotice({ type: "success", text: `Role ${roleKey} marked as ${decision}.` });
        setDecisionNotes("");
        await fetchInitialData();
      }
    } catch {
      setNotice({ type: "error", text: "Network error recording decision." });
    }
  };

  // --- Handlers for Documents ---
  const handleDocumentDecision = async (docId: number, decision: "APPROVED" | "REJECTED") => {
    try {
      const res = await fetch(`/api/v1/admin/iam/document-queue/${docId}/decision`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({ decision, reason: rejectReason }),
      });
      if (res.ok) {
        setNotice({ type: "success", text: `Document verification ${decision.toLowerCase()}.` });
        setRejectReason("");
        await fetchInitialData();
      }
    } catch {
      setNotice({ type: "error", text: "Network error verifying document." });
    }
  };

  // --- Handlers for Role Permissions Matrix ---
  const handleTogglePermission = (permKey: string) => {
    if (matrixRolePerms.includes(permKey)) {
      setMatrixRolePerms(matrixRolePerms.filter((p) => p !== permKey));
    } else {
      setMatrixRolePerms([...matrixRolePerms, permKey]);
    }
  };

  const handleSaveMatrix = async () => {
    const roleObj = rolesList.find((r) => r.key === selectedMatrixRole);
    if (!roleObj) return;
    setSavingMatrix(true);
    try {
      const res = await fetch(`/api/v1/roles/${roleObj.id}/permissions`, {
        method: "PUT",
        headers: getAuthHeaders(),
        body: JSON.stringify({ permissions: matrixRolePerms, sudoPassword }),
      });
      const data = await res.json();
      if (res.ok) {
        setNotice({ type: "success", text: `Updated permissions for "${roleObj.name}".` });
      } else {
        setNotice({ type: "error", text: data.message || "Failed to update permissions." });
      }
    } catch {
      setNotice({ type: "error", text: "Network error updating permissions." });
    } finally {
      setSavingMatrix(false);
    }
  };

  const handleCreateCustomRole = async () => {
    if (!newRoleKey.trim() || !newRoleName.trim()) {
      setNotice({ type: "error", text: "Role key and name are required." });
      return;
    }
    try {
      const res = await fetch("/api/v1/roles", {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({
          key: newRoleKey.trim(),
          name: newRoleName.trim(),
          category: newRoleCategory,
          requiresApproval: newRoleApproval,
          permissions: [],
          description: `Custom ${newRoleName.trim()} role`,
          sudoPassword,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setNotice({ type: "success", text: `Role "${newRoleName}" created successfully!` });
        setShowCreateRoleModal(false);
        setNewRoleKey("");
        setNewRoleName("");
        await fetchInitialData();
      } else {
        setNotice({ type: "error", text: data.message || "Failed to create role." });
      }
    } catch {
      setNotice({ type: "error", text: "Network error creating role." });
    }
  };

  // --- Handlers for Policies ---
  const handleSavePolicies = async () => {
    if (!policies) return;
    setSavingPolicies(true);
    try {
      const res = await fetch("/api/v1/admin/iam/policies", {
        method: "PUT",
        headers: getAuthHeaders(),
        body: JSON.stringify({ ...policies, sudoPassword }),
      });
      const data = await res.json();
      if (res.ok) {
        setNotice({ type: "success", text: "IAM System Policies updated successfully!" });
        setPolicies(data.policies);
      } else {
        setNotice({ type: "error", text: data.message || "Failed to update policies." });
      }
    } catch {
      setNotice({ type: "error", text: "Network error updating policies." });
    } finally {
      setSavingPolicies(false);
    }
  };

  // --- Handlers for Access Review ---
  const handleRunAccessReview = async () => {
    try {
      const res = await fetch("/api/v1/admin/iam/access-review", {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({ notes: "Quarterly Comprehensive Access & Governance Audit", sudoPassword }),
      });
      const data = await res.json();
      if (res.ok) {
        setAccessReviewResult(data);
        setNotice({ type: "success", text: "Periodic administrative access review certified & logged!" });
        await fetchInitialData();
      }
    } catch {
      setNotice({ type: "error", text: "Failed to certify access review." });
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4 sm:px-6 lg:px-8 font-sans">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-blue-900 p-8 rounded-2xl text-white shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-blue-500/20 border border-blue-400/30 flex items-center justify-center">
              <FiShield className="w-6 h-6 text-blue-300" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-bold tracking-tight">IAM Governance Center</h1>
                <span className="px-2.5 py-0.5 rounded-full bg-blue-500/30 text-blue-200 text-xs font-semibold border border-blue-400/30">
                  All 23 Account Types
                </span>
              </div>
              <p className="text-xs text-blue-200 mt-0.5">
                Multi-tenant role-based access control, identity approval queues, and policy configuration
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Link
              to="/iam/profile"
              className="text-xs font-semibold px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 transition"
            >
              My Profile
            </Link>
            <button
              type="button"
              onClick={fetchInitialData}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 transition text-white"
              title="Refresh Data"
            >
              <FiRefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>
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
            <span className="flex-1">{notice.text}</span>
            <button type="button" onClick={() => setNotice(null)} className="text-slate-400 hover:text-slate-600 font-bold">
              ×
            </button>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
          {(
            [
              { id: "users", label: "User Directory & Roles", icon: FiUsers },
              { id: "approvals", label: "Account Approval Queue", icon: FiCheckSquare },
              { id: "documents", label: "Identity Documents", icon: FiFileText },
              { id: "matrix", label: "Roles & Permissions Matrix", icon: FiSliders },
              { id: "orgs", label: "Organizations & Firms", icon: FiBriefcase },
              { id: "policies", label: "IAM System Policies", icon: FiLock },
              { id: "audits", label: "Audit & Access Review", icon: FiActivity },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition ${
                  isActive
                    ? "bg-blue-600 text-white shadow-md shadow-blue-500/20"
                    : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50"
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* TAB 1: USERS DIRECTORY & MULTI-ROLE GOVERNANCE */}
        {activeTab === "users" && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="relative flex-1 w-full sm:w-auto">
                <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && fetchInitialData()}
                  placeholder="Search by name, email, username, phone..."
                  className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-blue-600 focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <select
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value)}
                  className="px-3 py-2 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-blue-600"
                >
                  <option value="">All Roles</option>
                  {IAM_ACCOUNT_TYPES.map((r) => (
                    <option key={r.key} value={r.key}>
                      {r.name}
                    </option>
                  ))}
                </select>

                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="px-3 py-2 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-blue-600"
                >
                  <option value="">All Statuses</option>
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="SUSPENDED">SUSPENDED</option>
                  <option value="LOCKED">LOCKED</option>
                </select>

                <button
                  type="button"
                  onClick={fetchInitialData}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow"
                >
                  Filter
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase font-semibold text-[10px] tracking-wider border-y border-slate-200">
                  <tr>
                    <th className="py-3 px-4">User</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Approved Roles</th>
                    <th className="py-3 px-4">Verification</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {usersList.map((u) => {
                    const approvedRoles = (u.roles || []).filter((r: IamAdminUserRole) => r.status === "APPROVED");
                    return (
                      <tr key={u.id} className="hover:bg-slate-50/50 transition">
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-slate-900">{u.name}</div>
                          <div className="text-[11px] text-slate-500">{u.email}</div>
                          {u.phone && <div className="text-[10px] text-slate-400">{u.phone}</div>}
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              u.status === "ACTIVE"
                                ? "bg-emerald-100 text-emerald-800"
                                : u.status === "SUSPENDED"
                                ? "bg-rose-100 text-rose-800"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {u.status}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex flex-wrap gap-1">
                            {approvedRoles.map((r: IamAdminUserRole) => (
                              <span
                                key={r.id || r.roleKey}
                                className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                  r.isPrimary
                                    ? "bg-blue-100 text-blue-800 border border-blue-200"
                                    : "bg-slate-100 text-slate-700"
                                }`}
                              >
                                {r.roleName || r.roleKey}
                                {r.isPrimary && " ★"}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 space-y-0.5 text-[11px]">
                          <div className={u.emailVerified ? "text-emerald-700" : "text-amber-700"}>
                            {u.emailVerified ? "✓ Email Verified" : "○ Unverified Email"}
                          </div>
                          <div className={u.mfaEnabled ? "text-indigo-700 font-semibold" : "text-slate-400"}>
                            {u.mfaEnabled ? "✓ 2FA Active" : "○ No 2FA"}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-right space-x-2">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedUser(u);
                              setShowUserRolesModal(true);
                            }}
                            className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 font-semibold text-[11px]"
                          >
                            Manage Roles
                          </button>
                          {u.status === "ACTIVE" ? (
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedUser(u);
                                setShowSuspendModal(true);
                              }}
                              className="px-2.5 py-1 rounded-lg border border-rose-200 hover:bg-rose-50 text-rose-700 font-semibold text-[11px]"
                            >
                              Suspend
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                triggerPrivilegedAction(`Restore Account ${u.email}`, () =>
                                  handleRestoreAccount(u.id)
                                )
                              }
                              className="px-2.5 py-1 rounded-lg border border-emerald-200 hover:bg-emerald-50 text-emerald-700 font-semibold text-[11px]"
                            >
                              Restore
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 2: ACCOUNT & ROLE APPROVAL QUEUE */}
        {activeTab === "approvals" && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
            <div className="border-b border-slate-100 pb-3">
              <h2 className="font-bold text-sm text-slate-900">Pending Role & Account Approvals</h2>
              <p className="text-xs text-slate-500">
                Review submitted qualification statements and approve verified professional roles.
              </p>
            </div>

            {approvalQueue.length === 0 ? (
              <p className="text-xs text-slate-500 italic py-6 text-center">
                All accounts and role requests are current. No pending approvals in queue!
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {approvalQueue.map((item) => (
                  <div key={item.user.id} className="py-4 space-y-3 text-xs">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="font-bold text-slate-900 text-sm">{item.user.name}</span>
                        <span className="text-slate-500 ml-2">({item.user.email})</span>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                        Pending Review
                      </span>
                    </div>

                    {item.roleRequests?.map((req) => (
                      <div key={req.id} className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <p className="font-bold text-blue-900">Requested Role: {req.roleName || req.roleKey}</p>
                          {req.notes && <p className="text-[11px] text-slate-600 mt-0.5">Notes: "{req.notes}"</p>}
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => handleReviewDecision(item.user.id, req.roleKey, "APPROVED")}
                            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-semibold text-xs shadow flex items-center gap-1"
                          >
                            <FiCheck className="w-3.5 h-3.5" /> Approve Role
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReviewDecision(item.user.id, req.roleKey, "REJECTED")}
                            className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-semibold text-xs shadow flex items-center gap-1"
                          >
                            <FiX className="w-3.5 h-3.5" /> Reject
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: IDENTITY DOCUMENTS QUEUE */}
        {activeTab === "documents" && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
            <div className="border-b border-slate-100 pb-3">
              <h2 className="font-bold text-sm text-slate-900">Identity & License Verification Queue</h2>
              <p className="text-xs text-slate-500">
                Inspect scanned national IDs, bar licenses, valuation certificates, and surveyor warrants.
              </p>
            </div>

            {docQueue.length === 0 ? (
              <p className="text-xs text-slate-500 italic py-6 text-center">
                No identity documents awaiting review. All documents have been verified!
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {docQueue.map((doc) => (
                  <div key={doc.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900">{doc.documentType}</span>
                        <span className="text-slate-500">by {doc.userName} ({doc.userEmail})</span>
                      </div>
                      <p className="text-[11px] text-slate-600">
                        {doc.documentNumber && <span>License / NIC No: <strong>{doc.documentNumber}</strong> • </span>}
                        Submitted: {new Date(doc.createdAt).toLocaleString()}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <a
                        href={doc.documentUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-lg font-semibold text-xs flex items-center gap-1"
                      >
                        <FiExternalLink className="w-3.5 h-3.5" /> View File
                      </a>
                      <button
                        type="button"
                        onClick={() => handleDocumentDecision(doc.id, "APPROVED")}
                        className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-semibold text-xs shadow flex items-center gap-1"
                      >
                        <FiCheck className="w-3.5 h-3.5" /> Verify
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDocumentDecision(doc.id, "REJECTED")}
                        className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-semibold text-xs shadow flex items-center gap-1"
                      >
                        <FiX className="w-3.5 h-3.5" /> Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: ROLES & PERMISSIONS MATRIX */}
        {activeTab === "matrix" && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h2 className="font-bold text-sm text-slate-900">Role & Permission Policy Matrix</h2>
                <p className="text-xs text-slate-500">
                  Configure granular permissions mapped to each of the 23 system & professional roles.
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateRoleModal(true)}
                  className="px-3 py-1.5 border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-semibold flex items-center gap-1.5"
                >
                  <FiPlus className="w-3.5 h-3.5" /> Create Custom Role
                </button>
                <button
                  type="button"
                  disabled={savingMatrix}
                  onClick={() =>
                    triggerPrivilegedAction(`Save Permissions for Role ${selectedMatrixRole}`, handleSaveMatrix)
                  }
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow flex items-center gap-1.5"
                >
                  <FiLock className="w-3.5 h-3.5" /> Save Permissions (Privileged)
                </button>
              </div>
            </div>

            {/* Role Selector Tabs */}
            <div className="flex gap-1.5 overflow-x-auto pb-2 border-b border-slate-100">
              {rolesList.map((r) => {
                const isSelected = selectedMatrixRole === r.key;
                return (
                  <button
                    key={r.key}
                    type="button"
                    onClick={async () => {
                      setSelectedMatrixRole(r.key);
                      const pRes = await fetch(`/api/v1/roles/${r.key}`, { headers: getAuthHeaders() });
                      if (pRes.ok) {
                        const pData = await pRes.json();
                        setMatrixRolePerms(pData.permissions || []);
                      }
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition ${
                      isSelected
                        ? "bg-slate-900 text-white"
                        : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                    }`}
                  >
                    {r.name}
                  </button>
                );
              })}
            </div>

            {/* Permission Checkboxes Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {IAM_PERMISSIONS.map((perm) => {
                const isChecked = matrixRolePerms.includes(perm.key);
                return (
                  <label
                    key={perm.key}
                    className={`p-3 rounded-xl border text-xs flex items-start gap-3 cursor-pointer transition ${
                      isChecked
                        ? "bg-blue-50/50 border-blue-300"
                        : "bg-white border-slate-200 hover:border-slate-300"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => handleTogglePermission(perm.key)}
                      className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500 w-4 h-4"
                    />
                    <div>
                      <span className="font-bold text-slate-900 block">{perm.name}</span>
                      <code className="text-[10px] text-blue-700 font-mono block">{perm.key}</code>
                      <span className="text-[11px] text-slate-500 mt-0.5 block">{perm.description}</span>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 5: ORGANIZATIONS & FIRMS */}
        {activeTab === "orgs" && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
            <div className="border-b border-slate-100 pb-3">
              <h2 className="font-bold text-sm text-slate-900">Organizations & Firm Directories</h2>
              <p className="text-xs text-slate-500">Corporate brokerages, legal chambers, valuation firms, and developer entities</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {orgsList.map((org) => (
                <div key={org.id} className="p-4 rounded-xl border border-slate-200 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 text-sm">{org.name}</span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                      {org.status}
                    </span>
                  </div>
                  <p className="text-slate-500">{org.legalName} • {org.industryType}</p>
                  <p className="text-slate-600">BR No: <code className="font-mono text-slate-800">{org.businessRegistrationNumber || "N/A"}</code></p>
                  {org.address && <p className="text-slate-500">📍 {org.address}</p>}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 6: IAM SYSTEM POLICIES */}
        {activeTab === "policies" && policies && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <h2 className="font-bold text-sm text-slate-900">IAM Policy & Governance Rules</h2>
                <p className="text-xs text-slate-500">Configure global registration policies, approval gates, password rules, and MFA requirements.</p>
              </div>
              <button
                type="button"
                disabled={savingPolicies}
                onClick={() =>
                  triggerPrivilegedAction("Update Global IAM Policies", handleSavePolicies)
                }
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow flex items-center gap-1.5"
              >
                <FiLock className="w-3.5 h-3.5" /> Save Policies (Privileged)
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Section 1: Registration Rules */}
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3 text-xs">
                <h3 className="font-bold text-slate-900 text-sm border-b border-slate-200 pb-2">Registration Rules</h3>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={policies.registration.requireEmailVerification}
                    onChange={(e) =>
                      setPolicies({
                        ...policies,
                        registration: { ...policies.registration, requireEmailVerification: e.target.checked },
                      })
                    }
                    className="w-4 h-4 rounded text-blue-600"
                  />
                  <span>Enforce Email Verification</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={policies.registration.requireMobileVerification}
                    onChange={(e) =>
                      setPolicies({
                        ...policies,
                        registration: { ...policies.registration, requireMobileVerification: e.target.checked },
                      })
                    }
                    className="w-4 h-4 rounded text-blue-600"
                  />
                  <span>Enforce Mobile SMS Verification</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={policies.registration.requireTermsConsent}
                    onChange={(e) =>
                      setPolicies({
                        ...policies,
                        registration: { ...policies.registration, requireTermsConsent: e.target.checked },
                      })
                    }
                    className="w-4 h-4 rounded text-blue-600"
                  />
                  <span>Enforce Terms of Service Consent</span>
                </label>
              </div>

              {/* Section 2: Verification & Password Complexity */}
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3 text-xs">
                <h3 className="font-bold text-slate-900 text-sm border-b border-slate-200 pb-2">Password & Session Policy</h3>
                <div>
                  <label className="block text-slate-700 font-medium mb-1">Minimum Password Length</label>
                  <input
                    type="number"
                    min={6}
                    max={32}
                    value={policies.verification.minPasswordLength}
                    onChange={(e) =>
                      setPolicies({
                        ...policies,
                        verification: { ...policies.verification, minPasswordLength: Number(e.target.value) },
                      })
                    }
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-200 bg-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-medium mb-1">Session Max Duration (Minutes)</label>
                  <input
                    type="number"
                    min={30}
                    max={1440}
                    value={policies.verification.sessionMaxAgeMinutes}
                    onChange={(e) =>
                      setPolicies({
                        ...policies,
                        verification: { ...policies.verification, sessionMaxAgeMinutes: Number(e.target.value) },
                      })
                    }
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-200 bg-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-medium mb-1">Max Failed Logins Before Lockout</label>
                  <input
                    type="number"
                    min={3}
                    max={10}
                    value={policies.verification.maxLoginAttemptsBeforeLock}
                    onChange={(e) =>
                      setPolicies({
                        ...policies,
                        verification: { ...policies.verification, maxLoginAttemptsBeforeLock: Number(e.target.value) },
                      })
                    }
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-200 bg-white"
                  />
                </div>
              </div>

              {/* Section 3: MFA Policy */}
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3 text-xs">
                <h3 className="font-bold text-slate-900 text-sm border-b border-slate-200 pb-2">MFA Enforcement Policy</h3>
                <div className="space-y-2">
                  {[
                    { val: "OPTIONAL", label: "Optional for all users" },
                    { val: "REQUIRED_FOR_PRIVILEGED", label: "Mandatory for Privileged & Admin Roles" },
                    { val: "ENFORCED_FOR_ALL", label: "Enforced for all accounts platform-wide" },
                  ].map((opt) => (
                    <label key={opt.val} className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="mfaPolicy"
                        value={opt.val}
                        checked={policies.verification.mfaPolicy === opt.val}
                        onChange={(e) =>
                          setPolicies({
                            ...policies,
                            verification: {
                              ...policies.verification,
                              mfaPolicy: e.target.value as IamSystemPolicies["verification"]["mfaPolicy"],
                            },
                          })
                        }
                        className="w-4 h-4 text-blue-600"
                      />
                      <span>{opt.label}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 7: AUDITS & ACCESS REVIEW */}
        {activeTab === "audits" && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h2 className="font-bold text-sm text-slate-900">Administrative Access Review & Audit Logs</h2>
                <p className="text-xs text-slate-500">Formal compliance reviews, privilege certification, and immutable security records</p>
              </div>
              <button
                type="button"
                onClick={() =>
                  triggerPrivilegedAction("Certify Administrative Access Review", handleRunAccessReview)
                }
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold shadow flex items-center gap-1.5"
              >
                <FiUserCheck className="w-4 h-4" /> Certify Access Review (Privileged)
              </button>
            </div>

            {accessReviewResult && (
              <div className="p-4 rounded-xl bg-indigo-50 border border-indigo-200 text-xs text-indigo-950 space-y-2">
                <div className="flex items-center gap-2 font-bold text-sm">
                  <FiCheckCircle className="w-5 h-5 text-indigo-600" />
                  <span>Access Review Certified by {accessReviewResult.certifiedBy}</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2">
                  <div className="bg-white p-2 rounded border border-indigo-100">
                    <span className="text-slate-500 block text-[10px]">Total Accounts</span>
                    <strong className="text-sm">{accessReviewResult.summary.totalUsers}</strong>
                  </div>
                  <div className="bg-white p-2 rounded border border-indigo-100">
                    <span className="text-slate-500 block text-[10px]">Active Accounts</span>
                    <strong className="text-sm text-emerald-700">{accessReviewResult.summary.activeUsers}</strong>
                  </div>
                  <div className="bg-white p-2 rounded border border-indigo-100">
                    <span className="text-slate-500 block text-[10px]">Suspended Accounts</span>
                    <strong className="text-sm text-rose-700">{accessReviewResult.summary.suspendedUsers}</strong>
                  </div>
                  <div className="bg-white p-2 rounded border border-indigo-100">
                    <span className="text-slate-500 block text-[10px]">Privileged Roles</span>
                    <strong className="text-sm text-blue-700">{accessReviewResult.summary.privilegedUsers}</strong>
                  </div>
                </div>
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase font-semibold text-[10px] tracking-wider border-y border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">Timestamp</th>
                    <th className="py-2.5 px-3">Actor</th>
                    <th className="py-2.5 px-3">Action</th>
                    <th className="py-2.5 px-3">Severity</th>
                    <th className="py-2.5 px-3">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {auditLogs.slice(0, 30).map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/50">
                      <td className="py-2.5 px-3 whitespace-nowrap text-slate-500 font-mono text-[10px]">
                        {new Date(log.createdAt).toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="font-semibold text-slate-900">{log.actorEmail || "System"}</span>
                        <span className="block text-[10px] text-slate-400 font-mono">{log.actorRole}</span>
                      </td>
                      <td className="py-2.5 px-3 font-mono font-semibold text-slate-800 text-[11px]">
                        {log.action}
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            log.severity === "CRITICAL"
                              ? "bg-rose-100 text-rose-800"
                              : log.severity === "HIGH"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-blue-100 text-blue-800"
                          }`}
                        >
                          {log.severity}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 max-w-xs truncate">{log.details}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Privileged Sudo Authentication Modal */}
      {showSudoModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-slate-100">
            <div className="flex items-center gap-2.5 text-blue-900 font-bold text-sm pb-2 border-b border-slate-100">
              <FiKey className="w-5 h-5 text-blue-600" />
              <span>Privileged Authorization Step-Up</span>
            </div>
            <p className="text-xs text-slate-600">
              {sudoTitle}: To safeguard platform governance, enter your administrator password or current 2FA TOTP code.
            </p>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Administrator Password</label>
                <input
                  type="password"
                  value={sudoPassword}
                  onChange={(e) => setSudoPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <div className="text-center text-[10px] text-slate-400 font-semibold uppercase tracking-wider">or 2FA Code</div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Google Authenticator TOTP</label>
                <input
                  type="text"
                  maxLength={6}
                  value={sudoTotp}
                  onChange={(e) => setSudoTotp(e.target.value)}
                  placeholder="123456"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono text-center tracking-widest font-bold"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowSudoModal(false)}
                className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!sudoPassword && !sudoTotp}
                onClick={executeSudoConfirmed}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow"
              >
                Authorize & Execute
              </button>
            </div>
          </div>
        </div>
      )}

      {/* User Roles Management Modal */}
      {showUserRolesModal && selectedUser && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl border border-slate-100">
            <h3 className="font-bold text-sm text-slate-900">
              Manage Roles for {selectedUser.name}
            </h3>
            <p className="text-xs text-slate-500">
              Assign or revoke approved roles. Users can hold multiple roles simultaneously.
            </p>

            <div className="space-y-2 max-h-52 overflow-y-auto">
              {(selectedUser.roles || []).map((r: IamAdminUserRole) => (
                <div key={r.id} className="p-2.5 rounded-lg border border-slate-200 flex items-center justify-between text-xs">
                  <div>
                    <span className="font-bold text-slate-900">{r.roleName || r.roleKey}</span>
                    <span className="text-[10px] text-slate-400 ml-2">Status: {r.status}</span>
                  </div>
                  <div className="flex gap-2">
                    {r.status === "APPROVED" ? (
                      <button
                        type="button"
                        onClick={() => handleRevokeRole(r.roleKey)}
                        className="px-2 py-1 text-[11px] text-rose-600 hover:bg-rose-50 rounded border border-rose-200"
                      >
                        Revoke
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleAssignRole(r.roleKey, false)}
                        className="px-2 py-1 text-[11px] text-emerald-600 hover:bg-emerald-50 rounded border border-emerald-200"
                      >
                        Approve
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-2 border-t border-slate-100 flex items-center gap-2">
              <select
                value={newRoleToAdd}
                onChange={(e) => setNewRoleToAdd(e.target.value)}
                className="flex-1 px-3 py-2 border border-slate-200 rounded-xl text-xs"
              >
                {IAM_ACCOUNT_TYPES.map((r) => (
                  <option key={r.key} value={r.key}>
                    {r.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => handleAssignRole(newRoleToAdd, false)}
                className="px-4 py-2 bg-blue-600 text-white rounded-xl text-xs font-semibold shadow"
              >
                + Assign Role
              </button>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setShowUserRolesModal(false)}
                className="px-4 py-1.5 border border-slate-200 rounded-xl text-xs font-semibold text-slate-600"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Suspend Account Modal */}
      {showSuspendModal && selectedUser && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-2xl border border-slate-100">
            <h3 className="font-bold text-sm text-rose-900">Suspend Account: {selectedUser.name}</h3>
            <p className="text-xs text-slate-600">
              Suspending this account immediately terminates all active sessions and revokes login access.
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Suspension Reason *</label>
              <textarea
                rows={3}
                value={suspendReason}
                onChange={(e) => setSuspendReason(e.target.value)}
                placeholder="e.g. Compliance KYC violation or fraudulent property listing"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-rose-600"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowSuspendModal(false)}
                className="px-4 py-1.5 border border-slate-200 rounded-xl text-xs font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() =>
                  triggerPrivilegedAction(`Suspend ${selectedUser.email}`, handleSuspendAccount)
                }
                className="px-4 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-semibold shadow"
              >
                Confirm Suspension
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Custom Role Modal */}
      {showCreateRoleModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-slate-100">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                <FiPlus className="w-4 h-4 text-blue-600" /> Create Custom IAM Role
              </h3>
              <button
                type="button"
                onClick={() => setShowCreateRoleModal(false)}
                className="text-slate-400 hover:text-slate-600 text-xs"
              >
                ✕
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Define a custom organizational or professional role with configurable approval requirements.
            </p>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Role Name *</label>
                <input
                  type="text"
                  value={newRoleName}
                  onChange={(e) => {
                    setNewRoleName(e.target.value);
                    if (!newRoleKey) {
                      setNewRoleKey(e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, "_"));
                    }
                  }}
                  placeholder="e.g. Senior Property Valuer"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Role Unique Key *</label>
                <input
                  type="text"
                  value={newRoleKey}
                  onChange={(e) => setNewRoleKey(e.target.value.toLowerCase().replace(/[^a-z0-9_]+/g, ""))}
                  placeholder="e.g. senior_property_valuer"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-mono focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
                <select
                  value={newRoleCategory}
                  onChange={(e) => setNewRoleCategory(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-blue-600"
                >
                  <option value="Commercial">Commercial</option>
                  <option value="Residential">Residential</option>
                  <option value="Professional">Professional (Legal / Finance / Survey)</option>
                  <option value="Administrative">Administrative</option>
                  <option value="Support">Support & Concierge</option>
                </select>
              </div>
              <label className="flex items-center gap-2 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={newRoleApproval}
                  onChange={(e) => setNewRoleApproval(e.target.checked)}
                  className="w-4 h-4 text-blue-600 rounded"
                />
                <span className="text-xs text-slate-700 font-medium">
                  Require compliance / identity verification approval to activate
                </span>
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowCreateRoleModal(false)}
                className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleCreateCustomRole}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow"
              >
                Create Role
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
