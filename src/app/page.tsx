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
        <main className="flex-1 min-w-0 min-h-0 overflow-hidden">
          <VillageSimulation />
        </main>
        <AgentHUD />
      </div>
    </AuthGuard>
  );
}
