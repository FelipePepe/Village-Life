"use client";

import { useState } from "react";
import { useOfficeStore } from "@/store/officeStore";

const statusColor: Record<string, string> = {
  idle: "text-slate-400",
  thinking: "text-yellow-400",
  walking: "text-cyan-400",
  eating: "text-orange-400",
  chatting: "text-green-400",
};

export function AgentHUD() {
  const agents = useOfficeStore((s) => s.agents);
  const totalTokens = agents.reduce((sum, a) => sum + a.tokensUsed, 0);
  const [open, setOpen] = useState(true);

  return (
    <>
      {/* Toggle button — always visible */}
      <button
        onClick={() => setOpen((v) => !v)}
        className="fixed bottom-4 right-4 z-50 w-9 h-9 rounded-full
          bg-slate-700 hover:bg-slate-600 border border-slate-500
          flex items-center justify-center text-white shadow-lg
          transition-colors md:hidden"
        aria-label={open ? "Ocultar panel" : "Mostrar panel"}
      >
        {open ? "✕" : "👥"}
      </button>

      <aside
        className={`
          shrink-0 bg-slate-900 border-l border-slate-700
          flex flex-col font-mono text-xs overflow-y-auto
          transition-all duration-300 ease-in-out
          ${open ? "w-64 opacity-100" : "w-0 opacity-0 overflow-hidden border-l-0"}
          /* on mobile: full-width drawer from bottom */
          max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:w-full max-md:border-l-0
          max-md:border-t max-md:border-slate-700 max-md:z-40
          ${open ? "max-md:h-64" : "max-md:h-0"}
        `}
      >
        {/* Header with desktop toggle */}
        <div className="px-3 py-2 border-b border-slate-700 bg-slate-800 flex items-center justify-between shrink-0">
          <div>
            <p className="text-slate-300 font-bold text-[11px] uppercase tracking-widest">
              SDD Office
            </p>
            <p className="text-slate-500 text-[10px]">
              Total tokens:{" "}
              <span className="text-white font-bold">
                {totalTokens.toLocaleString()}
              </span>
            </p>
          </div>
          {/* Desktop close button */}
          <button
            onClick={() => setOpen(false)}
            className="hidden md:flex w-6 h-6 items-center justify-center
              rounded text-slate-500 hover:text-white hover:bg-slate-700
              transition-colors text-xs"
            aria-label="Ocultar panel"
          >
            ✕
          </button>
        </div>

        {/* Agent list */}
        <div className="flex flex-col divide-y divide-slate-800 overflow-y-auto">
          {agents.map((agent) => (
            <div
              key={agent.id}
              className="px-3 py-2 hover:bg-slate-800/50 transition-colors"
            >
              <div className="flex items-center justify-between mb-0.5">
                <span className="flex items-center gap-1 text-white font-bold">
                  {agent.emoji} {agent.name}
                </span>
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: agent.accentColor }}
                />
              </div>

              <div className="flex justify-between text-[10px]">
                <span className={statusColor[agent.status]}>
                  {agent.status}
                </span>
                <span className="text-slate-500">
                  {agent.tokensUsed.toLocaleString()} tk
                </span>
              </div>

              <div className="mt-1 h-1 bg-slate-700 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${Math.min(100, (agent.tokensUsed / 50000) * 100)}%`,
                    backgroundColor: agent.accentColor,
                  }}
                />
              </div>

              {agent.currentTask && (
                <p className="mt-1 text-[9px] text-slate-400 truncate">
                  → {agent.currentTask}
                </p>
              )}

              {agent.memories.length > 0 && (
                <p className="mt-0.5 text-[9px] text-slate-600 truncate">
                  💭 {agent.memories[agent.memories.length - 1].content}
                </p>
              )}
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="mt-auto px-3 py-2 border-t border-slate-700 text-[10px] text-slate-600 shrink-0">
          <p>Inspired by Park et al. 2023</p>
          <p className="text-slate-700">arXiv:2304.03442</p>
        </div>
      </aside>

      {/* Desktop reopen button (shown when sidebar closed) */}
      {!open && (
        <button
          onClick={() => setOpen(true)}
          className="hidden md:flex fixed right-0 top-1/2 -translate-y-1/2 z-50
            flex-col items-center gap-1 px-1 py-3
            bg-slate-800 hover:bg-slate-700 border border-r-0 border-slate-600
            rounded-l-lg text-slate-400 hover:text-white
            transition-colors text-[10px] font-mono"
          aria-label="Mostrar panel"
        >
          <span>👥</span>
          <span className="[writing-mode:vertical-rl] rotate-180">Agents</span>
        </button>
      )}
    </>
  );
}

