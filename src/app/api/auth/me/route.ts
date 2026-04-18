import { NextRequest, NextResponse } from "next/server";
import { unsealData } from "iron-session";
import { sessionOptions } from "@/lib/session";
import type { SessionData } from "@/lib/session";

export async function GET(req: NextRequest) {
  console.log("[auth/me] GET called");
  try {
    const cookieValue = req.cookies.get(sessionOptions.cookieName)?.value;
    console.log("[auth/me] cookie present:", !!cookieValue);

    if (!cookieValue) {
      console.log("[auth/me] No cookie → returning user: null");
      return NextResponse.json({ user: null });
    }

    const session = await unsealData<SessionData>(cookieValue, {
      password: sessionOptions.password as string,
      ttl: sessionOptions.ttl,
    });
    console.log("[auth/me] accessToken present:", !!session.accessToken, "login:", session.login ?? "(none)");

    if (!session.accessToken) {
      console.log("[auth/me] No accessToken in session → returning user: null");
      return NextResponse.json({ user: null });
    }

    console.log("[auth/me] Returning authenticated user:", session.login);
    return NextResponse.json({
      user: {
        login: session.login,
        avatarUrl: session.avatarUrl,
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[auth/me] Error reading session:", msg);
    return NextResponse.json({ user: null });
  }
}
