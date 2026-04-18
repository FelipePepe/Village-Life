"use client";

import dynamic from "next/dynamic";
import { useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useVillageStore } from "@/store/villageStore";
import { runSimulationStep, useAgentTick } from "@/hooks/useAgentTick";
import type { AgentRole } from "@/types/agent";
import { AuthButton } from "@/components/AuthButton";

const PhaserGame = dynamic(
  () => import("@/game/PhaserGame").then((m) => m.PhaserGame),
  { ssr: false }
);

/** Auth-gated simulation — tick loop only runs when the user is signed in. */
function SimulationTimeControls() {
  const agents = useVillageStore((s) => s.agents);
  const simulationTimeMinutes = useVillageStore((s) => s.simulationTimeMinutes);
  const skipToDawn = useVillageStore((s) => s.skipToDawn);

  const agentList = Object.values(agents);
  const sleepers = agentList.filter((agent) => agent.id !== "guard");
  const allSleeping =
    sleepers.length > 0 &&
    sleepers.every((agent) => agent.status === "sleeping");
  const minutesOfDay = ((simulationTimeMinutes % 1440) + 1440) % 1440;
  const hours = Math.floor(minutesOfDay / 60);
  const minutes = minutesOfDay % 60;
  const timeLabel = `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;

  return (
    <div className="absolute left-3 top-3 z-20 rounded-lg border border-slate-700/80 bg-slate-950/85 px-3 py-2 shadow-lg backdrop-blur">
      <div className="flex items-center gap-3">
        <div className="min-w-[64px]">
          <div className="text-[9px] font-mono uppercase tracking-widest text-slate-500">Hora</div>
          <div className="text-sm font-mono font-bold text-white">{timeLabel}</div>
        </div>
        {allSleeping && (
          <button
            onClick={() => {
              skipToDawn();
              runSimulationStep({ advanceClock: false });
            }}
            className="rounded-md border border-amber-400/30 bg-amber-500/15 px-2.5 py-1 text-[10px] font-mono text-amber-100 transition-colors hover:bg-amber-500/25"
          >
            Saltar al alba
          </button>
        )}
      </div>
    </div>
  );
}

function SimulationCore() {
  const selectAgent = useVillageStore((s) => s.selectAgent);
  useAgentTick();

  return (
    <div className="relative w-full h-full">
      <SimulationTimeControls />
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
