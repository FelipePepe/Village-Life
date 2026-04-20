"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/hooks/useAuth";

interface DeviceFlowState {
  userCode: string;
  verificationUri: string;
  deviceCode: string;
  interval: number;
}

export function AuthButton() {
  const { user, status, authMessage, signOut } = useAuth();
  const [flow, setFlow] = useState<DeviceFlowState | null>(null);
  const [polling, setPolling] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopPolling = useCallback(() => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
    setPolling(false);
  }, []);

  const startDeviceFlow = useCallback(async () => {
    setStarting(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/device/start", { method: "POST" });
      const data = await res.json() as DeviceFlowState & { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Error al iniciar autenticación");
        return;
      }
      setFlow(data);
      setPolling(true);
    } catch (err) {
      console.error("[AuthButton] startDeviceFlow error:", err);
      setError("No se pudo conectar con el servidor");
    } finally {
      setStarting(false);
    }
  }, []);

  // Poll GitHub until the user authorizes
  useEffect(() => {
    if (!polling || !flow) return;

    pollRef.current = setInterval(async () => {
      try {
        const res = await fetch("/api/auth/device/poll", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ deviceCode: flow.deviceCode }),
        });

        if (!res.ok) {
          const text = await res.text();
          console.error("[AuthButton] /device/poll non-ok response body:", text);
          stopPolling();
          setFlow(null);
          setError(`Error del servidor (${res.status}). Intenta de nuevo.`);
          return;
        }

        const data = await res.json() as { status: string; error?: string };

        if (data.status === "authorized") {
          stopPolling();
          setFlow(null);
          window.location.reload();
        } else if (data.status === "error") {
          console.error("[AuthButton] Poll returned error:", data.error);
          stopPolling();
          setFlow(null);
          setError(data.error ?? "Error al verificar autorización. Intenta de nuevo.");
        }
      } catch (err) {
        console.error("[AuthButton] Poll fetch exception:", err);
        stopPolling();
        setFlow(null);
        setError("Error de conexión durante la verificación. Intenta de nuevo.");
      }
    }, (flow.interval + 1) * 1000);

    return () => stopPolling();
  }, [polling, flow, stopPolling]);

  if (status === "loading") {
    return (
      <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/5 text-xs text-white/40 animate-pulse">
        <span className="w-4 h-4 rounded-full bg-white/20" />
        Loading…
      </div>
    );
  }

  if (user) {
    return (
      <div className="flex items-center gap-2">
        {user.avatarUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={user.avatarUrl}
            alt={user.login}
            className="w-6 h-6 rounded-full border border-white/20"
          />
        )}
        <span className="text-xs text-white/70 max-w-[120px] truncate">{user.login}</span>
        <button
          onClick={signOut}
          className="text-xs text-white/40 hover:text-white/80 transition-colors px-2 py-1 rounded hover:bg-white/10"
        >
          Sign out
        </button>
      </div>
    );
  }

  if (flow) {
    return (
      <div className="flex flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-3">
        <span className="text-xs text-white/50 hidden sm:inline">
          Go to{" "}
          <a
            href={flow.verificationUri}
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-400 hover:underline"
          >
            {flow.verificationUri}
          </a>
        </span>
        <a
          href={flow.verificationUri}
          target="_blank"
          rel="noopener noreferrer"
          className="sm:hidden text-xs text-blue-400 underline"
        >
          github.com/login/device
        </a>
        <span className="font-mono font-bold text-sm text-white tracking-widest bg-white/10 px-2 py-0.5 rounded">
          {flow.userCode}
        </span>
        <button
          onClick={() => { stopPolling(); setFlow(null); }}
          className="text-xs text-white/30 hover:text-white/60 transition-colors"
        >
          Cancel
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        onClick={startDeviceFlow}
        disabled={starting}
        className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-50 disabled:cursor-wait transition-colors text-xs text-white font-medium border border-white/10 hover:border-white/30"
      >
        <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path fillRule="evenodd" clipRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
        </svg>
        {starting ? "Connecting…" : "Iniciar nueva sesión con GitHub"}
      </button>
      {(error ?? authMessage) && (
        <span className="text-xs text-red-400">{error ?? authMessage}</span>
      )}
    </div>
  );
}
