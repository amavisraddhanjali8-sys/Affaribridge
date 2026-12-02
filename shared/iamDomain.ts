// Complete Identity & Access Management (IAM) Domain Definitions
// Supports all 23 defined account types, granular permissions, multi-role assignment, and policies.

export const IAM_ACCOUNT_TYPES = [
  { key: "super_admin", name: "Super Administrator", category: "Governance", isPrivileged: true, requiresApproval: true, description: "Full unrestricted platform governance, security policies, and root administration." },
  { key: "admin", name: "Administrator", category: "Governance", isPrivileged: true, requiresApproval: true, description: "Operations, user management, approval workflows, and system monitoring." },
  { key: "customer_service_officer", name: "Customer Service Officer", category: "Operations", isPrivileged: false, requiresApproval: true, description: "Customer inquiry resolution, live support, and client onboarding assistance." },
  { key: "real_estate_agent", name: "Real Estate Agent", category: "Commercial", isPrivileged: false, requiresApproval: true, description: "Licensed estate agent handling property listings, buyer showings, and negotiations." },
  { key: "buyer", name: "Buyer", category: "Consumer", isPrivileged: false, requiresApproval: false, description: "Property search, inquiry submission, quotation requests, and purchase transactions." },
  { key: "seller", name: "Seller", category: "Consumer", isPrivileged: false, requiresApproval: false, description: "Property listing creator, title proof submission, and property sale management." },
  { key: "tenant", name: "Tenant", category: "Consumer", isPrivileged: false, requiresApproval: false, description: "Rental property search, lease application submission, and tenancy records." },
  { key: "landlord", name: "Landlord", category: "Consumer", isPrivileged: false, requiresApproval: false, description: "Rental unit management, lease agreements, rent tracking, and tenant reviews." },
  { key: "investor", name: "Investor", category: "Commercial", isPrivileged: false, requiresApproval: false, description: "Real estate investment portfolios, joint ventures, and capital deployment." },
  { key: "property_developer", name: "Property Developer", category: "Commercial", isPrivileged: false, requiresApproval: true, description: "Master project development, housing schemes, apartment complexes, and off-plan sales." },
  { key: "lawyer", name: "Lawyer", category: "Legal & Professional", isPrivileged: false, requiresApproval: true, description: "Title clearance, deed verification, escrow legal oversight, and contract drafting." },
  { key: "notary", name: "Notary", category: "Legal & Professional", isPrivileged: false, requiresApproval: true, description: "Official deed attestation, signature verification, and registration validation." },
  { key: "valuer", name: "Valuer", category: "Technical & Advisory", isPrivileged: false, requiresApproval: true, description: "Chartered valuation reports, mortgage appraisals, and land assessments." },
  { key: "surveyor", name: "Surveyor", category: "Technical & Advisory", isPrivileged: false, requiresApproval: true, description: "Cadastral land survey, boundary plans, topographic surveys, and demarcation." },
  { key: "architect", name: "Architect", category: "Technical & Advisory", isPrivileged: false, requiresApproval: true, description: "Architectural drawings, building approvals, space planning, and 3D visual designs." },
  { key: "engineer", name: "Engineer", category: "Technical & Advisory", isPrivileged: false, requiresApproval: true, description: "Structural stability certificates, MEP engineering reviews, and site integrity." },
  { key: "contractor", name: "Contractor", category: "Construction & Trade", isPrivileged: false, requiresApproval: true, description: "General construction execution, renovation contracts, and material supply." },
  { key: "bank_representative", name: "Bank Representative", category: "Financial", isPrivileged: false, requiresApproval: true, description: "Mortgage pre-approvals, home loan processing, and legal mortgage documentation." },
  { key: "insurance_partner", name: "Insurance Partner", category: "Financial", isPrivileged: false, requiresApproval: true, description: "Property insurance coverage, title risk insurance, and natural disaster policies." },
  { key: "marketing_officer", name: "Marketing Officer", category: "Operations", isPrivileged: false, requiresApproval: true, description: "Property campaign creation, featured placements, and public engagement." },
  { key: "finance_officer", name: "Finance Officer", category: "Operations", isPrivileged: false, requiresApproval: true, description: "Transaction verification, payment reconciliations, fee structures, and invoicing." },
  { key: "compliance_officer", name: "Compliance Officer", category: "Governance", isPrivileged: true, requiresApproval: true, description: "AML / KYC compliance, suspicious activity tracking, and regulatory auditing." },
  { key: "auditor", name: "Auditor", category: "Governance", isPrivileged: true, requiresApproval: true, description: "Independent inspection of audit logs, security records, and access privilege reviews." },
] as const;

export type IamRoleKey = (typeof IAM_ACCOUNT_TYPES)[number]["key"];

export interface IamPermissionDefinition {
  key: string;
  name: string;
  resource:
    | "users"
    | "roles"
    | "permissions"
    | "organizations"
    | "properties"
    | "identity_documents"
    | "iam_policies"
    | "audit_logs"
    | "reviews"
    | "financials";
  action: "create" | "read" | "update" | "delete" | "approve" | "admin" | "execute";
  description: string;
}

export const IAM_PERMISSIONS: IamPermissionDefinition[] = [
  // User Management
  { key: "users:read", name: "Read Users", resource: "users", action: "read", description: "View user directory and profiles." },
  { key: "users:create", name: "Create Users", resource: "users", action: "create", description: "Provision new user accounts." },
  { key: "users:update", name: "Update Users", resource: "users", action: "update", description: "Update profile information and details." },
  { key: "users:delete", name: "Delete Users", resource: "users", action: "delete", description: "Permanently delete user accounts." },
  { key: "users:suspend", name: "Suspend & Restore Accounts", resource: "users", action: "admin", description: "Apply suspension or restriction to user accounts." },
  
  // Roles & RBAC
  { key: "roles:read", name: "Read Roles", resource: "roles", action: "read", description: "View role definitions and permissions." },
  { key: "roles:manage", name: "Manage Roles & Permissions", resource: "roles", action: "admin", description: "Create roles and modify role permission matrices." },
  { key: "roles:assign", name: "Assign User Roles", resource: "roles", action: "update", description: "Assign or revoke approved roles for users." },
  
  // Approvals & Reviews
  { key: "reviews:read", name: "View Approval Queue", resource: "reviews", action: "read", description: "View pending account and role approval requests." },
  { key: "reviews:approve", name: "Approve or Reject Accounts", resource: "reviews", action: "approve", description: "Approve or reject pending account and role requests." },
  
  // Identity Documents
  { key: "documents:read", name: "Read Identity Documents", resource: "identity_documents", action: "read", description: "View uploaded identity and professional licenses." },
  { key: "documents:verify", name: "Verify Identity Documents", resource: "identity_documents", action: "approve", description: "Mark identity documents as verified or rejected." },
  
  // Organizations
  { key: "organizations:read", name: "Read Organizations", resource: "organizations", action: "read", description: "View business organizations and member rosters." },
  { key: "organizations:manage", name: "Manage Organizations", resource: "organizations", action: "admin", description: "Create, edit, verify, or suspend organizations." },
  
  // IAM Policies & Governance
  { key: "iam_policies:read", name: "Read IAM Policies", resource: "iam_policies", action: "read", description: "View registration, approval, and verification policies." },
  { key: "iam_policies:update", name: "Update IAM Policies", resource: "iam_policies", action: "admin", description: "Update registration requirements and security policies (Privileged)." },
  
  // Audit Logs & Access Reviews
  { key: "audit_logs:read", name: "Read Audit Logs", resource: "audit_logs", action: "read", description: "View security event and audit logs." },
  { key: "audit_logs:review", name: "Perform Access Reviews", resource: "audit_logs", action: "admin", description: "Certify and conduct periodic administrative access reviews." },
  
  // Commercial & Domain
  { key: "properties:create", name: "Create Properties", resource: "properties", action: "create", description: "Publish and draft property listings." },
  { key: "properties:read", name: "Read Properties", resource: "properties", action: "read", description: "View marketplace and private property listings." },
  { key: "properties:update", name: "Update Properties", resource: "properties", action: "update", description: "Modify property listing details and pricing." },
  { key: "properties:approve", name: "Approve Listings", resource: "properties", action: "approve", description: "Approve submitted property listings for public view." },
  
  // Financials
  { key: "financials:read", name: "Read Financial Records", resource: "financials", action: "read", description: "View escrow payments and invoices." },
  { key: "financials:manage", name: "Manage Financial Transactions", resource: "financials", action: "admin", description: "Authorize payouts and escrow releases." },
];

export interface IamRegistrationPolicy {
  allowedSelfRegistrationRoles: string[];
  requireEmailVerification: boolean;
  requireMobileVerification: boolean;
  requireTermsConsent: boolean;
  defaultAssignedRole: string;
}

export interface IamApprovalPolicy {
  rolesRequiringAdminApproval: string[];
  autoApproveConsumerRoles: boolean;
  mandatoryDocumentsByRole: Record<string, string[]>;
}

export interface IamVerificationPolicy {
  minPasswordLength: number;
  requireUppercase: boolean;
  requireNumbers: boolean;
  requireSpecialChar: boolean;
  sessionMaxAgeMinutes: number;
  mfaPolicy: "OPTIONAL" | "REQUIRED_FOR_PRIVILEGED" | "ENFORCED_FOR_ALL";
  maxLoginAttemptsBeforeLock: number;
  lockoutDurationMinutes: number;
}

export interface IamSystemPolicies {
  registration: IamRegistrationPolicy;
  approval: IamApprovalPolicy;
  verification: IamVerificationPolicy;
  updatedAt: string;
  updatedByEmail: string;
}

export const DEFAULT_IAM_POLICIES: IamSystemPolicies = {
  registration: {
    allowedSelfRegistrationRoles: ["buyer", "seller", "tenant", "landlord", "investor"],
    requireEmailVerification: true,
    requireMobileVerification: false,
    requireTermsConsent: true,
    defaultAssignedRole: "buyer",
  },
  approval: {
    rolesRequiringAdminApproval: [
      "super_admin",
      "admin",
      "compliance_officer",
      "auditor",
      "finance_officer",
      "customer_service_officer",
      "marketing_officer",
      "real_estate_agent",
      "property_developer",
      "lawyer",
      "notary",
      "valuer",
      "surveyor",
      "architect",
      "engineer",
      "contractor",
      "bank_representative",
      "insurance_partner",
    ],
    autoApproveConsumerRoles: true,
    mandatoryDocumentsByRole: {
      lawyer: ["BAR_LICENSE", "NATIONAL_ID"],
      notary: ["NOTARY_COMMISSION", "NATIONAL_ID"],
      valuer: ["VALUATION_CERT", "NATIONAL_ID"],
      surveyor: ["SURVEY_COUNCIL", "NATIONAL_ID"],
      architect: ["ARCHITECT_BOARD", "NATIONAL_ID"],
      engineer: ["ENGINEER_BOARD", "NATIONAL_ID"],
      real_estate_agent: ["ESTATE_LICENSE", "NATIONAL_ID"],
      contractor: ["BUSINESS_REG", "NATIONAL_ID"],
      property_developer: ["BUSINESS_REG"],
      bank_representative: ["BANK_ID"],
      insurance_partner: ["INSURANCE_ID"],
    },
  },
  verification: {
    minPasswordLength: 8,
    requireUppercase: true,
    requireNumbers: true,
    requireSpecialChar: true,
    sessionMaxAgeMinutes: 480, // 8 hours
    mfaPolicy: "REQUIRED_FOR_PRIVILEGED",
    maxLoginAttemptsBeforeLock: 5,
    lockoutDurationMinutes: 15,
  },
  updatedAt: new Date().toISOString(),
  updatedByEmail: "system",
};

// Helper: build default permissions assigned to each role
export function getDefaultRolePermissions(roleKey: string): string[] {
  switch (roleKey) {
    case "super_admin":
      return IAM_PERMISSIONS.map((p) => p.key);
    case "admin":
      return IAM_PERMISSIONS.filter((p) => p.key !== "iam_policies:update").map((p) => p.key);
    case "compliance_officer":
      return ["users:read", "roles:read", "reviews:read", "documents:read", "audit_logs:read", "audit_logs:review"];
    case "auditor":
      return ["users:read", "roles:read", "audit_logs:read", "audit_logs:review", "financials:read"];
    case "customer_service_officer":
      return ["users:read", "reviews:read", "properties:read", "documents:read"];
    case "finance_officer":
      return ["financials:read", "financials:manage", "users:read", "organizations:read"];
    case "marketing_officer":
      return ["properties:read", "properties:update", "properties:approve"];
    case "real_estate_agent":
    case "property_developer":
      return ["properties:create", "properties:read", "properties:update", "organizations:read"];
    case "seller":
    case "landlord":
      return ["properties:create", "properties:read", "properties:update"];
    case "buyer":
    case "tenant":
    case "investor":
      return ["properties:read"];
    case "lawyer":
    case "notary":
    case "valuer":
    case "surveyor":
    case "architect":
    case "engineer":
    case "contractor":
    case "bank_representative":
    case "insurance_partner":
      return ["properties:read", "documents:read", "organizations:read"];
    default:
      return ["properties:read"];
  }
}

export function validatePasswordAgainstPolicy(
  password: string,
  policy: IamVerificationPolicy = DEFAULT_IAM_POLICIES.verification
): { valid: boolean; error?: string } {
  if (!password || password.length < policy.minPasswordLength) {
    return { valid: false, error: `Password must be at least ${policy.minPasswordLength} characters long.` };
  }
  if (policy.requireUppercase && !/[A-Z]/.test(password)) {
    return { valid: false, error: "Password must contain at least one uppercase letter (A-Z)." };
  }
  if (policy.requireNumbers && !/[0-9]/.test(password)) {
    return { valid: false, error: "Password must contain at least one digit (0-9)." };
  }
  if (policy.requireSpecialChar && !/[!@#$%^&*(),.?":{}|<>]/.test(password)) {
    return { valid: false, error: "Password must contain at least one special symbol (!@#$%^&*)." };
  }
  return { valid: true };
}

export function isPrivilegedRole(roleKey: string): boolean {
  const role = IAM_ACCOUNT_TYPES.find((r) => r.key === roleKey);
  return Boolean(role?.isPrivileged);
}
