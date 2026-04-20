import { AgentHUD } from "@/components/village/AgentHUD";
import { VillageSimulation } from "@/components/village/VillageSimulation";
import { AuthGuard } from "@/components/AuthGuard";
import { LoginPage } from "@/components/LoginPage";

export default function Home() {
  return (
    <AuthGuard
      fallback={<LoginPage />}
    >
      <div className="flex h-full w-full bg-[#0a0a0a] overflow-hidden">
        <main className="min-h-0 min-w-0 flex-1 overflow-hidden">
          <VillageSimulation />
        </main>
        <AgentHUD />
      </div>
    </AuthGuard>
  );
}
