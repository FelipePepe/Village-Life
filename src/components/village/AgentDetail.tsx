"use client";

import { useRef, useState } from "react";
import { summarizeAgentGrowth } from "@/lib/agentGrowth";
import { useAuth } from "@/hooks/useAuth";
import { getRecentSocialMemories } from "@/lib/socialContext";
import { useVillageStore } from "@/store/villageStore";
import { createObservation } from "@/lib/memoryStream";
import { getActionPosition } from "@/lib/movement";
import type { Agent, AgentId, AgentStatus, Memory, PlayerChatMessage, RoomId } from "@/types/agent";
import type { GovernmentRegime } from "@/types/world";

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

const SOURCE_LABEL: Record<NonNullable<Agent["activityTrace"]>["source"], string> = {
  directive: "Directiva",
  night: "Noche",
  event: "Evento",
  plan: "Plan",
  routine: "Rutina",
  social: "Social",
};

const MANUAL_MOVE_ROOMS: { room: RoomId; label: string }[] = [
  { room: "plaza", label: "Plaza" },
  { room: "market", label: "Mercado" },
  { room: "inn", label: "Posada" },
  { room: "tavern", label: "Taberna" },
  { room: "church", label: "Iglesia" },
  { room: "town_hall", label: "Ayuntamiento" },
  { room: "farm", label: "Granja" },
  { room: "forest", label: "Bosque" },
  { room: "guard_post", label: "Guardia" },
  { room: "blacksmith_shop", label: "Herreria" },
  { room: "housing_north", label: "Barrio Norte" },
  { room: "housing_south", label: "Barrio Sur" },
];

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

// ── Economy ──────────────────────────────────────────────────────────
function EconomyPanel({ agent }: { agent: Agent }) {
  const hungerPct = Math.min(100, Math.max(0, agent.hunger));
  const hungerColor =
    agent.hunger >= 80 ? "bg-red-500" :
    agent.hunger >= 50 ? "bg-orange-400" :
    "bg-emerald-500";
  const hungerLabel =
    agent.hunger >= 95 ? "Hambriento" :
    agent.hunger >= 80 ? "Muy hambriento" :
    agent.hunger >= 50 ? "Con apetito" :
    "Saciado";

  return (
    <div className="space-y-2">
      <div className="flex justify-between text-[10px]">
        <span className="text-slate-400">Monedas</span>
        <span className="text-amber-300 font-mono">{agent.money}</span>
      </div>
      <div className="space-y-1">
        <div className="flex justify-between text-[10px]">
          <span className="text-slate-400">Hambre</span>
          <span className="text-slate-200 font-mono">{hungerLabel} ({Math.round(agent.hunger)})</span>
        </div>
        <div className="h-1.5 bg-slate-700 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-700 ${hungerColor}`}
            style={{ width: `${hungerPct}%` }}
          />
        </div>
      </div>
    </div>
  );
}

function TreasuryPanel() {
  const { requestReauth } = useAuth();
  const treasuryBalance = useVillageStore((s) => s.treasuryBalance);
  const laborTaxPerHour = useVillageStore((s) => s.laborTaxPerHour);
  const regime = useVillageStore((s) => s.regime);
  const setTaxPolicy = useVillageStore((s) => s.setTaxPolicy);
  const hydrateWorld = useVillageStore((s) => s.hydrateWorld);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function updatePolicy(patch: { laborTaxPerHour?: number; regime?: GovernmentRegime }) {
    if (saving) return;
    setSaving(true);
    setError(null);

    try {
      const response = await fetch("/api/world/tax-policy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });

      const data = await response.json() as {
        error?: string;
        laborTaxPerHour?: number;
        treasuryBalance?: number;
        regime?: GovernmentRegime;
      };

      if (response.status === 401) {
        requestReauth(data.error ?? "Tu sesión ya no es válida. Inicia una nueva sesión.");
        return;
      }

      if (!response.ok) {
        setError(data.error ?? "No se pudo actualizar la politica fiscal.");
        return;
      }

      setTaxPolicy({
        laborTaxPerHour: data.laborTaxPerHour,
        treasuryBalance: data.treasuryBalance,
        regime: data.regime,
      });
    } catch (err) {
      console.error("[TreasuryPanel] failed to update policy", err);
      setError("No se pudo actualizar la politica fiscal.");
    } finally {
      setSaving(false);
    }
  }

  async function triggerTreasuryAction(action: "communal_meal" | "guard_patrol_fund") {
    if (saving) return;
    setSaving(true);
    setError(null);

    try {
      const response = await fetch("/api/world/treasury-action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });

      const data = await response.json() as {
        error?: string;
        snapshot?: import("@/types/world").WorldSnapshot;
      };

      if (response.status === 401) {
        requestReauth(data.error ?? "Tu sesión ya no es válida. Inicia una nueva sesión.");
        return;
      }

      if (!response.ok || !data.snapshot) {
        setError(data.error ?? "No se pudo ejecutar la accion del tesoro.");
        return;
      }

      hydrateWorld(data.snapshot);
    } catch (err) {
      console.error("[TreasuryPanel] failed to run treasury action", err);
      setError("No se pudo ejecutar la accion del tesoro.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex justify-between text-[10px]">
        <span className="text-slate-400">Tesoro</span>
        <span className="text-emerald-300 font-mono">{treasuryBalance}</span>
      </div>
      <div className="flex justify-between text-[10px]">
        <span className="text-slate-400">Impuesto/hora</span>
        <span className="text-slate-200 font-mono">{laborTaxPerHour}</span>
      </div>
      <div className="flex justify-between text-[10px]">
        <span className="text-slate-400">Regimen</span>
        <span className="text-slate-200 font-mono uppercase">{regime}</span>
      </div>
      <div className="space-y-1 pt-1">
        <div className="text-[10px] text-slate-400">Fiscalidad</div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={saving || laborTaxPerHour <= 0}
            onClick={() => updatePolicy({ laborTaxPerHour: laborTaxPerHour - 1 })}
            className="rounded border border-slate-600 px-2 py-1 text-[10px] font-mono text-slate-200 disabled:opacity-40"
          >
            - impuesto
          </button>
          <button
            type="button"
            disabled={saving || laborTaxPerHour >= 8}
            onClick={() => updatePolicy({ laborTaxPerHour: laborTaxPerHour + 1 })}
            className="rounded border border-slate-600 px-2 py-1 text-[10px] font-mono text-slate-200 disabled:opacity-40"
          >
            + impuesto
          </button>
        </div>
      </div>
      <div className="space-y-1 pt-1">
        <div className="text-[10px] text-slate-400">Gobierno</div>
        <div className="flex flex-wrap gap-2">
          {(["democracy", "monarchy", "autocracy"] as const).map((nextRegime) => (
            <button
              key={nextRegime}
              type="button"
              disabled={saving || regime === nextRegime}
              onClick={() => updatePolicy({ regime: nextRegime })}
              className={`rounded border px-2 py-1 text-[10px] font-mono disabled:opacity-40 ${
                regime === nextRegime
                  ? "border-amber-400/40 bg-amber-500/15 text-amber-100"
                  : "border-slate-600 text-slate-200"
              }`}
            >
              {nextRegime}
            </button>
          ))}
        </div>
      </div>
      <div className="space-y-1 pt-1">
        <div className="text-[10px] text-slate-400">Gasto publico</div>
        <button
          type="button"
          disabled={saving || treasuryBalance < 25}
          onClick={() => triggerTreasuryAction("communal_meal")}
          className="rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 text-[10px] font-mono text-emerald-100 disabled:opacity-40"
        >
          Banquete comunal (-25)
        </button>
        <button
          type="button"
          disabled={saving || treasuryBalance < 18}
          onClick={() => triggerTreasuryAction("guard_patrol_fund")}
          className="rounded border border-cyan-500/30 bg-cyan-500/10 px-2 py-1 text-[10px] font-mono text-cyan-100 disabled:opacity-40"
        >
          Fondo de patrulla (-18)
        </button>
      </div>
      {error && (
        <p className="text-[10px] text-rose-300">{error}</p>
      )}
    </div>
  );
}

function LineagePanel({ agent }: { agent: Agent }) {
  const agents = useVillageStore((s) => s.agents);
  const buildings = useVillageStore((s) => s.buildings);
  const households = useVillageStore((s) => s.households);
  const relationshipEdges = useVillageStore((s) => s.relationshipEdges);
  const home = agent.homeId ? buildings[agent.homeId] : null;
  const household = agent.householdId ? households[agent.householdId] : null;
  const relevantEdges = Object.values(relationshipEdges).filter(
    (edge) => edge.agentA === agent.id || edge.agentB === agent.id
  );
  const relationCount = relevantEdges.length;
  const strongestBond = [...relevantEdges].sort(
    (a, b) => b.affinity + b.trust + b.attraction - (a.affinity + a.trust + a.attraction)
  )[0];
  const bondOtherId =
    strongestBond?.agentA === agent.id ? strongestBond.agentB : strongestBond?.agentA;
  const householdMembers = (household?.memberIds ?? [])
    .map((memberId) => agents[memberId]?.name)
    .filter(Boolean)
    .join(", ");
  const children = (agent.childIds ?? [])
    .map((childId) => agents[childId]?.name)
    .filter(Boolean)
    .join(", ");
  const parents = (agent.parentIds ?? [])
    .map((parentId) => agents[parentId]?.name)
    .filter(Boolean)
    .join(", ");
  const growthSummary = summarizeAgentGrowth(agent);
  const topBonds = [...relevantEdges]
    .sort((a, b) => b.affinity + b.trust + b.attraction - (a.affinity + a.trust + a.attraction))
    .slice(0, 3)
    .map((edge) => ({
      id: edge.id,
      otherId: edge.agentA === agent.id ? edge.agentB : edge.agentA,
      kind: edge.relationshipKind,
      score: edge.affinity + edge.trust + edge.attraction + edge.kinship - edge.rivalry,
    }));
  const socialMemories = getRecentSocialMemories(agent, { agents, households, buildings, relationshipEdges }, 4);

  return (
    <div className="space-y-2">
      <div className="flex justify-between text-[10px]">
        <span className="text-slate-400">Edad</span>
        <span className="text-slate-200 font-mono">{agent.ageYears ?? "?"}</span>
      </div>
      <div className="flex justify-between text-[10px]">
        <span className="text-slate-400">Etapa</span>
        <span className="text-slate-200 font-mono">{agent.lifeStage ?? "?"}</span>
      </div>
      <div className="flex justify-between text-[10px]">
        <span className="text-slate-400">Hogar</span>
        <span className="text-slate-200 font-mono">{home?.label ?? "Sin casa"}</span>
      </div>
      <div className="flex justify-between text-[10px]">
        <span className="text-slate-400">Unidad domestica</span>
        <span className="text-slate-200 font-mono">{household?.memberIds.length ?? 0}</span>
      </div>
      <div className="flex justify-between gap-3 text-[10px]">
        <span className="text-slate-400">Pareja</span>
        <span className="text-right text-slate-200 font-mono">{agent.partnerId ? agents[agent.partnerId]?.name ?? agent.partnerId : "Nadie"}</span>
      </div>
      <div className="flex justify-between gap-3 text-[10px]">
        <span className="text-slate-400">Padres</span>
        <span className="text-right text-slate-200 font-mono">{parents || "Sin registrar"}</span>
      </div>
      <div className="flex justify-between gap-3 text-[10px]">
        <span className="text-slate-400">Descendencia</span>
        <span className="text-right text-slate-200 font-mono">{children || "Sin hijos"}</span>
      </div>
      <div className="flex justify-between gap-3 text-[10px]">
        <span className="text-slate-400">Casa</span>
        <span className="text-right text-slate-200 font-mono">{householdMembers || "Sin convivientes"}</span>
      </div>
      <div className="flex justify-between text-[10px]">
        <span className="text-slate-400">Vinculos</span>
        <span className="text-slate-200 font-mono">{relationCount}</span>
      </div>
      <div className="flex justify-between gap-3 text-[10px]">
        <span className="text-slate-400">Trayectoria</span>
        <span className="text-right text-slate-200 font-mono">{growthSummary}</span>
      </div>
      <div className="flex justify-between gap-3 text-[10px]">
        <span className="text-slate-400">Lazo mayor</span>
        <span className="text-right text-slate-200 font-mono">
          {bondOtherId ? `${agents[bondOtherId]?.name ?? bondOtherId} · ${strongestBond.relationshipKind}` : "Ninguno"}
        </span>
      </div>
      <div className="space-y-1 pt-2">
        <div className="text-[9px] font-mono uppercase tracking-widest text-slate-500">Lazos fuertes</div>
        {topBonds.length === 0 ? (
          <p className="text-[10px] text-slate-600 italic">Sin relaciones destacadas</p>
        ) : (
          topBonds.map((bond) => (
            <div key={bond.id} className="flex justify-between gap-3 text-[10px]">
              <span className="text-slate-300">{agents[bond.otherId]?.name ?? bond.otherId}</span>
              <span className="text-right font-mono text-slate-400">
                {bond.kind} · {bond.score}
              </span>
            </div>
          ))
        )}
      </div>
      <div className="space-y-1 pt-2">
        <div className="text-[9px] font-mono uppercase tracking-widest text-slate-500">Memoria social</div>
        {socialMemories.length === 0 ? (
          <p className="text-[10px] text-slate-600 italic">Sin recuerdos sociales recientes</p>
        ) : (
          socialMemories.map((memory) => (
            <div key={memory.id} className="rounded-md border border-slate-800 bg-slate-950/50 px-2 py-1.5">
              <p className="text-[10px] leading-tight text-slate-300">{memory.content}</p>
            </div>
          ))
        )}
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

function ChatMessage({ message }: { message: PlayerChatMessage }) {
  const isUser = message.role === "user";

  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[85%] rounded-lg px-2.5 py-2 text-[10px] leading-relaxed ${
          isUser
            ? "bg-cyan-500/20 text-cyan-100 border border-cyan-400/20"
            : "bg-slate-800 text-slate-200 border border-slate-700"
        }`}
      >
        {message.content}
      </div>
    </div>
  );
}

function createChatMessage(role: PlayerChatMessage["role"], content: string): PlayerChatMessage {
  const timestamp = Date.now();

  return {
    id: `chat-${timestamp}-${role}`,
    role,
    content,
    timestamp,
  };
}

const EMPTY_CHAT_HISTORY: PlayerChatMessage[] = [];

// ── Main component ────────────────────────────────────────────────────
export function AgentDetail({ agentId, onBack }: { agentId: AgentId; onBack: () => void }) {
  const { requestReauth } = useAuth();
  const agent = useVillageStore((s) => s.agents[agentId]);
  const chatHistory = useVillageStore((s) => s.chatHistory[agentId] ?? EMPTY_CHAT_HISTORY);
  const appendChatMessage = useVillageStore((s) => s.appendChatMessage);
  const addMemory = useVillageStore((s) => s.addMemory);
  const updateRelationship = useVillageStore((s) => s.updateRelationship);
  const addTokens = useVillageStore((s) => s.addTokens);
  const setSpeech = useVillageStore((s) => s.setSpeech);
  const updateAgent = useVillageStore((s) => s.updateAgent);
  const setAgentDirective = useVillageStore((s) => s.setAgentDirective);
  const [draft, setDraft] = useState("");
  const personaInputRef = useRef<HTMLTextAreaElement>(null);
  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const sortedChat = [...chatHistory].sort((a, b) => a.timestamp - b.timestamp);

  if (!agent) return null;

  const recentMemories = [...agent.memories]
    .sort((a, b) => b.timestamp - a.timestamp)
    .slice(0, 10);
  const isPlayerVillager = agent.id === "villager";

  function moveVillagerTo(room: RoomId) {
    const freshAgent = useVillageStore.getState().agents[agentId];
    const targetPosition = getActionPosition(freshAgent, room);
    const activity =
      room === "inn"
        ? "yendo a descansar a la posada"
        : `yendo por tu cuenta hacia ${room}`;

    updateAgent(agentId, {
      currentTask: activity,
      targetRoom: room,
      targetPosition,
      status: "walking",
      activityTrace: {
        source: "directive",
        reason: "The player is directly controlling this villager's destination.",
        targetRoom: room,
      },
    });
    setAgentDirective(agentId, {
      room,
      activity,
      position: targetPosition,
      ticksRemaining: 8,
    });
    addMemory(
      agentId,
      createObservation(`${agent.name} recibió una orden manual y salió hacia ${room}.`, 4)
    );
  }

  function releaseVillagerControl() {
    setAgentDirective(agentId, null);
    updateAgent(agentId, {
      currentTask: null,
      targetRoom: null,
      targetPosition: null,
      activityTrace: null,
    });
    addMemory(
      agentId,
      createObservation(`${agent.name} volvió a moverse por su propia cuenta.`, 3)
    );
  }

  function savePersona() {
    const personaNote = personaInputRef.current?.value.trim() || null;
    updateAgent(agentId, { personaNote });
    addMemory(
      agentId,
      createObservation(
        personaNote
          ? `${agent.name} adoptó esta personalidad: ${personaNote}.`
          : `${agent.name} volvió a no tener una personalidad definida.`,
        4
      )
    );
  }

  async function sendMessage() {
    const message = draft.trim();
    if (!message || sending) return;

    const userMessage = createChatMessage("user", message);

    appendChatMessage(agentId, userMessage);
    addMemory(agentId, createObservation(`A visitor told ${agent.name}: "${message}"`, 3));
    setDraft("");
    setSending(true);
    setChatError(null);

    try {
      const latestAgent = useVillageStore.getState().agents[agentId];
      const response = await fetch("/api/agent/player-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          agentId,
          message,
          history: sortedChat.concat(userMessage),
          memories: latestAgent.memories,
          currentRoom: latestAgent.currentRoom,
          status: latestAgent.status,
          currentTask: latestAgent.currentTask,
          dailyPlan: latestAgent.dailyPlan,
          personaNote: latestAgent.personaNote,
          relationships: latestAgent.relationships,
        }),
      });

      const data = await response.json() as {
        error?: string;
        reply?: string;
        relationshipUpdate?: string;
        tokensUsed?: number;
        action?: {
          room: Agent["currentRoom"];
          activity: string;
        };
      };

      if (response.status === 401) {
        requestReauth(data.error ?? "Tu sesión ya no es válida. Inicia una nueva sesión.");
        return;
      }

      if (!response.ok || !data.reply) {
        setChatError(data.error ?? "The villager did not answer.");
        return;
      }

      const replyMessage = createChatMessage("agent", data.reply);

      appendChatMessage(agentId, replyMessage);
      addMemory(agentId, createObservation(`${agent.name} told a visitor: "${data.reply}"`, 4));
      if (data.relationshipUpdate) {
        updateRelationship(agentId, "Visitor", data.relationshipUpdate);
      }
      if (data.tokensUsed) {
        addTokens(agentId, data.tokensUsed);
      }
      if (data.action) {
        const targetPosition = getActionPosition(useVillageStore.getState().agents[agentId], data.action.room);
        updateAgent(agentId, {
          currentTask: data.action.activity,
          targetRoom: data.action.room,
          targetPosition: targetPosition,
          status: "walking",
        });
        setAgentDirective(agentId, {
          room: data.action.room,
          activity: data.action.activity,
          position: targetPosition,
          ticksRemaining: 3,
        });
        addMemory(
          agentId,
          createObservation(`${agent.name} decidió ${data.action.activity} y se dirigió a ${data.action.room}.`, 5)
        );
      }

      setSpeech(agentId, data.reply);
      setTimeout(() => {
        const fresh = useVillageStore.getState().agents[agentId];
        if (fresh?.speech === data.reply) {
          useVillageStore.getState().setSpeech(agentId, null);
        }
      }, 4000);
    } catch {
      setChatError("Could not reach the villager right now.");
    } finally {
      setSending(false);
    }
  }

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
        {/* Economy */}
        <Section title="Economía">
          <EconomyPanel agent={agent} />
        </Section>

        <Section title="Linaje">
          <LineagePanel agent={agent} />
        </Section>

        {agent.id === "mayor" && (
          <Section title="Tesoro">
            <TreasuryPanel />
          </Section>
        )}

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
              <span className="text-slate-400">Target</span>
              <span className="text-slate-200 font-mono">{agent.targetRoom ?? "—"}</span>
            </div>
            <div className="flex justify-between text-[10px]">
              <span className="text-slate-400">Task</span>
              <span className="text-slate-200 font-mono truncate max-w-[110px]">
                {agent.currentTask ?? "—"}
              </span>
            </div>
            <div className="flex justify-between text-[10px]">
              <span className="text-slate-400">Position</span>
              <span className="text-slate-200 font-mono">
                {agent.position.x},{agent.position.y}
              </span>
            </div>
            <div className="flex justify-between text-[10px]">
              <span className="text-slate-400">Source</span>
              <span className="text-slate-200 font-mono">
                {agent.activityTrace ? SOURCE_LABEL[agent.activityTrace.source] : "—"}
              </span>
            </div>
            <div className="pt-1">
              <span className="text-[10px] text-slate-400">Why</span>
              <p className="mt-1 text-[10px] leading-relaxed text-slate-300">
                {agent.activityTrace?.reason ?? "No decision trace yet."}
              </p>
            </div>
          </div>
        </Section>

        {isPlayerVillager && (
          <Section title="Personality">
            <div className="space-y-2">
              <p className="text-[10px] text-slate-400 leading-relaxed">
                Define como quieres que piense y hable Sandman. Esto afecta a su chat, sus planes y sus reflexiones.
              </p>
              <textarea
                key={`persona-${agent.id}-${agent.personaNote ?? ""}`}
                ref={personaInputRef}
                defaultValue={agent.personaNote ?? ""}
                rows={4}
                placeholder="Ej.: callado, ironico, curioso, algo supersticioso, protector con la gente del pueblo..."
                className="w-full resize-none rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-[10px] text-slate-100 outline-none transition-colors placeholder:text-slate-500 focus:border-cyan-400/60"
              />
              <button
                onClick={savePersona}
                className="w-full rounded-md border border-cyan-400/30 bg-cyan-500/15 px-2 py-1.5 text-[10px] font-mono text-cyan-100 transition-colors hover:bg-cyan-500/25"
              >
                Guardar personalidad
              </button>
            </div>
          </Section>
        )}

        {isPlayerVillager && (
          <Section title="Manual control">
            <div className="space-y-2">
              <p className="text-[10px] text-slate-400 leading-relaxed">
                Puedes darle una orden manual o soltarlo para que vuelva a decidir por su cuenta.
              </p>
              <button
                onClick={releaseVillagerControl}
                className="w-full rounded-md border border-amber-400/30 bg-amber-500/10 px-2 py-1.5 text-[10px] font-mono text-amber-100 transition-colors hover:bg-amber-500/20"
              >
                Volver a autonomia
              </button>
              <div className="grid grid-cols-2 gap-2">
                {MANUAL_MOVE_ROOMS.map(({ room, label }) => (
                  <button
                    key={room}
                    onClick={() => moveVillagerTo(room)}
                    className={`rounded-md border px-2 py-1.5 text-[10px] font-mono transition-colors ${
                      agent.targetRoom === room
                        ? "border-cyan-400/60 bg-cyan-500/20 text-cyan-100"
                        : "border-slate-700 bg-slate-900 text-slate-200 hover:border-cyan-400/40 hover:bg-slate-800"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </Section>
        )}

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

        <Section title="Chat">
          <div className="space-y-2">
            <div className="max-h-48 overflow-y-auto rounded-lg border border-slate-800 bg-slate-950/70 p-2 space-y-2">
              {sortedChat.length === 0 ? (
                <p className="text-[10px] text-slate-600 italic">
                  Start a conversation with {agent.name}.
                </p>
              ) : (
                sortedChat.map((message) => (
                  <ChatMessage key={message.id} message={message} />
                ))
              )}
            </div>
            <textarea
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  void sendMessage();
                }
              }}
              rows={3}
              placeholder={`Ask ${agent.name} something...`}
              className="w-full resize-none rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-[10px] text-slate-100 outline-none transition-colors placeholder:text-slate-500 focus:border-cyan-400/60"
            />
            <div className="flex items-center justify-between gap-2">
              {chatError ? (
                <span className="text-[10px] text-red-400">{chatError}</span>
              ) : (
                <span className="text-[10px] text-slate-500">
                  Enter to send, Shift+Enter for newline.
                </span>
              )}
              <button
                onClick={() => void sendMessage()}
                disabled={sending || !draft.trim()}
                className="rounded-md border border-cyan-400/30 bg-cyan-500/15 px-2.5 py-1 text-[10px] font-mono text-cyan-100 transition-colors hover:bg-cyan-500/25 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {sending ? "Sending..." : "Send"}
              </button>
            </div>
          </div>
        </Section>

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
