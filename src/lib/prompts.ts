import type { Agent } from "@/types/agent";
import type { Memory } from "@/types/agent";
import type { PlayerChatMessage } from "@/types/agent";
import { retrieveTopMemories } from "@/lib/retrieval";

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
  return (
    `Name: ${agent.name}\n` +
    `Role: ${agent.id} (medieval village citizen)\n` +
    `Current location: ${agent.currentRoom}\n` +
    `Status: ${agent.status}\n` +
    (agent.personaNote ? `Personality: ${agent.personaNote}\n` : "") +
    (relations ? `Known relationships:\n${relations}` : "")
  );
}

export function buildPlanPrompt(agent: Agent): string {
  const query = `${agent.name} daily routine work schedule village`;
  const relevant = retrieveTopMemories(agent.memories, query, 20);
  const memories = memoriesBlock(relevant);
  const today = new Date().toLocaleDateString("es-ES", {
    weekday: "long", year: "numeric", month: "long", day: "numeric",
  });

  return (
    `You are simulating a medieval village citizen in a generative agent simulation.\n\n` +
    `${agentBio(agent)}\n\n` +
    `Relevant memories:\n${memories || "(none yet)"}\n\n` +
    `Today is ${today}.\n\n` +
    `Generate a realistic daily plan for ${agent.name}. ` +
    `The plan should reflect their role as a ${agent.id} in a medieval village, ` +
    `include work, social visits (tavern, plaza, market), and any relevant activities. ` +
    `Work blocks must happen in the room that matches their role: innkeeper=tavern, blacksmith=blacksmith_shop, farmer=farm, guard=guard_post, merchant=market, healer=inn, mayor=town_hall, baker=plaza, priest=church, hunter=forest, villager=plaza. ` +
    `Use medieval-appropriate language. ` +
    `Return a JSON object matching the provided schema exactly. ` +
    `Do not add commentary outside the JSON.`
  );
}

export function buildReflectPrompt(agent: Agent): string {
  const query = `${agent.name} important events decisions patterns village`;
  const relevant = retrieveTopMemories(agent.memories, query, 30);
  const memories = memoriesBlock(relevant);

  return (
    `You are simulating a medieval village citizen reflecting on their experiences.\n\n` +
    `${agentBio(agent)}\n\n` +
    `Statements about ${agent.name}:\n${memories || "(none yet)"}\n\n` +
    `What are the 3 to 5 most important high-level insights you can infer ` +
    `from the statements above about ${agent.name}? ` +
    `For each insight, cite the memory IDs (the [mem-xxx] identifiers) that support it. ` +
    `Focus on patterns, relationships, values, and recurring behaviors. ` +
    `Return a JSON object matching the provided schema exactly. ` +
    `Do not add commentary outside the JSON.`
  );
}

export function buildChatPrompt(agent1: Agent, agent2: Agent): string {
  const query1 = `${agent2.name} conversation village news`;
  const query2 = `${agent1.name} conversation village news`;
  const mem1 = memoriesBlock(retrieveTopMemories(agent1.memories, query1, 10));
  const mem2 = memoriesBlock(retrieveTopMemories(agent2.memories, query2, 10));

  const rel1 = agent1.relationships[agent2.name] ?? "unknown";
  const rel2 = agent2.relationships[agent1.name] ?? "unknown";

  return (
    `You are simulating two medieval village citizens having a brief conversation.\n\n` +
    `Citizen 1 — ${agent1.name} (${agent1.id}), at ${agent1.currentRoom}.\n` +
    `${agent1.name}'s view of ${agent2.name}: ${rel1}\n` +
    `Relevant memories of ${agent1.name}:\n${mem1 || "(none)"}\n\n` +
    `Citizen 2 — ${agent2.name} (${agent2.id}), at ${agent2.currentRoom}.\n` +
    `${agent2.name}'s view of ${agent1.name}: ${rel2}\n` +
    `Relevant memories of ${agent2.name}:\n${mem2 || "(none)"}\n\n` +
    `Write a short, realistic dialogue (2-4 exchanges) in a medieval village context. ` +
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
  history: PlayerChatMessage[]
): string {
  const query = `${agent.name} ${userMessage} visitor conversation village`;
  const relevant = retrieveTopMemories(agent.memories, query, 12);
  const memories = memoriesBlock(relevant, 12);
  const historyBlock = playerHistoryBlock(history);

  return (
    `You are roleplaying ${agent.name}, a medieval village citizen, speaking directly to a visitor.\n\n` +
    `${agentBio(agent)}\n` +
    `Current task: ${agent.currentTask ?? "none"}\n` +
    (agent.dailyPlan ? `Today's plan summary: ${agent.dailyPlan}\n` : "") +
    `\nRelevant memories:\n${memories || "(none)"}\n\n` +
    `Conversation so far:\n${historyBlock || "(this is the first exchange)"}\n\n` +
    `The visitor now says: ${userMessage}\n\n` +
     `Reply as ${agent.name} in character, grounded in their role, memories, and current situation. ` +
     (agent.personaNote ? `Stay consistent with this personality: ${agent.personaNote}. ` : "") +
     `The reply must be entirely in Spanish. ` +
    `Keep the answer concise: 1 to 4 sentences. Use natural, lightly archaic village language, but stay readable. ` +
    `Do not narrate actions outside what ${agent.name} would actually say. ` +
    `If the visitor asks for help, answer according to what ${agent.name} can realistically do. ` +
    `If ${agent.name} is explicitly committing to go somewhere now or to lead the visitor somewhere now, include an "action" object with the destination room and a short activity summary in Spanish. ` +
    `If there is no immediate movement or concrete action, omit "action". ` +
    `Return a JSON object matching the provided schema exactly.`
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
