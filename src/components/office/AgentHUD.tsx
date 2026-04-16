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

function AgentList() {
  const agents = useOfficeStore((s) => s.agents);
  const totalTokens = agents.reduce((sum, a) => sum + a.tokensUsed, 0);

  return (
    <>
      {/* Stats header inside panel */}
      <div className="px-3 py-2 bg-slate-800 border-b border-slate-700 shrink-0">
        <p className="text-slate-500 text-[10px]">
          Total tokens:{" "}
          <span className="text-white font-bold">{totalTokens.toLocaleString()}</span>
        </p>
      </div>

      <div className="flex flex-col divide-y divide-slate-800 overflow-y-auto flex-1">
        {agents.map((agent) => (
          <div key={agent.id} className="px-3 py-2 hover:bg-slate-800/50 transition-colors">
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
              <span className={statusColor[agent.status]}>{agent.status}</span>
              <span className="text-slate-500">{agent.tokensUsed.toLocaleString()} tk</span>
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
              <p className="mt-1 text-[9px] text-slate-400 truncate">→ {agent.currentTask}</p>
            )}
            {agent.memories.length > 0 && (
              <p className="mt-0.5 text-[9px] text-slate-600 truncate">
                💭 {agent.memories[agent.memories.length - 1].content}
              </p>
            )}
          </div>
        ))}
      </div>

      <div className="shrink-0 px-3 py-2 border-t border-slate-700 text-[10px] text-slate-700">
        <p>Inspired by Park et al. 2023 · arXiv:2304.03442</p>
      </div>
    </>
  );
}

export function AgentHUD() {
  const [open, setOpen] = useState(true);

  return (
    <>
      {/* ── DESKTOP sidebar ───────────────────────────────────────── */}
      <aside
        className={`
          hidden md:flex flex-col shrink-0
          bg-slate-900 border-l border-slate-700
          font-mono text-xs overflow-hidden
          transition-all duration-300
          ${open ? "w-64 opacity-100" : "w-0 opacity-0 border-l-0"}
        `}
      >
        <div className="px-3 py-2 border-b border-slate-700 bg-slate-800 flex items-center justify-between shrink-0">
          <p className="text-slate-300 font-bold text-[11px] uppercase tracking-widest">
            Agents
          </p>
          <button
            onClick={() => setOpen(false)}
            className="w-6 h-6 flex items-center justify-center rounded
              text-slate-500 hover:text-white hover:bg-slate-700 transition-colors text-xs"
          >
            ✕
          </button>
        </div>
        <AgentList />
      </aside>

      {/* Desktop reopen tab */}
      {!open && (
        <button
          onClick={() => setOpen(true)}
          className="hidden md:flex fixed right-0 top-1/2 -translate-y-1/2 z-50
            flex-col items-center gap-1 px-1 py-3
            bg-slate-800 hover:bg-slate-700 border border-r-0 border-slate-600
            rounded-l-lg text-slate-400 hover:text-white transition-colors text-[10px] font-mono"
        >
          <span>👥</span>
          <span className="[writing-mode:vertical-rl] rotate-180">Agents</span>
        </button>
      )}

      {/* ── MOBILE bottom-sheet modal ──────────────────────────────── */}
      {/* Backdrop */}
      {open && (
        <div
          className="md:hidden fixed inset-0 z-40 bg-black/60 backdrop-blur-sm"
          onClick={() => setOpen(false)}
        />
      )}

      {/* Sheet */}
      <div
        className={`
          md:hidden fixed inset-x-0 bottom-0 z-50
          bg-slate-900 border-t border-slate-700
          font-mono text-xs flex flex-col
          transition-transform duration-300
          ${open ? "translate-y-0" : "translate-y-full"}
        `}
        style={{ maxHeight: "55vh" }}
      >
        {/* Sheet handle + header */}
        <div
          className="flex items-center justify-between px-4 py-2
            bg-slate-800 border-b border-slate-700 cursor-pointer"
          onClick={() => setOpen(false)}
        >
          {/* Drag handle */}
          <div className="w-8 h-1 rounded-full bg-slate-600 mx-auto absolute left-1/2 -translate-x-1/2 top-2" />
          <p className="text-slate-300 font-bold text-[11px] uppercase tracking-widest mt-1">
            Agents
          </p>
          <button className="text-slate-500 hover:text-white transition-colors text-sm">
            ✕
          </button>
        </div>
        <AgentList />
      </div>

      {/* Mobile FAB to open */}
      {!open && (
        <button
          onClick={() => setOpen(true)}
          className="md:hidden fixed bottom-4 right-4 z-50
            w-11 h-11 rounded-full shadow-lg
            bg-slate-700 hover:bg-slate-600 border border-slate-500
            flex items-center justify-center text-xl
            transition-colors"
          aria-label="Mostrar agentes"
        >
          👥
        </button>
      )}
    </>
  );
}


