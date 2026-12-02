/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import type { AccountClassification } from "../components/SecurityAuthWidgets";

export interface UserProfile {
  id: number | string;
  username?: string | null;
  name: string;
  email: string;
  phone?: string;
  company?: string;
  role: "customer" | "admin";
  activeRole?: string;
  approvedRoles?: string[];
  permissions?: string[];
  logo?: string;
  verified?: boolean;
  emailVerified?: boolean;
  phoneVerified?: boolean;
  accountStatus?: "ACTIVE" | "SUSPENDED";
  approvalStatus?: "APPROVED" | "PENDING_APPROVAL" | "REJECTED";
  totpEnabled?: boolean;
  classification?: AccountClassification["statusCode"];
  purchaseGoods?: string[];
}

export interface CustomerPayload {
  CustomerId?: number | string;
  id?: number | string;
  Cus_Name?: string;
  name?: string;
  Cus_Username?: string | null;
  username?: string | null;
  Cus_Email?: string;
  email?: string;
  Cus_PhoneNumber?: string;
  phone?: string;
  Cus_CompanyName?: string;
  company?: string;
  Cus_Logo?: string;
  logo?: string;
  Verify_State?: boolean;
  Email_Verified?: boolean;
  Account_Status?: "ACTIVE" | "SUSPENDED";
  Purchase_Goods?: string[];
}

export interface AdminPayload {
  AdminId?: number | string;
  id?: number | string;
  Admin_Name?: string;
  name?: string;
  Admin_Username?: string | null;
  username?: string | null;
  Admin_Email?: string;
  email?: string;
  Admin_Phone?: string;
  phone?: string;
  Admin_Profile?: string;
  logo?: string;
  isVerified?: boolean;
  emailVerified?: boolean;
  accountStatus?: "ACTIVE" | "SUSPENDED";
  totpEnabled?: boolean;
}

export interface IamLoginPayload {
  id: number | string;
  name: string;
  email: string;
  username?: string | null;
  phone?: string;
  avatarUrl?: string;
  status?: "ACTIVE" | "SUSPENDED";
  approvalStatus?: "APPROVED" | "PENDING_APPROVAL" | "REJECTED";
  activeRole: string;
  approvedRoles: string[];
  permissions: string[];
  emailVerified?: boolean;
  phoneVerified?: boolean;
  mfaEnabled?: boolean;
}

interface AuthContextType {
  user: UserProfile | null;
  isLoggedIn: boolean;
  activeRole: string;
  approvedRoles: string[];
  permissions: string[];
  loginCustomer: (
    customerData: CustomerPayload,
    token: string,
    refreshToken?: string
  ) => void;
  loginAdmin: (
    adminData: AdminPayload,
    token: string,
    refreshToken?: string
  ) => void;
  loginIam: (
    iamData: IamLoginPayload,
    tokens: { accessToken: string; refreshToken?: string }
  ) => void;
  switchActiveRole: (roleKey: string) => Promise<boolean>;
  hasPermission: (permissionKey: string) => boolean;
  hasRole: (roleKey: string) => boolean;
  updateUser: (updatedData: Partial<UserProfile>) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  isLoggedIn: false,
  activeRole: "buyer",
  approvedRoles: [],
  permissions: [],
  loginCustomer: () => {},
  loginAdmin: () => {},
  loginIam: () => {},
  switchActiveRole: async () => false,
  hasPermission: () => false,
  hasRole: () => false,
  updateUser: () => {},
  logout: () => {},
});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(() => {
    try {
      const stored = sessionStorage.getItem("userProfile");
      const token = sessionStorage.getItem("accessToken");
      if (stored && token) {
        return JSON.parse(stored) as UserProfile;
      }
      if (!token && stored) {
        sessionStorage.removeItem("userProfile");
      }
    } catch {
      // ignore invalid stored session JSON
    }
    return null;
  });

  useEffect(() => {
    const handleStorageChange = () => {
      try {
        const stored = sessionStorage.getItem("userProfile");
        const token = sessionStorage.getItem("accessToken");
        if (stored && token) {
          setUser(JSON.parse(stored) as UserProfile);
        } else {
          setUser(null);
        }
      } catch {
        setUser(null);
      }
    };

    window.addEventListener("storage", handleStorageChange);
    return () => window.removeEventListener("storage", handleStorageChange);
  }, []);

  const loginCustomer = useCallback((
    customerData: CustomerPayload,
    token: string,
    refreshToken?: string
  ) => {
    const isVerified = Boolean(customerData.Verify_State);
    const emailVerified = Boolean(customerData.Email_Verified);
    const accountStatus = customerData.Account_Status || "ACTIVE";
    const profile: UserProfile = {
      id: customerData.CustomerId || customerData.id || Date.now(),
      username: customerData.Cus_Username ?? customerData.username ?? null,
      name: customerData.Cus_Name || customerData.name || "Client",
      email: customerData.Cus_Email || customerData.email || "",
      phone: customerData.Cus_PhoneNumber || customerData.phone || "",
      company: customerData.Cus_CompanyName || customerData.company || "",
      role: "customer",
      activeRole: "buyer",
      approvedRoles: ["buyer"],
      permissions: ["properties:read"],
      logo:
        customerData.Cus_Logo ||
        customerData.logo ||
        "/assets/logos/client-zenith.svg",
      verified: isVerified,
      emailVerified,
      phoneVerified: false,
      accountStatus,
      totpEnabled: false,
      classification:
        accountStatus === "SUSPENDED"
          ? "SUSPENDED_CLIENT"
          : isVerified && emailVerified
          ? "VERIFIED_CLIENT"
          : "UNVERIFIED_CLIENT",
      purchaseGoods: customerData.Purchase_Goods || [],
    };

    sessionStorage.setItem("userProfile", JSON.stringify(profile));
    sessionStorage.setItem("accessToken", token);
    if (refreshToken) {
      sessionStorage.setItem("refreshToken", refreshToken);
    }
    setUser(profile);
  }, []);

  const loginAdmin = useCallback((
    adminData: AdminPayload,
    token: string,
    refreshToken?: string
  ) => {
    const isVerified = adminData.isVerified !== undefined ? adminData.isVerified : true;
    const emailVerified = adminData.emailVerified !== undefined ? adminData.emailVerified : true;
    const accountStatus = adminData.accountStatus || "ACTIVE";
    const profile: UserProfile = {
      id: adminData.AdminId || adminData.id || 1,
      username: adminData.Admin_Username ?? adminData.username ?? null,
      name: adminData.Admin_Name || adminData.name || "Administrator",
      email: adminData.Admin_Email || adminData.email || "",
      phone: adminData.Admin_Phone || adminData.phone || "",
      company: "Innovista Fabriconix Executive",
      role: "admin",
      activeRole: "admin",
      approvedRoles: ["admin", "super_admin"],
      permissions: ["users:read", "roles:read", "roles:manage", "iam_policies:read", "audit_logs:read"],
      logo:
        adminData.Admin_Profile ||
        adminData.logo ||
        "/assets/about/director.jpg",
      verified: isVerified,
      emailVerified,
      phoneVerified: true,
      accountStatus,
      totpEnabled: Boolean(adminData.totpEnabled),
      classification:
        accountStatus === "SUSPENDED"
          ? "SUSPENDED_ADMIN"
          : isVerified && emailVerified
          ? "VERIFIED_ADMIN"
          : "UNVERIFIED_ADMIN",
    };

    sessionStorage.setItem("userProfile", JSON.stringify(profile));
    sessionStorage.setItem("accessToken", token);
    if (refreshToken) {
      sessionStorage.setItem("refreshToken", refreshToken);
    }
    setUser(profile);
  }, []);

  const loginIam = useCallback((
    iamData: IamLoginPayload,
    tokens: { accessToken: string; refreshToken?: string }
  ) => {
    const isAdmin =
      iamData.activeRole === "admin" ||
      iamData.activeRole === "super_admin" ||
      iamData.approvedRoles.includes("admin") ||
      iamData.approvedRoles.includes("super_admin");

    const profile: UserProfile = {
      id: iamData.id,
      username: iamData.username,
      name: iamData.name,
      email: iamData.email,
      phone: iamData.phone || "",
      role: isAdmin ? "admin" : "customer",
      activeRole: iamData.activeRole,
      approvedRoles: iamData.approvedRoles,
      permissions: iamData.permissions,
      logo: iamData.avatarUrl || "/assets/about/director.jpg",
      verified: iamData.approvalStatus === "APPROVED",
      emailVerified: Boolean(iamData.emailVerified),
      phoneVerified: Boolean(iamData.phoneVerified),
      accountStatus: iamData.status || "ACTIVE",
      approvalStatus: iamData.approvalStatus || "APPROVED",
      totpEnabled: Boolean(iamData.mfaEnabled),
      classification: isAdmin ? "VERIFIED_ADMIN" : "VERIFIED_CLIENT",
    };

    sessionStorage.setItem("userProfile", JSON.stringify(profile));
    sessionStorage.setItem("accessToken", tokens.accessToken);
    if (tokens.refreshToken) {
      sessionStorage.setItem("refreshToken", tokens.refreshToken);
    }
    setUser(profile);
  }, []);

  const switchActiveRole = useCallback(async (roleKey: string): Promise<boolean> => {
    try {
      const token = sessionStorage.getItem("accessToken");
      if (!token) return false;
      const res = await fetch("/api/v1/auth/switch-active-role", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ roleKey }),
      });
      if (!res.ok) return false;
      const data = await res.json();
      if (data.tokens?.accessToken) {
        sessionStorage.setItem("accessToken", data.tokens.accessToken);
      }
      setUser((prev) => {
        if (!prev) return null;
        const updated = {
          ...prev,
          activeRole: roleKey,
          role: (roleKey === "admin" || roleKey === "super_admin" ? "admin" : "customer") as "admin" | "customer",
        };
        sessionStorage.setItem("userProfile", JSON.stringify(updated));
        return updated;
      });
      return true;
    } catch {
      return false;
    }
  }, []);

  const hasPermission = useCallback((permissionKey: string): boolean => {
    if (!user) return false;
    if (user.activeRole === "super_admin" || user.approvedRoles?.includes("super_admin")) {
      return true;
    }
    return Boolean(user.permissions?.includes(permissionKey));
  }, [user]);

  const hasRole = useCallback((roleKey: string): boolean => {
    if (!user) return false;
    if (user.activeRole === roleKey) return true;
    return Boolean(user.approvedRoles?.includes(roleKey));
  }, [user]);

  const updateUser = useCallback((updatedData: Partial<UserProfile>) => {
    setUser((prev) => {
      if (!prev) return null;
      const updated = { ...prev, ...updatedData };
      sessionStorage.setItem("userProfile", JSON.stringify(updated));
      return updated;
    });
  }, []);

  const logout = useCallback(() => {
    const token = sessionStorage.getItem("accessToken");
    if (token) {
      fetch("/api/v1/auth/logout", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => null);
    }
    sessionStorage.removeItem("userProfile");
    sessionStorage.removeItem("accessToken");
    sessionStorage.removeItem("refreshToken");
    localStorage.removeItem("refreshToken");
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoggedIn: Boolean(user),
        activeRole: user?.activeRole || "buyer",
        approvedRoles: user?.approvedRoles || [],
        permissions: user?.permissions || [],
        loginCustomer,
        loginAdmin,
        loginIam,
        switchActiveRole,
        hasPermission,
        hasRole,
        updateUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
