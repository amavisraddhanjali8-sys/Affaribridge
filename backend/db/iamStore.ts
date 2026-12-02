import { randomBytes, randomInt } from "node:crypto";
import {
  DEFAULT_IAM_POLICIES,
  getDefaultRolePermissions,
  IAM_ACCOUNT_TYPES,
  IAM_PERMISSIONS,
  type IamPermissionDefinition,
  type IamRoleKey,
  type IamSystemPolicies,
} from "../../shared/iamDomain.ts";
import { hashPassword, sha256Hex } from "../utils/securityHelpers.ts";

export interface IamUserRecord {
  id: number;
  uid: string;
  username: string | null;
  name: string;
  email: string;
  phone: string;
  company: string;
  passwordHash: string | null;
  avatarUrl: string;
  emailVerified: boolean;
  phoneVerified: boolean;
  status: "ACTIVE" | "PENDING" | "SUSPENDED" | "LOCKED";
  approvalStatus: "APPROVED" | "PENDING_APPROVAL" | "REJECTED";
  authProvider: "local" | "google" | "firebase";
  failedLoginAttempts: number;
  lockedUntil: string | null;
  lastLoginAt: string | null;
  lastLoginIp: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface IamUserProfileRecord {
  id: number;
  userId: number;
  firstName: string;
  lastName: string;
  displayName: string;
  bio: string;
  companyName: string;
  jobTitle: string;
  licenseNumber: string;
  taxId: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  stateProvince: string;
  postalCode: string;
  country: string;
  preferences: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface IamRoleRecord {
  id: number;
  key: string;
  name: string;
  description: string;
  category: string;
  isSystem: boolean;
  isPublic: boolean;
  requiresApproval: boolean;
  requiresIdentityVerification: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface IamPermissionRecord {
  id: number;
  key: string;
  name: string;
  description: string;
  resource: string;
  action: string;
  createdAt: string;
}

export interface IamUserRoleRecord {
  id: number;
  userId: number;
  roleId: number;
  roleKey: string;
  roleName: string;
  status: "PENDING" | "APPROVED" | "REJECTED" | "REVOKED";
  isPrimary: boolean;
  requestedAt: string;
  approvedAt: string | null;
  approvedByUserId: number | null;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface IamRolePermissionRecord {
  id: number;
  roleId: number;
  permissionId: number;
  permissionKey: string;
  grantedAt: string;
  grantedByUserId: number | null;
}

export interface IamOrganizationRecord {
  id: number;
  name: string;
  slug: string;
  legalName: string;
  businessRegistrationNumber: string;
  industryType: string;
  email: string;
  phone: string;
  website: string;
  address: string;
  status: "ACTIVE" | "PENDING_VERIFICATION" | "SUSPENDED";
  ownerUserId: number | null;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface IamOrganizationMemberRecord {
  id: number;
  organizationId: number;
  userId: number;
  userName?: string;
  userEmail?: string;
  roleInOrg: "OWNER" | "ADMIN" | "MEMBER" | "EXTERNAL_COLLABORATOR";
  status: "ACTIVE" | "INVITED" | "REMOVED";
  joinedAt: string;
  invitedByUserId: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface IamSessionRecord {
  id: number;
  sessionTokenHash: string;
  userId: number;
  activeRoleId: number | null;
  activeRoleKey?: string;
  mfaVerified: boolean;
  ipAddress: string;
  userAgent: string;
  deviceLabel: string;
  lastActivityAt: string;
  expiresAt: string;
  revokedAt: string | null;
  createdAt: string;
}

export interface IamRefreshTokenRecord {
  id: number;
  tokenHash: string;
  userId: number;
  sessionId: number | null;
  expiresAt: string;
  revokedAt: string | null;
  createdAt: string;
}

export interface IamVerificationTokenRecord {
  id: number;
  userId: number;
  tokenType: "EMAIL_VERIFY" | "PHONE_SMS_CODE" | "MAGIC_LINK";
  tokenHash: string;
  rawToken?: string;
  targetValue: string;
  attempts: number;
  expiresAt: string;
  consumedAt: string | null;
  createdAt: string;
}

export interface IamPasswordResetTokenRecord {
  id: number;
  userId: number;
  tokenHash: string;
  rawToken?: string;
  expiresAt: string;
  consumedAt: string | null;
  ipAddress: string;
  createdAt: string;
}

export interface IamMfaMethodRecord {
  id: number;
  userId: number;
  type: "TOTP" | "SMS" | "EMAIL_OTP" | "BACKUP_CODES";
  secretEncrypted: string;
  recoveryCodes: string[];
  isPrimary: boolean;
  confirmedAt: string | null;
  lastUsedAt: string | null;
  createdAt: string;
}

export interface IamLoginAttemptRecord {
  id: number;
  identifier: string;
  userId: number | null;
  ipAddress: string;
  userAgent: string;
  status: "SUCCESS" | "INVALID_CREDENTIALS" | "LOCKED" | "MFA_REQUIRED" | "SUSPENDED" | "BLOCKED";
  reason: string;
  attemptedAt: string;
}

export interface IamTrustedDeviceRecord {
  id: number;
  userId: number;
  deviceFingerprint: string;
  deviceName: string;
  browser: string;
  operatingSystem: string;
  lastIp: string;
  isTrusted: boolean;
  trustedUntil: string;
  createdAt: string;
  updatedAt: string;
}

export interface IamIdentityDocumentRecord {
  id: number;
  userId: number;
  documentType: string;
  documentNumber: string;
  documentUrl: string;
  fileName: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  reviewedByUserId: number | null;
  reviewedAt: string | null;
  rejectionReason: string;
  createdAt: string;
  updatedAt: string;
}

export interface IamAccountReviewRecord {
  id: number;
  userId: number;
  reviewerUserId: number | null;
  reviewType: "REGISTRATION_APPROVAL" | "ROLE_REQUEST_APPROVAL" | "IDENTITY_VERIFICATION" | "COMPLIANCE_AUDIT" | "PERIODIC_ACCESS_REVIEW";
  targetRoleId: number | null;
  decision: "APPROVED" | "REJECTED" | "REQUEST_INFO" | "REVOKED";
  notes: string;
  createdAt: string;
}

export interface IamAccountRestrictionRecord {
  id: number;
  userId: number;
  restrictedByUserId: number | null;
  type: "SUSPENSION" | "TRANSACTION_LOCK" | "MFA_REQUIRED" | "IP_RESTRICTION";
  reason: string;
  isActive: boolean;
  liftedAt: string | null;
  liftedByUserId: number | null;
  createdAt: string;
}

export interface IamConsentRecord {
  id: number;
  userId: number;
  consentType: "TERMS_OF_SERVICE" | "PRIVACY_POLICY" | "MARKETING_COMMUNICATIONS" | "IDENTITY_DATA_PROCESSING";
  version: string;
  agreed: boolean;
  ipAddress: string;
  userAgent: string;
  recordedAt: string;
}

// Global In-Memory IAM Store
class IamMemoryRepository {
  private users: IamUserRecord[] = [];
  private userProfiles: IamUserProfileRecord[] = [];
  private roles: IamRoleRecord[] = [];
  private permissions: IamPermissionRecord[] = [];
  private userRoles: IamUserRoleRecord[] = [];
  private rolePermissions: IamRolePermissionRecord[] = [];
  private organizations: IamOrganizationRecord[] = [];
  private organizationMembers: IamOrganizationMemberRecord[] = [];
  private sessions: IamSessionRecord[] = [];
  private refreshTokens: IamRefreshTokenRecord[] = [];
  private verificationTokens: IamVerificationTokenRecord[] = [];
  private passwordResetTokens: IamPasswordResetTokenRecord[] = [];
  private mfaMethods: IamMfaMethodRecord[] = [];
  private loginAttempts: IamLoginAttemptRecord[] = [];
  private trustedDevices: IamTrustedDeviceRecord[] = [];
  private identityDocuments: IamIdentityDocumentRecord[] = [];
  private accountReviews: IamAccountReviewRecord[] = [];
  private accountRestrictions: IamAccountRestrictionRecord[] = [];
  private consentRecords: IamConsentRecord[] = [];
  private policies: IamSystemPolicies = { ...DEFAULT_IAM_POLICIES };

  private nextId = {
    users: 100,
    userProfiles: 100,
    roles: 1,
    permissions: 1,
    userRoles: 1,
    rolePermissions: 1,
    organizations: 1,
    organizationMembers: 1,
    sessions: 1,
    refreshTokens: 1,
    verificationTokens: 1,
    passwordResetTokens: 1,
    mfaMethods: 1,
    loginAttempts: 1,
    trustedDevices: 1,
    identityDocuments: 1,
    accountReviews: 1,
    accountRestrictions: 1,
    consentRecords: 1,
  };

  constructor() {
    this.seedDefaults();
  }

  private seedDefaults() {
    // 1. Seed Permissions
    this.permissions = IAM_PERMISSIONS.map((p, idx) => ({
      id: idx + 1,
      key: p.key,
      name: p.name,
      description: p.description,
      resource: p.resource,
      action: p.action,
      createdAt: new Date().toISOString(),
    }));
    this.nextId.permissions = this.permissions.length + 1;

    // 2. Seed Roles (All 23 Account Types)
    this.roles = IAM_ACCOUNT_TYPES.map((r, idx) => ({
      id: idx + 1,
      key: r.key,
      name: r.name,
      description: r.description,
      category: r.category,
      isSystem: r.key === "super_admin" || r.key === "admin",
      isPublic: !r.requiresApproval,
      requiresApproval: r.requiresApproval,
      requiresIdentityVerification: r.isPrivileged || r.requiresApproval,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }));
    this.nextId.roles = this.roles.length + 1;

    // 3. Seed Role Permissions
    let rpId = 1;
    for (const r of this.roles) {
      const permKeys = getDefaultRolePermissions(r.key);
      for (const pk of permKeys) {
        const perm = this.permissions.find((p) => p.key === pk);
        if (perm) {
          this.rolePermissions.push({
            id: rpId++,
            roleId: r.id,
            permissionId: perm.id,
            permissionKey: perm.key,
            grantedAt: new Date().toISOString(),
            grantedByUserId: null,
          });
        }
      }
    }
    this.nextId.rolePermissions = rpId;

    // 4. Seed Root Super Administrator
    const superAdminUser: IamUserRecord = {
      id: 1,
      uid: "usr-super-admin-root",
      username: "superadmin",
      name: "Chief Security Officer",
      email: "superadmin@affaribridge.lk",
      phone: "+94771234567",
      company: "Affari Bridge Ecosystem",
      passwordHash: hashPassword("Admin#Secure2026!"),
      avatarUrl: "/assets/about/director.jpg",
      emailVerified: true,
      phoneVerified: true,
      status: "ACTIVE",
      approvalStatus: "APPROVED",
      authProvider: "local",
      failedLoginAttempts: 0,
      lockedUntil: null,
      lastLoginAt: new Date().toISOString(),
      lastLoginIp: "127.0.0.1",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    this.users.push(superAdminUser);

    this.userProfiles.push({
      id: 1,
      userId: 1,
      firstName: "Super",
      lastName: "Administrator",
      displayName: "Chief Security Officer",
      bio: "Root Platform Governor & Executive Access Authority.",
      companyName: "Affari Bridge Realtors",
      jobTitle: "Head of IAM & Trust",
      licenseNumber: "GOV-0001",
      taxId: "TAX-ROOT-001",
      addressLine1: "World Trade Center, Level 28",
      addressLine2: "Echelon Square",
      city: "Colombo",
      stateProvince: "Western",
      postalCode: "00100",
      country: "Sri Lanka",
      preferences: { darkMode: true, twoFactorRequired: true },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    // Assign roles to Super Admin: super_admin + admin
    const superAdminRole = this.roles.find((r) => r.key === "super_admin")!;
    const adminRole = this.roles.find((r) => r.key === "admin")!;

    this.userRoles.push({
      id: 1,
      userId: 1,
      roleId: superAdminRole.id,
      roleKey: superAdminRole.key,
      roleName: superAdminRole.name,
      status: "APPROVED",
      isPrimary: true,
      requestedAt: new Date().toISOString(),
      approvedAt: new Date().toISOString(),
      approvedByUserId: 1,
      notes: "System Seeded Root Role",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    this.userRoles.push({
      id: 2,
      userId: 1,
      roleId: adminRole.id,
      roleKey: adminRole.key,
      roleName: adminRole.name,
      status: "APPROVED",
      isPrimary: false,
      requestedAt: new Date().toISOString(),
      approvedAt: new Date().toISOString(),
      approvedByUserId: 1,
      notes: "System Seeded Auxiliary Role",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    this.nextId.userRoles = 3;

    // Seed Sample Real Estate Organization
    const defaultOrg: IamOrganizationRecord = {
      id: 1,
      name: "Affari Bridge Real Estate Apex",
      slug: "affari-bridge-apex",
      legalName: "Affari Bridge Holdings (Pvt) Ltd",
      businessRegistrationNumber: "PV-1029384",
      industryType: "Real Estate & Development",
      email: "contact@affaribridge.lk",
      phone: "+94112345678",
      website: "https://www.affaribridge.lk",
      address: "World Trade Center, Colombo 01",
      status: "ACTIVE",
      ownerUserId: 1,
      metadata: { verifiedBadge: true, tier: "Enterprise" },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    this.organizations.push(defaultOrg);

    this.organizationMembers.push({
      id: 1,
      organizationId: 1,
      userId: 1,
      userName: superAdminUser.name,
      userEmail: superAdminUser.email,
      roleInOrg: "OWNER",
      status: "ACTIVE",
      joinedAt: new Date().toISOString(),
      invitedByUserId: 1,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    this.nextId.organizations = 2;
    this.nextId.organizationMembers = 2;
  }

  // --- Users & Profiles ---
  async listUsers(filter?: {
    search?: string;
    roleKey?: string;
    status?: string;
    approvalStatus?: string;
  }): Promise<IamUserRecord[]> {
    let list = [...this.users];
    if (filter?.status) {
      list = list.filter((u) => u.status === filter.status);
    }
    if (filter?.approvalStatus) {
      list = list.filter((u) => u.approvalStatus === filter.approvalStatus);
    }
    if (filter?.roleKey) {
      const userIdsWithRole = new Set(
        this.userRoles
          .filter((ur) => ur.roleKey === filter.roleKey && ur.status === "APPROVED")
          .map((ur) => ur.userId)
      );
      list = list.filter((u) => userIdsWithRole.has(u.id));
    }
    if (filter?.search) {
      const q = filter.search.toLowerCase();
      list = list.filter(
        (u) =>
          u.name.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          (u.username && u.username.toLowerCase().includes(q)) ||
          u.phone.includes(q)
      );
    }
    return list;
  }

  async findUserById(id: number): Promise<IamUserRecord | null> {
    return this.users.find((u) => u.id === id) || null;
  }

  async findUserByEmail(email: string): Promise<IamUserRecord | null> {
    const norm = email.trim().toLowerCase();
    return this.users.find((u) => u.email.toLowerCase() === norm) || null;
  }

  async findUserByIdentifier(identifier: string): Promise<IamUserRecord | null> {
    const raw = identifier.trim().toLowerCase();
    const idNum = Number(raw);
    return (
      this.users.find(
        (u) =>
          u.email.toLowerCase() === raw ||
          (u.username && u.username.toLowerCase() === raw) ||
          (Number.isFinite(idNum) && u.id === idNum)
      ) || null
    );
  }

  async createUser(data: {
    name: string;
    email: string;
    username?: string | null;
    phone?: string;
    company?: string;
    password?: string;
    authProvider?: "local" | "google" | "firebase";
    status?: "ACTIVE" | "PENDING" | "SUSPENDED";
    approvalStatus?: "APPROVED" | "PENDING_APPROVAL" | "REJECTED";
    emailVerified?: boolean;
    phoneVerified?: boolean;
    avatarUrl?: string;
  }): Promise<IamUserRecord> {
    const id = ++this.nextId.users;
    const now = new Date().toISOString();
    const user: IamUserRecord = {
      id,
      uid: `usr-${randomBytes(10).toString("hex")}`,
      username: data.username ? data.username.toLowerCase().trim() : null,
      name: data.name.trim(),
      email: data.email.toLowerCase().trim(),
      phone: data.phone?.trim() || "",
      company: data.company?.trim() || "",
      passwordHash: data.password ? hashPassword(data.password) : null,
      avatarUrl: data.avatarUrl || "/assets/about/director.jpg",
      emailVerified: Boolean(data.emailVerified),
      phoneVerified: Boolean(data.phoneVerified),
      status: data.status || "ACTIVE",
      approvalStatus: data.approvalStatus || "APPROVED",
      authProvider: data.authProvider || "local",
      failedLoginAttempts: 0,
      lockedUntil: null,
      lastLoginAt: null,
      lastLoginIp: null,
      createdAt: now,
      updatedAt: now,
    };
    this.users.push(user);

    // Create blank user profile
    this.userProfiles.push({
      id: ++this.nextId.userProfiles,
      userId: id,
      firstName: data.name.split(" ")[0] || data.name,
      lastName: data.name.split(" ").slice(1).join(" ") || "",
      displayName: data.name,
      bio: "",
      companyName: data.company || "",
      jobTitle: "",
      licenseNumber: "",
      taxId: "",
      addressLine1: "",
      addressLine2: "",
      city: "",
      stateProvince: "",
      postalCode: "",
      country: "Sri Lanka",
      preferences: {},
      createdAt: now,
      updatedAt: now,
    });

    return user;
  }

  async updateUser(id: number, data: Partial<IamUserRecord>): Promise<IamUserRecord | null> {
    const idx = this.users.findIndex((u) => u.id === id);
    if (idx === -1) return null;
    this.users[idx] = {
      ...this.users[idx],
      ...data,
      updatedAt: new Date().toISOString(),
    };
    return this.users[idx];
  }

  async getUserProfile(userId: number): Promise<IamUserProfileRecord | null> {
    return this.userProfiles.find((p) => p.userId === userId) || null;
  }

  async updateUserProfile(userId: number, data: Partial<IamUserProfileRecord>): Promise<IamUserProfileRecord> {
    const now = new Date().toISOString();
    const idx = this.userProfiles.findIndex((p) => p.userId === userId);
    if (idx !== -1) {
      this.userProfiles[idx] = {
        ...this.userProfiles[idx],
        ...data,
        updatedAt: now,
      };
      return this.userProfiles[idx];
    }
    const newProfile: IamUserProfileRecord = {
      id: ++this.nextId.userProfiles,
      userId,
      firstName: data.firstName || "",
      lastName: data.lastName || "",
      displayName: data.displayName || "",
      bio: data.bio || "",
      companyName: data.companyName || "",
      jobTitle: data.jobTitle || "",
      licenseNumber: data.licenseNumber || "",
      taxId: data.taxId || "",
      addressLine1: data.addressLine1 || "",
      addressLine2: data.addressLine2 || "",
      city: data.city || "",
      stateProvince: data.stateProvince || "",
      postalCode: data.postalCode || "",
      country: data.country || "Sri Lanka",
      preferences: data.preferences || {},
      createdAt: now,
      updatedAt: now,
    };
    this.userProfiles.push(newProfile);
    return newProfile;
  }

  // --- Roles & Permissions ---
  async listRoles(): Promise<IamRoleRecord[]> {
    return [...this.roles];
  }

  async findRoleByKey(key: string): Promise<IamRoleRecord | null> {
    return this.roles.find((r) => r.key === key) || null;
  }

  async findRoleById(id: number): Promise<IamRoleRecord | null> {
    return this.roles.find((r) => r.id === id) || null;
  }

  async createRole(data: {
    key: string;
    name: string;
    description?: string;
    category?: string;
    requiresApproval?: boolean;
    requiresIdentityVerification?: boolean;
    isPublic?: boolean;
  }): Promise<IamRoleRecord> {
    const existing = await this.findRoleByKey(data.key);
    if (existing) {
      throw new Error(`Role key "${data.key}" already exists.`);
    }
    const now = new Date().toISOString();
    const role: IamRoleRecord = {
      id: ++this.nextId.roles,
      key: data.key.toLowerCase().trim(),
      name: data.name.trim(),
      description: data.description?.trim() || "",
      category: data.category || "Custom",
      isSystem: false,
      isPublic: data.isPublic !== undefined ? data.isPublic : true,
      requiresApproval: Boolean(data.requiresApproval),
      requiresIdentityVerification: Boolean(data.requiresIdentityVerification),
      createdAt: now,
      updatedAt: now,
    };
    this.roles.push(role);
    return role;
  }

  async listPermissions(): Promise<IamPermissionRecord[]> {
    return [...this.permissions];
  }

  async listRolePermissions(roleId: number): Promise<string[]> {
    return this.rolePermissions
      .filter((rp) => rp.roleId === roleId)
      .map((rp) => rp.permissionKey);
  }

  async setRolePermissions(roleId: number, permissionKeys: string[], grantedByUserId?: number): Promise<void> {
    // Remove existing
    this.rolePermissions = this.rolePermissions.filter((rp) => rp.roleId !== roleId);
    const now = new Date().toISOString();
    for (const key of permissionKeys) {
      const perm = this.permissions.find((p) => p.key === key);
      if (perm) {
        this.rolePermissions.push({
          id: ++this.nextId.rolePermissions,
          roleId,
          permissionId: perm.id,
          permissionKey: perm.key,
          grantedAt: now,
          grantedByUserId: grantedByUserId || null,
        });
      }
    }
  }

  // --- User Roles (Multi-Role Support) ---
  async listUserRoles(userId: number): Promise<IamUserRoleRecord[]> {
    return this.userRoles.filter((ur) => ur.userId === userId);
  }

  async listApprovedRolesForUser(userId: number): Promise<IamUserRoleRecord[]> {
    return this.userRoles.filter((ur) => ur.userId === userId && ur.status === "APPROVED");
  }

  async assignUserRole(data: {
    userId: number;
    roleKey: string;
    status: "PENDING" | "APPROVED" | "REJECTED" | "REVOKED";
    isPrimary?: boolean;
    approvedByUserId?: number;
    notes?: string;
  }): Promise<IamUserRoleRecord> {
    const role = await this.findRoleByKey(data.roleKey);
    if (!role) {
      throw new Error(`Role "${data.roleKey}" not found.`);
    }

    const now = new Date().toISOString();
    const existingIdx = this.userRoles.findIndex(
      (ur) => ur.userId === data.userId && ur.roleId === role.id
    );

    if (data.isPrimary) {
      // Clear previous primary
      for (const ur of this.userRoles) {
        if (ur.userId === data.userId) ur.isPrimary = false;
      }
    }

    if (existingIdx !== -1) {
      this.userRoles[existingIdx] = {
        ...this.userRoles[existingIdx],
        status: data.status,
        isPrimary: data.isPrimary !== undefined ? data.isPrimary : this.userRoles[existingIdx].isPrimary,
        approvedAt: data.status === "APPROVED" ? now : this.userRoles[existingIdx].approvedAt,
        approvedByUserId: data.approvedByUserId || this.userRoles[existingIdx].approvedByUserId,
        notes: data.notes || this.userRoles[existingIdx].notes,
        updatedAt: now,
      };
      return this.userRoles[existingIdx];
    }

    const record: IamUserRoleRecord = {
      id: ++this.nextId.userRoles,
      userId: data.userId,
      roleId: role.id,
      roleKey: role.key,
      roleName: role.name,
      status: data.status,
      isPrimary: Boolean(data.isPrimary),
      requestedAt: now,
      approvedAt: data.status === "APPROVED" ? now : null,
      approvedByUserId: data.approvedByUserId || null,
      notes: data.notes || "",
      createdAt: now,
      updatedAt: now,
    };
    this.userRoles.push(record);
    return record;
  }

  async revokeUserRole(userId: number, roleKey: string): Promise<boolean> {
    const role = await this.findRoleByKey(roleKey);
    if (!role) return false;
    const item = this.userRoles.find((ur) => ur.userId === userId && ur.roleId === role.id);
    if (!item) return false;
    item.status = "REVOKED";
    item.updatedAt = new Date().toISOString();
    return true;
  }

  async getEffectiveUserPermissions(userId: number): Promise<string[]> {
    const approvedRoles = this.userRoles.filter((ur) => ur.userId === userId && ur.status === "APPROVED");
    const permSet = new Set<string>();
    for (const ur of approvedRoles) {
      const perms = await this.listRolePermissions(ur.roleId);
      perms.forEach((p) => permSet.add(p));
    }
    return Array.from(permSet);
  }

  // --- Organizations & Members ---
  async listOrganizations(search?: string): Promise<IamOrganizationRecord[]> {
    if (!search) return [...this.organizations];
    const q = search.toLowerCase();
    return this.organizations.filter(
      (o) => o.name.toLowerCase().includes(q) || o.slug.toLowerCase().includes(q)
    );
  }

  async findOrganizationById(id: number): Promise<IamOrganizationRecord | null> {
    return this.organizations.find((o) => o.id === id) || null;
  }

  async findOrganizationBySlug(slug: string): Promise<IamOrganizationRecord | null> {
    return this.organizations.find((o) => o.slug === slug.toLowerCase()) || null;
  }

  async createOrganization(data: {
    name: string;
    slug?: string;
    legalName?: string;
    businessRegistrationNumber?: string;
    industryType?: string;
    email?: string;
    phone?: string;
    website?: string;
    address?: string;
    ownerUserId: number;
  }): Promise<IamOrganizationRecord> {
    const slug = (data.slug || data.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")).trim();
    if (await this.findOrganizationBySlug(slug)) {
      throw new Error(`Organization slug "${slug}" already exists.`);
    }
    const now = new Date().toISOString();
    const org: IamOrganizationRecord = {
      id: ++this.nextId.organizations,
      name: data.name.trim(),
      slug,
      legalName: data.legalName?.trim() || "",
      businessRegistrationNumber: data.businessRegistrationNumber?.trim() || "",
      industryType: data.industryType || "Real Estate",
      email: data.email?.trim() || "",
      phone: data.phone?.trim() || "",
      website: data.website?.trim() || "",
      address: data.address?.trim() || "",
      status: "ACTIVE",
      ownerUserId: data.ownerUserId,
      metadata: {},
      createdAt: now,
      updatedAt: now,
    };
    this.organizations.push(org);

    // Add owner as member
    const ownerUser = await this.findUserById(data.ownerUserId);
    this.organizationMembers.push({
      id: ++this.nextId.organizationMembers,
      organizationId: org.id,
      userId: data.ownerUserId,
      userName: ownerUser?.name || "",
      userEmail: ownerUser?.email || "",
      roleInOrg: "OWNER",
      status: "ACTIVE",
      joinedAt: now,
      invitedByUserId: data.ownerUserId,
      createdAt: now,
      updatedAt: now,
    });

    return org;
  }

  async listOrganizationMembers(orgId: number): Promise<IamOrganizationMemberRecord[]> {
    return this.organizationMembers.filter((m) => m.organizationId === orgId && m.status !== "REMOVED");
  }

  async addOrganizationMember(data: {
    organizationId: number;
    userId: number;
    roleInOrg?: "OWNER" | "ADMIN" | "MEMBER" | "EXTERNAL_COLLABORATOR";
    invitedByUserId?: number;
  }): Promise<IamOrganizationMemberRecord> {
    const user = await this.findUserById(data.userId);
    if (!user) throw new Error("User not found.");
    const existing = this.organizationMembers.find(
      (m) => m.organizationId === data.organizationId && m.userId === data.userId
    );
    const now = new Date().toISOString();
    if (existing) {
      existing.status = "ACTIVE";
      existing.roleInOrg = data.roleInOrg || existing.roleInOrg;
      existing.updatedAt = now;
      return existing;
    }
    const member: IamOrganizationMemberRecord = {
      id: ++this.nextId.organizationMembers,
      organizationId: data.organizationId,
      userId: data.userId,
      userName: user.name,
      userEmail: user.email,
      roleInOrg: data.roleInOrg || "MEMBER",
      status: "ACTIVE",
      joinedAt: now,
      invitedByUserId: data.invitedByUserId || null,
      createdAt: now,
      updatedAt: now,
    };
    this.organizationMembers.push(member);
    return member;
  }

  async removeOrganizationMember(orgId: number, userId: number): Promise<boolean> {
    const item = this.organizationMembers.find((m) => m.organizationId === orgId && m.userId === userId);
    if (!item) return false;
    item.status = "REMOVED";
    item.updatedAt = new Date().toISOString();
    return true;
  }

  // --- Sessions & Refresh Tokens ---
  async createSession(data: {
    userId: number;
    sessionTokenHash: string;
    activeRoleId?: number | null;
    mfaVerified?: boolean;
    ipAddress?: string;
    userAgent?: string;
    deviceLabel?: string;
    expiresAt: string;
  }): Promise<IamSessionRecord> {
    const now = new Date().toISOString();
    let roleKey: string | undefined;
    if (data.activeRoleId) {
      const r = await this.findRoleById(data.activeRoleId);
      roleKey = r?.key;
    }
    const session: IamSessionRecord = {
      id: ++this.nextId.sessions,
      sessionTokenHash: data.sessionTokenHash,
      userId: data.userId,
      activeRoleId: data.activeRoleId || null,
      activeRoleKey: roleKey,
      mfaVerified: Boolean(data.mfaVerified),
      ipAddress: data.ipAddress || "127.0.0.1",
      userAgent: data.userAgent || "Browser",
      deviceLabel: data.deviceLabel || "Standard Device",
      lastActivityAt: now,
      expiresAt: data.expiresAt,
      revokedAt: null,
      createdAt: now,
    };
    this.sessions.push(session);
    return session;
  }

  async findSessionByTokenHash(tokenHash: string): Promise<IamSessionRecord | null> {
    const sess = this.sessions.find((s) => s.sessionTokenHash === tokenHash && !s.revokedAt);
    if (!sess) return null;
    if (new Date(sess.expiresAt).getTime() < Date.now()) {
      sess.revokedAt = new Date().toISOString();
      return null;
    }
    return sess;
  }

  async touchSession(id: number): Promise<void> {
    const s = this.sessions.find((item) => item.id === id);
    if (s) {
      s.lastActivityAt = new Date().toISOString();
    }
  }

  async listUserActiveSessions(userId: number): Promise<IamSessionRecord[]> {
    const now = Date.now();
    return this.sessions.filter(
      (s) => s.userId === userId && !s.revokedAt && new Date(s.expiresAt).getTime() > now
    );
  }

  async revokeSession(id: number): Promise<boolean> {
    const s = this.sessions.find((item) => item.id === id);
    if (!s) return false;
    s.revokedAt = new Date().toISOString();
    return true;
  }

  async revokeAllUserSessions(userId: number, exceptSessionId?: number): Promise<number> {
    const now = new Date().toISOString();
    let count = 0;
    for (const s of this.sessions) {
      if (s.userId === userId && !s.revokedAt && s.id !== exceptSessionId) {
        s.revokedAt = now;
        count++;
      }
    }
    return count;
  }

  // --- Verification Tokens (Email & Mobile SMS Codes) ---
  async createVerificationToken(data: {
    userId: number;
    tokenType: "EMAIL_VERIFY" | "PHONE_SMS_CODE" | "MAGIC_LINK";
    targetValue: string;
    expiresInMinutes?: number;
  }): Promise<{ record: IamVerificationTokenRecord; rawToken: string }> {
    const rawToken =
      data.tokenType === "PHONE_SMS_CODE"
        ? String(randomInt(100000, 1000000))
        : randomBytes(24).toString("hex");
    const tokenHash = sha256Hex(`${data.userId}:${rawToken}`);
    const expiresAt = new Date(
      Date.now() + (data.expiresInMinutes || 15) * 60_000
    ).toISOString();

    const record: IamVerificationTokenRecord = {
      id: ++this.nextId.verificationTokens,
      userId: data.userId,
      tokenType: data.tokenType,
      tokenHash,
      targetValue: data.targetValue,
      attempts: 0,
      expiresAt,
      consumedAt: null,
      createdAt: new Date().toISOString(),
    };
    this.verificationTokens.push(record);
    return { record, rawToken };
  }

  async consumeVerificationToken(data: {
    userId: number;
    tokenType: "EMAIL_VERIFY" | "PHONE_SMS_CODE" | "MAGIC_LINK";
    rawToken: string;
  }): Promise<{ ok: boolean; message?: string }> {
    const tokenHash = sha256Hex(`${data.userId}:${data.rawToken.trim()}`);
    const token = this.verificationTokens
      .filter((t) => t.userId === data.userId && t.tokenType === data.tokenType && !t.consumedAt)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];

    if (!token) {
      return { ok: false, message: "No active verification code found. Please request a new one." };
    }

    if (new Date(token.expiresAt).getTime() < Date.now()) {
      return { ok: false, message: "Verification code has expired. Please request a fresh code." };
    }

    if (token.attempts >= 5) {
      return { ok: false, message: "Maximum verification attempts exceeded. Please generate a new code." };
    }

    token.attempts++;

    if (token.tokenHash !== tokenHash) {
      return { ok: false, message: "Invalid verification code. Please check and try again." };
    }

    token.consumedAt = new Date().toISOString();
    return { ok: true };
  }

  // --- Password Reset Tokens ---
  async createPasswordResetToken(data: {
    userId: number;
    ipAddress?: string;
  }): Promise<{ record: IamPasswordResetTokenRecord; rawToken: string }> {
    const rawToken = randomBytes(24).toString("hex");
    const tokenHash = sha256Hex(rawToken);
    const expiresAt = new Date(Date.now() + 60 * 60_000).toISOString(); // 1 hour

    const record: IamPasswordResetTokenRecord = {
      id: ++this.nextId.passwordResetTokens,
      userId: data.userId,
      tokenHash,
      expiresAt,
      consumedAt: null,
      ipAddress: data.ipAddress || "127.0.0.1",
      createdAt: new Date().toISOString(),
    };
    this.passwordResetTokens.push(record);
    return { record, rawToken };
  }

  async consumePasswordResetToken(rawToken: string): Promise<number | null> {
    const tokenHash = sha256Hex(rawToken.trim());
    const item = this.passwordResetTokens.find(
      (t) => t.tokenHash === tokenHash && !t.consumedAt && new Date(t.expiresAt).getTime() > Date.now()
    );
    if (!item) return null;
    item.consumedAt = new Date().toISOString();
    return item.userId;
  }

  // --- MFA Methods (TOTP 2FA) ---
  async getMfaMethod(userId: number): Promise<IamMfaMethodRecord | null> {
    return this.mfaMethods.find((m) => m.userId === userId && m.isPrimary) || null;
  }

  async setMfaMethod(data: {
    userId: number;
    secretEncrypted: string;
    recoveryCodes: string[];
    confirmed?: boolean;
  }): Promise<IamMfaMethodRecord> {
    const now = new Date().toISOString();
    const existing = this.mfaMethods.find((m) => m.userId === data.userId);
    if (existing) {
      existing.secretEncrypted = data.secretEncrypted;
      existing.recoveryCodes = data.recoveryCodes;
      existing.confirmedAt = data.confirmed ? now : null;
      return existing;
    }
    const record: IamMfaMethodRecord = {
      id: ++this.nextId.mfaMethods,
      userId: data.userId,
      type: "TOTP",
      secretEncrypted: data.secretEncrypted,
      recoveryCodes: data.recoveryCodes,
      isPrimary: true,
      confirmedAt: data.confirmed ? now : null,
      lastUsedAt: null,
      createdAt: now,
    };
    this.mfaMethods.push(record);
    return record;
  }

  async disableMfaMethod(userId: number): Promise<boolean> {
    const idx = this.mfaMethods.findIndex((m) => m.userId === userId);
    if (idx !== -1) {
      this.mfaMethods.splice(idx, 1);
      return true;
    }
    return false;
  }

  // --- Login Attempts & Rate Limiting ---
  async recordLoginAttempt(data: {
    identifier: string;
    userId?: number | null;
    ipAddress?: string;
    userAgent?: string;
    status: IamLoginAttemptRecord["status"];
    reason?: string;
  }): Promise<IamLoginAttemptRecord> {
    const record: IamLoginAttemptRecord = {
      id: ++this.nextId.loginAttempts,
      identifier: data.identifier,
      userId: data.userId || null,
      ipAddress: data.ipAddress || "127.0.0.1",
      userAgent: data.userAgent || "Unknown",
      status: data.status,
      reason: data.reason || "",
      attemptedAt: new Date().toISOString(),
    };
    this.loginAttempts.push(record);
    return record;
  }

  async listRecentLoginAttempts(filter?: {
    identifier?: string;
    userId?: number;
    limit?: number;
  }): Promise<IamLoginAttemptRecord[]> {
    let list = [...this.loginAttempts];
    if (filter?.userId) {
      list = list.filter((l) => l.userId === filter.userId);
    }
    if (filter?.identifier) {
      list = list.filter((l) => l.identifier.toLowerCase() === filter.identifier?.toLowerCase());
    }
    return list.slice(-(filter?.limit || 50)).reverse();
  }

  // --- Trusted Devices ---
  async listTrustedDevices(userId: number): Promise<IamTrustedDeviceRecord[]> {
    return this.trustedDevices.filter((d) => d.userId === userId && d.isTrusted);
  }

  async upsertTrustedDevice(data: {
    userId: number;
    deviceFingerprint: string;
    deviceName: string;
    browser?: string;
    operatingSystem?: string;
    lastIp?: string;
  }): Promise<IamTrustedDeviceRecord> {
    const now = new Date().toISOString();
    const trustedUntil = new Date(Date.now() + 30 * 24 * 3600_000).toISOString(); // 30 days
    const existing = this.trustedDevices.find(
      (d) => d.userId === data.userId && d.deviceFingerprint === data.deviceFingerprint
    );
    if (existing) {
      existing.deviceName = data.deviceName;
      existing.browser = data.browser || existing.browser;
      existing.operatingSystem = data.operatingSystem || existing.operatingSystem;
      existing.lastIp = data.lastIp || existing.lastIp;
      existing.trustedUntil = trustedUntil;
      existing.isTrusted = true;
      existing.updatedAt = now;
      return existing;
    }
    const dev: IamTrustedDeviceRecord = {
      id: ++this.nextId.trustedDevices,
      userId: data.userId,
      deviceFingerprint: data.deviceFingerprint,
      deviceName: data.deviceName,
      browser: data.browser || "Chrome",
      operatingSystem: data.operatingSystem || "Desktop",
      lastIp: data.lastIp || "127.0.0.1",
      isTrusted: true,
      trustedUntil,
      createdAt: now,
      updatedAt: now,
    };
    this.trustedDevices.push(dev);
    return dev;
  }

  async revokeTrustedDevice(id: number, userId: number): Promise<boolean> {
    const dev = this.trustedDevices.find((d) => d.id === id && d.userId === userId);
    if (!dev) return false;
    dev.isTrusted = false;
    dev.updatedAt = new Date().toISOString();
    return true;
  }

  // --- Identity Documents & Verifications ---
  async listIdentityDocuments(userId?: number): Promise<IamIdentityDocumentRecord[]> {
    if (userId) {
      return this.identityDocuments.filter((d) => d.userId === userId);
    }
    return [...this.identityDocuments];
  }

  async submitIdentityDocument(data: {
    userId: number;
    documentType: string;
    documentNumber?: string;
    documentUrl: string;
    fileName?: string;
  }): Promise<IamIdentityDocumentRecord> {
    const now = new Date().toISOString();
    const doc: IamIdentityDocumentRecord = {
      id: ++this.nextId.identityDocuments,
      userId: data.userId,
      documentType: data.documentType,
      documentNumber: data.documentNumber || "",
      documentUrl: data.documentUrl,
      fileName: data.fileName || "document.pdf",
      status: "PENDING",
      reviewedByUserId: null,
      reviewedAt: null,
      rejectionReason: "",
      createdAt: now,
      updatedAt: now,
    };
    this.identityDocuments.push(doc);
    return doc;
  }

  async reviewIdentityDocument(data: {
    documentId: number;
    reviewerUserId: number;
    decision: "APPROVED" | "REJECTED";
    rejectionReason?: string;
  }): Promise<IamIdentityDocumentRecord | null> {
    const doc = this.identityDocuments.find((d) => d.id === data.documentId);
    if (!doc) return null;
    const now = new Date().toISOString();
    doc.status = data.decision;
    doc.reviewedByUserId = data.reviewerUserId;
    doc.reviewedAt = now;
    doc.rejectionReason = data.decision === "REJECTED" ? data.rejectionReason || "Verification failed" : "";
    doc.updatedAt = now;

    // Log account review
    this.accountReviews.push({
      id: ++this.nextId.accountReviews,
      userId: doc.userId,
      reviewerUserId: data.reviewerUserId,
      reviewType: "IDENTITY_VERIFICATION",
      targetRoleId: null,
      decision: data.decision,
      notes: `Document [${doc.documentType}] review outcome: ${data.decision}`,
      createdAt: now,
    });

    return doc;
  }

  // --- Account Reviews & Restrictions ---
  async listAccountReviews(userId?: number): Promise<IamAccountReviewRecord[]> {
    if (userId) return this.accountReviews.filter((r) => r.userId === userId);
    return [...this.accountReviews];
  }

  async recordAccountReview(data: {
    userId: number;
    reviewerUserId: number;
    reviewType: IamAccountReviewRecord["reviewType"];
    targetRoleId?: number | null;
    decision: IamAccountReviewRecord["decision"];
    notes?: string;
  }): Promise<IamAccountReviewRecord> {
    const record: IamAccountReviewRecord = {
      id: ++this.nextId.accountReviews,
      userId: data.userId,
      reviewerUserId: data.reviewerUserId,
      reviewType: data.reviewType,
      targetRoleId: data.targetRoleId || null,
      decision: data.decision,
      notes: data.notes || "",
      createdAt: new Date().toISOString(),
    };
    this.accountReviews.push(record);
    return record;
  }

  async listAccountRestrictions(userId: number): Promise<IamAccountRestrictionRecord[]> {
    return this.accountRestrictions.filter((r) => r.userId === userId && r.isActive);
  }

  async applyAccountRestriction(data: {
    userId: number;
    restrictedByUserId: number;
    type: IamAccountRestrictionRecord["type"];
    reason: string;
  }): Promise<IamAccountRestrictionRecord> {
    const record: IamAccountRestrictionRecord = {
      id: ++this.nextId.accountRestrictions,
      userId: data.userId,
      restrictedByUserId: data.restrictedByUserId,
      type: data.type,
      reason: data.reason,
      isActive: true,
      liftedAt: null,
      liftedByUserId: null,
      createdAt: new Date().toISOString(),
    };
    this.accountRestrictions.push(record);

    if (data.type === "SUSPENSION") {
      await this.updateUser(data.userId, { status: "SUSPENDED" });
    }
    return record;
  }

  async liftAccountRestriction(restrictionId: number, liftedByUserId: number): Promise<boolean> {
    const r = this.accountRestrictions.find((item) => item.id === restrictionId);
    if (!r) return false;
    r.isActive = false;
    r.liftedAt = new Date().toISOString();
    r.liftedByUserId = liftedByUserId;

    // Check if other suspensions remain
    const remainingSuspensions = this.accountRestrictions.filter(
      (item) => item.userId === r.userId && item.isActive && item.type === "SUSPENSION"
    );
    if (remainingSuspensions.length === 0) {
      await this.updateUser(r.userId, { status: "ACTIVE" });
    }
    return true;
  }

  // --- Consent Records ---
  async recordConsent(data: {
    userId: number;
    consentType: IamConsentRecord["consentType"];
    version?: string;
    agreed: boolean;
    ipAddress?: string;
    userAgent?: string;
  }): Promise<IamConsentRecord> {
    const record: IamConsentRecord = {
      id: ++this.nextId.consentRecords,
      userId: data.userId,
      consentType: data.consentType,
      version: data.version || "1.0",
      agreed: data.agreed,
      ipAddress: data.ipAddress || "127.0.0.1",
      userAgent: data.userAgent || "Unknown",
      recordedAt: new Date().toISOString(),
    };
    this.consentRecords.push(record);
    return record;
  }

  async listUserConsents(userId: number): Promise<IamConsentRecord[]> {
    return this.consentRecords.filter((c) => c.userId === userId);
  }

  // --- IAM System Policies ---
  getPolicies(): IamSystemPolicies {
    return { ...this.policies };
  }

  updatePolicies(updates: Partial<IamSystemPolicies>, updatedByEmail: string): IamSystemPolicies {
    this.policies = {
      ...this.policies,
      ...updates,
      registration: updates.registration
        ? { ...this.policies.registration, ...updates.registration }
        : this.policies.registration,
      approval: updates.approval
        ? { ...this.policies.approval, ...updates.approval }
        : this.policies.approval,
      verification: updates.verification
        ? { ...this.policies.verification, ...updates.verification }
        : this.policies.verification,
      updatedAt: new Date().toISOString(),
      updatedByEmail,
    };
    return { ...this.policies };
  }
}

// Singleton repository
export const iamStore = new IamMemoryRepository();
