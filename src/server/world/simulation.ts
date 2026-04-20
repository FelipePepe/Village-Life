import { AGENT_BY_ID } from "@/lib/agents";
import { advanceGrowthForAgent, ensureAgentGrowth } from "@/lib/agentGrowth";
import { computeEconomyTick } from "@/lib/economy";
import {
  createExpansionProposal,
  getEdgeExpansionPlots,
  getNextExpansionEdge,
  refreshExpansionState,
} from "@/lib/expansion";
import { createObservation } from "@/lib/memoryStream";
import { ROOM_WAYPOINTS, getTaskAssignment, getWorkplace } from "@/lib/movement";
import { SIMULATION_MINUTES_PER_TICK, SIMULATION_MINUTES_PER_YEAR } from "@/lib/simulation";
import type { Agent, AgentId, AgentRole, RoomId } from "@/types/agent";
import type { Building, Household, RelationshipEdge, WorldSnapshot } from "@/types/world";
import { TileType, MAP_ROWS } from "@/game/config";
import { buildVillageTilemap } from "@/game/utils/tilemap";

const CHILD_NAME_POOL = [
  "Elio",
  "Nora",
  "Soren",
  "Mira",
  "Cael",
  "Iria",
  "Tomas",
  "Lena",
  "Bram",
  "Aina",
];

const PARTNER_ATTRACTION_THRESHOLD = 70;
const PARTNER_TRUST_THRESHOLD = 68;
const SPOUSE_ATTRACTION_THRESHOLD = 84;
const SPOUSE_TRUST_THRESHOLD = 82;
const BIRTH_CHANCE_PER_TICK = 0.08;

const COMING_OF_AGE_ROLE_POOL: AgentRole[] = [
  "blacksmith",
  "innkeeper",
  "farmer",
  "guard",
  "merchant",
  "healer",
  "baker",
  "hunter",
  "villager",
];

const GOVERNING_COUNCIL_ROLES = new Set<AgentRole>([
  "mayor",
  "guard",
  "merchant",
  "healer",
  "priest",
]);

const ROLE_LABELS: Record<AgentRole, string> = {
  blacksmith: "herreria",
  innkeeper: "taberna",
  farmer: "granja",
  guard: "guardia",
  merchant: "mercado",
  healer: "curacion",
  mayor: "gobierno local",
  baker: "panaderia",
  priest: "iglesia",
  hunter: "caza",
  villager: "vida comunal",
};

type PendingWorldEvent = { type: string; payload: object };

function relationshipId(a: AgentId, b: AgentId) {
  return `rel-${[a, b].sort().join("-")}`;
}

function ensureRelationship(
  snapshot: WorldSnapshot,
  agentA: AgentId,
  agentB: AgentId
): RelationshipEdge {
  const id = relationshipId(agentA, agentB);
  const existing = snapshot.relationshipEdges[id];
  if (existing) {
    return existing;
  }

  const created: RelationshipEdge = {
    id,
    agentA: [agentA, agentB].sort()[0],
    agentB: [agentA, agentB].sort()[1],
    affinity: 50,
    trust: 50,
    attraction: 0,
    rivalry: 0,
    kinship: 0,
    relationshipKind: "stranger",
    updatedAt: new Date().toISOString(),
  };
  snapshot.relationshipEdges[id] = created;
  return created;
}

function clampStat(value: number, min = 0, max = 100) {
  return Math.max(min, Math.min(max, value));
}

function getBuilding(snapshot: WorldSnapshot, buildingId?: string | null) {
  return buildingId ? snapshot.buildings[buildingId] ?? null : null;
}

function getHousehold(snapshot: WorldSnapshot, householdId?: string | null) {
  return householdId ? snapshot.households[householdId] ?? null : null;
}

function describeHomeRoom(building: Building | null): RoomId {
  const room = building?.roomId;
  return room === "housing_north" || room === "housing_south" ? room : "inn";
}

function homePositionForAgent(snapshot: WorldSnapshot, agent: Agent) {
  const building = getBuilding(snapshot, agent.homeId);
  if (!building) {
    return null;
  }

  const household = getHousehold(snapshot, agent.householdId);
  const slot = Math.max(0, household?.memberIds.indexOf(agent.id) ?? 0);
  const offsets = [
    { x: -1, y: 0 },
    { x: 1, y: 0 },
    { x: 0, y: 1 },
    { x: 0, y: -1 },
  ];
  const offset = offsets[slot % offsets.length] ?? { x: 0, y: 0 };

  return {
    room: describeHomeRoom(building),
    position: {
      x: building.position.x + offset.x,
      y: building.position.y + offset.y,
    },
  };
}

function appendMemory(agent: Agent, content: string, importance: number) {
  agent.memories = [...agent.memories, createObservation(content, importance)];
}

function appendMemoryToAgents(snapshot: WorldSnapshot, agentIds: string[], content: string, importance: number) {
  for (const agentId of [...new Set(agentIds)]) {
    const agent = snapshot.agents[agentId];
    if (agent) {
      appendMemory(agent, content, importance);
    }
  }
}

function recordGrowthMilestone(agent: Agent, previousGrowth: ReturnType<typeof ensureAgentGrowth>) {
  const nextGrowth = ensureAgentGrowth(agent);
  const milestones = [25, 50, 75];
  const trackedStats: Array<keyof typeof nextGrowth> = ["social", "craft", "governance", "survival", "memory"];

  for (const stat of trackedStats) {
    const previous = previousGrowth[stat];
    const current = nextGrowth[stat];
    const crossed = milestones.find((milestone) => previous < milestone && current >= milestone);
    if (!crossed) {
      continue;
    }

    const label =
      stat === "social"
        ? "trato con la gente"
        : stat === "craft"
          ? "oficio"
          : stat === "governance"
            ? "criterio para gobernar"
            : stat === "survival"
              ? "instinto de supervivencia"
              : "capacidad de recordar";

    appendMemory(agent, `${agent.name} siente que ha mejorado en ${label}.`, 6);
    break;
  }
}

function refreshExpansionTiles(snapshot: WorldSnapshot) {
  snapshot.tiles = buildVillageTilemap(snapshot.expansionState);
  snapshot.tilesVersion += 1;
}

function getExpansionCouncil(snapshot: WorldSnapshot) {
  return Object.values(snapshot.agents).filter(
    (agent): agent is Agent =>
      agent.lifeStage !== "child" &&
      Boolean(agent.role) &&
      GOVERNING_COUNCIL_ROLES.has(agent.role)
  );
}

function evaluateExpansionCouncilSupport(snapshot: WorldSnapshot) {
  const supporters: Agent[] = [];
  const skeptics: Agent[] = [];

  for (const agent of getExpansionCouncil(snapshot)) {
    const growth = ensureAgentGrowth(agent);
    const roleBias =
      agent.role === "mayor"
        ? 8
        : agent.role === "guard"
          ? 4
          : agent.role === "merchant"
            ? 3
            : 0;
    const supportScore =
      snapshot.expansionState.housingPressure +
      Math.floor(growth.governance * 0.4) +
      Math.floor(growth.social * 0.2) +
      roleBias;
    const threshold = agent.role === "mayor" ? 88 : 95;

    if (supportScore >= threshold) {
      supporters.push(agent);
    } else {
      skeptics.push(agent);
    }
  }

  return { supporters, skeptics, total: supporters.length + skeptics.length };
}

function deferSettlementExpansion(
  snapshot: WorldSnapshot,
  proposal: NonNullable<WorldSnapshot["expansionState"]["pendingProposal"]>,
  mayor: Agent,
  events: PendingWorldEvent[],
  reason: string,
  eventType: string
) {
  appendMemory(mayor, reason, 5);
  snapshot.expansionState.pendingProposal = null;
  snapshot.expansionState = refreshExpansionState(snapshot);
  snapshot.assemblyStatus = "idle";
  events.push({
    type: eventType,
    payload: {
      edge: proposal.edge,
      proposedBy: proposal.proposedBy,
      housingPressure: snapshot.expansionState.housingPressure,
      regime: snapshot.taxPolicy.regime,
    },
  });
}

function approveSettlementExpansion(
  snapshot: WorldSnapshot,
  proposal: NonNullable<WorldSnapshot["expansionState"]["pendingProposal"]>,
  events: PendingWorldEvent[],
  nowIso: string,
  announcement: string
) {
  proposal.status = "approved";
  snapshot.expansionState.openedEdges = [...new Set([...snapshot.expansionState.openedEdges, proposal.edge])];
  snapshot.expansionState.stage = snapshot.expansionState.openedEdges.length;
  snapshot.expansionState.lastExpandedAt = nowIso;
  snapshot.expansionState.pendingProposal = null;

  for (const plot of getEdgeExpansionPlots(proposal.edge)) {
    if (!snapshot.buildings[plot.id]) {
      snapshot.buildings[plot.id] = plot;
    }
  }

  refreshExpansionTiles(snapshot);
  snapshot.expansionState = refreshExpansionState(snapshot);
  snapshot.expansionState.lastExpandedAt = nowIso;
  snapshot.expansionState.stage = snapshot.expansionState.openedEdges.length;
  snapshot.assemblyStatus = "idle";

  appendMemoryToAgents(
    snapshot,
    Object.values(snapshot.agents)
      .filter((agent) => agent.lifeStage !== "child")
      .map((agent) => agent.id),
    announcement,
    7
  );

  events.push({
    type: "settlement_expanded",
    payload: {
      edge: proposal.edge,
      stage: snapshot.expansionState.stage,
      housingPressure: snapshot.expansionState.housingPressure,
      regime: snapshot.taxPolicy.regime,
    },
  });
}

function evaluateSettlementExpansion(snapshot: WorldSnapshot): PendingWorldEvent[] {
  snapshot.expansionState = refreshExpansionState(snapshot);
  const events: PendingWorldEvent[] = [];
  if (snapshot.villagePhase === "year0") {
    return events;
  }

  const nowIso = new Date().toISOString();
  const mayor = snapshot.agents.mayor;
  const nextEdge = getNextExpansionEdge(snapshot.expansionState);
  const mayorGrowth = mayor ? ensureAgentGrowth(mayor) : null;
  const regime = snapshot.taxPolicy.regime;
  const proposalThreshold = mayorGrowth
    ? Math.max(60, 78 - Math.floor(mayorGrowth.governance / 4))
    : 72;
  const approvalFloor = mayorGrowth
    ? Math.max(42, 62 - Math.floor(mayorGrowth.governance / 5))
    : 45;

  if (!mayor || !nextEdge) {
    snapshot.expansionState.pendingProposal = null;
    snapshot.assemblyStatus = "idle";
    return events;
  }

  if (!snapshot.expansionState.pendingProposal && snapshot.expansionState.housingPressure >= proposalThreshold) {
    snapshot.expansionState.pendingProposal = createExpansionProposal(nextEdge, mayor.id, nowIso);
    snapshot.assemblyStatus = regime === "democracy" ? "gathering" : "deliberating";
    appendMemory(
      mayor,
      regime === "democracy"
        ? `La presion de vivienda ha subido a ${snapshot.expansionState.housingPressure} y ${mayor.name} convoca al consejo para debatir la frontera ${nextEdge}.`
        : regime === "monarchy"
          ? `La presion de vivienda ha subido a ${snapshot.expansionState.housingPressure} y ${mayor.name} pide ratificar la apertura de la frontera ${nextEdge}.`
          : `La presion de vivienda ha subido a ${snapshot.expansionState.housingPressure} y ${mayor.name} prepara un decreto para abrir la frontera ${nextEdge}.`,
      8
    );
    events.push({
      type: "settlement_expansion_proposed",
      payload: {
        edge: nextEdge,
        proposedBy: mayor.id,
        housingPressure: snapshot.expansionState.housingPressure,
        regime,
      },
    });
    return events;
  }

  const proposal = snapshot.expansionState.pendingProposal;
  if (!proposal) {
    return events;
  }

  if (snapshot.expansionState.housingPressure < approvalFloor) {
    deferSettlementExpansion(
      snapshot,
      proposal,
      mayor,
      events,
      `La presion de vivienda se relajo y la propuesta de abrir la frontera ${proposal.edge} se aplazo.`,
      "settlement_expansion_deferred"
    );
    return events;
  }

  if (regime === "democracy" && snapshot.assemblyStatus === "gathering") {
    snapshot.assemblyStatus = "deliberating";
    appendMemoryToAgents(
      snapshot,
      getExpansionCouncil(snapshot).map((agent) => agent.id),
      `El consejo del pueblo se ha reunido para deliberar si conviene abrir la frontera ${proposal.edge}.`,
      6
    );
    events.push({
      type: "settlement_expansion_deliberating",
      payload: {
        edge: proposal.edge,
        regime,
        housingPressure: snapshot.expansionState.housingPressure,
      },
    });
    return events;
  }

  const councilSupport = evaluateExpansionCouncilSupport(snapshot);
  const advisorSupporters = councilSupport.supporters.filter((agent) => agent.id !== mayor.id);
  const mayorSupports = councilSupport.supporters.some((agent) => agent.id === mayor.id);

  if (regime === "democracy") {
    const majorityNeeded = Math.floor(councilSupport.total / 2) + 1;
    if (councilSupport.supporters.length < Math.max(1, majorityNeeded)) {
      deferSettlementExpansion(
        snapshot,
        proposal,
        mayor,
        events,
        `El consejo no reunio apoyos suficientes para abrir la frontera ${proposal.edge}; la propuesta queda rechazada por ahora.`,
        "settlement_expansion_rejected"
      );
      return events;
    }
  }
  if (regime === "monarchy" && (!mayorSupports || (advisorSupporters.length === 0 && snapshot.expansionState.housingPressure < proposalThreshold + 10))) {
    deferSettlementExpansion(
      snapshot,
      proposal,
      mayor,
      events,
      `La corte considero prematura la apertura de la frontera ${proposal.edge}; el mayor aplaza la ratificacion.`,
      "settlement_expansion_deferred"
    );
    return events;
  }

  approveSettlementExpansion(
    snapshot,
    proposal,
    events,
    nowIso,
    regime === "democracy"
      ? proposal.edge === "east"
        ? "Tras la votacion del consejo, la frontera este ha quedado abierta para nuevas viviendas."
        : "Tras la votacion del consejo, la frontera sur ha quedado abierta para que la aldea siga creciendo."
      : regime === "monarchy"
        ? proposal.edge === "east"
          ? "El mayor ha ratificado la apertura de la frontera este para ordenar nuevos hogares."
          : "El mayor ha ratificado la apertura de la frontera sur para dar cabida al crecimiento del pueblo."
        : proposal.edge === "east"
          ? "Un decreto del poder local ha abierto la frontera este para extender el asentamiento."
          : "Un decreto del poder local ha abierto la frontera sur para extender el asentamiento."
  );

  return events;
}

function buildGenericPersonaForRole(role: AgentRole, mentorName?: string | null) {
  const mentorClause = mentorName ? ` bajo la guia de ${mentorName}` : "";
  switch (role) {
    case "blacksmith":
      return `se prepara para aprender la herreria${mentorClause} y fortalecer la aldea con trabajo paciente.`;
    case "innkeeper":
      return `empieza a aprender el oficio de tabernero${mentorClause}, atento a viajeros, rumores y hospitalidad.`;
    case "farmer":
      return `da sus primeros pasos en la granja${mentorClause}, con la vista puesta en cosechas y ganado.`;
    case "guard":
      return `se adentra en la disciplina de la guardia${mentorClause}, dispuesto a vigilar caminos y murallas.`;
    case "merchant":
      return `aprende a comerciar${mentorClause}, buscando oportunidades, precios justos y rutas para la aldea.`;
    case "healer":
      return `empieza a formarse en curacion${mentorClause}, entre hierbas, paciencia y cuidado de los demas.`;
    case "mayor":
      return `empieza a interesarse por el gobierno local${mentorClause}, observando pactos, cuentas y decisiones comunales.`;
    case "baker":
      return `aprende panaderia${mentorClause}, entre masa, horno y alimento para los vecinos.`;
    case "priest":
      return `se acerca a la vida espiritual${mentorClause}, entre rituales, estudio y servicio comunitario.`;
    case "hunter":
      return `comienza a entrenarse en la caza${mentorClause}, siguiendo rastros y aprendiendo del bosque.`;
    case "villager":
      return `se incorpora a la vida adulta de la aldea${mentorClause}, ayudando donde haga falta mientras encuentra su camino.`;
  }
}

function countActiveRoles(snapshot: WorldSnapshot) {
  const counts = new Map<AgentRole, number>();
  for (const agent of Object.values(snapshot.agents)) {
    if (!agent.role) continue;
    counts.set(agent.role, (counts.get(agent.role) ?? 0) + 1);
  }
  return counts;
}

function chooseComingOfAgeRole(snapshot: WorldSnapshot, agent: Agent) {
  const counts = countActiveRoles(snapshot);
  const parentRoles = (agent.parentIds ?? [])
    .map((parentId) => snapshot.agents[parentId]?.role ?? null)
    .filter((role): role is AgentRole => Boolean(role) && role !== "mayor" && role !== "priest");

  const prioritizedRoles = parentRoles.length > 0
    ? [...new Set(parentRoles)].sort((first, second) => {
        const firstCount = counts.get(first) ?? 0;
        const secondCount = counts.get(second) ?? 0;
        if (firstCount !== secondCount) {
          return firstCount - secondCount;
        }
        return COMING_OF_AGE_ROLE_POOL.indexOf(first) - COMING_OF_AGE_ROLE_POOL.indexOf(second);
      })
    : [...COMING_OF_AGE_ROLE_POOL].sort((first, second) => {
        const firstCount = counts.get(first) ?? 0;
        const secondCount = counts.get(second) ?? 0;
        if (firstCount !== secondCount) {
          return firstCount - secondCount;
        }
        return COMING_OF_AGE_ROLE_POOL.indexOf(first) - COMING_OF_AGE_ROLE_POOL.indexOf(second);
      });

  const role = prioritizedRoles[0] ?? "villager";
  const mentor = (agent.parentIds ?? [])
    .map((parentId) => snapshot.agents[parentId])
    .find((parent) => parent?.role === role) ?? null;

  return {
    role,
    mentor,
    source: parentRoles.includes(role) ? "lineage" : "village_need",
  };
}

function assignComingOfAgeRole(snapshot: WorldSnapshot, agent: Agent) {
  if (agent.role) {
    return null;
  }

  const { role, mentor, source } = chooseComingOfAgeRole(snapshot, agent);
  const workplace = getWorkplace(role);
  const workAnchors = workplace ? ROOM_WAYPOINTS[workplace] : [];
  const anchorIndex =
    workAnchors.length > 0
      ? Math.abs(agent.id.split("").reduce((sum, char) => sum + char.charCodeAt(0), 0)) % workAnchors.length
      : 0;
  const anchor = workAnchors[anchorIndex] ?? agent.deskPosition;
  const roleTemplate = AGENT_BY_ID[role];

  agent.role = role;
  agent.emoji = roleTemplate?.emoji ?? agent.emoji;
  agent.deskPosition = anchor;
  agent.currentTask = mentor
    ? `learning ${ROLE_LABELS[role]} from ${mentor.name}`
    : `growing into ${ROLE_LABELS[role]}`;
  agent.personaNote = `${agent.name} ${buildGenericPersonaForRole(role, mentor?.name ?? null)}`;

  appendMemory(
    agent,
    mentor
      ? `${agent.name} ha alcanzado la adultez y empieza a aprender ${ROLE_LABELS[role]} junto a ${mentor.name}.`
      : `${agent.name} ha alcanzado la adultez y empieza a asumir responsabilidades en ${ROLE_LABELS[role]}.`,
    8
  );

  if (mentor) {
    appendMemory(mentor, `${agent.name} ha crecido y comienza a seguir mis pasos en ${ROLE_LABELS[role]}.`, 7);
  }

  return {
    role,
    source,
    mentorId: mentor?.id ?? null,
  };
}

function mergeHouseholdIntoBuilding(snapshot: WorldSnapshot, householdId: string, homeBuildingId: string) {
  const household = snapshot.households[householdId];
  const building = snapshot.buildings[homeBuildingId];
  if (!household || !building) {
    return;
  }

  household.homeBuildingId = homeBuildingId;
  household.memberIds = [...new Set(household.memberIds)];
  household.householdType =
    household.memberIds.some((memberId) => snapshot.agents[memberId]?.lifeStage === "child")
      ? "family"
      : household.memberIds.length >= 2
        ? "pair"
        : "single";
  building.occupantIds = [...new Set([...building.occupantIds, ...household.memberIds])];

  for (const memberId of household.memberIds) {
    const member = snapshot.agents[memberId];
    if (!member) continue;
    member.householdId = household.id;
    member.homeId = homeBuildingId;
  }
}

function vacateHousehold(snapshot: WorldSnapshot, householdId?: string | null) {
  if (!householdId) {
    return;
  }

  const household = snapshot.households[householdId];
  if (!household) {
    return;
  }

  const building = snapshot.buildings[household.homeBuildingId];
  if (building) {
    building.occupantIds = building.occupantIds.filter((occupantId) => !household.memberIds.includes(occupantId));
  }

  delete snapshot.households[householdId];
}

function createHousehold(snapshot: WorldSnapshot, members: AgentId[], homeBuildingId: string, formedAt: string) {
  const headId = members[0];
  const household: Household = {
    id: `household-${homeBuildingId}`,
    homeBuildingId,
    memberIds: [...members],
    headId,
    formedAt,
    householdType: members.some((memberId) => snapshot.agents[memberId]?.lifeStage === "child")
      ? "family"
      : members.length >= 2
        ? "pair"
        : "single",
  };
  snapshot.households[household.id] = household;
  mergeHouseholdIntoBuilding(snapshot, household.id, homeBuildingId);
  return household;
}

function findAvailableFamilyBuilding(snapshot: WorldSnapshot): Building | null {
  return (
    Object.values(snapshot.buildings).find(
      (building) =>
        building.kind === "house" &&
        building.occupantIds.length === 0 &&
        building.capacity >= 3
    ) ??
    Object.values(snapshot.buildings).find((building) => building.kind === "expansion_plot") ??
    null
  );
}

function materializeExpansionPlot(snapshot: WorldSnapshot, plot: Building) {
  if (plot.kind !== "expansion_plot") {
    return plot;
  }

  plot.kind = "house";
  plot.label = plot.label.replace("Expansion", "Casa nueva");
  plot.capacity = 4;
  plot.upgradeLevel = 1;
  return plot;
}

function evolveRelationships(snapshot: WorldSnapshot) {
  const nowIso = new Date().toISOString();
  const agents = Object.values(snapshot.agents);

  for (let i = 0; i < agents.length; i++) {
    for (let j = i + 1; j < agents.length; j++) {
      const first = agents[i];
      const second = agents[j];
      const edge = ensureRelationship(snapshot, first.id, second.id);
      const sameRoom = first.currentRoom === second.currentRoom;
      const sameHousehold = first.householdId && first.householdId === second.householdId;
      const bothAdults = first.lifeStage !== "child" && second.lifeStage !== "child";

      if (sameRoom) {
        edge.affinity = clampStat(edge.affinity + 2);
        edge.trust = clampStat(edge.trust + 1);
        if (bothAdults) {
          edge.attraction = clampStat(edge.attraction + 1);
        }
      } else if (edge.relationshipKind === "stranger") {
        edge.affinity = clampStat(edge.affinity - 1);
      }

      if (sameHousehold) {
        edge.affinity = clampStat(edge.affinity + 2);
        edge.trust = clampStat(edge.trust + 2);
      }

      if (edge.relationshipKind === "rival" && sameRoom) {
        edge.rivalry = clampStat(edge.rivalry + 1);
        edge.trust = clampStat(edge.trust - 1);
      } else if (edge.rivalry > 0 && !sameRoom) {
        edge.rivalry = clampStat(edge.rivalry - 1);
      }

      if (edge.relationshipKind === "stranger" && edge.affinity >= 56) {
        edge.relationshipKind = "acquaintance";
      }
      if (edge.relationshipKind === "acquaintance" && edge.affinity >= 68 && edge.trust >= 62) {
        edge.relationshipKind = "friend";
      }
      if (edge.relationshipKind !== "spouse" && edge.attraction >= PARTNER_ATTRACTION_THRESHOLD && edge.trust >= PARTNER_TRUST_THRESHOLD) {
        edge.relationshipKind = edge.relationshipKind === "courtship" ? "partner" : "courtship";
      }
      if (edge.relationshipKind === "partner" && edge.attraction >= SPOUSE_ATTRACTION_THRESHOLD && edge.trust >= SPOUSE_TRUST_THRESHOLD) {
        edge.relationshipKind = "spouse";
      }

      edge.updatedAt = nowIso;
    }
  }
}

function formCouplesAndHouseholds(snapshot: WorldSnapshot) {
  const nowIso = new Date().toISOString();
  const events: PendingWorldEvent[] = [];
  const eligibleEdges = Object.values(snapshot.relationshipEdges)
    .filter((edge) => edge.relationshipKind === "partner" || edge.relationshipKind === "spouse")
    .sort((a, b) => b.attraction + b.trust - (a.attraction + a.trust));

  for (const edge of eligibleEdges) {
    const first = snapshot.agents[edge.agentA];
    const second = snapshot.agents[edge.agentB];
    if (!first || !second) continue;
    if (first.lifeStage === "child" || second.lifeStage === "child") continue;

    first.partnerId = second.id;
    second.partnerId = first.id;

    const sharedHouseholdId =
      first.householdId && first.householdId === second.householdId
        ? first.householdId
        : null;

    if (sharedHouseholdId) {
      const household = snapshot.households[sharedHouseholdId];
      if (household) {
        household.householdType = edge.relationshipKind === "spouse" ? "family" : "pair";
        appendMemory(first, `${first.name} y ${second.name} ya viven juntos y consolidan su hogar.`, 6);
        appendMemory(second, `${first.name} y ${second.name} ya viven juntos y consolidan su hogar.`, 6);
      }
      continue;
    }

    const buildingCandidate = findAvailableFamilyBuilding(snapshot);
    if (!buildingCandidate) {
      continue;
    }

    const home = materializeExpansionPlot(snapshot, buildingCandidate);
    home.occupantIds = [];

    vacateHousehold(snapshot, first.householdId);
    vacateHousehold(snapshot, second.householdId && second.householdId !== first.householdId ? second.householdId : null);

    const household = createHousehold(snapshot, [first.id, second.id], home.id, nowIso);
    household.householdType = edge.relationshipKind === "spouse" ? "family" : "pair";

    appendMemory(first, `${second.name} y ${first.name} han decidido compartir techo en ${home.label}.`, 7);
    appendMemory(second, `${first.name} y ${second.name} han decidido compartir techo en ${home.label}.`, 7);
    events.push({
      type: "household_formed",
      payload: {
        members: [first.id, second.id],
        homeBuildingId: home.id,
        relationshipKind: edge.relationshipKind,
      },
    });
    snapshot.expansionState = refreshExpansionState(snapshot);
  }

  return events;
}

function updateChildrenAndBirths(snapshot: WorldSnapshot) {
  const nowIso = new Date().toISOString();
  const events: PendingWorldEvent[] = [];
  const partneredHouseholds = Object.values(snapshot.households).filter((household) => {
    const adults = household.memberIds
      .map((memberId) => snapshot.agents[memberId])
      .filter((agent): agent is Agent => Boolean(agent) && agent.lifeStage !== "child");
    return adults.length >= 2;
  });

  for (const household of partneredHouseholds) {
    const building = snapshot.buildings[household.homeBuildingId];
    const adults = household.memberIds
      .map((memberId) => snapshot.agents[memberId])
      .filter((agent): agent is Agent => Boolean(agent) && agent.lifeStage !== "child");

    if (!building || adults.length < 2) continue;
    if (household.memberIds.length >= building.capacity) continue;
    if (Math.random() > BIRTH_CHANCE_PER_TICK) continue;

    const [parentA, parentB] = adults;
    const nextSequence = snapshot.nextAgentSequence + 1;
    const childId = `child-${nextSequence}`;
    const childName = CHILD_NAME_POOL[(nextSequence - 1) % CHILD_NAME_POOL.length];
    const child: Agent = {
      id: childId,
      role: null,
      homeId: building.id,
      householdId: household.id,
      ageYears: 0,
      lifeStage: "child",
      partnerId: null,
      parentIds: [parentA.id, parentB.id],
      childIds: [],
      generation: Math.max(parentA.generation ?? 0, parentB.generation ?? 0) + 1,
      name: childName,
      emoji: "🧒",
      color: parentA.color,
      accentColor: parentB.accentColor,
      status: "idle",
      currentRoom: describeHomeRoom(building),
      position: { x: building.position.x, y: building.position.y + 1 },
      targetRoom: null,
      targetPosition: null,
      deskPosition: { x: building.position.x, y: building.position.y + 1 },
      tokensUsed: 0,
      money: 0,
      hunger: 10,
      memories: [createObservation(`${childName} nació en ${building.label}, hijo de ${parentA.name} y ${parentB.name}.`, 9)],
      currentTask: "resting under family care",
      activityTrace: null,
      speech: null,
      dailyPlan: null,
      personaNote: `${childName} es un niño de la segunda generación de la aldea.`,
      playerControlled: false,
      reflections: [],
      relationships: {
        [parentA.id]: "Mi padre o madre me cuida.",
        [parentB.id]: "Mi padre o madre me cuida.",
      },
    };

    snapshot.nextAgentSequence = nextSequence;
    snapshot.agents[childId] = child;
    household.memberIds.push(childId);
    household.householdType = "family";
    building.occupantIds.push(childId);

    parentA.childIds = [...new Set([...(parentA.childIds ?? []), childId])];
    parentB.childIds = [...new Set([...(parentB.childIds ?? []), childId])];

    appendMemory(parentA, `${childName} ha nacido y ahora ${building.label} alberga una nueva familia.`, 9);
    appendMemory(parentB, `${childName} ha nacido y ahora ${building.label} alberga una nueva familia.`, 9);

    const edgeA = ensureRelationship(snapshot, parentA.id, childId);
    edgeA.relationshipKind = "parent";
    edgeA.kinship = 100;
    edgeA.trust = 95;
    edgeA.affinity = 90;
    edgeA.updatedAt = nowIso;

    const edgeB = ensureRelationship(snapshot, parentB.id, childId);
    edgeB.relationshipKind = "parent";
    edgeB.kinship = 100;
    edgeB.trust = 95;
    edgeB.affinity = 90;
    edgeB.updatedAt = nowIso;

    for (const siblingId of household.memberIds) {
      if (siblingId === childId) continue;
      const sibling = snapshot.agents[siblingId];
      if (!sibling) continue;
      if (child.parentIds?.some((parentId) => sibling.parentIds?.includes(parentId))) {
        const siblingEdge = ensureRelationship(snapshot, siblingId, childId);
        siblingEdge.relationshipKind = "sibling";
        siblingEdge.kinship = 90;
        siblingEdge.affinity = clampStat(siblingEdge.affinity + 18);
        siblingEdge.trust = clampStat(siblingEdge.trust + 15);
        siblingEdge.updatedAt = nowIso;
      }
    }

    events.push({
      type: "birth",
      payload: {
        childId,
        childName,
        parents: [parentA.id, parentB.id],
        householdId: household.id,
      },
    });
    snapshot.expansionState = refreshExpansionState(snapshot);
  }

  return events;
}

function agePopulation(snapshot: WorldSnapshot) {
  const events: PendingWorldEvent[] = [];
  const ageDelta = SIMULATION_MINUTES_PER_TICK / SIMULATION_MINUTES_PER_YEAR;

  for (const agent of Object.values(snapshot.agents)) {
    const nextAge = (agent.ageYears ?? 0) + ageDelta;
    agent.ageYears = Number(nextAge.toFixed(3));

    const previousStage = agent.lifeStage;
    if (nextAge < 16) {
      agent.lifeStage = "child";
    } else if (nextAge < 26) {
      agent.lifeStage = "young_adult";
    } else if (nextAge < 55) {
      agent.lifeStage = "adult";
    } else {
      agent.lifeStage = "elder";
    }

    if (previousStage === "child" && agent.lifeStage === "young_adult") {
      agent.emoji = "🧑";
      appendMemory(agent, `${agent.name} ha crecido y ya es un joven adulto.`, 8);
      const roleAssignment = assignComingOfAgeRole(snapshot, agent);
      events.push({
        type: "coming_of_age",
        payload: {
          agentId: agent.id,
          ageYears: agent.ageYears,
        },
      });
      if (roleAssignment) {
        events.push({
          type: "profession_path_chosen",
          payload: {
            agentId: agent.id,
            role: roleAssignment.role,
            source: roleAssignment.source,
            mentorId: roleAssignment.mentorId,
          },
        });
      }
    }
  }

  return events;
}

// Forest occupies cols 1-4. Harvesters convert GRASS2 → DIRT and add wood.
const FOREST_MAX_COL = 4;
const WOOD_HARVEST_CHANCE = 0.3;
const MAX_HARVESTERS_PER_TICK = 3;

function harvestWood(snapshot: WorldSnapshot): PendingWorldEvent[] {
  if (!snapshot.tiles || snapshot.tiles.length === 0) return [];

  const harvestableTiles: { row: number; col: number }[] = [];
  for (let row = 1; row < MAP_ROWS - 1; row++) {
    for (let col = 1; col <= FOREST_MAX_COL; col++) {
      if (snapshot.tiles[row]?.[col] === TileType.GRASS2) {
        harvestableTiles.push({ row, col });
      }
    }
  }
  if (harvestableTiles.length === 0) return [];

  const harvesters = Object.values(snapshot.agents).filter(
    (a) =>
      (a.role === "hunter" || a.role === "farmer" || a.role === "villager") &&
      a.status !== "sleeping" &&
      Math.random() < WOOD_HARVEST_CHANCE
  ).slice(0, MAX_HARVESTERS_PER_TICK);

  if (harvesters.length === 0) return [];

  const events: PendingWorldEvent[] = [];
  const usedTiles = new Set<string>();

  for (let i = 0; i < harvesters.length; i++) {
    const harvester = harvesters[i];
    const available = harvestableTiles.filter((t) => !usedTiles.has(`${t.row},${t.col}`));
    if (available.length === 0) break;

    const tile = available[snapshot.tick % available.length];
    snapshot.tiles[tile.row][tile.col] = TileType.DIRT;
    snapshot.tilesVersion += 1;
    snapshot.resources.wood = (snapshot.resources.wood ?? 0) + 1;
    usedTiles.add(`${tile.row},${tile.col}`);
    appendMemory(harvester, `${harvester.name} ha cortado madera en el bosque para el stock comunal.`, 4);

    events.push({
      type: "wood_harvested",
      payload: { row: tile.row, col: tile.col, woodTotal: snapshot.resources.wood },
    });
  }

  return events;
}

export function simulateSingleTick(snapshot: WorldSnapshot) {
  const events: PendingWorldEvent[] = [];
  snapshot.tick += 1;
  snapshot.simulationTimeMinutes += SIMULATION_MINUTES_PER_TICK;
  snapshot.expansionState = refreshExpansionState(snapshot);

  for (const agent of Object.values(snapshot.agents)) {
    const assignment = getTaskAssignment(agent, snapshot.simulationTimeMinutes, {
      buildings: snapshot.buildings,
      expansionState: snapshot.expansionState,
    });
    const economy = computeEconomyTick(
      agent,
      { room: assignment.room, status: assignment.status },
      snapshot.taxPolicy
    );

    const updatedAgent: Agent = {
      ...agent,
      currentRoom: assignment.room,
      position: assignment.position,
      targetRoom: assignment.room,
      targetPosition: assignment.position,
      status: assignment.status,
      currentTask: assignment.activity,
      activityTrace: {
        source: assignment.source,
        reason: assignment.reason,
        targetRoom: assignment.room,
      },
      money: economy.money ?? agent.money,
      hunger: economy.hunger ?? agent.hunger,
    };
    const previousGrowth = ensureAgentGrowth(agent);

    if (assignment.status === "sleeping") {
      const home = homePositionForAgent(snapshot, updatedAgent);
      if (home) {
        updatedAgent.currentRoom = home.room;
        updatedAgent.position = home.position;
        updatedAgent.targetRoom = home.room;
        updatedAgent.targetPosition = home.position;
      }
    }

    if (economy.memory) {
      updatedAgent.memories = [
        ...updatedAgent.memories,
        createObservation(economy.memory.content, economy.memory.importance),
      ];
    }

    snapshot.agents[agent.id] = updatedAgent;
    advanceGrowthForAgent(updatedAgent);
    recordGrowthMilestone(updatedAgent, previousGrowth);
    snapshot.taxPolicy.treasuryBalance += economy.treasuryDelta ?? 0;
  }

  evolveRelationships(snapshot);
  events.push(...formCouplesAndHouseholds(snapshot));
  events.push(...updateChildrenAndBirths(snapshot));
  events.push(...agePopulation(snapshot));
  events.push(...harvestWood(snapshot));
  events.push(...evaluateSettlementExpansion(snapshot));
  return events;
}
