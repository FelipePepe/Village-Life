import type {
  Building,
  ExpansionEdge,
  ExpansionProposal,
  VillageExpansionState,
  WorldSnapshot,
} from "@/types/world";

export const EXPANSION_EDGE_ORDER: ExpansionEdge[] = ["east", "south"];

const EDGE_PLOT_BLUEPRINTS: Record<ExpansionEdge, Building[]> = {
  east: [
    { id: "expansion-east-1", kind: "expansion_plot", label: "Parcela Este C", roomId: "housing_south", position: { x: 58, y: 11 }, capacity: 4, occupantIds: [], upgradeLevel: 1 },
    { id: "expansion-east-2", kind: "expansion_plot", label: "Parcela Este D", roomId: "housing_south", position: { x: 58, y: 17 }, capacity: 4, occupantIds: [], upgradeLevel: 1 },
    { id: "expansion-east-3", kind: "expansion_plot", label: "Parcela Este E", roomId: "housing_south", position: { x: 58, y: 23 }, capacity: 4, occupantIds: [], upgradeLevel: 1 },
    { id: "expansion-east-4", kind: "expansion_plot", label: "Parcela Este F", roomId: "housing_south", position: { x: 58, y: 29 }, capacity: 4, occupantIds: [], upgradeLevel: 1 },
  ],
  south: [
    { id: "expansion-south-1", kind: "expansion_plot", label: "Parcela Sur A", roomId: "housing_south", position: { x: 10, y: 37 }, capacity: 4, occupantIds: [], upgradeLevel: 1 },
    { id: "expansion-south-2", kind: "expansion_plot", label: "Parcela Sur B", roomId: "housing_south", position: { x: 18, y: 37 }, capacity: 4, occupantIds: [], upgradeLevel: 1 },
    { id: "expansion-south-3", kind: "expansion_plot", label: "Parcela Sur C", roomId: "housing_south", position: { x: 26, y: 37 }, capacity: 4, occupantIds: [], upgradeLevel: 1 },
    { id: "expansion-south-4", kind: "expansion_plot", label: "Parcela Sur D", roomId: "housing_south", position: { x: 34, y: 37 }, capacity: 4, occupantIds: [], upgradeLevel: 1 },
    { id: "expansion-south-5", kind: "expansion_plot", label: "Parcela Sur E", roomId: "housing_south", position: { x: 42, y: 37 }, capacity: 4, occupantIds: [], upgradeLevel: 1 },
    { id: "expansion-south-6", kind: "expansion_plot", label: "Parcela Sur F", roomId: "housing_south", position: { x: 50, y: 37 }, capacity: 4, occupantIds: [], upgradeLevel: 1 },
  ],
};

export function createDefaultExpansionState(): VillageExpansionState {
  return {
    stage: 0,
    openedEdges: [],
    housingPressure: 0,
    occupancyRate: 0,
    householdsNeedingSpace: 0,
    homelessAgents: 0,
    pendingProposal: null,
    lastExpandedAt: null,
  };
}

export function getResidentialBuildings(snapshot: Pick<WorldSnapshot, "buildings">): Building[] {
  return Object.values(snapshot.buildings).filter(
    (building) => building.kind === "house" || building.kind === "cottage" || building.kind === "expansion_plot"
  );
}

export function computeHousingPressure(snapshot: Pick<WorldSnapshot, "agents" | "buildings" | "households">) {
  const residential = getResidentialBuildings(snapshot);
  const totalCapacity = residential.reduce((sum, building) => sum + building.capacity, 0);
  const usedCapacity = residential.reduce((sum, building) => sum + building.occupantIds.length, 0);
  const occupancyRate = totalCapacity > 0 ? usedCapacity / totalCapacity : 0;
  const householdsNeedingSpace = Object.values(snapshot.households).filter((household) => {
    const home = snapshot.buildings[household.homeBuildingId];
    return !home || household.memberIds.length >= home.capacity;
  }).length;
  const homelessAgents = Object.values(snapshot.agents).filter((agent) => !agent.homeId).length;
  const unusedPlots = residential.filter((building) => building.kind === "expansion_plot" && building.occupantIds.length === 0).length;
  const housingPressure = Math.max(
    0,
    Math.min(
      100,
      Math.round(
        occupancyRate * 100 +
          householdsNeedingSpace * 12 +
          homelessAgents * 9 -
          unusedPlots * 6
      )
    )
  );

  return {
    occupancyRate: Math.round(occupancyRate * 100),
    householdsNeedingSpace,
    homelessAgents,
    housingPressure,
  };
}

export function refreshExpansionState(snapshot: WorldSnapshot): VillageExpansionState {
  const metrics = computeHousingPressure(snapshot);
  return {
    ...createDefaultExpansionState(),
    ...(snapshot.expansionState ?? null),
    ...metrics,
  };
}

export function getNextExpansionEdge(state: VillageExpansionState): ExpansionEdge | null {
  return EXPANSION_EDGE_ORDER.find((edge) => !state.openedEdges.includes(edge)) ?? null;
}

export function createExpansionProposal(edge: ExpansionEdge, proposedBy: string, requestedAt: string): ExpansionProposal {
  return {
    edge,
    proposedBy,
    requestedAt,
    status: "pending",
    reason:
      edge === "east"
        ? "El barrio actual esta demasiado apretado; abrir la frontera este dara nuevas parcelas para hogares."
        : "La poblacion sigue creciendo y el borde sur ofrece espacio seguro para nuevas casas y caminos.",
  };
}

export function getEdgeExpansionPlots(edge: ExpansionEdge): Building[] {
  return EDGE_PLOT_BLUEPRINTS[edge].map((building) => structuredClone(building));
}
