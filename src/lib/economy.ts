import type { Agent, AgentStatus, RoomId } from "@/types/agent";
import type { TaxPolicy } from "@/types/world";
import { getWorkplace } from "@/lib/movement";

export const STARTING_MONEY = 100;
export const STARTING_HUNGER = 30;

export const HUNGER_PER_HOUR = 4;
export const HUNGER_MAX = 100;
export const HUNGER_CRITICAL = 80;

export const WAGE_PER_WORK_HOUR = 8;

export const MEAL_COST = 10;
export const MEAL_SATIATION = 40;
export const HOME_MEAL_SATIATION = 28;
export const MEAL_MIN_HUNGER = 40;
export const EATING_ROOMS: ReadonlySet<RoomId> = new Set(["market", "tavern"]);
export const HOME_EATING_ROOMS: ReadonlySet<RoomId> = new Set(["housing_north", "housing_south"]);

// Vividor (Sandman) earns small coin by charm when hanging around social rooms.
export const VIVIDOR_SOCIAL_ROOMS: ReadonlySet<RoomId> = new Set(["plaza", "tavern", "market"]);
export const VIVIDOR_CHARM_PROBABILITY = 0.35;
export const VIVIDOR_CHARM_MIN = 1;
export const VIVIDOR_CHARM_MAX = 3;

export type EconomyTickPatch = Partial<Pick<Agent, "money" | "hunger" | "status">> & {
  treasuryDelta?: number;
  memory?: { content: string; importance: number };
};

export function computeEconomyTick(
  agent: Agent,
  assignment: { room: RoomId; status: AgentStatus },
  taxPolicy?: TaxPolicy
): EconomyTickPatch {
  const patch: EconomyTickPatch = {};

  const workplace = getWorkplace(agent.role);
  const isWorking =
    workplace !== null &&
    assignment.status === "working" &&
    assignment.room === workplace;
  const grossWage = isWorking ? WAGE_PER_WORK_HOUR : 0;
  const laborTax = grossWage > 0 ? Math.max(0, taxPolicy?.laborTaxPerHour ?? 0) : 0;
  const taxCollected = Math.min(grossWage, laborTax);
  const wage = grossWage - taxCollected;

  const vividorCharm =
    agent.playerControlled &&
    agent.role === null &&
    VIVIDOR_SOCIAL_ROOMS.has(assignment.room) &&
    Math.random() < VIVIDOR_CHARM_PROBABILITY
      ? VIVIDOR_CHARM_MIN +
        Math.floor(Math.random() * (VIVIDOR_CHARM_MAX - VIVIDOR_CHARM_MIN + 1))
      : 0;

  let nextHunger = Math.min(HUNGER_MAX, agent.hunger + HUNGER_PER_HOUR);
  let nextMoney = agent.money + wage + vividorCharm;

  if (taxCollected > 0) {
    patch.treasuryDelta = (patch.treasuryDelta ?? 0) + taxCollected;
  }

  if (vividorCharm > 0) {
    patch.memory = {
      content: `${agent.name} embaucó a alguien y se llevó ${vividorCharm} monedas sin dar un palo al agua.`,
      importance: 4,
    };
  }

  const canAffordMeal = nextMoney >= MEAL_COST;
  const hungryEnough = nextHunger >= MEAL_MIN_HUNGER;
  const inEatingRoom = EATING_ROOMS.has(assignment.room);
  const atHomeMealRoom = HOME_EATING_ROOMS.has(assignment.room);

  if (hungryEnough && inEatingRoom && canAffordMeal) {
    nextMoney -= MEAL_COST;
    nextHunger = Math.max(0, nextHunger - MEAL_SATIATION);
    if (agent.hunger >= HUNGER_CRITICAL) {
      patch.memory = {
        content: `${agent.name} compró comida justo a tiempo; estaba hambriento.`,
        importance: 6,
      };
    }
  } else if (hungryEnough && atHomeMealRoom) {
    nextHunger = Math.max(0, nextHunger - HOME_MEAL_SATIATION);
    if (agent.hunger >= HUNGER_CRITICAL) {
      patch.memory = {
        content: `${agent.name} logró comer algo en casa antes de que el hambre le venciera.`,
        importance: 5,
      };
    }
  } else if (nextHunger >= HUNGER_CRITICAL && agent.hunger < HUNGER_CRITICAL) {
    patch.memory = {
      content: `${agent.name} está pasando hambre y necesita comer pronto.`,
      importance: 7,
    };
  } else if (nextHunger >= HUNGER_MAX) {
    patch.memory = {
      content: `${agent.name} está hambriento y sin fuerzas.`,
      importance: 8,
    };
  }

  if (nextMoney !== agent.money) patch.money = nextMoney;
  if (nextHunger !== agent.hunger) patch.hunger = nextHunger;

  return patch;
}
