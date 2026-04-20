import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { applyTreasuryAction } from "@/server/world/repository";

export async function POST(req: NextRequest) {
  const session = await getSession(req);
  if (!session.accessToken) {
    return NextResponse.json({ error: "Unauthorized — sign in with GitHub" }, { status: 401 });
  }

  try {
    const body = await req.json() as { action?: string };
    if (body.action !== "communal_meal" && body.action !== "guard_patrol_fund") {
      return NextResponse.json({ error: "Unknown treasury action" }, { status: 400 });
    }

    const snapshot = applyTreasuryAction(body.action);
    return NextResponse.json({ ok: true, snapshot });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to apply treasury action";
    const status = message === "Insufficient treasury funds" ? 400 : 500;
    console.error("[/api/world/treasury-action][POST]", error);
    return NextResponse.json({ error: message }, { status });
  }
}
