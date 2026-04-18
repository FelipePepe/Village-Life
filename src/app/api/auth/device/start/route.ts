import { NextResponse } from "next/server";

const GITHUB_DEVICE_CODE_URL = "https://github.com/login/device/code";

export async function POST() {
  console.log("[auth/device/start] POST called");
  const clientId = process.env.GITHUB_CLIENT_ID;
  if (!clientId) {
    console.error("[auth/device/start] GITHUB_CLIENT_ID is not set");
    return NextResponse.json({ error: "GITHUB_CLIENT_ID not configured" }, { status: 500 });
  }
  console.log("[auth/device/start] client_id:", clientId.slice(0, 6) + "...");

  const res = await fetch(GITHUB_DEVICE_CODE_URL, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      client_id: clientId,
      scope: "read:user user:email",
    }),
  });

  console.log("[auth/device/start] GitHub response status:", res.status);
  if (!res.ok) {
    const text = await res.text();
    console.error("[auth/device/start] GitHub error body:", text);
    return NextResponse.json({ error: "Failed to start device flow" }, { status: 502 });
  }

  const data = await res.json() as {
    device_code: string;
    user_code: string;
    verification_uri: string;
    expires_in: number;
    interval: number;
  };

  console.log("[auth/device/start] OK — user_code:", data.user_code, "interval:", data.interval);
  return NextResponse.json({
    deviceCode: data.device_code,
    userCode: data.user_code,
    verificationUri: data.verification_uri,
    expiresIn: data.expires_in,
    interval: data.interval,
  });
}
