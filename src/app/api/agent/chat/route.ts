import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { createCopilotClient } from "@/lib/copilotClient";
import { buildChatPrompt } from "@/lib/prompts";
import { ChatOutputSchema } from "@/lib/schemas";
import { INITIAL_AGENTS } from "@/lib/agents";
import type { Agent } from "@/types/agent";

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session.accessToken) {
    return NextResponse.json({ error: "Unauthorized — sign in with GitHub" }, { status: 401 });
  }

  try {
    const body = await req.json() as {
      agent1Id: string;
      agent2Id: string;
      memories1?: Agent["memories"];
      memories2?: Agent["memories"];
      currentRoom1?: Agent["currentRoom"];
      currentRoom2?: Agent["currentRoom"];
      status1?: Agent["status"];
      status2?: Agent["status"];
    };

    const base1 = INITIAL_AGENTS.find((a) => a.id === body.agent1Id);
    const base2 = INITIAL_AGENTS.find((a) => a.id === body.agent2Id);
    if (!base1 || !base2) {
      return NextResponse.json({ error: "Unknown agentId" }, { status: 400 });
    }

    const agent1: Agent = {
      ...base1,
      memories: body.memories1 ?? [],
      ...(body.currentRoom1 && { currentRoom: body.currentRoom1 }),
      ...(body.status1 && { status: body.status1 }),
    };
    const agent2: Agent = {
      ...base2,
      memories: body.memories2 ?? [],
      ...(body.currentRoom2 && { currentRoom: body.currentRoom2 }),
      ...(body.status2 && { status: body.status2 }),
    };

    const prompt = buildChatPrompt(agent1, agent2);

    const client = createCopilotClient(session.accessToken!);
    const completion = await client.chat.completions.create({
      model: "gpt-4.1",
      messages: [{ role: "user", content: prompt }],
      response_format: { type: "json_object" },
    });

    const raw = completion.choices[0]?.message?.content ?? "{}";
    const parsed = ChatOutputSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid LLM response", detail: parsed.error }, { status: 502 });
    }

    return NextResponse.json(parsed.data);
  } catch (err) {
    console.error("[/api/agent/chat]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
