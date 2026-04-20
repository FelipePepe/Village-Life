import { NextRequest, NextResponse } from "next/server";
import type { ResponseFormatJSONSchema } from "openai/resources/shared";
import { getSession } from "@/lib/session";
import { createCopilotClient } from "@/lib/copilotClient";
import { invalidCopilotSessionResponse, isUnauthorizedCopilotError } from "@/lib/copilotAuth";
import { buildImportancePrompt } from "@/lib/prompts";
import { ImportanceOutputSchema } from "@/lib/schemas";

export async function POST(req: NextRequest) {
  const session = await getSession(req);
  if (!session.accessToken) {
    return NextResponse.json({ error: "Unauthorized — sign in with GitHub" }, { status: 401 });
  }

  try {
    const body = await req.json() as { content: string };
    if (!body.content?.trim()) {
      return NextResponse.json({ error: "content is required" }, { status: 400 });
    }

    const prompt = buildImportancePrompt(body.content);
    const responseFormat: ResponseFormatJSONSchema = {
      type: "json_schema",
      json_schema: {
        name: "importance",
        schema: {
          type: "object",
          properties: {
            score: { type: "integer", minimum: 1, maximum: 10 },
            reason: { type: "string" },
          },
          required: ["score"],
          additionalProperties: false,
        },
      },
    };

    const client = createCopilotClient(session.accessToken!);
    const completion = await client.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: prompt }],
      response_format: responseFormat,
    });

    const raw = completion.choices[0]?.message?.content ?? "{}";
    const parsed = ImportanceOutputSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid LLM response", detail: parsed.error }, { status: 502 });
    }

    return NextResponse.json({
      ...parsed.data,
      tokensUsed: completion.usage?.total_tokens ?? 0,
    });
  } catch (err) {
    if (isUnauthorizedCopilotError(err)) {
      console.error("[/api/agent/importance] Copilot authentication failed:", err);
      return invalidCopilotSessionResponse();
    }

    console.error("[/api/agent/importance]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
