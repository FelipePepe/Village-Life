import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";

export async function GET() {
  const session = await getSession();

  if (!session.accessToken) {
    return NextResponse.json({ user: null });
  }

  return NextResponse.json({
    user: {
      login: session.login,
      avatarUrl: session.avatarUrl,
    },
  });
}
