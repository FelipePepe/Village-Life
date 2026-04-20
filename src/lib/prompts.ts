import type { Agent } from "@/types/agent";
import type { Memory } from "@/types/agent";
import type { PlayerChatMessage } from "@/types/agent";
import type { WorldSnapshot } from "@/types/world";
import { summarizeAgentGrowth } from "@/lib/agentGrowth";
import { HUNGER_CRITICAL, MEAL_MIN_HUNGER } from "@/lib/economy";
import { retrieveTopMemories } from "@/lib/retrieval";
import { ROOM_IDS, SELECTABLE_ROLE_IDS } from "@/lib/schemas";
import {
  buildCanonicalSocialFacts,
  buildRecentSocialMemoryBlock,
  describeCanonicalBond,
} from "@/lib/socialContext";

function memoriesBlock(memories: Memory[], limit = 20): string {
  return memories
    .slice(0, limit)
    .map((m) => `[${m.id}] [${m.type}, importance ${m.importance}] ${m.content}`)
    .join("\n");
}

function agentBio(agent: Agent): string {
  const relations = Object.entries(agent.relationships)
    .map(([k, v]) => `  - ${k}: ${v}`)
    .join("\n");
  const roleLabel = agent.role
    ? `${agent.role} (medieval village citizen)`
    : "medieval villager without a chosen trade yet";
  return (
    `Name: ${agent.name}\n` +
    `Role: ${roleLabel}\n` +
    `Current location: ${agent.currentRoom}\n` +
    `Status: ${agent.status}\n` +
    (agent.personaNote ? `Personality: ${agent.personaNote}\n` : "") +
    (relations ? `Known relationships:\n${relations}` : "")
  );
}

function describeHunger(agent: Agent): string {
  if (agent.hunger >= HUNGER_CRITICAL) return `critical hunger (${agent.hunger}/100)`;
  if (agent.hunger >= MEAL_MIN_HUNGER) return `noticeable hunger (${agent.hunger}/100)`;
  if (agent.hunger >= 20) return `fed but with some appetite (${agent.hunger}/100)`;
  return `well fed (${agent.hunger}/100)`;
}

export function buildPlanPrompt(agent: Agent, snapshot: WorldSnapshot): string {
  const query = `${agent.name} daily routine work schedule village`;
  const relevant = retrieveTopMemories(agent.memories, query, 20);
  const memories = memoriesBlock(relevant);
  const socialFacts = buildCanonicalSocialFacts(agent, snapshot);
  const recentSocialMemories = buildRecentSocialMemoryBlock(agent, snapshot);
  const growthSummary = summarizeAgentGrowth(agent);
  const today = new Date().toLocaleDateString("es-ES", {
    weekday: "long", year: "numeric", month: "long", day: "numeric",
  });

  return (
    `You are simulating a medieval village citizen in a generative agent simulation.\n\n` +
    `${agentBio(agent)}\n\n` +
    `Growth and competence summary: ${growthSummary}\n\n` +
    `Canonical social facts (must be treated as true):\n${socialFacts}\n\n` +
    `Recent social and household memories:\n${recentSocialMemories}\n\n` +
    `Relevant memories:\n${memories || "(none yet)"}\n\n` +
    `Today is ${today}.\n\n` +
    `Generate a realistic daily plan for ${agent.name}. ` +
    (agent.role
      ? `The plan should reflect their role as a ${agent.role} in a medieval village, ` +
        `include work, social visits (tavern, plaza, market), and any relevant activities. ` +
        `Work blocks must happen in the room that matches their role: innkeeper=tavern, blacksmith=blacksmith_shop, farmer=farm, guard=guard_post, merchant=market, healer=inn, mayor=town_hall, baker=market, priest=church, hunter=forest, villager=plaza. `
      : `${agent.name} has not chosen a trade yet. The plan should focus on wandering the plaza, market and tavern, observing villagers, and weighing which trade to pick. No work blocks. `) +
    `Return EXACTLY one JSON object with this shape:\n` +
    `{"summary":"one sentence","tasks":[{"time":"06:00","activity":"brief description","room":"plaza"}]}\n` +
    `The "tasks" array must contain between 3 and 8 items. ` +
    `Valid room values only: ${ROOM_IDS.join(", ")}. ` +
    `Use 24-hour times like 06:00, 09:00, 13:00. ` +
    `Use medieval-appropriate language. ` +
    `Return a JSON object matching the provided schema exactly. ` +
    `Do not add commentary outside the JSON.`
  );
}

export function buildReflectPrompt(agent: Agent, snapshot: WorldSnapshot): string {
  const query = `${agent.name} important events decisions patterns village`;
  const relevant = retrieveTopMemories(agent.memories, query, 30);
  const memories = memoriesBlock(relevant);
  const socialFacts = buildCanonicalSocialFacts(agent, snapshot);
  const recentSocialMemories = buildRecentSocialMemoryBlock(agent, snapshot);
  const growthSummary = summarizeAgentGrowth(agent);

  return (
    `You are simulating a medieval village citizen reflecting on their experiences.\n\n` +
    `${agentBio(agent)}\n\n` +
    `Growth and competence summary: ${growthSummary}\n\n` +
    `Canonical social facts (must be treated as true):\n${socialFacts}\n\n` +
    `Recent social and household memories:\n${recentSocialMemories}\n\n` +
    `Statements about ${agent.name}:\n${memories || "(none yet)"}\n\n` +
    `What are the 3 to 5 most important high-level insights you can infer ` +
    `from the statements above about ${agent.name}? ` +
    `For each insight, cite the memory IDs (the [mem-xxx] identifiers) that support it. ` +
    `Focus on patterns, relationships, values, and recurring behaviors. ` +
    `Return a JSON object matching the provided schema exactly. ` +
    `Do not add commentary outside the JSON.`
  );
}

export function buildChatPrompt(agent1: Agent, agent2: Agent, snapshot: WorldSnapshot): string {
  const query1 = `${agent2.name} conversation village news`;
  const query2 = `${agent1.name} conversation village news`;
  const mem1 = memoriesBlock(retrieveTopMemories(agent1.memories, query1, 10));
  const mem2 = memoriesBlock(retrieveTopMemories(agent2.memories, query2, 10));
  const socialFacts1 = buildCanonicalSocialFacts(agent1, snapshot);
  const socialFacts2 = buildCanonicalSocialFacts(agent2, snapshot);
  const recentSocialMemories1 = buildRecentSocialMemoryBlock(agent1, snapshot, 3);
  const recentSocialMemories2 = buildRecentSocialMemoryBlock(agent2, snapshot, 3);
  const growthSummary1 = summarizeAgentGrowth(agent1);
  const growthSummary2 = summarizeAgentGrowth(agent2);

  const rel1 = agent1.relationships[agent2.name] ?? "unknown";
  const rel2 = agent2.relationships[agent1.name] ?? "unknown";
  const canonicalBond = describeCanonicalBond(agent1, agent2, snapshot);

  return (
    `You are simulating two medieval village citizens having a brief conversation.\n\n` +
    `Citizen 1 — ${agent1.name} (${agent1.role ?? "sin oficio"}), at ${agent1.currentRoom}.\n` +
    `Immediate state of ${agent1.name}: ${describeHunger(agent1)}, status=${agent1.status}, task=${agent1.currentTask ?? "none"}.\n` +
    `Growth summary of ${agent1.name}: ${growthSummary1}\n` +
    `${agent1.name}'s view of ${agent2.name}: ${rel1}\n` +
    `Canonical social facts for ${agent1.name} (must be treated as true):\n${socialFacts1}\n` +
    `Recent social memories of ${agent1.name}:\n${recentSocialMemories1}\n` +
    `Relevant memories of ${agent1.name}:\n${mem1 || "(none)"}\n\n` +
    `Citizen 2 — ${agent2.name} (${agent2.role ?? "sin oficio"}), at ${agent2.currentRoom}.\n` +
    `Immediate state of ${agent2.name}: ${describeHunger(agent2)}, status=${agent2.status}, task=${agent2.currentTask ?? "none"}.\n` +
    `Growth summary of ${agent2.name}: ${growthSummary2}\n` +
    `${agent2.name}'s view of ${agent1.name}: ${rel2}\n` +
    `Canonical social facts for ${agent2.name} (must be treated as true):\n${socialFacts2}\n` +
    `Recent social memories of ${agent2.name}:\n${recentSocialMemories2}\n` +
    `Relevant memories of ${agent2.name}:\n${mem2 || "(none)"}\n\n` +
    `Canonical bond between them: ${canonicalBond}\n\n` +
    `Write a short, realistic dialogue (2-4 exchanges) in a medieval village context. ` +
    `Ground the conversation in the immediate state first. If older memories conflict with the current hunger, status, room, or task, trust the current state. ` +
    `If the canonical social facts conflict with sparse memories, trust the canonical social facts. ` +
    `Do not make a citizen say they are starving, faint, searching for bread, or unable to go on unless their immediate state shows noticeable hunger or worse. ` +
    `The dialogue and relationship updates must be entirely in Spanish. ` +
    `Use natural, slightly archaic language. After the dialogue, provide a one-sentence ` +
    `relationship update for each citizen reflecting how they now see the other. ` +
    `Return a JSON object matching the provided schema exactly. ` +
    `Do not add commentary outside the JSON.`
  );
}

function playerHistoryBlock(history: PlayerChatMessage[], limit = 8): string {
  return history
    .slice(-limit)
    .map((entry) => `${entry.role === "user" ? "Visitante" : "Tú"}: ${entry.content}`)
    .join("\n");
}

export function buildPlayerChatPrompt(
  agent: Agent,
  userMessage: string,
  history: PlayerChatMessage[],
  snapshot: WorldSnapshot
): string {
  const query = `${agent.name} ${userMessage} visitor conversation village`;
  const relevant = retrieveTopMemories(agent.memories, query, 12);
  const memories = memoriesBlock(relevant, 12);
  const historyBlock = playerHistoryBlock(history);
  const socialFacts = buildCanonicalSocialFacts(agent, snapshot);
  const recentSocialMemories = buildRecentSocialMemoryBlock(agent, snapshot);
  const growthSummary = summarizeAgentGrowth(agent);

  return (
    `You are roleplaying ${agent.name}, a medieval village citizen, speaking directly to a visitor.\n\n` +
    `${agentBio(agent)}\n` +
    `Growth and competence summary: ${growthSummary}\n` +
    `Current task: ${agent.currentTask ?? "none"}\n` +
    (agent.dailyPlan ? `Today's plan summary: ${agent.dailyPlan}\n` : "") +
    `\nCanonical social facts (must be treated as true):\n${socialFacts}\n` +
    `\nRecent social and household memories:\n${recentSocialMemories}\n` +
    `\nRelevant memories:\n${memories || "(none)"}\n\n` +
    `Conversation so far:\n${historyBlock || "(this is the first exchange)"}\n\n` +
    `The visitor now says: ${userMessage}\n\n` +
     `Reply as ${agent.name} in character, grounded in their role, memories, and current situation. ` +
     (agent.personaNote ? `Stay consistent with this personality: ${agent.personaNote}. ` : "") +
     `Never contradict the canonical social facts above, even if the retrieved memories are sparse. ` +
     `The reply must be entirely in Spanish. ` +
    `Keep the answer concise: 1 to 4 sentences. Use natural, lightly archaic village language, but stay readable. ` +
    `Do not narrate actions outside what ${agent.name} would actually say. ` +
    `If the visitor asks for help, answer according to what ${agent.name} can realistically do. ` +
    `If ${agent.name} is explicitly committing to go somewhere now or to lead the visitor somewhere now, include an "action" object with the destination room and a short activity summary in Spanish. ` +
    `If there is no immediate movement or concrete action, omit "action". ` +
    `Return a JSON object matching the provided schema exactly.`
  );
}

export function buildRoleAssemblyPrompt(participants: Agent[]): string {
  const bios = participants
    .map((agent) => {
      const topMemories = retrieveTopMemories(
        agent.memories,
        `${agent.name} personalidad habilidades oficio preferencias`,
        6
      );
      const memText = topMemories.map((m) => `  - ${m.content}`).join("\n") || "  - (sin memorias relevantes)";
      const persona = agent.personaNote ? `\n  Personalidad declarada: ${agent.personaNote}` : "";
      return `• ${agent.name} (agentId="${agent.id}")${persona}\n${memText}`;
    })
    .join("\n\n");

  const roles = SELECTABLE_ROLE_IDS.map((r) => `- ${r}`).join("\n");

  return (
    `Estás simulando la asamblea del Año 0 de una aldea medieval. ` +
    `Los aldeanos se han reunido en la plaza para repartir los oficios del pueblo.\n\n` +
    `Contexto fijo (no se discute):\n` +
    `- Brother Ansel ya es el sacerdote (priest).\n` +
    `- Sandman es un vividor que no quiere trabajar y no participa en el reparto.\n\n` +
    `Participantes que necesitan oficio:\n${bios}\n\n` +
    `Oficios disponibles (cada uno ocupado por una sola persona; sobran 0):\n${roles}\n\n` +
    `Tarea:\n` +
    `1) Imagina la conversación que mantendrían en la plaza: cada uno opina, discuten, negocian, votan. ` +
    `2) Asigna un oficio a cada participante (uno por persona, sin repetir).\n\n` +
    `Devuelve un JSON con exactamente estos campos:\n` +
    `- "summary": una frase que resuma el reparto.\n` +
    `- "dialogue": lista de 6 a 12 líneas { speaker, line } con la deliberación en español medieval suave.\n` +
    `- "assignments": lista { agentId, role, reasoning } — usa el agentId tal cual aparece arriba ("blacksmith", "mara"...); el role debe ser uno de ${SELECTABLE_ROLE_IDS.join(", ")}.\n\n` +
    `Escribe el diálogo enteramente en español. No añadas texto fuera del JSON.`
  );
}

export function buildImportancePrompt(memoryContent: string): string {
  return (
    `On the scale of 1 to 10, where 1 is purely mundane ` +
    `(e.g., walking to the market, greeting a neighbor) and 10 is extremely significant ` +
    `(e.g., a death in the village, a raid, a major decision by the mayor), ` +
    `rate the likely importance of the following memory for a medieval village citizen.\n\n` +
    `Memory: ${memoryContent}\n\n` +
    `Return a JSON object with a "score" field (integer 1-10) ` +
    `and an optional "reason" field (one sentence). ` +
    `Do not add commentary outside the JSON.`
  );
}
