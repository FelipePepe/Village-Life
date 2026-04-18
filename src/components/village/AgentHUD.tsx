"use client";

import { useState } from "react";
import { useVillageStore } from "@/store/villageStore";
import { AgentDetail } from "./AgentDetail";
import type { AgentRole } from "@/types/agent";

const statusColor: Record<string, string> = {
  idle:     "text-slate-400",
  thinking: "text-yellow-400",
  walking:  "text-cyan-400",
  eating:   "text-orange-400",
  chatting: "text-green-400",
  working:  "text-green-300",
};

function AgentList({ onSelect }: { onSelect?: (id: AgentRole) => void }) {
  const agents = useVillageStore((s) => s.agents);
  const selectedAgent = useVillageStore((s) => s.selectedAgent);
  const agentList = Object.values(agents);
  const totalTokens = agentList.reduce((sum, a) => sum + a.tokensUsed, 0);

  return (
    <>
      <div className="px-3 py-2 bg-slate-800 border-b border-slate-700 shrink-0">
        <p className="text-slate-500 text-[10px]">
          Total tokens:{" "}
          <span className="text-white font-bold">{totalTokens.toLocaleString()}</span>
        </p>
      </div>

      <div className="flex flex-col divide-y divide-slate-800 overflow-y-auto flex-1">
        {agentList.map((agent) => (
          <button
            key={agent.id}
            onClick={() => onSelect?.(agent.id as AgentRole)}
            className={`px-3 py-2 text-left hover:bg-slate-800/70 transition-colors ${
              selectedAgent === agent.id ? "bg-slate-800" : ""
            }`}
          >
            <div className="flex items-center justify-between mb-0.5">
              <span className="flex items-center gap-1.5 text-white font-bold text-xs">
                {agent.emoji}
                <span className="truncate max-w-[110px]">{agent.name}</span>
              </span>
              <span
                className="w-2 h-2 rounded-full shrink-0 ml-1"
                style={{ backgroundColor: agent.accentColor }}
              />
            </div>
            <div className="flex justify-between text-[10px]">
              <span className={statusColor[agent.status] ?? "text-slate-400"}>
                {agent.status}
              </span>
              <span className="text-slate-500">{agent.tokensUsed.toLocaleString()} tk</span>
            </div>
            {/* Token bar */}
            <div className="mt-1 h-1 bg-slate-700 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${Math.min(100, (agent.tokensUsed / 50000) * 100)}%`,
                  backgroundColor: agent.accentColor,
                }}
              />
            </div>
            {/* Active task */}
            {agent.currentTask && (
              <p className="mt-1 text-[10px] text-slate-400 truncate">
                {agent.currentTask}
              </p>
            )}
            {/* Speech bubble preview */}
            {agent.speech && (
              <p className="mt-1 text-[10px] text-cyan-400 italic truncate">
                &ldquo;{agent.speech}&rdquo;
              </p>
            )}
          </button>
        ))}
      </div>
    </>
  );
}

// ── Desktop Sidebar ──────────────────────────────────────────────────
function DesktopHUD({ onSelect }: { onSelect?: (id: AgentRole) => void }) {
  const [open, setOpen] = useState(true);
  const selectedAgent = useVillageStore((s) => s.selectedAgent);
  const selectAgent = useVillageStore((s) => s.selectAgent);

  return (
    <>
      {/* Sidebar panel */}
      <aside
        className={`hidden md:flex flex-col bg-slate-900 border-l border-slate-700 transition-all duration-300 ${
          open ? "w-52" : "w-0 overflow-hidden border-0"
        }`}
      >
        {open && (
          <>
            {selectedAgent ? (
              <AgentDetail
                agentId={selectedAgent}
                onBack={() => selectAgent(null)}
              />
            ) : (
              <>
                <div className="flex items-center justify-between px-3 py-2 border-b border-slate-700 shrink-0">
                  <span className="text-slate-300 text-xs font-bold font-mono tracking-wider">
                    AGENTS
                  </span>
                  <button
                    onClick={() => setOpen(false)}
                    className="text-slate-500 hover:text-white text-base leading-none"
                    title="Collapse"
                  >
                    ✕
                  </button>
                </div>
                <AgentList onSelect={onSelect} />
              </>
            )}
          </>
        )}
      </aside>

      {/* Re-open tab */}
      {!open && (
        <button
          onClick={() => setOpen(true)}
          className="hidden md:flex items-center justify-center w-6 bg-slate-800 border-l border-slate-700 text-slate-400 hover:text-white hover:bg-slate-700 transition-colors"
          title="Open agent panel"
        >
          <span className="rotate-90 text-xs whitespace-nowrap font-mono text-[10px]">
            AGENTS
          </span>
        </button>
      )}
    </>
  );
}

// ── Mobile Bottom Sheet ──────────────────────────────────────────────
function MobileHUD({ onSelect }: { onSelect?: (id: AgentRole) => void }) {
  const [open, setOpen] = useState(false);
  const selectedAgent = useVillageStore((s) => s.selectedAgent);
  const selectAgent = useVillageStore((s) => s.selectAgent);

  return (
    <div className="md:hidden">
      {/* FAB */}
      <button
        onClick={() => setOpen(true)}
        className="fixed bottom-4 right-4 z-50 w-12 h-12 rounded-full bg-slate-700 border border-slate-500 shadow-lg flex items-center justify-center text-white text-lg"
      >
        🤖
      </button>

      {/* Backdrop */}
      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm"
          onClick={() => setOpen(false)}
        />
      )}

      {/* Sheet */}
      <div
        className={`fixed inset-x-0 bottom-0 z-50 bg-slate-900 border-t border-slate-700 rounded-t-xl transition-transform duration-300 ${
          open ? "translate-y-0" : "translate-y-full"
        }`}
        style={{ maxHeight: "70vh", display: "flex", flexDirection: "column" }}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-700 shrink-0">
          <span className="text-slate-300 text-sm font-bold font-mono">
            {selectedAgent ? "AGENT DETAIL" : "AGENTS"}
          </span>
          <button
            onClick={() => { setOpen(false); selectAgent(null); }}
            className="text-slate-400 hover:text-white text-xl leading-none"
          >
            ✕
          </button>
        </div>
        <div className="overflow-y-auto flex-1">
          {selectedAgent ? (
            <AgentDetail
              agentId={selectedAgent}
              onBack={() => selectAgent(null)}
            />
          ) : (
            <AgentList onSelect={(id) => { onSelect?.(id); }} />
          )}
        </div>
      </div>
    </div>
  );
}

// ── Exported component ───────────────────────────────────────────────
export function AgentHUD() {
  const selectAgent = useVillageStore((s) => s.selectAgent);

  return (
    <>
      <DesktopHUD onSelect={selectAgent} />
      <MobileHUD  onSelect={selectAgent} />
    </>
  );
}

