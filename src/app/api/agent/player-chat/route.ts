import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { createCopilotClient } from "@/lib/copilotClient";
import { invalidCopilotSessionResponse, isUnauthorizedCopilotError } from "@/lib/copilotAuth";
import { normalizePlayerChatOutput } from "@/lib/llmParsing";
import { buildPlayerChatPrompt } from "@/lib/prompts";
import { getAgentBase } from "@/lib/agents";
import { loadWorldSnapshot } from "@/server/world/repository";
import type { Agent, PlayerChatMessage } from "@/types/agent";

export async function POST(req: NextRequest) {
  const session = await getSession(req);
  if (!session.accessToken) {
    return NextResponse.json({ error: "Unauthorized — sign in with GitHub" }, { status: 401 });
  }

  try {
    const body = await req.json() as {
      agentId: string;
      message: string;
      history?: PlayerChatMessage[];
      memories?: Agent["memories"];
      currentRoom?: Agent["currentRoom"];
      status?: Agent["status"];
      currentTask?: Agent["currentTask"];
      dailyPlan?: Agent["dailyPlan"];
      personaNote?: Agent["personaNote"];
      relationships?: Agent["relationships"];
    };

    if (!body.message?.trim()) {
      return NextResponse.json({ error: "Message is required" }, { status: 400 });
    }

    const snapshot = loadWorldSnapshot();
    const base = snapshot.agents[body.agentId] ?? getAgentBase(body.agentId);
    const fallbackBase: Agent = {
      id: body.agentId,
      role: null,
      name: body.agentId,
      emoji: "🧑",
      color: "#64748b",
      accentColor: "#cbd5e1",
      status: body.status ?? "idle",
      currentRoom: body.currentRoom ?? "plaza",
      position: { x: 0, y: 0 },
      deskPosition: { x: 0, y: 0 },
      tokensUsed: 0,
      money: 0,
      hunger: 0,
      memories: body.memories ?? [],
      currentTask: body.currentTask ?? null,
      speech: null,
      dailyPlan: body.dailyPlan ?? null,
      personaNote: body.personaNote ?? null,
      playerControlled: false,
      reflections: [],
      relationships: body.relationships ?? {},
    };
    const seed = base ?? fallbackBase;

    const agent: Agent = {
      ...seed,
      memories: body.memories ?? seed.memories,
      relationships: body.relationships ?? seed.relationships,
      ...(body.currentRoom && { currentRoom: body.currentRoom }),
      ...(body.status && { status: body.status }),
      ...(body.currentTask !== undefined && { currentTask: body.currentTask }),
      ...(body.dailyPlan !== undefined && { dailyPlan: body.dailyPlan }),
      ...(body.personaNote !== undefined && { personaNote: body.personaNote }),
    };

    const prompt = buildPlayerChatPrompt(agent, body.message.trim(), body.history ?? [], snapshot);
    const client = createCopilotClient(session.accessToken);
    const completion = await client.chat.completions.create({
      model: "gpt-4o",
      messages: [{ role: "user", content: prompt }],
      response_format: { type: "json_object" },
    });

    const raw = completion.choices[0]?.message?.content ?? "{}";
    const parsed = normalizePlayerChatOutput(raw);
    if (!parsed) {
      console.error("[/api/agent/player-chat] Invalid LLM response:", raw);
      return NextResponse.json({ error: "Invalid LLM response" }, { status: 502 });
    }

    return NextResponse.json({
      ...parsed,
      tokensUsed: completion.usage?.total_tokens ?? 0,
    });
  } catch (err) {
    if (isUnauthorizedCopilotError(err)) {
      console.error("[/api/agent/player-chat] Copilot authentication failed:", err);
      return invalidCopilotSessionResponse();
    }

    console.error("[/api/agent/player-chat]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
