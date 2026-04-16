"use client";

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

  return (
    <aside className="w-64 shrink-0 bg-slate-900 border-l border-slate-700 flex flex-col font-mono text-xs overflow-y-auto">
      {/* Header */}
      <div className="px-3 py-2 border-b border-slate-700 bg-slate-800">
        <p className="text-slate-300 font-bold text-[11px] uppercase tracking-widest">SDD Office</p>
        <p className="text-slate-500 text-[10px]">Total tokens: <span className="text-white font-bold">{totalTokens.toLocaleString()}</span></p>
      </div>

      {/* Agent list */}
      <div className="flex flex-col divide-y divide-slate-800">
        {agents.map((agent) => (
          <div key={agent.id} className="px-3 py-2 hover:bg-slate-800/50 transition-colors">
            <div className="flex items-center justify-between mb-0.5">
              <span className="flex items-center gap-1 text-white font-bold">
                {agent.emoji} {agent.name}
              </span>
              <span
                className="w-2 h-2 rounded-full"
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

            {/* Current task */}
            {agent.currentTask && (
              <p className="mt-1 text-[9px] text-slate-400 truncate">
                → {agent.currentTask}
              </p>
            )}

            {/* Last memory */}
            {agent.memories.length > 0 && (
              <p className="mt-0.5 text-[9px] text-slate-600 truncate">
                💭 {agent.memories[agent.memories.length - 1].content}
              </p>
            )}
          </div>
        ))}
      </div>

      {/* Footer */}
      <div className="mt-auto px-3 py-2 border-t border-slate-700 text-[10px] text-slate-600">
        <p>Inspired by Park et al. 2023</p>
        <p className="text-slate-700">arXiv:2304.03442</p>
      </div>
    </aside>
  );
}
