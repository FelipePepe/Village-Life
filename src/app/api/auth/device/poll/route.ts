import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";

const GITHUB_ACCESS_TOKEN_URL = "https://github.com/login/oauth/access_token";
const GITHUB_USER_URL = "https://api.github.com/user";

export async function POST(req: NextRequest) {
  const clientId = process.env.GITHUB_CLIENT_ID;
  if (!clientId) {
    return NextResponse.json({ error: "GITHUB_CLIENT_ID not configured" }, { status: 500 });
  }

  const body = await req.json() as { deviceCode: string };
  if (!body.deviceCode) {
    return NextResponse.json({ error: "deviceCode is required" }, { status: 400 });
  }

  const res = await fetch(GITHUB_ACCESS_TOKEN_URL, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      client_id: clientId,
      device_code: body.deviceCode,
      grant_type: "urn:ietf:params:oauth:grant-type:device_code",
    }),
  });

  const data = await res.json() as {
    access_token?: string;
    error?: string;
    error_description?: string;
  };

  // Still waiting for user to authorize
  if (data.error === "authorization_pending" || data.error === "slow_down") {
    return NextResponse.json({ status: "pending" });
  }

  if (data.error) {
    return NextResponse.json({ status: "error", error: data.error }, { status: 400 });
  }

  if (!data.access_token) {
    return NextResponse.json({ status: "error", error: "No access token received" }, { status: 502 });
  }

  // Fetch GitHub user profile
  const userRes = await fetch(GITHUB_USER_URL, {
    headers: {
      Authorization: `Bearer ${data.access_token}`,
      Accept: "application/vnd.github+json",
    },
  });

  if (!userRes.ok) {
    return NextResponse.json({ status: "error", error: "Failed to fetch user profile" }, { status: 502 });
  }

  const user = await userRes.json() as { login: string; avatar_url: string };

  const session = await getSession();
  session.accessToken = data.access_token;
  session.login = user.login;
  session.avatarUrl = user.avatar_url;
  await session.save();

  return NextResponse.json({
    status: "authorized",
    login: user.login,
    avatarUrl: user.avatar_url,
  });
}
