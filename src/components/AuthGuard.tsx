"use client";

import { useAuth } from "@/hooks/useAuth";

interface AuthGuardProps {
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

export function AuthGuard({ children, fallback }: AuthGuardProps) {
  const { status, user } = useAuth();

  if (status === "loading") {
    return (
      <div className="h-full flex items-center justify-center bg-slate-950">
        <div className="text-center space-y-4">
          <div className="text-2xl font-bold text-white">Village Life</div>
          <div className="w-8 h-8 rounded-full border-2 border-white/20 border-t-white animate-spin mx-auto" />
        </div>
      </div>
    );
  }

  if (!user) {
    return fallback || null;
  }

  return <>{children}</>;
}
