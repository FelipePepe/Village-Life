import { AgentHUD } from "@/components/village/AgentHUD";
import { VillageSimulation } from "@/components/village/VillageSimulation";

export default function Home() {
  return (
    <div className="flex h-full w-full bg-[#0a0a0a] overflow-hidden">
      <main className="flex-1 min-w-0 min-h-0 overflow-hidden">
        <VillageSimulation />
      </main>
      <AgentHUD />
    </div>
  );
}
