import type { Agent, Memory } from "@/types/agent";
import type { RelationshipEdge, WorldSnapshot } from "@/types/world";

type SocialSnapshot = Pick<WorldSnapshot, "agents" | "households" | "buildings" | "relationshipEdges">;

const SOCIAL_MEMORY_KEYWORDS = [
  "pareja",
  "espos",
  "hijo",
  "hija",
  "nacio",
  "nacimiento",
  "padre",
  "madre",
  "famil",
  "casa",
  "hogar",
  "techo",
  "mud",
  "household",
];

function getAgentName(snapshot: SocialSnapshot, agentId?: string | null): string | null {
  if (!agentId) {
    return null;
  }

  return snapshot.agents[agentId]?.name ?? agentId;
}

function formatNames(snapshot: SocialSnapshot, agentIds: string[] | undefined): string {
  if (!agentIds || agentIds.length === 0) {
    return "ninguno";
  }

  return agentIds.map((agentId) => getAgentName(snapshot, agentId) ?? agentId).join(", ");
}

function getEdgeForAgentPair(snapshot: SocialSnapshot, firstId: string, secondId: string): RelationshipEdge | null {
  return (
    Object.values(snapshot.relationshipEdges).find(
      (edge) =>
        (edge.agentA === firstId && edge.agentB === secondId) ||
        (edge.agentA === secondId && edge.agentB === firstId)
    ) ?? null
  );
}

function scoreRelationship(edge: RelationshipEdge): number {
  return edge.affinity + edge.trust + edge.attraction + edge.kinship - edge.rivalry;
}

function strongestBondsForAgent(snapshot: SocialSnapshot, agentId: string, limit = 3): string {
  const edges = Object.values(snapshot.relationshipEdges)
    .filter((edge) => edge.agentA === agentId || edge.agentB === agentId)
    .sort((first, second) => scoreRelationship(second) - scoreRelationship(first))
    .slice(0, limit);

  if (edges.length === 0) {
    return "sin lazos estructurados destacados";
  }

  return edges
    .map((edge) => {
      const otherId = edge.agentA === agentId ? edge.agentB : edge.agentA;
      const otherName = getAgentName(snapshot, otherId) ?? otherId;
      return `${otherName}: ${edge.relationshipKind} (confianza ${edge.trust}, afinidad ${edge.affinity}, atraccion ${edge.attraction}, parentesco ${edge.kinship})`;
    })
    .join("\n");
}

export function buildCanonicalSocialFacts(agent: Agent, snapshot: SocialSnapshot): string {
  const partnerName = getAgentName(snapshot, agent.partnerId);
  const household = agent.householdId ? snapshot.households[agent.householdId] ?? null : null;
  const home = agent.homeId ? snapshot.buildings[agent.homeId] ?? null : null;
  const householdMembers = household?.memberIds.filter((memberId) => memberId !== agent.id) ?? [];

  const lines = [
    `- Nombre: ${agent.name}`,
    `- Etapa vital: ${agent.lifeStage ?? "desconocida"}`,
    `- Generacion: ${agent.generation ?? 0}`,
    `- Pareja actual: ${partnerName ?? "ninguna registrada"}`,
    `- Padres: ${formatNames(snapshot, agent.parentIds)}`,
    `- Hijos: ${formatNames(snapshot, agent.childIds)}`,
    `- Household actual: ${household ? `${household.id} (${household.householdType ?? "single"})` : "sin household registrado"}`,
    `- Miembros del household: ${formatNames(snapshot, householdMembers)}`,
    `- Hogar actual: ${home ? `${home.label} en ${home.roomId}` : "sin hogar registrado"}`,
    `- Lazos mas fuertes:\n${strongestBondsForAgent(snapshot, agent.id)}`,
  ];

  return lines.join("\n");
}

export function getRecentSocialMemories(agent: Agent, snapshot: SocialSnapshot, limit = 4): Memory[] {
  const familyNames = new Set(
    [
      getAgentName(snapshot, agent.partnerId),
      ...(agent.parentIds ?? []).map((agentId) => getAgentName(snapshot, agentId)),
      ...(agent.childIds ?? []).map((agentId) => getAgentName(snapshot, agentId)),
    ]
      .filter((name): name is string => Boolean(name))
      .map((name) => name.toLowerCase())
  );

  return [...agent.memories]
    .sort((first, second) => second.timestamp - first.timestamp)
    .filter((memory) => {
      const content = memory.content.toLowerCase();
      return (
        SOCIAL_MEMORY_KEYWORDS.some((keyword) => content.includes(keyword)) ||
        [...familyNames].some((name) => content.includes(name))
      );
    })
    .slice(0, limit);
}

export function buildRecentSocialMemoryBlock(agent: Agent, snapshot: SocialSnapshot, limit = 4): string {
  const recentSocialMemories = getRecentSocialMemories(agent, snapshot, limit);

  if (recentSocialMemories.length === 0) {
    return "(sin recuerdos sociales recientes)";
  }

  return recentSocialMemories
    .map((memory) => `- [${memory.id}] ${memory.content}`)
    .join("\n");
}

export function describeCanonicalBond(agent: Agent, other: Agent, snapshot: SocialSnapshot): string {
  const edge = getEdgeForAgentPair(snapshot, agent.id, other.id);
  if (!edge) {
    if (agent.partnerId === other.id || other.partnerId === agent.id) {
      return "consta una pareja reciproca en el estado del mundo, aunque falten metricas detalladas";
    }
    return "no consta un vinculo estructurado especial";
  }

  return `${edge.relationshipKind} (confianza ${edge.trust}, afinidad ${edge.affinity}, atraccion ${edge.attraction}, rivalidad ${edge.rivalry}, parentesco ${edge.kinship})`;
}
