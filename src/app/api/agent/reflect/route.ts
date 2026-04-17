import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { createCopilotClient } from "@/lib/copilotClient";
import { buildReflectPrompt } from "@/lib/prompts";
import { ReflectionOutputSchema } from "@/lib/schemas";
import { INITIAL_AGENTS } from "@/lib/agents";
import type { Agent } from "@/types/agent";

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session.accessToken) {
    return NextResponse.json({ error: "Unauthorized — sign in with GitHub" }, { status: 401 });
  }

  try {
    const body = await req.json() as { agentId: string; memories?: Agent["memories"] };

    const base = INITIAL_AGENTS.find((a) => a.id === body.agentId);
    if (!base) {
      return NextResponse.json({ error: "Unknown agentId" }, { status: 400 });
    }

    const agent: Agent = { ...base, memories: body.memories ?? [] };
    const prompt = buildReflectPrompt(agent);

    const client = createCopilotClient(session.accessToken!);
    const completion = await client.chat.completions.create({
      model: "gpt-4.1",
      messages: [{ role: "user", content: prompt }],
      response_format: { type: "json_object" },
    });

    const raw = completion.choices[0]?.message?.content ?? "{}";
    const parsed = ReflectionOutputSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid LLM response", detail: parsed.error }, { status: 502 });
    }

    return NextResponse.json(parsed.data);
  } catch (err) {
    console.error("[/api/agent/reflect]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
