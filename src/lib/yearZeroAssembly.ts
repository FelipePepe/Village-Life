import { AGENT_BY_ID } from "@/lib/agents";
import { createObservation } from "@/lib/memoryStream";
import { type RoleAssemblyOutput, type GovernmentRegime } from "@/lib/schemas";
import type { Agent, AgentId, SelectableRole } from "@/types/agent";
import type { WorldSnapshot } from "@/types/world";

const ROLE_LABELS: Record<SelectableRole, string> = {
  blacksmith: "herrero",
  innkeeper: "tabernero",
  farmer: "granjero",
  guard: "guardia",
  merchant: "mercader",
  healer: "sanadora",
  mayor: "alcalde",
  baker: "panadera",
  hunter: "cazador",
};

const ROLE_BUILDINGS: Partial<Record<SelectableRole | "priest", string>> = {
  blacksmith: "forge-main",
  innkeeper: "tavern-main",
  farmer: "farmstead-west",
  merchant: "market-stall-east",
  mayor: "town-hall",
  baker: "bakery-main",
  priest: "church-main",
};

function isAssemblyParticipant(agent: Agent) {
  return !agent.playerControlled && agent.role === null && agent.lifeStage !== "child";
}

function distributeTokens(totalTokens: number, ids: AgentId[]) {
  if (ids.length === 0 || totalTokens <= 0) {
    return new Map<AgentId, number>();
  }

  const base = Math.floor(totalTokens / ids.length);
  let remainder = totalTokens % ids.length;
  return new Map(
    ids.map((id) => {
      const next = base + (remainder > 0 ? 1 : 0);
      remainder = Math.max(0, remainder - 1);
      return [id, next];
    })
  );
}

function syncRoleBuildings(snapshot: WorldSnapshot) {
  for (const buildingId of Object.values(ROLE_BUILDINGS)) {
    const building = buildingId ? snapshot.buildings[buildingId] : null;
    if (building) {
      building.occupantIds = [];
    }
  }

  for (const agent of Object.values(snapshot.agents)) {
    const role = agent.role;
    if (!role) {
      continue;
    }

    const buildingId = ROLE_BUILDINGS[role];
    const building = buildingId ? snapshot.buildings[buildingId] : null;
    if (building) {
      building.occupantIds = [...new Set([...building.occupantIds, agent.id])];
    }
  }
}

export function needsYearZeroAssembly(snapshot: WorldSnapshot) {
  if (snapshot.villagePhase !== "year0") {
    return false;
  }

  return Object.values(snapshot.agents).some(isAssemblyParticipant);
}

export function buildYearZeroAssemblyParticipants(snapshot: WorldSnapshot) {
  return Object.values(snapshot.agents)
    .filter(isAssemblyParticipant)
    .sort((left, right) => left.name.localeCompare(right.name));
}

export function applyYearZeroAssemblyResult(
  snapshot: WorldSnapshot,
  result: RoleAssemblyOutput,
  totalTokensUsed = 0
) {
  const participants = buildYearZeroAssemblyParticipants(snapshot);
  const participantIds = new Set(participants.map((agent) => agent.id));
  const assignments = result.assignments.filter((assignment) => participantIds.has(assignment.agentId));
  const uniqueAgentIds = new Set(assignments.map((assignment) => assignment.agentId));
  const uniqueRoles = new Set(assignments.map((assignment) => assignment.role));

  if (assignments.length !== participants.length || uniqueAgentIds.size !== participants.length || uniqueRoles.size !== participants.length) {
    return false;
  }

  const tokensByAgent = distributeTokens(totalTokensUsed, participants.map((agent) => agent.id));

  for (const participant of participants) {
    const assignment = assignments.find((entry) => entry.agentId === participant.id);
    if (!assignment) {
      return false;
    }

    const roleTemplate = AGENT_BY_ID[assignment.role];
    const matchingLine = result.dialogue.find(
      (line) => line.speaker.trim().toLowerCase() === participant.name.trim().toLowerCase()
    );

    snapshot.agents[participant.id] = {
      ...participant,
      role: assignment.role,
      emoji: roleTemplate?.emoji ?? participant.emoji,
      deskPosition: roleTemplate?.deskPosition ?? participant.deskPosition,
      currentRoom: "plaza",
      targetRoom: "plaza",
      status: "chatting",
      currentTask: `asumiendo el oficio de ${ROLE_LABELS[assignment.role]}`,
      speech: matchingLine?.line ?? null,
      dailyPlan: null,
      memories: [
        ...participant.memories,
        createObservation(`En la asamblea fundacional, ${participant.name} aceptó el oficio de ${ROLE_LABELS[assignment.role]}. Motivo: ${assignment.reasoning}`, 8),
        createObservation(`La asamblea del año 0 decidió: ${result.summary}`, 7),
      ],
      tokensUsed: participant.tokensUsed + (tokensByAgent.get(participant.id) ?? 0),
    };
  }

  if (result.regime) {
    snapshot.taxPolicy.regime = result.regime as GovernmentRegime;
  }
  if (typeof result.taxRatePerHour === "number") {
    snapshot.taxPolicy.laborTaxPerHour = result.taxRatePerHour;
  }

  snapshot.assemblyStatus = "complete";
  snapshot.villagePhase = "established";
  syncRoleBuildings(snapshot);
  return true;
}
