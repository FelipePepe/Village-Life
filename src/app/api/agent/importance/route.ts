import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { createCopilotClient } from "@/lib/copilotClient";
import { buildImportancePrompt } from "@/lib/prompts";
import { ImportanceOutputSchema } from "@/lib/schemas";

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session.accessToken) {
    return NextResponse.json({ error: "Unauthorized — sign in with GitHub" }, { status: 401 });
  }

  try {
    const body = await req.json() as { content: string };
    if (!body.content?.trim()) {
      return NextResponse.json({ error: "content is required" }, { status: 400 });
    }

    const prompt = buildImportancePrompt(body.content);

    const client = createCopilotClient(session.accessToken!);
    const completion = await client.chat.completions.create({
      model: "gpt-4.1",
      messages: [{ role: "user", content: prompt }],
      response_format: { type: "json_object" },
    });

    const raw = completion.choices[0]?.message?.content ?? "{}";
    const parsed = ImportanceOutputSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid LLM response", detail: parsed.error }, { status: 502 });
    }

    return NextResponse.json(parsed.data);
  } catch (err) {
    console.error("[/api/agent/importance]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
