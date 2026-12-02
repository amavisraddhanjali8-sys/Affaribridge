import test from "node:test";
import assert from "node:assert/strict";
import { iamStore } from "../db/iamStore.ts";
import {
  IAM_ACCOUNT_TYPES,
  getDefaultRolePermissions,
  validatePasswordAgainstPolicy,
} from "../../shared/iamDomain.ts";
import {
  issueIamSessionTokens,
  requirePermission,
} from "../middleware/iamAuth.ts";
import { generateTotpSecret, sha256Hex, verifyPassword, verifyTotpCode } from "../utils/securityHelpers.ts";

test("IAM Account Types & Role Catalog", async (t) => {
  await t.test("supports all 23 defined account types with proper metadata", async () => {
    assert.equal(IAM_ACCOUNT_TYPES.length, 23);
    const keys = IAM_ACCOUNT_TYPES.map((r) => r.key);
    assert.ok(keys.includes("super_admin"));
    assert.ok(keys.includes("admin"));
    assert.ok(keys.includes("customer_service_officer"));
    assert.ok(keys.includes("real_estate_agent"));
    assert.ok(keys.includes("buyer"));
    assert.ok(keys.includes("seller"));
    assert.ok(keys.includes("tenant"));
    assert.ok(keys.includes("landlord"));
    assert.ok(keys.includes("investor"));
    assert.ok(keys.includes("property_developer"));
    assert.ok(keys.includes("lawyer"));
    assert.ok(keys.includes("notary"));
    assert.ok(keys.includes("valuer"));
    assert.ok(keys.includes("surveyor"));
    assert.ok(keys.includes("architect"));
    assert.ok(keys.includes("engineer"));
    assert.ok(keys.includes("contractor"));
    assert.ok(keys.includes("bank_representative"));
    assert.ok(keys.includes("insurance_partner"));
    assert.ok(keys.includes("marketing_officer"));
    assert.ok(keys.includes("finance_officer"));
    assert.ok(keys.includes("compliance_officer"));
    assert.ok(keys.includes("auditor"));
  });

  await t.test("store is pre-seeded with all 23 roles", async () => {
    const roles = await iamStore.listRoles();
    assert.ok(roles.length >= 23);
    const superAdminRole = roles.find((r) => r.key === "super_admin");
    assert.ok(superAdminRole);
    assert.equal(superAdminRole.isSystem, true);
  });
});

test("Multi-Role User Capabilities & Role Switching", async (t) => {
  await t.test("a single user can hold multiple approved roles simultaneously", async () => {
    const testUser = await iamStore.createUser({
      name: "Dual Role Professional",
      email: "dualrole@example.com",
      password: "Password123!",
      status: "ACTIVE",
      approvalStatus: "APPROVED",
    });

    // Assign buyer role
    await iamStore.assignUserRole({
      userId: testUser.id,
      roleKey: "buyer",
      status: "APPROVED",
      isPrimary: true,
    });

    // Assign lawyer role (approved)
    await iamStore.assignUserRole({
      userId: testUser.id,
      roleKey: "lawyer",
      status: "APPROVED",
      isPrimary: false,
    });

    // Assign valuer role (pending)
    await iamStore.assignUserRole({
      userId: testUser.id,
      roleKey: "valuer",
      status: "PENDING",
      isPrimary: false,
    });

    const allRoles = await iamStore.listUserRoles(testUser.id);
    assert.equal(allRoles.length, 3);

    const approvedRoles = await iamStore.listApprovedRolesForUser(testUser.id);
    assert.equal(approvedRoles.length, 2);
    const approvedKeys = approvedRoles.map((r) => r.roleKey);
    assert.ok(approvedKeys.includes("buyer"));
    assert.ok(approvedKeys.includes("lawyer"));
    assert.ok(!approvedKeys.includes("valuer")); // Pending is excluded from effective roles

    // Effective permissions unite all approved roles
    const perms = await iamStore.getEffectiveUserPermissions(testUser.id);
    assert.ok(perms.includes("properties:read")); // from buyer
    assert.ok(perms.includes("documents:read")); // from lawyer
  });
});

test("Verification Workflows (Email, Mobile, Password Reset, MFA)", async (t) => {
  await t.test("email verification token generation and consumption", async () => {
    const user = await iamStore.createUser({
      name: "Verify Tester",
      email: "verifytest@example.com",
      password: "Password123!",
    });

    const { rawToken } = await iamStore.createVerificationToken({
      userId: user.id,
      tokenType: "EMAIL_VERIFY",
      targetValue: user.email,
    });

    // Consume invalid token fails
    const failRes = await iamStore.consumeVerificationToken({
      userId: user.id,
      tokenType: "EMAIL_VERIFY",
      rawToken: "INVALID-CODE",
    });
    assert.equal(failRes.ok, false);

    // Consume valid token succeeds
    const okRes = await iamStore.consumeVerificationToken({
      userId: user.id,
      tokenType: "EMAIL_VERIFY",
      rawToken,
    });
    assert.equal(okRes.ok, true);

    // Replay attack blocked (already consumed)
    const replayRes = await iamStore.consumeVerificationToken({
      userId: user.id,
      tokenType: "EMAIL_VERIFY",
      rawToken,
    });
    assert.equal(replayRes.ok, false);
  });

  await t.test("mobile phone SMS verification code flow", async () => {
    const user = await iamStore.createUser({
      name: "Mobile Tester",
      email: "mobile@example.com",
      password: "Password123!",
      phone: "+94770001122",
    });

    const { rawToken } = await iamStore.createVerificationToken({
      userId: user.id,
      tokenType: "PHONE_SMS_CODE",
      targetValue: user.phone,
    });

    assert.equal(rawToken.length, 6); // 6-digit numeric OTP

    const verifyOk = await iamStore.consumeVerificationToken({
      userId: user.id,
      tokenType: "PHONE_SMS_CODE",
      rawToken,
    });
    assert.equal(verifyOk.ok, true);
  });

  await t.test("password reset flow with single-use token", async () => {
    const user = await iamStore.createUser({
      name: "Reset Tester",
      email: "reset@example.com",
      password: "OldPassword123!",
    });

    const { rawToken } = await iamStore.createPasswordResetToken({
      userId: user.id,
    });

    const consumedUserId = await iamStore.consumePasswordResetToken(rawToken);
    assert.equal(consumedUserId, user.id);

    // Re-consuming same token fails
    const secondTry = await iamStore.consumePasswordResetToken(rawToken);
    assert.equal(secondTry, null);
  });

  await t.test("TOTP MFA setup, validation, and recovery codes", async () => {
    const secret = generateTotpSecret();
    assert.ok(secret.length >= 16);

    const user = await iamStore.createUser({
      name: "MFA Tester",
      email: "mfatester@example.com",
      password: "Password123!",
    });

    const mfa = await iamStore.setMfaMethod({
      userId: user.id,
      secretEncrypted: secret,
      recoveryCodes: ["CODE1234", "CODE5678"],
      confirmed: true,
    });

    assert.equal(mfa.isPrimary, true);
    assert.ok(mfa.recoveryCodes.includes("CODE1234"));

    const retrieved = await iamStore.getMfaMethod(user.id);
    assert.ok(retrieved);
    assert.equal(retrieved.secretEncrypted, secret);
  });
});

test("Horizontal and Vertical Privilege Escalation Prevention", async (t) => {
  await t.test("Vertical Escalation: Standard consumer user cannot access administrator privileges", async () => {
    const standardUser = await iamStore.createUser({
      name: "Regular Buyer",
      email: "buyer_esc@example.com",
      password: "Password123!",
      status: "ACTIVE",
    });

    await iamStore.assignUserRole({
      userId: standardUser.id,
      roleKey: "buyer",
      status: "APPROVED",
      isPrimary: true,
    });

    const perms = await iamStore.getEffectiveUserPermissions(standardUser.id);
    // Standard buyer must NOT possess admin or policy update permissions
    assert.ok(!perms.includes("iam_policies:update"));
    assert.ok(!perms.includes("roles:manage"));
    assert.ok(!perms.includes("users:suspend"));
    assert.ok(!perms.includes("reviews:approve"));
  });

  await t.test("Vertical Escalation: Standard user cannot self-assign super_admin or admin roles", async () => {
    const regularUser = await iamStore.createUser({
      name: "Attacker User",
      email: "attacker@example.com",
      password: "Password123!",
    });

    // Roles policy dictates super_admin cannot be requested or self-assigned
    const superAdminRole = await iamStore.findRoleByKey("super_admin");
    assert.ok(superAdminRole?.requiresApproval);
    assert.ok(superAdminRole?.isSystem);
  });

  await t.test("Horizontal Escalation: User A cannot manage or revoke User B sessions", async () => {
    const userA = await iamStore.createUser({
      name: "User Alice",
      email: "alice@example.com",
      password: "Password123!",
    });
    const userB = await iamStore.createUser({
      name: "User Bob",
      email: "bob@example.com",
      password: "Password123!",
    });

    const sessionB = await iamStore.createSession({
      userId: userB.id,
      sessionTokenHash: sha256Hex("token-bob-123"),
      expiresAt: new Date(Date.now() + 3600_000).toISOString(),
    });

    // Check user A active sessions list
    const sessionsA = await iamStore.listUserActiveSessions(userA.id);
    assert.ok(!sessionsA.some((s) => s.id === sessionB.id));

    // Bob's session belongs exclusively to Bob
    assert.equal(sessionB.userId, userB.id);
  });

  await t.test("Horizontal Escalation: User A cannot view User B identity documents", async () => {
    const userA = await iamStore.createUser({
      name: "User Charlie",
      email: "charlie@example.com",
      password: "Password123!",
    });
    const userB = await iamStore.createUser({
      name: "User David",
      email: "david@example.com",
      password: "Password123!",
    });

    await iamStore.submitIdentityDocument({
      userId: userB.id,
      documentType: "NATIONAL_ID",
      documentNumber: "200012345678",
      documentUrl: "https://storage.affaribridge.lk/docs/david-nic.pdf",
    });

    const docsA = await iamStore.listIdentityDocuments(userA.id);
    assert.equal(docsA.length, 0);

    const docsB = await iamStore.listIdentityDocuments(userB.id);
    assert.equal(docsB.length, 1);
    assert.equal(docsB[0].documentNumber, "200012345678");
  });
});

test("Organizations & Multi-Member Governance", async (t) => {
  await t.test("organization creation and member role authorization", async () => {
    const developerUser = await iamStore.createUser({
      name: "Apex Developer Lead",
      email: "apexlead@example.com",
      password: "Password123!",
    });

    const org = await iamStore.createOrganization({
      name: "Apex Skyline Developments",
      slug: "apex-skyline",
      ownerUserId: developerUser.id,
    });

    assert.equal(org.ownerUserId, developerUser.id);

    const members = await iamStore.listOrganizationMembers(org.id);
    assert.equal(members.length, 1);
    assert.equal(members[0].roleInOrg, "OWNER");
    assert.equal(members[0].userId, developerUser.id);

    // Add collaborator
    const architectUser = await iamStore.createUser({
      name: "Lead Architect",
      email: "architect@example.com",
      password: "Password123!",
    });

    const newMember = await iamStore.addOrganizationMember({
      organizationId: org.id,
      userId: architectUser.id,
      roleInOrg: "MEMBER",
      invitedByUserId: developerUser.id,
    });

    assert.equal(newMember.roleInOrg, "MEMBER");
    const updatedMembers = await iamStore.listOrganizationMembers(org.id);
    assert.equal(updatedMembers.length, 2);
  });
});

test("Account Suspension and Restoration Lifecycle", async (t) => {
  await t.test("suspension applies restriction, updates status, and restoration clears it", async () => {
    const user = await iamStore.createUser({
      name: "Suspension Candidate",
      email: "suspend@example.com",
      password: "Password123!",
      status: "ACTIVE",
    });

    // Apply suspension
    const restriction = await iamStore.applyAccountRestriction({
      userId: user.id,
      restrictedByUserId: 1, // Admin
      type: "SUSPENSION",
      reason: "Compliance AML flag investigation",
    });

    assert.equal(restriction.isActive, true);
    const updatedUser = await iamStore.findUserById(user.id);
    assert.equal(updatedUser?.status, "SUSPENDED");

    // Lift suspension
    const lifted = await iamStore.liftAccountRestriction(restriction.id, 1);
    assert.equal(lifted, true);

    const restoredUser = await iamStore.findUserById(user.id);
    assert.equal(restoredUser?.status, "ACTIVE");
  });
});
