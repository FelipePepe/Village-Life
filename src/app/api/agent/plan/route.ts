import { NextRequest, NextResponse } from "next/server";
import type { ResponseFormatJSONSchema } from "openai/resources/shared";
import { getSession } from "@/lib/session";
import { createCopilotClient } from "@/lib/copilotClient";
import { invalidCopilotSessionResponse, isUnauthorizedCopilotError } from "@/lib/copilotAuth";
import { normalizePlanOutput } from "@/lib/llmParsing";
import { buildPlanPrompt } from "@/lib/prompts";
import { getAgentBase } from "@/lib/agents";
import { ROOM_IDS } from "@/lib/schemas";
import { loadWorldSnapshot } from "@/server/world/repository";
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

    const snapshot = loadWorldSnapshot();
    const base = snapshot.agents[body.agentId] ?? getAgentBase(body.agentId);
    if (!base) {
      return NextResponse.json({ error: "Unknown agentId" }, { status: 400 });
    }

    const agent: Agent = {
      ...base,
      memories: body.memories ?? base.memories,
      ...(body.personaNote !== undefined && { personaNote: body.personaNote }),
    };
    const prompt = buildPlanPrompt(agent, snapshot);
    const responseFormat: ResponseFormatJSONSchema = {
      type: "json_schema",
      json_schema: {
        name: "daily_plan",
        schema: {
          type: "object",
          properties: {
            summary: { type: "string" },
            tasks: {
              type: "array",
              minItems: 3,
              maxItems: 8,
              items: {
                type: "object",
                properties: {
                  time: { type: "string" },
                  activity: { type: "string" },
                  room: { type: "string", enum: [...ROOM_IDS] },
                },
                required: ["time", "activity", "room"],
                additionalProperties: false,
              },
            },
          },
          required: ["summary", "tasks"],
          additionalProperties: false,
        },
      },
    };

    const client = createCopilotClient(session.accessToken!);
    const completion = await client.chat.completions.create({
      model: "gpt-4o",
      messages: [{ role: "user", content: prompt }],
      response_format: responseFormat,
    });

    const raw = completion.choices[0]?.message?.content ?? "{}";
    const parsed = normalizePlanOutput(raw);
    if (!parsed) {
      console.error("[/api/agent/plan] Invalid LLM response:", raw);
      return NextResponse.json({ error: "Invalid LLM response" }, { status: 502 });
    }

    return NextResponse.json({
      ...parsed,
      tokensUsed: completion.usage?.total_tokens ?? 0,
    });
  } catch (err) {
    if (isUnauthorizedCopilotError(err)) {
      console.error("[/api/agent/plan] Copilot authentication failed:", err);
      return invalidCopilotSessionResponse();
    }

    console.error("[/api/agent/plan]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
