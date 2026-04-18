import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { createCopilotClient } from "@/lib/copilotClient";
import { normalizePlayerChatOutput } from "@/lib/llmParsing";
import { buildPlayerChatPrompt } from "@/lib/prompts";
import { getAgentBase } from "@/lib/agents";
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

    const base = getAgentBase(body.agentId);
    if (!base) {
      return NextResponse.json({ error: "Unknown agentId" }, { status: 400 });
    }

    const agent: Agent = {
      ...base,
      memories: body.memories ?? base.memories,
      relationships: body.relationships ?? base.relationships,
      ...(body.currentRoom && { currentRoom: body.currentRoom }),
      ...(body.status && { status: body.status }),
      ...(body.currentTask !== undefined && { currentTask: body.currentTask }),
      ...(body.dailyPlan !== undefined && { dailyPlan: body.dailyPlan }),
      ...(body.personaNote !== undefined && { personaNote: body.personaNote }),
    };

    const prompt = buildPlayerChatPrompt(agent, body.message.trim(), body.history ?? []);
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
    console.error("[/api/agent/player-chat]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
