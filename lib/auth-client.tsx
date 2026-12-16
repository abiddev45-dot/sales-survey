"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter, usePathname } from "next/navigation";
import {
  apiFetch,
  getUser,
  setUser as storeUser,
  setToken,
} from "@/lib/api-client";

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: "COMPANY_ADMIN" | "DISTRIBUTOR" | "MANAGER" | "FIELD";
  companyId: string;
  parentId: string | null;
  regionId: string | null;
}

export const ROLE_HOME: Record<AuthUser["role"], string> = {
  COMPANY_ADMIN: "/admin",
  DISTRIBUTOR: "/distributor",
  MANAGER: "/manager",
  FIELD: "/field",
};

export function useAuthUser() {
  const [user, setUserState] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!getUser()) {
        setLoading(false);
        return;
      }
      try {
        const data = await apiFetch<{ user: AuthUser }>("/api/auth/me");
        if (!cancelled) {
          setUserState(data.user);
          storeUser(data.user);
        }
      } catch {
        if (!cancelled) setUserState(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return { user, loading };
}

export function useRequireRole(role: AuthUser["role"]) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, loading } = useAuthUser();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace("/login");
      return;
    }
    if (user.role !== role) {
      router.replace(ROLE_HOME[user.role] || "/login");
    }
  }, [user, loading, role, router, pathname]);

  return { user, loading };
}

export function logoutAndRedirect() {
  setToken(null);
  storeUser(null);
  window.location.href = "/login";
}

export function useLogout() {
  return useCallback(async () => {
    try {
      await apiFetch("/api/auth/logout", { method: "POST" });
    } catch {
      // ignore, still clear local session
    }
    logoutAndRedirect();
  }, []);
}
