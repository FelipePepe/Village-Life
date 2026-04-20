import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import type { WorldSnapshot } from "@/types/world";
import {
  advanceWorldTick,
  catchUpWorldSnapshot,
  loadWorldSnapshot,
  saveWorldSnapshot,
} from "@/server/world/repository";

export async function GET(req: NextRequest) {
  const session = await getSession(req);
  if (!session.accessToken) {
    return NextResponse.json({ error: "Unauthorized — sign in with GitHub" }, { status: 401 });
  }

  try {
    const snapshot = catchUpWorldSnapshot(loadWorldSnapshot());
    saveWorldSnapshot(snapshot);
    return NextResponse.json(snapshot);
  } catch (error) {
    console.error("[/api/world][GET]", error);
    return NextResponse.json({ error: "Failed to load world" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const session = await getSession(req);
  if (!session.accessToken) {
    return NextResponse.json({ error: "Unauthorized — sign in with GitHub" }, { status: 401 });
  }

  try {
    const body = await req.json() as
      | { mode?: "snapshot"; snapshot: WorldSnapshot }
      | { mode: "tick"; ticks?: number; skipToDawn?: boolean };

    if (body.mode === "tick") {
      const snapshot = advanceWorldTick({
        ticks: body.ticks,
        skipToDawn: body.skipToDawn,
      });
      return NextResponse.json({ ok: true, snapshot });
    }

    const snapshot = body.snapshot ?? (body as { snapshot: WorldSnapshot }).snapshot;
    saveWorldSnapshot({
      ...snapshot,
      lastTickAt: new Date().toISOString(),
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[/api/world][POST]", error);
    return NextResponse.json({ error: "Failed to save world" }, { status: 500 });
  }
}
