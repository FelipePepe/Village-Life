import type { Agent, AgentDirective, VillageEvent } from "@/types/agent";
import type { TileType } from "@/game/config";

export type GovernmentRegime = "democracy" | "monarchy" | "autocracy";

export interface TaxPolicy {
  regime: GovernmentRegime;
  laborTaxPerHour: number;
  treasuryBalance: number;
}

export type ExpansionEdge = "east" | "south";

export interface ExpansionProposal {
  edge: ExpansionEdge;
  proposedBy: string;
  requestedAt: string;
  status: "pending" | "approved";
  reason: string;
}

export interface VillageExpansionState {
  stage: number;
  openedEdges: ExpansionEdge[];
  housingPressure: number;
  occupancyRate: number;
  householdsNeedingSpace: number;
  homelessAgents: number;
  pendingProposal: ExpansionProposal | null;
  lastExpandedAt: string | null;
}

export type ConstructionApprovalStatus = "private" | "pending_vote" | "approved" | "rejected";

export interface ConstructionProject {
  id: string;
  plotBuildingId: string;
  targetKind: Building["kind"];
  initiatorId: string;
  approvalStatus: ConstructionApprovalStatus;
  laborTicksRequired: number;
  laborTicksCompleted: number;
  woodCost: number;
  startedAt: string;
  completedAt?: string;
}

export interface Building {
  id: string;
  constructionProjectId?: string;
  kind:
    | "house"
    | "cottage"
    | "tavern"
    | "church"
    | "town_hall"
    | "market_stall"
    | "forge"
    | "farmstead"
    | "bakery"
    | "granary"
    | "nursery"
    | "cemetery"
    | "expansion_plot";
  label: string;
  roomId: string;
  position: { x: number; y: number };
  capacity: number;
  occupantIds: string[];
  upgradeLevel?: number;
}

export interface Household {
  id: string;
  homeBuildingId: string;
  memberIds: string[];
  headId: string;
  formedAt: string;
  householdType?: "single" | "pair" | "family" | "communal";
}

export interface RelationshipEdge {
  id: string;
  agentA: string;
  agentB: string;
  affinity: number;
  trust: number;
  attraction: number;
  rivalry: number;
  kinship: number;
  relationshipKind:
    | "stranger"
    | "acquaintance"
    | "friend"
    | "rival"
    | "courtship"
    | "partner"
    | "spouse"
    | "parent"
    | "child"
    | "sibling";
  updatedAt: string;
}

export interface VillageResources {
  wood: number;
  stone: number;
}

export interface WorldSnapshot {
  agents: Record<string, Agent>;
  agentDirectives: Record<string, AgentDirective>;
  buildings: Record<string, Building>;
  households: Record<string, Household>;
  relationshipEdges: Record<string, RelationshipEdge>;
  constructionProjects: Record<string, ConstructionProject>;
  tiles: TileType[][];
  tilesVersion: number;
  resources: VillageResources;
  simulationTimeMinutes: number;
  tick: number;
  nextAgentSequence: number;
  activeEvent: VillageEvent | null;
  villagePhase: "year0" | "established";
  assemblyStatus: "idle" | "gathering" | "deliberating" | "complete";
  expansionState: VillageExpansionState;
  taxPolicy: TaxPolicy;
  lastTickAt: string;
}
