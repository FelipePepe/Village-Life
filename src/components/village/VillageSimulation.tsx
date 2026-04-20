"use client";

import dynamic from "next/dynamic";
import { useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useVillageStore } from "@/store/villageStore";
import { prepareWorldSnapshot, runSimulationStep, useAgentTick } from "@/hooks/useAgentTick";
import { AuthButton } from "@/components/AuthButton";
import type { WorldSnapshot } from "@/types/world";

const PhaserGame = dynamic(
  () => import("@/game/PhaserGame").then((m) => m.PhaserGame),
  { ssr: false }
);

function SimulationCore() {
  const selectAgent = useVillageStore((s) => s.selectAgent);
  const worldLoaded = useVillageStore((s) => s.worldLoaded);
  useAgentTick(worldLoaded);

  return (
    <div className="relative w-full h-full">
      <PhaserGame onAgentClick={(id) => selectAgent(id)} />
    </div>
  );
}

export function VillageSimulation() {
  const { status, requestReauth } = useAuth();
  const syncVillagerIdentity = useVillageStore((s) => s.syncVillagerIdentity);
  const hydrateWorld = useVillageStore((s) => s.hydrateWorld);
  const worldLoaded = useVillageStore((s) => s.worldLoaded);

  useEffect(() => {
    syncVillagerIdentity(null);
  }, [syncVillagerIdentity]);

  useEffect(() => {
    if (status !== "authenticated" || worldLoaded) {
      return;
    }

    let cancelled = false;

    fetch("/api/world")
      .then(async (response) => {
        if (!response.ok) {
          if (response.status === 401) {
            requestReauth("Tu sesión ya no es válida. Inicia una nueva sesión con GitHub.");
            return;
          }
          throw new Error(`Failed to load world: ${response.status}`);
        }

        const snapshot = await response.json() as WorldSnapshot;
        const preparedSnapshot = await prepareWorldSnapshot(snapshot);
        if (!cancelled) {
          hydrateWorld(preparedSnapshot);
        }
      })
      .catch((error: unknown) => {
        console.error("[VillageSimulation] failed to hydrate world", error);
      });

    return () => {
      cancelled = true;
    };
  }, [status, worldLoaded, hydrateWorld, requestReauth]);

  if (status === "loading") {
    return (
      <div className="w-full h-full flex items-center justify-center bg-slate-950">
        <span className="text-slate-500 text-sm font-mono animate-pulse">Loading…</span>
      </div>
    );
  }

  if (status === "unauthenticated") {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center gap-6 bg-slate-950 px-6">
        <div className="text-center space-y-2">
          <h2 className="text-white font-bold text-lg font-mono">Village Life</h2>
          <p className="text-slate-400 text-sm max-w-xs">
            Sign in with GitHub to activate the generative agents.
            Requires an active GitHub Copilot subscription.
          </p>
        </div>
        <AuthButton />
      </div>
    );
  }

  if (!worldLoaded) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-slate-950">
        <span className="text-slate-500 text-sm font-mono animate-pulse">Loading village…</span>
      </div>
    );
  }

  return <SimulationCore />;
}
