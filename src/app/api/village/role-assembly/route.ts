import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { createCopilotClient } from "@/lib/copilotClient";
import { invalidCopilotSessionResponse, isUnauthorizedCopilotError } from "@/lib/copilotAuth";
import { normalizeRoleAssemblyOutput } from "@/lib/llmParsing";
import { buildRoleAssemblyPrompt } from "@/lib/prompts";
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
      participants: Array<{
        agentId: string;
        memories?: Agent["memories"];
        personaNote?: Agent["personaNote"];
      }>;
    };

    const participants: Agent[] = [];
    const snapshotAgents = loadWorldSnapshot().agents;
    for (const entry of body.participants ?? []) {
      const base = snapshotAgents[entry.agentId] ?? getAgentBase(entry.agentId);
      if (!base) {
        return NextResponse.json({ error: `Unknown agentId: ${entry.agentId}` }, { status: 400 });
      }
      participants.push({
        ...base,
        memories: entry.memories ?? [],
        ...(entry.personaNote !== undefined && { personaNote: entry.personaNote }),
      });
    }

    if (participants.length === 0) {
      return NextResponse.json({ error: "No participants provided" }, { status: 400 });
    }

    const prompt = buildRoleAssemblyPrompt(participants);

    const client = createCopilotClient(session.accessToken!);
    const completion = await client.chat.completions.create({
      model: "gpt-4o",
      messages: [{ role: "user", content: prompt }],
      response_format: { type: "json_object" },
    });

    const raw = completion.choices[0]?.message?.content ?? "{}";
    const parsed = normalizeRoleAssemblyOutput(raw);
    if (!parsed) {
      console.error("[/api/village/role-assembly] Invalid LLM response:", raw);
      return NextResponse.json({ error: "Invalid LLM response" }, { status: 502 });
    }

    return NextResponse.json({
      ...parsed,
      tokensUsed: completion.usage?.total_tokens ?? 0,
    });
  } catch (err) {
    if (isUnauthorizedCopilotError(err)) {
      console.error("[/api/village/role-assembly] Copilot authentication failed:", err);
      return invalidCopilotSessionResponse();
    }

    console.error("[/api/village/role-assembly]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
