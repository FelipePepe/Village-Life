import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { createCopilotClient } from "@/lib/copilotClient";
import { invalidCopilotSessionResponse, isUnauthorizedCopilotError } from "@/lib/copilotAuth";
import { normalizeChatOutput } from "@/lib/llmParsing";
import { buildChatPrompt } from "@/lib/prompts";
import { getAgentBase } from "@/lib/agents";
import { loadWorldSnapshot } from "@/server/world/repository";
import type { Agent } from "@/types/agent";

export async function POST(req: NextRequest) {
  const session = await getSession(req);
  if (!session.accessToken) {
    return NextResponse.json({ error: "Unauthorized — sign in with GitHub" }, { status: 401 });
  }

  try {
    const body = await req.json() as {
      agent1Id: string;
      agent2Id: string;
      memories1?: Agent["memories"];
      memories2?: Agent["memories"];
      personaNote1?: Agent["personaNote"];
      personaNote2?: Agent["personaNote"];
      currentRoom1?: Agent["currentRoom"];
      currentRoom2?: Agent["currentRoom"];
      status1?: Agent["status"];
      status2?: Agent["status"];
    };

    const snapshot = loadWorldSnapshot();
    const base1 = snapshot.agents[body.agent1Id] ?? getAgentBase(body.agent1Id);
    const base2 = snapshot.agents[body.agent2Id] ?? getAgentBase(body.agent2Id);
    if (!base1 || !base2) {
      return NextResponse.json({ error: "Unknown agentId" }, { status: 400 });
    }

    const agent1: Agent = {
      ...base1,
      memories: body.memories1 ?? base1.memories,
      ...(body.personaNote1 !== undefined && { personaNote: body.personaNote1 }),
      ...(body.currentRoom1 && { currentRoom: body.currentRoom1 }),
      ...(body.status1 && { status: body.status1 }),
    };
    const agent2: Agent = {
      ...base2,
      memories: body.memories2 ?? base2.memories,
      ...(body.personaNote2 !== undefined && { personaNote: body.personaNote2 }),
      ...(body.currentRoom2 && { currentRoom: body.currentRoom2 }),
      ...(body.status2 && { status: body.status2 }),
    };

    const prompt = buildChatPrompt(agent1, agent2, snapshot);

    const client = createCopilotClient(session.accessToken!);
    const completion = await client.chat.completions.create({
      model: "gpt-4o",
      messages: [{ role: "user", content: prompt }],
      response_format: { type: "json_object" },
    });

    const raw = completion.choices[0]?.message?.content ?? "{}";
    const parsed = normalizeChatOutput(raw);
    if (!parsed) {
      console.error("[/api/agent/chat] Invalid LLM response:", raw);
      return NextResponse.json({ error: "Invalid LLM response" }, { status: 502 });
    }

    return NextResponse.json({
      ...parsed,
      tokensUsed: completion.usage?.total_tokens ?? 0,
    });
  } catch (err) {
    if (isUnauthorizedCopilotError(err)) {
      console.error("[/api/agent/chat] Copilot authentication failed:", err);
      return invalidCopilotSessionResponse();
    }

    console.error("[/api/agent/chat]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
