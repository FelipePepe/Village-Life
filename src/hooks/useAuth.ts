"use client";

import { createContext, createElement, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { AUTH_REAUTH_REQUIRED_EVENT, type AuthReauthDetail } from "@/lib/authEvents";

export interface AuthUser {
  login: string;
  avatarUrl: string;
}

export type AuthStatus = "loading" | "authenticated" | "unauthenticated";

export interface UseAuthReturn {
  user: AuthUser | null;
  status: AuthStatus;
  authMessage: string | null;
  requestReauth: (message?: string) => void;
  signOut: () => Promise<void>;
}
const AuthContext = createContext<UseAuthReturn | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [authMessage, setAuthMessage] = useState<string | null>(null);

  const requestReauth = useCallback((message?: string) => {
    setUser(null);
    setStatus("unauthenticated");
    setAuthMessage(message ?? "Tu sesión ya no es válida. Inicia una nueva sesión de GitHub.");
    void fetch("/api/auth/signout", { method: "POST" }).catch((error: unknown) => {
      console.error("[useAuth] failed to clear expired session:", error);
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort("auth-timeout"), 4000);

    fetch("/api/auth/me", {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        clearTimeout(timeout);
        if (!response.ok) {
          throw new Error(`Auth check failed: ${response.status}`);
        }

        const data = (await response.json()) as { user: AuthUser | null };
        if (cancelled) return;

        setUser(data.user);
        setStatus(data.user ? "authenticated" : "unauthenticated");
        setAuthMessage(null);
      })
      .catch((error: unknown) => {
        console.error("[useAuth] /api/auth/me fetch error:", error);
        if (cancelled) return;

        setUser(null);
        setStatus("unauthenticated");
        setAuthMessage(
          error instanceof Error && error.name === "AbortError"
            ? "No se pudo validar la sesión. Inicia una nueva sesión con GitHub."
            : null
        );
      });

    return () => {
      cancelled = true;
      clearTimeout(timeout);
      controller.abort();
    };
  }, []);

  useEffect(() => {
    function handleReauth(event: Event) {
      const detail = (event as CustomEvent<AuthReauthDetail>).detail;
      requestReauth(detail?.message);
    }

    window.addEventListener(AUTH_REAUTH_REQUIRED_EVENT, handleReauth);
    return () => window.removeEventListener(AUTH_REAUTH_REQUIRED_EVENT, handleReauth);
  }, [requestReauth]);

  const signOut = useCallback(async () => {
    await fetch("/api/auth/signout", { method: "POST" });
    setUser(null);
    setStatus("unauthenticated");
    setAuthMessage(null);
  }, []);

  const value = useMemo<UseAuthReturn>(
    () => ({ user, status, authMessage, requestReauth, signOut }),
    [user, status, authMessage, requestReauth, signOut]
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
