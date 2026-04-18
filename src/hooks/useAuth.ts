"use client";

import { createContext, createElement, useCallback, useContext, useEffect, useMemo, useState } from "react";

export interface AuthUser {
  login: string;
  avatarUrl: string;
}

export type AuthStatus = "loading" | "authenticated" | "unauthenticated";

export interface UseAuthReturn {
  user: AuthUser | null;
  status: AuthStatus;
  signOut: () => Promise<void>;
}
const AuthContext = createContext<UseAuthReturn | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [status, setStatus] = useState<AuthStatus>("loading");

  useEffect(() => {
    let cancelled = false;

    fetch("/api/auth/me")
      .then(async (response) => {
        const data = (await response.json()) as { user: AuthUser | null };
        if (cancelled) return;

        setUser(data.user);
        setStatus(data.user ? "authenticated" : "unauthenticated");
      })
      .catch((error: unknown) => {
        console.error("[useAuth] /api/auth/me fetch error:", error);
        if (cancelled) return;

        setUser(null);
        setStatus("unauthenticated");
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const signOut = useCallback(async () => {
    await fetch("/api/auth/signout", { method: "POST" });
    setUser(null);
    setStatus("unauthenticated");
  }, []);

  const value = useMemo<UseAuthReturn>(
    () => ({ user, status, signOut }),
    [user, status, signOut]
  );

  return createElement(AuthContext.Provider, { value }, children);
}

export function useAuth(): UseAuthReturn {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used within <AuthProvider>");
  }

  return context;
}
