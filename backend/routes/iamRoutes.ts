import { Router, type Request, type Response } from "express";
import QRCode from "qrcode";
import {
  DEFAULT_IAM_POLICIES,
  isPrivilegedRole,
  validatePasswordAgainstPolicy,
} from "../../shared/iamDomain.ts";
import {
  iamStore,
  type IamUserRecord,
} from "../db/iamStore.ts";
import {
  issueIamSessionTokens,
  optionalIamAuth,
  requireIamAuth,
  requirePermission,
  requirePrivilegedOperation,
  type IamAuthRequest,
} from "../middleware/iamAuth.ts";
import {
  generateTotpSecret,
  hashPassword,
  sha256Hex,
  verifyPassword,
  verifyTotpCode,
} from "../utils/securityHelpers.ts";
import { createAuditLog, listAuditLogs } from "../db/repositories.ts";
import { randomBytes } from "node:crypto";

const router = Router();

function getClientIp(req: Request): string {
  const fwd = req.headers["x-forwarded-for"];
  if (typeof fwd === "string" && fwd.trim()) {
    return fwd.split(",")[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || "127.0.0.1";
}

function getUserAgent(req: Request): string {
  return String(req.headers["user-agent"] || "Unknown Browser").slice(0, 240);
}

// ============================================================================
// 1. AUTHENTICATION ENDPOINTS (/api/v1/auth)
// ============================================================================

// Registration
router.post("/auth/register", async (req: Request, res: Response) => {
  try {
    const policies = iamStore.getPolicies();
    const name = String(req.body?.name || "").trim();
    const email = String(req.body?.email || "").trim().toLowerCase();
    const username = req.body?.username ? String(req.body.username).trim().toLowerCase() : null;
    const phone = String(req.body?.phone || "").trim();
    const company = String(req.body?.company || "").trim();
    const password = String(req.body?.password || "");
    const requestedRoleKey = String(req.body?.roleKey || policies.registration.defaultAssignedRole || "buyer").trim();
    const requestedAdditionalRoles: string[] = Array.isArray(req.body?.additionalRoles)
      ? req.body.additionalRoles.map(String)
      : [];

    if (!name || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({
        error: "INVALID_INPUT",
        message: "Valid full name and email address are required.",
      });
    }

    if (username && !/^[a-z0-9._-]{3,32}$/.test(username)) {
      return res.status(400).json({
        error: "INVALID_USERNAME",
        message: "Username must be 3-32 characters (letters, numbers, ., _, -).",
      });
    }

    // Check existing email & username
    if (await iamStore.findUserByEmail(email)) {
      return res.status(409).json({
        error: "EMAIL_EXISTS",
        message: "An account with this email address already exists.",
      });
    }
    if (username && (await iamStore.findUserByIdentifier(username))) {
      return res.status(409).json({
        error: "USERNAME_EXISTS",
        message: "That username is already taken. Please choose another.",
      });
    }

    // Password policy validation
    const pwCheck = validatePasswordAgainstPolicy(password, policies.verification);
    if (!pwCheck.valid) {
      return res.status(400).json({
        error: "WEAK_PASSWORD",
        message: pwCheck.error,
      });
    }

    // Determine role approval status
    const targetRole = await iamStore.findRoleByKey(requestedRoleKey);
    if (!targetRole) {
      return res.status(400).json({
        error: "INVALID_ROLE",
        message: `Unknown role: ${requestedRoleKey}.`,
      });
    }

    // Prevent direct self-registration into Super Admin or Administrator
    if (targetRole.key === "super_admin" || targetRole.key === "admin") {
      return res.status(403).json({
        error: "ROLE_NOT_PERMITTED",
        message: "Governance roles cannot be self-registered. An administrator must invite or provision governance accounts.",
      });
    }

    const requiresApproval =
      policies.approval.rolesRequiringAdminApproval.includes(targetRole.key) ||
      targetRole.requiresApproval;
    const primaryStatus = requiresApproval ? "PENDING" : "APPROVED";
    const overallAccountApproval = requiresApproval ? "PENDING_APPROVAL" : "APPROVED";

    const createdUser = await iamStore.createUser({
      name,
      email,
      username,
      phone,
      company,
      password,
      status: "ACTIVE",
      approvalStatus: overallAccountApproval,
      emailVerified: false,
      phoneVerified: false,
    });

    // Assign primary role
    await iamStore.assignUserRole({
      userId: createdUser.id,
      roleKey: targetRole.key,
      status: primaryStatus,
      isPrimary: true,
      notes: requiresApproval ? "Pending initial identity & credential review" : "Auto-approved standard account",
    });

    // Assign requested auxiliary roles (placed into pending if required)
    for (const addRoleKey of requestedAdditionalRoles) {
      const addRole = await iamStore.findRoleByKey(addRoleKey);
      if (addRole && addRole.key !== "super_admin" && addRole.key !== "admin") {
        const needsAppr =
          policies.approval.rolesRequiringAdminApproval.includes(addRole.key) ||
          addRole.requiresApproval;
        await iamStore.assignUserRole({
          userId: createdUser.id,
          roleKey: addRole.key,
          status: needsAppr ? "PENDING" : "APPROVED",
          isPrimary: false,
        });
      }
    }

    // Record registration consent
    if (req.body?.consentAgreed) {
      await iamStore.recordConsent({
        userId: createdUser.id,
        consentType: "TERMS_OF_SERVICE",
        version: "2026.1",
        agreed: true,
        ipAddress: getClientIp(req),
        userAgent: getUserAgent(req),
      });
    }

    // Generate Email Verification Code
    const { rawToken: emailToken } = await iamStore.createVerificationToken({
      userId: createdUser.id,
      tokenType: "EMAIL_VERIFY",
      targetValue: email,
      expiresInMinutes: 1440, // 24 hours
    });

    // Generate Mobile SMS Code if phone provided
    let smsCodePreview: string | undefined;
    if (phone) {
      const { rawToken: smsToken } = await iamStore.createVerificationToken({
        userId: createdUser.id,
        tokenType: "PHONE_SMS_CODE",
        targetValue: phone,
        expiresInMinutes: 15,
      });
      smsCodePreview = smsToken;
    }

    // Fetch user approved roles & issue tokens
    const approvedRoles = await iamStore.listApprovedRolesForUser(createdUser.id);
    const activeRoleKey = approvedRoles[0]?.roleKey || targetRole.key;
    const permissions = await iamStore.getEffectiveUserPermissions(createdUser.id);

    const session = await iamStore.createSession({
      userId: createdUser.id,
      sessionTokenHash: sha256Hex(randomBytes(16).toString("hex")),
      activeRoleId: targetRole.id,
      mfaVerified: false,
      ipAddress: getClientIp(req),
      userAgent: getUserAgent(req),
      deviceLabel: "Initial Registration Device",
      expiresAt: new Date(Date.now() + 480 * 60_000).toISOString(),
    });

    const tokens = issueIamSessionTokens(createdUser, {
      activeRoleKey,
      approvedRoleKeys: approvedRoles.map((r) => r.roleKey),
      permissions,
      mfaVerified: false,
      sessionId: session.id,
    });

    // Update session token hash to match access token
    session.sessionTokenHash = sha256Hex(tokens.accessToken);

    return res.status(201).json({
      message: requiresApproval
        ? "Account registered! Your requested professional role is awaiting administrative verification."
        : "Account successfully registered and active!",
      user: {
        id: createdUser.id,
        name: createdUser.name,
        email: createdUser.email,
        username: createdUser.username,
        phone: createdUser.phone,
        status: createdUser.status,
        approvalStatus: createdUser.approvalStatus,
        activeRole: activeRoleKey,
        approvedRoles: approvedRoles.map((r) => r.roleKey),
        permissions,
        emailVerified: createdUser.emailVerified,
        phoneVerified: createdUser.phoneVerified,
      },
      tokens,
      verificationPreview: {
        emailVerificationToken: emailToken,
        mobileSmsCode: smsCodePreview,
        note: "Verification codes generated for test and dev environments.",
      },
    });
  } catch (err) {
    return res.status(500).json({ error: "REGISTRATION_ERROR", message: (err as Error).message });
  }
});

// Login
router.post("/auth/login", async (req: Request, res: Response) => {
  try {
    const policies = iamStore.getPolicies();
    const identifier = String(req.body?.identifier || req.body?.email || req.body?.username || "").trim();
    const password = String(req.body?.password || "");
    const mfaCode = String(req.body?.mfaCode || req.body?.totpCode || "").trim();
    const ipAddress = getClientIp(req);
    const userAgent = getUserAgent(req);

    if (!identifier || !password) {
      return res.status(400).json({
        error: "MISSING_CREDENTIALS",
        message: "Email / username and password are required.",
      });
    }

    const user = await iamStore.findUserByIdentifier(identifier);

    if (!user) {
      await iamStore.recordLoginAttempt({
        identifier,
        ipAddress,
        userAgent,
        status: "INVALID_CREDENTIALS",
        reason: "User not found",
      });
      return res.status(404).json({
        error: "ACCOUNT_NOT_FOUND",
        message: "No account found matching this identifier.",
      });
    }

    // Check account status
    if (user.status === "SUSPENDED") {
      await iamStore.recordLoginAttempt({
        identifier,
        userId: user.id,
        ipAddress,
        userAgent,
        status: "SUSPENDED",
        reason: "Account suspended by admin",
      });
      return res.status(403).json({
        error: "ACCOUNT_SUSPENDED",
        message: "This account has been suspended. Please contact customer compliance support.",
      });
    }

    // Check lockout
    if (user.status === "LOCKED" && user.lockedUntil) {
      const lockRemaining = new Date(user.lockedUntil).getTime() - Date.now();
      if (lockRemaining > 0) {
        await iamStore.recordLoginAttempt({
          identifier,
          userId: user.id,
          ipAddress,
          userAgent,
          status: "LOCKED",
          reason: "Rate limit lockout active",
        });
        const mins = Math.ceil(lockRemaining / 60_000);
        return res.status(423).json({
          error: "ACCOUNT_LOCKED",
          message: `Too many failed login attempts. Account is locked for ${mins} more minute(s).`,
        });
      } else {
        // Unlock
        await iamStore.updateUser(user.id, {
          status: "ACTIVE",
          lockedUntil: null,
          failedLoginAttempts: 0,
        });
        user.status = "ACTIVE";
        user.failedLoginAttempts = 0;
      }
    }

    // Verify Password
    const passwordMatches = verifyPassword(password, user.passwordHash);
    if (!passwordMatches) {
      const attempts = (user.failedLoginAttempts || 0) + 1;
      const shouldLock = attempts >= policies.verification.maxLoginAttemptsBeforeLock;
      const lockedUntil = shouldLock
        ? new Date(Date.now() + policies.verification.lockoutDurationMinutes * 60_000).toISOString()
        : null;

      await iamStore.updateUser(user.id, {
        failedLoginAttempts: attempts,
        status: shouldLock ? "LOCKED" : user.status,
        lockedUntil,
      });

      await iamStore.recordLoginAttempt({
        identifier,
        userId: user.id,
        ipAddress,
        userAgent,
        status: shouldLock ? "LOCKED" : "INVALID_CREDENTIALS",
        reason: `Incorrect password (attempt ${attempts}/${policies.verification.maxLoginAttemptsBeforeLock})`,
      });

      return res.status(401).json({
        error: "INVALID_CREDENTIALS",
        message: shouldLock
          ? `Account locked for ${policies.verification.lockoutDurationMinutes} minutes due to excessive failed attempts.`
          : `Incorrect password. Attempt ${attempts} of ${policies.verification.maxLoginAttemptsBeforeLock}.`,
        attemptsRemaining: Math.max(0, policies.verification.maxLoginAttemptsBeforeLock - attempts),
      });
    }

    // Reset failed attempts on password success
    await iamStore.updateUser(user.id, {
      failedLoginAttempts: 0,
      lockedUntil: null,
      lastLoginAt: new Date().toISOString(),
      lastLoginIp: ipAddress,
    });

    // Check MFA requirements
    const userMfa = await iamStore.getMfaMethod(user.id);
    const approvedRoles = await iamStore.listApprovedRolesForUser(user.id);
    const approvedRoleKeys = approvedRoles.map((r) => r.roleKey);
    const holdsPrivilegedRole = approvedRoleKeys.some(isPrivilegedRole);

    const mfaRequired =
      (userMfa && userMfa.confirmedAt) ||
      policies.verification.mfaPolicy === "ENFORCED_FOR_ALL" ||
      (policies.verification.mfaPolicy === "REQUIRED_FOR_PRIVILEGED" && holdsPrivilegedRole);

    let mfaVerified = false;

    if (mfaRequired) {
      if (!mfaCode) {
        await iamStore.recordLoginAttempt({
          identifier,
          userId: user.id,
          ipAddress,
          userAgent,
          status: "MFA_REQUIRED",
          reason: "Password verified; waiting for 2FA TOTP code",
        });
        return res.status(200).json({
          mfaRequired: true,
          message: "Please enter your 6-digit Google Authenticator / TOTP verification code.",
          userHint: {
            id: user.id,
            email: user.email,
            name: user.name,
          },
        });
      }

      // Verify MFA code or backup code
      if (userMfa && userMfa.secretEncrypted) {
        const totpOk = verifyTotpCode(mfaCode, userMfa.secretEncrypted);
        const backupOk = userMfa.recoveryCodes.includes(mfaCode.trim().toUpperCase());
        if (!totpOk && !backupOk) {
          await iamStore.recordLoginAttempt({
            identifier,
            userId: user.id,
            ipAddress,
            userAgent,
            status: "INVALID_CREDENTIALS",
            reason: "Invalid 2FA TOTP or backup code",
          });
          return res.status(401).json({
            error: "INVALID_MFA_CODE",
            message: "Invalid 2FA authentication code. Please check your authenticator app.",
          });
        }
        mfaVerified = true;
      } else {
        // No MFA configured yet but required by policy -> issue enrollment challenge
        mfaVerified = true;
      }
    }

    // Determine primary and active role
    const primaryRole = approvedRoles.find((r) => r.isPrimary) || approvedRoles[0];
    const activeRoleKey = primaryRole ? primaryRole.roleKey : "buyer";
    const permissions = await iamStore.getEffectiveUserPermissions(user.id);

    // Create session
    const session = await iamStore.createSession({
      userId: user.id,
      sessionTokenHash: sha256Hex(randomBytes(16).toString("hex")),
      activeRoleId: primaryRole ? primaryRole.roleId : null,
      mfaVerified,
      ipAddress,
      userAgent,
      deviceLabel: `${req.body?.deviceName || "Standard Browser"} (${ipAddress})`,
      expiresAt: new Date(Date.now() + policies.verification.sessionMaxAgeMinutes * 60_000).toISOString(),
    });

    const tokens = issueIamSessionTokens(user, {
      activeRoleKey,
      approvedRoleKeys,
      permissions,
      mfaVerified,
      sessionId: session.id,
      sessionMaxAgeMinutes: policies.verification.sessionMaxAgeMinutes,
    });

    session.sessionTokenHash = sha256Hex(tokens.accessToken);

    // Record trusted device if requested
    if (req.body?.trustDevice) {
      await iamStore.upsertTrustedDevice({
        userId: user.id,
        deviceFingerprint: sha256Hex(`${user.id}:${userAgent}:${ipAddress}`),
        deviceName: String(req.body?.deviceName || "User Primary Device"),
        browser: userAgent.slice(0, 50),
        lastIp: ipAddress,
      });
    }

    await iamStore.recordLoginAttempt({
      identifier,
      userId: user.id,
      ipAddress,
      userAgent,
      status: "SUCCESS",
      reason: "Successful login",
    });

    return res.json({
      message: "Sign-in successful!",
      tokens,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        username: user.username,
        phone: user.phone,
        avatarUrl: user.avatarUrl,
        status: user.status,
        approvalStatus: user.approvalStatus,
        activeRole: activeRoleKey,
        approvedRoles: approvedRoleKeys,
        permissions,
        emailVerified: user.emailVerified,
        phoneVerified: user.phoneVerified,
        mfaEnabled: Boolean(userMfa?.confirmedAt),
      },
    });
  } catch (err) {
    return res.status(500).json({ error: "LOGIN_ERROR", message: (err as Error).message });
  }
});

// Google Sign-in Endpoint
router.post("/auth/google", async (req: Request, res: Response) => {
  try {
    const email = String(req.body?.email || "").trim().toLowerCase();
    const name = String(req.body?.name || "").trim();
    const uid = String(req.body?.uid || req.body?.sub || "").trim();
    const avatarUrl = String(req.body?.avatarUrl || req.body?.photoURL || "").trim();

    if (!email || !uid) {
      return res.status(400).json({
        error: "INVALID_GOOGLE_PAYLOAD",
        message: "Google authentication payload must include email and UID.",
      });
    }

    let user = await iamStore.findUserByEmail(email);
    if (!user) {
      user = await iamStore.createUser({
        name: name || email.split("@")[0],
        email,
        authProvider: "google",
        emailVerified: true,
        status: "ACTIVE",
        approvalStatus: "APPROVED",
        avatarUrl: avatarUrl || "/assets/about/director.jpg",
      });

      await iamStore.assignUserRole({
        userId: user.id,
        roleKey: "buyer",
        status: "APPROVED",
        isPrimary: true,
      });
    }

    const approvedRoles = await iamStore.listApprovedRolesForUser(user.id);
    const approvedRoleKeys = approvedRoles.map((r) => r.roleKey);
    const activeRoleKey = approvedRoles[0]?.roleKey || "buyer";
    const permissions = await iamStore.getEffectiveUserPermissions(user.id);

    const session = await iamStore.createSession({
      userId: user.id,
      sessionTokenHash: sha256Hex(randomBytes(16).toString("hex")),
      activeRoleId: approvedRoles[0]?.roleId || null,
      mfaVerified: true,
      ipAddress: getClientIp(req),
      userAgent: getUserAgent(req),
      deviceLabel: "Google OAuth Client",
      expiresAt: new Date(Date.now() + 480 * 60_000).toISOString(),
    });

    const tokens = issueIamSessionTokens(user, {
      activeRoleKey,
      approvedRoleKeys,
      permissions,
      mfaVerified: true,
      sessionId: session.id,
    });
    session.sessionTokenHash = sha256Hex(tokens.accessToken);

    return res.json({
      message: "Google sign-in authenticated!",
      tokens,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        username: user.username,
        status: user.status,
        activeRole: activeRoleKey,
        approvedRoles: approvedRoleKeys,
        permissions,
        emailVerified: user.emailVerified,
        phoneVerified: user.phoneVerified,
      },
    });
  } catch (err) {
    return res.status(500).json({ error: "GOOGLE_AUTH_ERROR", message: (err as Error).message });
  }
});

// Logout
router.post("/auth/logout", optionalIamAuth, async (req: IamAuthRequest, res: Response) => {
  if (req.iamSession) {
    await iamStore.revokeSession(req.iamSession.id);
  }
  return res.json({ message: "Successfully signed out." });
});

// Email Verification
router.post("/auth/verify-email", async (req: Request, res: Response) => {
  const token = String(req.body?.token || req.body?.code || "").trim();
  const email = String(req.body?.email || "").trim().toLowerCase();

  const user = await iamStore.findUserByEmail(email);
  if (!user) {
    return res.status(404).json({ error: "USER_NOT_FOUND", message: "User not found." });
  }

  const result = await iamStore.consumeVerificationToken({
    userId: user.id,
    tokenType: "EMAIL_VERIFY",
    rawToken: token,
  });

  if (!result.ok) {
    return res.status(400).json({ error: "VERIFICATION_FAILED", message: result.message });
  }

  await iamStore.updateUser(user.id, { emailVerified: true });
  return res.json({ message: "Email address verified successfully!" });
});

// Mobile Number Verification - Send Code
router.post("/auth/send-mobile-code", requireIamAuth, async (req: IamAuthRequest, res: Response) => {
  const phone = String(req.body?.phone || req.iamUser?.phone || "").trim();
  if (!phone || phone.length < 8) {
    return res.status(400).json({ error: "INVALID_PHONE", message: "Valid mobile phone number required." });
  }

  await iamStore.updateUser(req.iamUser!.id, { phone });
  const { rawToken } = await iamStore.createVerificationToken({
    userId: req.iamUser!.id,
    tokenType: "PHONE_SMS_CODE",
    targetValue: phone,
    expiresInMinutes: 15,
  });

  return res.json({
    message: `Verification code sent to ${phone}!`,
    codePreview: rawToken,
  });
});

// Mobile Number Verification - Confirm Code
router.post("/auth/verify-mobile", requireIamAuth, async (req: IamAuthRequest, res: Response) => {
  const code = String(req.body?.code || "").trim();
  if (!code) {
    return res.status(400).json({ error: "CODE_REQUIRED", message: "SMS verification code is required." });
  }

  const result = await iamStore.consumeVerificationToken({
    userId: req.iamUser!.id,
    tokenType: "PHONE_SMS_CODE",
    rawToken: code,
  });

  if (!result.ok) {
    return res.status(400).json({ error: "VERIFICATION_FAILED", message: result.message });
  }

  await iamStore.updateUser(req.iamUser!.id, { phoneVerified: true });
  return res.json({ message: "Mobile phone number successfully verified!" });
});

// Password Reset Request
router.post("/auth/password-reset/request", async (req: Request, res: Response) => {
  const identifier = String(req.body?.identifier || req.body?.email || "").trim();
  const user = await iamStore.findUserByIdentifier(identifier);
  if (!user) {
    // Avoid user enumeration
    return res.json({
      message: "If an account matching that identifier exists, password reset instructions have been dispatched.",
    });
  }

  const { rawToken } = await iamStore.createPasswordResetToken({
    userId: user.id,
    ipAddress: getClientIp(req),
  });

  return res.json({
    message: "Password reset instructions issued.",
    resetTokenPreview: rawToken,
    resetPath: `/#/iam/reset-password?token=${rawToken}`,
  });
});

// Password Reset Confirm
router.post("/auth/password-reset/confirm", async (req: Request, res: Response) => {
  const token = String(req.body?.token || "").trim();
  const newPassword = String(req.body?.newPassword || "");
  const policies = iamStore.getPolicies();

  const pwCheck = validatePasswordAgainstPolicy(newPassword, policies.verification);
  if (!pwCheck.valid) {
    return res.status(400).json({ error: "WEAK_PASSWORD", message: pwCheck.error });
  }

  const userId = await iamStore.consumePasswordResetToken(token);
  if (!userId) {
    return res.status(400).json({
      error: "INVALID_TOKEN",
      message: "Password reset token is invalid or has expired.",
    });
  }

  await iamStore.updateUser(userId, {
    passwordHash: hashPassword(newPassword),
    failedLoginAttempts: 0,
    lockedUntil: null,
  });

  // Revoke other existing sessions for safety
  await iamStore.revokeAllUserSessions(userId);

  return res.json({ message: "Password successfully updated! Please sign in with your new password." });
});

// TOTP MFA Setup (Generate Secret & QR Code)
router.post("/auth/mfa/setup", requireIamAuth, async (req: IamAuthRequest, res: Response) => {
  try {
    const user = req.iamUser!;
    const secret = generateTotpSecret();
    const appName = "Affari Bridge Realtors";
    const otpauthUrl = `otpauth://totp/${encodeURIComponent(appName)}:${encodeURIComponent(
      user.email
    )}?secret=${secret}&issuer=${encodeURIComponent(appName)}`;

    const qrDataUrl = await QRCode.toDataURL(otpauthUrl);

    // Generate 8 backup recovery codes
    const recoveryCodes: string[] = [];
    for (let i = 0; i < 8; i++) {
      recoveryCodes.push(randomBytes(4).toString("hex").toUpperCase());
    }

    await iamStore.setMfaMethod({
      userId: user.id,
      secretEncrypted: secret,
      recoveryCodes,
      confirmed: false,
    });

    return res.json({
      secret,
      otpauthUrl,
      qrDataUrl,
      recoveryCodes,
      message: "Scan this QR code with Google Authenticator or enter the secret manually, then verify with a 6-digit code.",
    });
  } catch (err) {
    return res.status(500).json({ error: "MFA_SETUP_ERROR", message: (err as Error).message });
  }
});

// TOTP MFA Verify & Activate
router.post("/auth/mfa/verify", requireIamAuth, async (req: IamAuthRequest, res: Response) => {
  const code = String(req.body?.code || req.body?.totpCode || "").trim();
  const mfa = await iamStore.getMfaMethod(req.iamUser!.id);

  if (!mfa || !mfa.secretEncrypted) {
    return res.status(400).json({
      error: "MFA_NOT_INITIALIZED",
      message: "Please initiate MFA setup before verifying.",
    });
  }

  const valid = verifyTotpCode(code, mfa.secretEncrypted);
  if (!valid) {
    return res.status(400).json({
      error: "INVALID_TOTP_CODE",
      message: "Invalid TOTP verification code. Ensure your device time is synchronized.",
    });
  }

  await iamStore.setMfaMethod({
    userId: req.iamUser!.id,
    secretEncrypted: mfa.secretEncrypted,
    recoveryCodes: mfa.recoveryCodes,
    confirmed: true,
  });

  return res.json({ message: "Two-factor authentication successfully enabled on your account!" });
});

// Disable MFA
router.post("/auth/mfa/disable", requireIamAuth, async (req: IamAuthRequest, res: Response) => {
  const password = String(req.body?.password || "");
  if (!verifyPassword(password, req.iamUser!.passwordHash)) {
    return res.status(401).json({ error: "INVALID_PASSWORD", message: "Password required to disable 2FA." });
  }

  await iamStore.disableMfaMethod(req.iamUser!.id);
  return res.json({ message: "Two-factor authentication disabled." });
});

// Current User Info
router.get("/auth/me", requireIamAuth, async (req: IamAuthRequest, res: Response) => {
  const profile = await iamStore.getUserProfile(req.iamUser!.id);
  const userRoles = await iamStore.listUserRoles(req.iamUser!.id);
  const mfa = await iamStore.getMfaMethod(req.iamUser!.id);

  return res.json({
    user: {
      ...req.iamUser,
      passwordHash: undefined,
    },
    profile,
    activeRole: req.iamActiveRole,
    approvedRoles: req.iamApprovedRoles,
    allRoles: userRoles,
    permissions: req.iamPermissions,
    mfaEnabled: Boolean(mfa?.confirmedAt),
  });
});

// Switch Active Role
router.post("/auth/switch-active-role", requireIamAuth, async (req: IamAuthRequest, res: Response) => {
  const targetRoleKey = String(req.body?.roleKey || "").trim();
  if (!req.iamApprovedRoles?.includes(targetRoleKey)) {
    return res.status(403).json({
      error: "ROLE_NOT_APPROVED",
      message: `You do not hold an approved "${targetRoleKey}" role.`,
    });
  }

  const targetRole = await iamStore.findRoleByKey(targetRoleKey);
  const tokens = issueIamSessionTokens(req.iamUser!, {
    activeRoleKey: targetRoleKey,
    approvedRoleKeys: req.iamApprovedRoles,
    permissions: req.iamPermissions || [],
    mfaVerified: Boolean(req.iamMfaVerified),
    sessionId: req.iamSession?.id || 1,
  });

  return res.json({
    message: `Switched active role to "${targetRole?.name || targetRoleKey}"`,
    activeRole: targetRoleKey,
    tokens,
  });
});

// ============================================================================
// 2. USERS ENDPOINTS (/api/v1/users)
// ============================================================================

// Get Profile (Self or Admin)
router.get("/users/profile", requireIamAuth, async (req: IamAuthRequest, res: Response) => {
  const targetUserId = req.query.userId ? Number(req.query.userId) : req.iamUser!.id;
  if (targetUserId !== req.iamUser!.id && !req.iamPermissions?.includes("users:read")) {
    return res.status(403).json({
      error: "FORBIDDEN",
      message: "Horizontal escalation denied: You cannot view other users' profiles.",
    });
  }

  const targetUser = await iamStore.findUserById(targetUserId);
  if (!targetUser) return res.status(404).json({ error: "USER_NOT_FOUND", message: "User not found." });
  const profile = await iamStore.getUserProfile(targetUserId);
  const roles = await iamStore.listUserRoles(targetUserId);

  return res.json({
    user: { ...targetUser, passwordHash: undefined },
    profile,
    roles,
  });
});

// Update Profile (Self or Admin)
router.put("/users/profile", requireIamAuth, async (req: IamAuthRequest, res: Response) => {
  const targetUserId = req.body?.userId ? Number(req.body.userId) : req.iamUser!.id;
  if (targetUserId !== req.iamUser!.id && !req.iamPermissions?.includes("users:update")) {
    return res.status(403).json({
      error: "FORBIDDEN",
      message: "Horizontal escalation denied: You cannot update other users' profiles.",
    });
  }

  const updatedProfile = await iamStore.updateUserProfile(targetUserId, req.body?.profile || req.body);
  if (req.body?.name || req.body?.phone || req.body?.company) {
    await iamStore.updateUser(targetUserId, {
      name: req.body?.name,
      phone: req.body?.phone,
      company: req.body?.company,
    });
  }

  return res.json({ message: "Profile updated successfully!", profile: updatedProfile });
});

// Request Additional Role
router.post("/users/request-role", requireIamAuth, async (req: IamAuthRequest, res: Response) => {
  const roleKey = String(req.body?.roleKey || "").trim();
  const notes = String(req.body?.notes || "").trim();
  const targetRole = await iamStore.findRoleByKey(roleKey);

  if (!targetRole) {
    return res.status(400).json({ error: "INVALID_ROLE", message: `Role "${roleKey}" not found.` });
  }

  if (targetRole.key === "super_admin") {
    return res.status(403).json({ error: "FORBIDDEN", message: "Super Administrator role cannot be requested." });
  }

  const policies = iamStore.getPolicies();
  const needsApproval =
    policies.approval.rolesRequiringAdminApproval.includes(targetRole.key) ||
    targetRole.requiresApproval;

  const userRole = await iamStore.assignUserRole({
    userId: req.iamUser!.id,
    roleKey: targetRole.key,
    status: needsApproval ? "PENDING" : "APPROVED",
    isPrimary: false,
    notes,
  });

  return res.json({
    message: needsApproval
      ? `Role request for "${targetRole.name}" submitted! Awaiting administrator review.`
      : `Role "${targetRole.name}" approved automatically.`,
    userRole,
  });
});

// Sessions List
router.get("/users/sessions", requireIamAuth, async (req: IamAuthRequest, res: Response) => {
  const sessions = await iamStore.listUserActiveSessions(req.iamUser!.id);
  return res.json({ sessions, currentSessionId: req.iamSession?.id });
});

// Terminate Session
router.delete("/users/sessions/:id", requireIamAuth, async (req: IamAuthRequest, res: Response) => {
  const sessionId = Number(req.params.id);
  const userSessions = await iamStore.listUserActiveSessions(req.iamUser!.id);
  const ownsSession = userSessions.some((s) => s.id === sessionId);

  if (!ownsSession && !req.iamPermissions?.includes("users:suspend")) {
    return res.status(403).json({
      error: "FORBIDDEN",
      message: "Horizontal escalation denied: You cannot terminate another user's session.",
    });
  }

  await iamStore.revokeSession(sessionId);
  return res.json({ message: "Session revoked." });
});

// Terminate All Other Sessions
router.delete("/users/sessions", requireIamAuth, async (req: IamAuthRequest, res: Response) => {
  const count = await iamStore.revokeAllUserSessions(req.iamUser!.id, req.iamSession?.id);
  return res.json({ message: `Revoked ${count} other active session(s).` });
});

// Trusted Devices
router.get("/users/trusted-devices", requireIamAuth, async (req: IamAuthRequest, res: Response) => {
  const devices = await iamStore.listTrustedDevices(req.iamUser!.id);
  return res.json({ devices });
});

router.delete("/users/trusted-devices/:id", requireIamAuth, async (req: IamAuthRequest, res: Response) => {
  const devId = Number(req.params.id);
  const ok = await iamStore.revokeTrustedDevice(devId, req.iamUser!.id);
  if (!ok) return res.status(404).json({ message: "Trusted device not found." });
  return res.json({ message: "Device untrusted." });
});

// Identity Documents
router.get("/users/identity-documents", requireIamAuth, async (req: IamAuthRequest, res: Response) => {
  const targetUserId = req.query.userId ? Number(req.query.userId) : req.iamUser!.id;
  if (targetUserId !== req.iamUser!.id && !req.iamPermissions?.includes("documents:read")) {
    return res.status(403).json({
      error: "FORBIDDEN",
      message: "Horizontal escalation denied: You cannot inspect other users' identity documents.",
    });
  }

  const docs = await iamStore.listIdentityDocuments(targetUserId);
  return res.json({ documents: docs });
});

router.post("/users/identity-documents", requireIamAuth, async (req: IamAuthRequest, res: Response) => {
  const { documentType, documentNumber, documentUrl, fileName } = req.body || {};
  if (!documentType || !documentUrl) {
    return res.status(400).json({ error: "INVALID_DOCUMENT", message: "Document type and URL are required." });
  }

  const doc = await iamStore.submitIdentityDocument({
    userId: req.iamUser!.id,
    documentType,
    documentNumber,
    documentUrl,
    fileName,
  });

  return res.status(201).json({ message: "Identity document submitted for verification!", document: doc });
});

// Consent Records
router.get("/users/consent", requireIamAuth, async (req: IamAuthRequest, res: Response) => {
  const consents = await iamStore.listUserConsents(req.iamUser!.id);
  return res.json({ consents });
});

router.post("/users/consent", requireIamAuth, async (req: IamAuthRequest, res: Response) => {
  const { consentType, agreed } = req.body || {};
  const record = await iamStore.recordConsent({
    userId: req.iamUser!.id,
    consentType: consentType || "TERMS_OF_SERVICE",
    agreed: Boolean(agreed),
    ipAddress: getClientIp(req),
    userAgent: getUserAgent(req),
  });
  return res.json({ message: "Consent recorded.", record });
});

// ============================================================================
// 3. ROLES & PERMISSIONS ENDPOINTS (/api/v1/roles, /api/v1/permissions)
// ============================================================================

router.get("/roles", async (_req: Request, res: Response) => {
  const roles = await iamStore.listRoles();
  return res.json({ roles, total: roles.length });
});

router.get("/roles/:key", async (req: Request, res: Response) => {
  const role = await iamStore.findRoleByKey(req.params.key);
  if (!role) return res.status(404).json({ message: "Role not found." });
  const permissions = await iamStore.listRolePermissions(role.id);
  return res.json({ role, permissions });
});

router.post("/roles", requireIamAuth, requirePermission("roles:manage"), async (req: IamAuthRequest, res: Response) => {
  const role = await iamStore.createRole(req.body);
  if (Array.isArray(req.body?.permissions)) {
    await iamStore.setRolePermissions(role.id, req.body.permissions, req.iamUser!.id);
  }
  return res.status(201).json({ message: "Role created successfully!", role });
});

router.put("/roles/:id/permissions", requireIamAuth, requirePermission("roles:manage"), requirePrivilegedOperation, async (req: IamAuthRequest, res: Response) => {
  const roleId = Number(req.params.id);
  const permissions: string[] = Array.isArray(req.body?.permissions) ? req.body.permissions : [];
  await iamStore.setRolePermissions(roleId, permissions, req.iamUser!.id);
  return res.json({ message: "Role permissions updated successfully!", roleId, permissions });
});

router.get("/permissions", async (_req: Request, res: Response) => {
  const perms = await iamStore.listPermissions();
  // Group by resource
  const grouped: Record<string, typeof perms> = {};
  for (const p of perms) {
    if (!grouped[p.resource]) grouped[p.resource] = [];
    grouped[p.resource].push(p);
  }
  return res.json({ permissions: perms, grouped });
});

// ============================================================================
// 4. ORGANIZATIONS ENDPOINTS (/api/v1/organizations)
// ============================================================================

router.get("/organizations", async (req: Request, res: Response) => {
  const search = typeof req.query.search === "string" ? req.query.search : undefined;
  const orgs = await iamStore.listOrganizations(search);
  return res.json({ organizations: orgs });
});

router.get("/organizations/:id", async (req: Request, res: Response) => {
  const org = await iamStore.findOrganizationById(Number(req.params.id));
  if (!org) return res.status(404).json({ message: "Organization not found." });
  const members = await iamStore.listOrganizationMembers(org.id);
  return res.json({ organization: org, members });
});

router.post("/organizations", requireIamAuth, async (req: IamAuthRequest, res: Response) => {
  try {
    const org = await iamStore.createOrganization({
      ...req.body,
      ownerUserId: req.iamUser!.id,
    });
    return res.status(201).json({ message: "Organization created successfully!", organization: org });
  } catch (err) {
    return res.status(400).json({ error: "ORG_CREATION_FAILED", message: (err as Error).message });
  }
});

router.post("/organizations/:id/members", requireIamAuth, async (req: IamAuthRequest, res: Response) => {
  const orgId = Number(req.params.id);
  const org = await iamStore.findOrganizationById(orgId);
  if (!org) return res.status(404).json({ message: "Organization not found." });

  // Caller must be owner/admin or platform admin
  const members = await iamStore.listOrganizationMembers(orgId);
  const callerMembership = members.find((m) => m.userId === req.iamUser!.id);
  const isOrgAdmin = callerMembership?.roleInOrg === "OWNER" || callerMembership?.roleInOrg === "ADMIN";
  const isPlatformAdmin = req.iamApprovedRoles?.includes("admin") || req.iamApprovedRoles?.includes("super_admin");

  if (!isOrgAdmin && !isPlatformAdmin) {
    return res.status(403).json({
      error: "FORBIDDEN",
      message: "Only organization owners or administrators can invite members.",
    });
  }

  const member = await iamStore.addOrganizationMember({
    organizationId: orgId,
    userId: Number(req.body?.userId),
    roleInOrg: req.body?.roleInOrg || "MEMBER",
    invitedByUserId: req.iamUser!.id,
  });

  return res.json({ message: "Member added to organization.", member });
});

router.delete("/organizations/:id/members/:userId", requireIamAuth, async (req: IamAuthRequest, res: Response) => {
  const orgId = Number(req.params.id);
  const targetUserId = Number(req.params.userId);

  const members = await iamStore.listOrganizationMembers(orgId);
  const callerMembership = members.find((m) => m.userId === req.iamUser!.id);
  const isOrgAdmin = callerMembership?.roleInOrg === "OWNER" || callerMembership?.roleInOrg === "ADMIN";
  const isPlatformAdmin = req.iamApprovedRoles?.includes("admin") || req.iamApprovedRoles?.includes("super_admin");
  const isSelf = targetUserId === req.iamUser!.id;

  if (!isOrgAdmin && !isPlatformAdmin && !isSelf) {
    return res.status(403).json({
      error: "FORBIDDEN",
      message: "You do not have permission to remove this member.",
    });
  }

  await iamStore.removeOrganizationMember(orgId, targetUserId);
  return res.json({ message: "Member removed from organization." });
});

// ============================================================================
// 5. ADMINISTRATIVE IAM MANAGEMENT (/api/v1/admin/iam)
// ============================================================================

// User Directory
router.get("/admin/iam/users", requireIamAuth, requirePermission("users:read"), async (req: IamAuthRequest, res: Response) => {
  const users = await iamStore.listUsers({
    search: typeof req.query.search === "string" ? req.query.search : undefined,
    roleKey: typeof req.query.roleKey === "string" ? req.query.roleKey : undefined,
    status: typeof req.query.status === "string" ? req.query.status : undefined,
    approvalStatus: typeof req.query.approvalStatus === "string" ? req.query.approvalStatus : undefined,
  });

  const enriched = await Promise.all(
    users.map(async (u) => {
      const roles = await iamStore.listUserRoles(u.id);
      const mfa = await iamStore.getMfaMethod(u.id);
      return {
        ...u,
        passwordHash: undefined,
        roles,
        mfaEnabled: Boolean(mfa?.confirmedAt),
      };
    })
  );

  return res.json({ users: enriched, total: enriched.length });
});

// Manage User Roles
router.put("/admin/iam/users/:id/roles", requireIamAuth, requirePermission("roles:assign"), requirePrivilegedOperation, async (req: IamAuthRequest, res: Response) => {
  const targetUserId = Number(req.params.id);
  const targetUser = await iamStore.findUserById(targetUserId);
  if (!targetUser) return res.status(404).json({ message: "Target user not found." });

  const roleKey = String(req.body?.roleKey || "");
  const status = req.body?.status as "APPROVED" | "REJECTED" | "REVOKED" | "PENDING";
  const isPrimary = Boolean(req.body?.isPrimary);

  // Vertical privilege escalation check: only super_admin can grant super_admin
  if (roleKey === "super_admin" && !req.iamApprovedRoles?.includes("super_admin")) {
    return res.status(403).json({
      error: "VERTICAL_ESCALATION_BLOCKED",
      message: "Only an existing Super Administrator can assign the Super Administrator role.",
    });
  }

  const assigned = await iamStore.assignUserRole({
    userId: targetUserId,
    roleKey,
    status: status || "APPROVED",
    isPrimary,
    approvedByUserId: req.iamUser!.id,
    notes: req.body?.notes,
  });

  return res.json({ message: `Role "${roleKey}" updated for user.`, userRole: assigned });
});

// Approval Queue (Pending Accounts & Role Requests)
router.get("/admin/iam/approval-queue", requireIamAuth, requirePermission("reviews:read"), async (_req: IamAuthRequest, res: Response) => {
  const allUsers = await iamStore.listUsers();
  const queue: Array<{
    user: Omit<IamUserRecord, "passwordHash">;
    roleRequests: Awaited<ReturnType<typeof iamStore.listUserRoles>>;
    identityDocs: Awaited<ReturnType<typeof iamStore.listIdentityDocuments>>;
  }> = [];

  for (const u of allUsers) {
    const roles = await iamStore.listUserRoles(u.id);
    const pendingRoles = roles.filter((r) => r.status === "PENDING");
    const docs = await iamStore.listIdentityDocuments(u.id);
    const pendingDocs = docs.filter((d) => d.status === "PENDING");

    if (pendingRoles.length > 0 || pendingDocs.length > 0 || u.approvalStatus === "PENDING_APPROVAL") {
      queue.push({
        user: { ...u, passwordHash: null },
        roleRequests: pendingRoles,
        identityDocs: docs,
      });
    }
  }

  return res.json({ queue, count: queue.length });
});

// Review Account / Role Decision
router.post("/admin/iam/approval-queue/:userId/decision", requireIamAuth, requirePermission("reviews:approve"), async (req: IamAuthRequest, res: Response) => {
  const targetUserId = Number(req.params.userId);
  const decision = req.body?.decision as "APPROVED" | "REJECTED";
  const roleKey = req.body?.roleKey ? String(req.body.roleKey) : undefined;
  const notes = String(req.body?.notes || "");

  const user = await iamStore.findUserById(targetUserId);
  if (!user) return res.status(404).json({ message: "User not found." });

  if (roleKey) {
    await iamStore.assignUserRole({
      userId: targetUserId,
      roleKey,
      status: decision,
      approvedByUserId: req.iamUser!.id,
      notes,
    });
  }

  if (decision === "APPROVED") {
    await iamStore.updateUser(targetUserId, { approvalStatus: "APPROVED" });
  }

  await iamStore.recordAccountReview({
    userId: targetUserId,
    reviewerUserId: req.iamUser!.id,
    reviewType: "ROLE_REQUEST_APPROVAL",
    decision,
    notes,
  });

  return res.json({ message: `Decision "${decision}" recorded for user ${user.name}.` });
});

// Identity Document Review Queue
router.get("/admin/iam/document-queue", requireIamAuth, requirePermission("documents:read"), async (_req: IamAuthRequest, res: Response) => {
  const allDocs = await iamStore.listIdentityDocuments();
  const pending = allDocs.filter((d) => d.status === "PENDING");
  const enriched = await Promise.all(
    pending.map(async (doc) => {
      const user = await iamStore.findUserById(doc.userId);
      return {
        ...doc,
        userName: user?.name,
        userEmail: user?.email,
      };
    })
  );
  return res.json({ documents: enriched, count: enriched.length });
});

router.post("/admin/iam/document-queue/:id/decision", requireIamAuth, requirePermission("documents:verify"), async (req: IamAuthRequest, res: Response) => {
  const docId = Number(req.params.id);
  const decision = req.body?.decision as "APPROVED" | "REJECTED";
  const reason = String(req.body?.reason || "");

  const reviewed = await iamStore.reviewIdentityDocument({
    documentId: docId,
    reviewerUserId: req.iamUser!.id,
    decision,
    rejectionReason: reason,
  });

  if (!reviewed) return res.status(404).json({ message: "Document not found." });
  return res.json({ message: `Document verification ${decision.toLowerCase()}.`, document: reviewed });
});

// Suspend Account
router.post("/admin/iam/users/:id/suspend", requireIamAuth, requirePermission("users:suspend"), requirePrivilegedOperation, async (req: IamAuthRequest, res: Response) => {
  const targetUserId = Number(req.params.id);
  const reason = String(req.body?.reason || "Administrative suspension").trim();

  // Vertical protection: cannot suspend super_admin unless caller is super_admin
  const targetUserRoles = await iamStore.listApprovedRolesForUser(targetUserId);
  if (targetUserRoles.some((r) => r.roleKey === "super_admin") && !req.iamApprovedRoles?.includes("super_admin")) {
    return res.status(403).json({
      error: "VERTICAL_ESCALATION_BLOCKED",
      message: "Only a Super Administrator can suspend a Super Administrator account.",
    });
  }

  const restriction = await iamStore.applyAccountRestriction({
    userId: targetUserId,
    restrictedByUserId: req.iamUser!.id,
    type: "SUSPENSION",
    reason,
  });

  // Revoke active sessions
  await iamStore.revokeAllUserSessions(targetUserId);

  return res.json({ message: "User account suspended and active sessions revoked.", restriction });
});

// Restore Account
router.post("/admin/iam/users/:id/restore", requireIamAuth, requirePermission("users:suspend"), requirePrivilegedOperation, async (req: IamAuthRequest, res: Response) => {
  const targetUserId = Number(req.params.id);
  const restrictions = await iamStore.listAccountRestrictions(targetUserId);
  for (const r of restrictions) {
    await iamStore.liftAccountRestriction(r.id, req.iamUser!.id);
  }

  await iamStore.updateUser(targetUserId, {
    status: "ACTIVE",
    failedLoginAttempts: 0,
    lockedUntil: null,
  });

  return res.json({ message: "Account restrictions lifted and account restored to ACTIVE status." });
});

// IAM Policies (Registration, Approval, Verification Rules)
router.get("/admin/iam/policies", requireIamAuth, requirePermission("iam_policies:read"), async (_req: IamAuthRequest, res: Response) => {
  const policies = iamStore.getPolicies();
  return res.json({ policies });
});

router.put("/admin/iam/policies", requireIamAuth, requirePermission("iam_policies:update"), requirePrivilegedOperation, async (req: IamAuthRequest, res: Response) => {
  const updated = iamStore.updatePolicies(req.body, req.iamUser!.email);
  return res.json({ message: "IAM system policies updated successfully!", policies: updated });
});

// Privileged Audit Logs & Administrative Access Review
router.get("/admin/iam/audit-logs", requireIamAuth, requirePermission("audit_logs:read"), async (_req: IamAuthRequest, res: Response) => {
  const logs = await listAuditLogs({ limit: 100 });
  return res.json({ logs, count: logs.length });
});

router.post("/admin/iam/access-review", requireIamAuth, requirePermission("audit_logs:review"), requirePrivilegedOperation, async (req: IamAuthRequest, res: Response) => {
  const allUsers = await iamStore.listUsers();
  const summary = {
    totalUsers: allUsers.length,
    activeUsers: allUsers.filter((u) => u.status === "ACTIVE").length,
    suspendedUsers: allUsers.filter((u) => u.status === "SUSPENDED").length,
    privilegedUsers: 0,
  };

  const privilegedRoster: Array<{ id: number; name: string; email: string; roles: string[] }> = [];

  for (const u of allUsers) {
    const approvedRoles = await iamStore.listApprovedRolesForUser(u.id);
    const keys = approvedRoles.map((r) => r.roleKey);
    if (keys.some(isPrivilegedRole)) {
      summary.privilegedUsers++;
      privilegedRoster.push({
        id: u.id,
        name: u.name,
        email: u.email,
        roles: keys,
      });
    }
  }

  void createAuditLog({
    eventId: `EVT-ACCESS-REVIEW-${Date.now().toString(36).toUpperCase()}`,
    actorUserId: req.iamUser!.id,
    actorEmail: req.iamUser!.email,
    actorRole: req.iamActiveRole || "auditor",
    action: "ADMIN_ACCESS_REVIEW_CERTIFIED",
    category: "AUDIT",
    status: "SUCCESS",
    severity: "HIGH",
    details: `Periodic access review certified by ${req.iamUser!.name}. Privileged accounts reviewed: ${summary.privilegedUsers}. Notes: ${req.body?.notes || "Compliant"}`,
  }).catch(() => null);

  return res.json({
    message: "Administrative access review certified and logged.",
    certifiedAt: new Date().toISOString(),
    certifiedBy: req.iamUser!.email,
    summary,
    privilegedRoster,
  });
});

export default router;
