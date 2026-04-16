import { OfficeSimulation } from "@/components/office/OfficeSimulation";
import { AgentHUD } from "@/components/office/AgentHUD";

export default function Home() {
  return (
    <div className="flex h-screen w-screen bg-slate-950 overflow-hidden">
      {/* Main office canvas */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top bar */}
        <header className="shrink-0 px-4 py-2 bg-slate-900 border-b border-slate-700 flex items-center gap-3">
          <span className="text-lg">🏢</span>
          <span className="font-mono text-sm font-bold text-white">SDD Office</span>
          <span className="hidden sm:inline font-mono text-xs text-slate-500">
            — Generative Agent Simulation
          </span>
        </header>

        {/* Office fills remaining space */}
        <div className="flex-1 min-h-0 p-2 sm:p-4">
          <OfficeSimulation />
        </div>
      </main>

      {/* Sidebar HUD — handles its own open/close state */}
      <AgentHUD />
    </div>
  );
}
