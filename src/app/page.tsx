import { OfficeSimulation } from "@/components/office/OfficeSimulation";
import { AgentHUD } from "@/components/office/AgentHUD";

export default function Home() {
  return (
    <div className="flex h-screen w-screen bg-slate-950 overflow-hidden">
      {/* Main office canvas */}
      <main className="flex-1 flex flex-col overflow-auto">
        {/* Top bar */}
        <header className="shrink-0 px-4 py-2 bg-slate-900 border-b border-slate-700 flex items-center gap-3">
          <span className="text-lg">🏢</span>
          <span className="font-mono text-sm font-bold text-white">SDD Office</span>
          <span className="font-mono text-xs text-slate-500">— Generative Agent Simulation</span>
        </header>

        <div className="flex-1 flex items-start justify-center p-6">
          <OfficeSimulation />
        </div>
      </main>

      {/* Sidebar HUD */}
      <AgentHUD />
    </div>
  );
}
