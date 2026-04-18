"use client";

import dynamic from "next/dynamic";
import { useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useVillageStore } from "@/store/villageStore";
import { useAgentTick } from "@/hooks/useAgentTick";
import type { AgentRole } from "@/types/agent";
import { AuthButton } from "@/components/AuthButton";

const PhaserGame = dynamic(
  () => import("@/game/PhaserGame").then((m) => m.PhaserGame),
  { ssr: false }
);

/** Auth-gated simulation — tick loop only runs when the user is signed in. */
function SimulationCore() {
  const selectAgent = useVillageStore((s) => s.selectAgent);
  useAgentTick();

  return (
    <div className="w-full h-full">
      <PhaserGame onAgentClick={(id) => selectAgent(id as AgentRole)} />
    </div>
  );
}

export function VillageSimulation() {
  const { status } = useAuth();
  const syncVillagerIdentity = useVillageStore((s) => s.syncVillagerIdentity);

  useEffect(() => {
    syncVillagerIdentity(null);
  }, [syncVillagerIdentity]);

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

  return <SimulationCore />;
}
