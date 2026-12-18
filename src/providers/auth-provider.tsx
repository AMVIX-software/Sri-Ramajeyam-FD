"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import {
  getInMemoryAccessToken,
  refreshAccessTokenSingleFlight,
  registerSessionExpiredHandler,
  setInMemoryAccessToken,
} from "@/services/api-client";
import { authService } from "@/services/auth.service";
import { membersService } from "@/services/members.service";
import { useAppPreferences } from "@/i18n/I18nContext";
import { toast } from "@/lib/toast";
import type { BackendUserRole, MemberDetailsView, SafeUser } from "@/types/backend";

export type AuthStatus = "loading" | "authenticated" | "unauthenticated";

interface AuthContextValue {
  status: AuthStatus;
  user: SafeUser | null;
  memberProfile: MemberDetailsView | null;
  loginWithPassword: (phoneNumber: string, password: string) => Promise<SafeUser>;
  requestOtp: (phoneNumber: string) => Promise<{ expiresIn: number; resendAfter: number }>;
  verifyOtp: (phoneNumber: string, otp: string) => Promise<SafeUser>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const pathname = usePathname();
  const { t } = useAppPreferences();

  const [status, setStatus] = useState<AuthStatus>("loading");
  const [user, setUser] = useState<SafeUser | null>(null);
  const [memberProfile, setMemberProfile] = useState<MemberDetailsView | null>(null);

  const loadAuthenticatedContext = useCallback(async (): Promise<SafeUser | null> => {
    const me = await authService.getMe();
    setUser(me);
    if (me.role === "MEMBER") {
      try {
        const profile = await membersService.getMe();
        setMemberProfile(profile);
      } catch {
        setMemberProfile(null);
      }
    } else {
      setMemberProfile(null);
    }
    setStatus("authenticated");
    return me;
  }, []);

  useEffect(() => {
    let active = true;
    const bootstrap = async () => {
      try {
        const existingToken = getInMemoryAccessToken();
        const token = existingToken || (await refreshAccessTokenSingleFlight());
        if (!token) {
          if (active) {
            setUser(null);
            setMemberProfile(null);
            setStatus("unauthenticated");
          }
          return;
        }
        await loadAuthenticatedContext();
      } catch {
        setInMemoryAccessToken(null);
        if (active) {
          setUser(null);
          setMemberProfile(null);
          setStatus("unauthenticated");
        }
      }
    };
    void bootstrap();
    return () => {
      active = false;
    };
  }, [loadAuthenticatedContext]);

  useEffect(() => {
    registerSessionExpiredHandler(() => {
      setUser(null);
      setMemberProfile(null);
      setStatus("unauthenticated");
      queryClient.clear();
      if (
        pathname.startsWith("/admin") ||
        pathname.startsWith("/member") ||
        pathname.startsWith("/change-password")
      ) {
        toast.warning(t("shared.login.sessionExpired"), { toastId: "sr-session-expired" });
        router.replace("/login?expired=1");
      }
    });
    return () => registerSessionExpiredHandler(null);
  }, [pathname, queryClient, router, t]);

  const loginWithPassword = useCallback(
    async (phoneNumber: string, password: string): Promise<SafeUser> => {
      queryClient.clear();
      const result = await authService.loginWithPassword({ phoneNumber, password });
      setInMemoryAccessToken(result.accessToken, true);
      setUser(result.user);
      if (result.user.role === "MEMBER") {
        try {
          setMemberProfile(await membersService.getMe());
        } catch {
          setMemberProfile(null);
        }
      } else {
        setMemberProfile(null);
      }
      setStatus("authenticated");
      return result.user;
    },
    [queryClient],
  );

  const requestOtp = useCallback(async (phoneNumber: string) => {
    return authService.requestMemberOtp({ phoneNumber });
  }, []);

  const verifyOtp = useCallback(
    async (phoneNumber: string, otp: string): Promise<SafeUser> => {
      queryClient.clear();
      const result = await authService.verifyMemberOtp({ phoneNumber, otp });
      setInMemoryAccessToken(result.accessToken, true);
      setUser(result.user);
      if (result.user.role === "MEMBER") {
        try {
          setMemberProfile(await membersService.getMe());
        } catch {
          setMemberProfile(null);
        }
      } else {
        setMemberProfile(null);
      }
      setStatus("authenticated");
      return result.user;
    },
    [queryClient],
  );

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } finally {
      setInMemoryAccessToken(null, true);
      setUser(null);
      setMemberProfile(null);
      setStatus("unauthenticated");
      queryClient.clear();
      router.replace("/login");
    }
  }, [queryClient, router]);

  const refreshProfile = useCallback(async () => {
    await loadAuthenticatedContext();
  }, [loadAuthenticatedContext]);

  return (
    <AuthContext.Provider
      value={{
        status,
        user,
        memberProfile,
        loginWithPassword,
        requestOtp,
        verifyOtp,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}

export function AuthGate({
  allowedRoles,
  children,
}: {
  allowedRoles?: BackendUserRole[];
  children: React.ReactNode;
}) {
  const { status, user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (status === "unauthenticated") {
      const next = pathname && pathname !== "/" ? `?next=${encodeURIComponent(pathname)}` : "";
      router.replace(`/login${next}`);
      return;
    }
    if (status === "authenticated" && user && allowedRoles && !allowedRoles.includes(user.role)) {
      router.replace("/unauthorized");
    }
  }, [status, user, allowedRoles, router, pathname]);

  if (status === "loading") {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[var(--bg-canvas)] px-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#166534] text-white font-bold ring-2 ring-[#C9A227]/60 animate-pulse">
          SR
        </div>
        <p className="mt-4 text-sm font-semibold text-[var(--text-primary)]">
          Verifying authenticated session...
        </p>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">
          Sri Ramajeyam Chit & Savings Management System
        </p>
      </div>
    );
  }

  if (status === "unauthenticated" || !user) {
    return null;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return null;
  }

  return <>{children}</>;
}
