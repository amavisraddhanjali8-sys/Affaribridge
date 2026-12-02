import type { NextFunction, Request, Response } from "express";
import { iamStore, type IamUserRecord, type IamSessionRecord } from "../db/iamStore.ts";
import { issueSignedToken, sha256Hex, verifyPassword, verifySignedToken, verifyTotpCode } from "../utils/securityHelpers.ts";
import { createAuditLog } from "../db/repositories.ts";
import { randomBytes } from "node:crypto";

export interface IamTokenPayload {
  sub: number;
  uid: string;
  email: string;
  activeRoleKey: string;
  approvedRoleKeys: string[];
  permissions: string[];
  mfaVerified: boolean;
  sessionId: number;
  tokenType: "access" | "refresh";
  iat?: number;
  exp?: number;
}

export interface IamAuthRequest extends Request {
  iamUser?: IamUserRecord;
  iamSession?: IamSessionRecord;
  iamActiveRole?: string;
  iamApprovedRoles?: string[];
  iamPermissions?: string[];
  iamMfaVerified?: boolean;
}

export function issueIamSessionTokens(user: IamUserRecord, opts: {
  activeRoleKey: string;
  approvedRoleKeys: string[];
  permissions: string[];
  mfaVerified: boolean;
  sessionId: number;
  sessionMaxAgeMinutes?: number;
}) {
  const expirySeconds = (opts.sessionMaxAgeMinutes || 480) * 60;
  const accessToken = issueSignedToken(
    {
      sub: user.id,
      uid: user.uid,
      email: user.email,
      activeRoleKey: opts.activeRoleKey,
      approvedRoleKeys: opts.approvedRoleKeys,
      permissions: opts.permissions,
      mfaVerified: opts.mfaVerified,
      sessionId: opts.sessionId,
      tokenType: "access",
    },
    expirySeconds
  );

  const refreshToken = randomBytes(32).toString("hex");
  return { accessToken, refreshToken, expiresInSeconds: expirySeconds };
}

export async function requireIamAuth(req: IamAuthRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({
      error: "UNAUTHORIZED",
      message: "Authorization token required. Please sign in.",
    });
  }

  const token = authHeader.slice(7).trim();
  const verified = verifySignedToken<IamTokenPayload>(token);
  if (!verified || verified.tokenType !== "access") {
    return res.status(401).json({
      error: "INVALID_TOKEN",
      message: "Session token is invalid or has expired. Please sign in again.",
    });
  }

  const user = await iamStore.findUserById(verified.sub);
  if (!user) {
    return res.status(401).json({
      error: "USER_NOT_FOUND",
      message: "User account no longer exists.",
    });
  }

  if (user.status === "SUSPENDED") {
    return res.status(403).json({
      error: "ACCOUNT_SUSPENDED",
      message: "This account has been suspended by an administrator. Please contact compliance.",
    });
  }

  if (user.status === "LOCKED" && user.lockedUntil && new Date(user.lockedUntil).getTime() > Date.now()) {
    return res.status(423).json({
      error: "ACCOUNT_LOCKED",
      message: "Account is temporarily locked due to excessive failed attempts. Try again later.",
    });
  }

  // Verify session in store
  const session = await iamStore.findSessionByTokenHash(sha256Hex(token));
  if (session) {
    await iamStore.touchSession(session.id);
  }

  // Get fresh approved roles & permissions
  const approvedRoles = await iamStore.listApprovedRolesForUser(user.id);
  const approvedRoleKeys = approvedRoles.map((r) => r.roleKey);
  const freshPermissions = await iamStore.getEffectiveUserPermissions(user.id);

  // Active role defaults to primary or first approved role
  let activeRole = verified.activeRoleKey;
  if (!approvedRoleKeys.includes(activeRole)) {
    const primary = approvedRoles.find((r) => r.isPrimary) || approvedRoles[0];
    activeRole = primary ? primary.roleKey : "buyer";
  }

  req.iamUser = user;
  req.iamSession = session || undefined;
  req.iamActiveRole = activeRole;
  req.iamApprovedRoles = approvedRoleKeys;
  req.iamPermissions = freshPermissions;
  req.iamMfaVerified = Boolean(verified.mfaVerified);

  return next();
}

export async function optionalIamAuth(req: IamAuthRequest, _res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return next();
  }

  const token = authHeader.slice(7).trim();
  const verified = verifySignedToken<IamTokenPayload>(token);
  if (verified && verified.tokenType === "access") {
    const user = await iamStore.findUserById(verified.sub);
    if (user && user.status === "ACTIVE") {
      req.iamUser = user;
      req.iamActiveRole = verified.activeRoleKey;
      req.iamApprovedRoles = verified.approvedRoleKeys;
      req.iamPermissions = verified.permissions;
      req.iamMfaVerified = verified.mfaVerified;
    }
  }
  return next();
}

export function requirePermission(permissionKey: string) {
  return (req: IamAuthRequest, res: Response, next: NextFunction) => {
    if (!req.iamUser) {
      return res.status(401).json({ error: "UNAUTHORIZED", message: "Authentication required." });
    }

    // Super admin has all permissions automatically
    if (req.iamApprovedRoles?.includes("super_admin")) {
      return next();
    }

    if (!req.iamPermissions?.includes(permissionKey)) {
      void createAuditLog({
        eventId: `EVT-PERM-DENIED-${Date.now().toString(36).toUpperCase()}`,
        actorUserId: req.iamUser.id,
        actorEmail: req.iamUser.email,
        actorRole: req.iamActiveRole || "unknown",
        action: "PERMISSION_DENIED",
        category: "SECURITY",
        status: "BLOCKED",
        severity: "WARNING",
        details: `Access denied for missing permission: ${permissionKey} on ${req.method} ${req.path}`,
      }).catch(() => null);

      return res.status(403).json({
        error: "FORBIDDEN",
        message: `Missing required permission: ${permissionKey}. Please request appropriate role approval.`,
        requiredPermission: permissionKey,
      });
    }

    return next();
  };
}

export function requireAnyRole(allowedRoleKeys: string[]) {
  return (req: IamAuthRequest, res: Response, next: NextFunction) => {
    if (!req.iamUser) {
      return res.status(401).json({ error: "UNAUTHORIZED", message: "Authentication required." });
    }

    // Super admin bypass
    if (req.iamApprovedRoles?.includes("super_admin")) {
      return next();
    }

    const hasMatch = req.iamApprovedRoles?.some((r) => allowedRoleKeys.includes(r));
    if (!hasMatch) {
      return res.status(403).json({
        error: "FORBIDDEN_ROLE",
        message: `Access requires one of the following approved roles: ${allowedRoleKeys.join(", ")}`,
        allowedRoles: allowedRoleKeys,
      });
    }

    return next();
  };
}

// Step-up authentication for privileged administrative mutations
export async function requirePrivilegedOperation(req: IamAuthRequest, res: Response, next: NextFunction) {
  if (!req.iamUser) {
    return res.status(401).json({ error: "UNAUTHORIZED", message: "Authentication required." });
  }

  // Must be super_admin or admin
  const isPrivilegedUser =
    req.iamApprovedRoles?.includes("super_admin") ||
    req.iamApprovedRoles?.includes("admin") ||
    req.iamApprovedRoles?.includes("compliance_officer");

  if (!isPrivilegedUser) {
    return res.status(403).json({
      error: "PRIVILEGED_ROLE_REQUIRED",
      message: "This operation requires Super Administrator, Administrator, or Compliance Officer authorization.",
    });
  }

  // Check step-up verification via header: x-sudo-password or x-sudo-totp or body field sudoPassword
  const sudoPassword = String(req.headers["x-sudo-password"] || req.body?.sudoPassword || "").trim();
  const sudoTotp = String(req.headers["x-sudo-totp"] || req.body?.sudoTotp || "").trim();

  let stepUpVerified = false;

  if (sudoPassword && req.iamUser.passwordHash) {
    stepUpVerified = verifyPassword(sudoPassword, req.iamUser.passwordHash);
  }

  if (!stepUpVerified && sudoTotp) {
    const mfa = await iamStore.getMfaMethod(req.iamUser.id);
    if (mfa && mfa.confirmedAt) {
      stepUpVerified = verifyTotpCode(sudoTotp, mfa.secretEncrypted);
    }
  }

  // Allow if MFA was verified on login within standard token
  if (!stepUpVerified && req.iamMfaVerified) {
    stepUpVerified = true;
  }

  if (!stepUpVerified && !sudoPassword && !sudoTotp) {
    return res.status(428).json({
      error: "STEP_UP_AUTH_REQUIRED",
      message: "Additional authorization required for privileged operation. Please supply your administrator password or current 2FA TOTP code in 'sudoPassword' or 'x-sudo-password'.",
    });
  }

  if (!stepUpVerified) {
    void createAuditLog({
      eventId: `EVT-PRIVILEGED-REJECTED-${Date.now().toString(36).toUpperCase()}`,
      actorUserId: req.iamUser.id,
      actorEmail: req.iamUser.email,
      actorRole: req.iamActiveRole || "privileged",
      action: "PRIVILEGED_STEP_UP_FAILED",
      category: "SECURITY",
      status: "BLOCKED",
      severity: "CRITICAL",
      details: `Failed step-up authorization attempt on privileged route: ${req.method} ${req.path}`,
    }).catch(() => null);

    return res.status(403).json({
      error: "STEP_UP_AUTH_FAILED",
      message: "Invalid administrator sudo credential. Operation aborted and logged.",
    });
  }

  // Record audit log for successful privileged operation execution
  void createAuditLog({
    eventId: `EVT-PRIVILEGED-EXEC-${Date.now().toString(36).toUpperCase()}`,
    actorUserId: req.iamUser.id,
    actorEmail: req.iamUser.email,
    actorRole: req.iamActiveRole || "privileged",
    action: "PRIVILEGED_OPERATION_EXECUTED",
    category: "SECURITY",
    status: "SUCCESS",
    severity: "HIGH",
    details: `Privileged action authorized on ${req.method} ${req.path}`,
  }).catch(() => null);

  return next();
}
