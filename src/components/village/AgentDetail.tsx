"use client";

import { useVillageStore } from "@/store/villageStore";
import type { Agent, AgentRole, AgentStatus, Memory } from "@/types/agent";

// ── Status badge ─────────────────────────────────────────────────────
const STATUS_CONFIG: Record<
  AgentStatus,
  { label: string; icon: string; className: string }
> = {
  idle:     { label: "Idle",     icon: "●", className: "text-slate-400" },
  thinking: { label: "Thinking", icon: "◉", className: "text-yellow-400 animate-pulse" },
  walking:  { label: "Walking",  icon: "→", className: "text-cyan-400" },
  working:  { label: "Working",  icon: "⚒", className: "text-orange-300" },
  eating:   { label: "Eating",   icon: "●", className: "text-orange-400" },
  chatting: { label: "Chatting", icon: "◉", className: "text-green-400 animate-pulse" },
  praying:  { label: "Praying",  icon: "✝", className: "text-purple-300 animate-pulse" },
  sleeping: { label: "Sleeping", icon: "◌", className: "text-blue-300" },
};

function StatusBadge({ status }: { status: AgentStatus }) {
  const cfg = STATUS_CONFIG[status];
  return (
    <span className={`flex items-center gap-1 text-[11px] font-mono ${cfg.className}`}>
      <span>{cfg.icon}</span>
      {cfg.label}
    </span>
  );
}

// ── Memory entry ─────────────────────────────────────────────────────
const MEMORY_TYPE_ICON: Record<Memory["type"], string> = {
  observation: "👁️",
  reflection:  "💡",
  plan:        "📋",
};

function importanceDots(importance: number) {
  const filled = Math.round(importance / 2); // 0-5 dots out of 5
  const color =
    importance >= 7 ? "text-red-400" :
    importance >= 4 ? "text-yellow-400" :
    "text-slate-500";
  return (
    <span className={`font-mono text-[9px] tracking-tight ${color}`}>
      {"●".repeat(filled)}{"○".repeat(5 - filled)}
    </span>
  );
}

function MemoryEntry({ memory }: { memory: Memory }) {
  const date = new Date(memory.timestamp);
  const timeStr = date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  return (
    <div className="flex gap-1.5 py-1.5 border-b border-slate-800 last:border-0">
      <span className="text-[11px] shrink-0 mt-0.5">
        {MEMORY_TYPE_ICON[memory.type]}
      </span>
      <div className="flex-1 min-w-0">
        <p className="text-[10px] text-slate-300 leading-tight break-words">
          {memory.content}
        </p>
        <div className="flex items-center gap-2 mt-0.5">
          <span className="text-[9px] text-slate-600">{timeStr}</span>
          {importanceDots(memory.importance)}
        </div>
      </div>
    </div>
  );
}

// ── Token bar ─────────────────────────────────────────────────────────
function TokenBar({ agent }: { agent: Agent }) {
  const pct = Math.min(100, (agent.tokensUsed / 50_000) * 100);
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-[10px]">
        <span className="text-slate-400">Tokens used</span>
        <span className="text-white font-mono">{agent.tokensUsed.toLocaleString()}</span>
      </div>
      <div className="h-1.5 bg-slate-700 rounded-full overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-700"
          style={{ width: `${pct}%`, backgroundColor: agent.accentColor }}
        />
      </div>
    </div>
  );
}

// ── Section wrapper ────────────────────────────────────────────────────
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-[9px] font-mono font-bold text-slate-500 uppercase tracking-widest mb-1.5">
        {title}
      </p>
      {children}
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────
export function AgentDetail({ agentId, onBack }: { agentId: AgentRole; onBack: () => void }) {
  const agent = useVillageStore((s) => s.agents[agentId]);

  if (!agent) return null;

  const recentMemories = [...agent.memories]
    .sort((a, b) => b.timestamp - a.timestamp)
    .slice(0, 10);

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="shrink-0 px-3 py-2 border-b border-slate-700 bg-slate-900">
        <button
          onClick={onBack}
          className="flex items-center gap-1 text-[10px] text-slate-400 hover:text-white mb-2 transition-colors"
        >
          ← Back
        </button>
        <div className="flex items-center gap-2">
          <span
            className="w-8 h-8 rounded-full flex items-center justify-center text-lg shrink-0"
            style={{ backgroundColor: agent.color + "33", border: `2px solid ${agent.accentColor}` }}
          >
            {agent.emoji}
          </span>
          <div className="min-w-0">
            <p className="text-white font-bold text-xs font-mono truncate">{agent.name}</p>
            <StatusBadge status={agent.status} />
          </div>
          <span
            className="ml-auto w-2 h-2 rounded-full shrink-0"
            style={{ backgroundColor: agent.accentColor }}
          />
        </div>
      </div>

      {/* Scrollable body */}
      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        {/* Token usage */}
        <Section title="Usage">
          <TokenBar agent={agent} />
        </Section>

        {/* Current room + task */}
        <Section title="Now">
          <div className="space-y-1">
            <div className="flex justify-between text-[10px]">
              <span className="text-slate-400">Room</span>
              <span className="text-slate-200 font-mono">{agent.currentRoom}</span>
            </div>
            <div className="flex justify-between text-[10px]">
              <span className="text-slate-400">Task</span>
              <span className="text-slate-200 font-mono truncate max-w-[110px]">
                {agent.currentTask ?? "—"}
              </span>
            </div>
          </div>
        </Section>

        {/* Daily plan (Phase 2) */}
        <Section title="Daily plan">
          {agent.dailyPlan ? (
            <p className="text-[10px] text-slate-300 leading-relaxed">{agent.dailyPlan}</p>
          ) : (
            <p className="text-[10px] text-slate-600 italic">
              No plan generated yet
            </p>
          )}
        </Section>

        {/* Reflections (Phase 2) */}
        {agent.reflections.length > 0 && (
          <Section title={`Reflections (${agent.reflections.length})`}>
            <ul className="space-y-1">
              {agent.reflections.slice(-5).map((r, i) => (
                <li key={i} className="text-[10px] text-slate-300 flex gap-1.5">
                  <span className="text-yellow-400 shrink-0">💡</span>
                  <span className="leading-tight">{r}</span>
                </li>
              ))}
            </ul>
          </Section>
        )}

        {/* Memory timeline */}
        <Section title={`Memory stream (${agent.memories.length})`}>
          {recentMemories.length === 0 ? (
            <p className="text-[10px] text-slate-600 italic">No memories yet</p>
          ) : (
            <div className="divide-y divide-slate-800">
              {recentMemories.map((m) => (
                <MemoryEntry key={m.id} memory={m} />
              ))}
            </div>
          )}
        </Section>
      </div>
    </div>
  );
}
