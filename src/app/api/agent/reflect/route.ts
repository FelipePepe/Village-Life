import { NextRequest, NextResponse } from "next/server";
import type { ResponseFormatJSONSchema } from "openai/resources/shared";
import { getSession } from "@/lib/session";
import { createCopilotClient } from "@/lib/copilotClient";
import { buildReflectPrompt } from "@/lib/prompts";
import { ReflectionOutputSchema } from "@/lib/schemas";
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
    const prompt = buildReflectPrompt(agent);
    const responseFormat: ResponseFormatJSONSchema = {
      type: "json_schema",
      json_schema: {
        name: "reflection",
        schema: {
          type: "object",
          properties: {
            insights: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  insight: { type: "string" },
                  sourceIds: { type: "array", items: { type: "string" } },
                },
                required: ["insight", "sourceIds"],
                additionalProperties: false,
              },
              minItems: 1,
              maxItems: 5,
            },
          },
          required: ["insights"],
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
