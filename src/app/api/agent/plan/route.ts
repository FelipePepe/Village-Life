import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { createCopilotClient } from "@/lib/copilotClient";
import { normalizePlanOutput } from "@/lib/llmParsing";
import { buildPlanPrompt } from "@/lib/prompts";
import { getAgentBase } from "@/lib/agents";
import type { Agent } from "@/types/agent";

export async function POST(req: NextRequest) {
  const session = await getSession(req);
  if (!session.accessToken) {
    return NextResponse.json({ error: "Unauthorized — sign in with GitHub" }, { status: 401 });
  }

  try {
    const body = await req.json() as {
      agentId: string;
      memories?: Agent["memories"];
      personaNote?: Agent["personaNote"];
    };

    const base = getAgentBase(body.agentId);
    if (!base) {
      return NextResponse.json({ error: "Unknown agentId" }, { status: 400 });
    }

    const agent: Agent = {
      ...base,
      memories: body.memories ?? [],
      ...(body.personaNote !== undefined && { personaNote: body.personaNote }),
    };
    const prompt = buildPlanPrompt(agent);

    const client = createCopilotClient(session.accessToken!);
    const completion = await client.chat.completions.create({
      model: "gpt-4o",
      messages: [{ role: "user", content: prompt }],
      response_format: { type: "json_object" },
    });

    const raw = completion.choices[0]?.message?.content ?? "{}";
    const parsed = normalizePlanOutput(raw);
    if (!parsed) {
      console.error("[/api/agent/plan] Invalid LLM response:", raw);
      return NextResponse.json({ error: "Invalid LLM response" }, { status: 502 });
    }

    return NextResponse.json(parsed);
  } catch (err) {
    console.error("[/api/agent/plan]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
