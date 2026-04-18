import { NextRequest, NextResponse } from "next/server";
import { sealData } from "iron-session";
import { sessionOptions } from "@/lib/session";
import type { SessionData } from "@/lib/session";

const GITHUB_ACCESS_TOKEN_URL = "https://github.com/login/oauth/access_token";
const GITHUB_USER_URL = "https://api.github.com/user";

export async function POST(req: NextRequest) {
  console.log("[auth/device/poll] POST called");
  const clientId = process.env.GITHUB_CLIENT_ID;
  if (!clientId) {
    console.error("[auth/device/poll] GITHUB_CLIENT_ID is not set");
    return NextResponse.json({ error: "GITHUB_CLIENT_ID not configured" }, { status: 500 });
  }

  const body = await req.json() as { deviceCode: string };
  if (!body.deviceCode) {
    console.error("[auth/device/poll] No deviceCode in request body");
    return NextResponse.json({ error: "deviceCode is required" }, { status: 400 });
  }
  console.log("[auth/device/poll] deviceCode present, calling GitHub token endpoint...");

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

  console.log("[auth/device/poll] GitHub token response status:", res.status);
  const data = await res.json() as {
    access_token?: string;
    error?: string;
    error_description?: string;
  };
  console.log("[auth/device/poll] GitHub token response body:", JSON.stringify(data));

  // Still waiting for user to authorize
  if (data.error === "authorization_pending" || data.error === "slow_down") {
    console.log("[auth/device/poll] Still pending:", data.error);
    return NextResponse.json({ status: "pending" });
  }

  if (data.error) {
    console.error("[auth/device/poll] GitHub error:", data.error, data.error_description);
    return NextResponse.json({ status: "error", error: data.error }, { status: 400 });
  }

  if (!data.access_token) {
    console.error("[auth/device/poll] No access_token in response");
    return NextResponse.json({ status: "error", error: "No access token received" }, { status: 502 });
  }

  console.log("[auth/device/poll] Got access token, fetching GitHub user profile...");
  // Fetch GitHub user profile
  const userRes = await fetch(GITHUB_USER_URL, {
    headers: {
      Authorization: `Bearer ${data.access_token}`,
      Accept: "application/vnd.github+json",
    },
  });

  console.log("[auth/device/poll] GitHub user response status:", userRes.status);
  if (!userRes.ok) {
    const text = await userRes.text();
    console.error("[auth/device/poll] Failed to fetch user profile:", text);
    return NextResponse.json({ status: "error", error: "Failed to fetch user profile" }, { status: 502 });
  }

  const user = await userRes.json() as { login: string; avatar_url: string };
  console.log("[auth/device/poll] Got user:", user.login);

  let seal: string;
  try {
    console.log("[auth/device/poll] Sealing session...");
    const sessionData: SessionData = {
      accessToken: data.access_token,
      login: user.login,
      avatarUrl: user.avatar_url,
    };
    seal = await sealData(sessionData, {
      password: sessionOptions.password as string,
      ttl: sessionOptions.ttl,
    });
    console.log("[auth/device/poll] Session sealed OK");
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unknown session error";
    console.error("[auth/device/poll] Session seal failed:", msg);
    return NextResponse.json({ status: "error", error: `Session error: ${msg}` }, { status: 500 });
  }

  console.log("[auth/device/poll] Returning authorized for:", user.login);
  const response = NextResponse.json({
    status: "authorized",
    login: user.login,
    avatarUrl: user.avatar_url,
  });
  response.cookies.set(sessionOptions.cookieName, seal, {
    ...(sessionOptions.cookieOptions as object),
    maxAge: sessionOptions.ttl,
  });
  console.log("[auth/device/poll] Set-Cookie header set on response");
  return response;
}
