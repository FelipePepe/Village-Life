"use client";

import { useGameLoop } from "@/hooks/useGameLoop";
import { useOfficeStore } from "@/store/officeStore";
import { OfficeMap } from "./OfficeMap";

export function OfficeSimulation() {
  useGameLoop();
  const tick = useOfficeStore((s) => s.tick);

  return (
    <div className="flex flex-col gap-2 h-full">
      {/* Sim ticker */}
      <div className="flex items-center gap-2 px-1 shrink-0">
        <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
        <span className="font-mono text-[11px] text-slate-500">
          sim tick #{tick}
        </span>
      </div>

      {/* Map fills remaining height */}
      <div className="flex-1 min-h-0">
        <OfficeMap />
      </div>
    </div>
  );
}
