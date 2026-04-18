import { unsealData, type SessionOptions } from "iron-session";
import type { NextRequest } from "next/server";

export interface SessionData {
  accessToken?: string;
  login?: string;
  avatarUrl?: string;
}

export const sessionOptions: SessionOptions = {
  cookieName: "sdd-office-session",
  password: process.env.SESSION_SECRET!,
  ttl: 60 * 60 * 24 * 14, // 14 days
  cookieOptions: {
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    httpOnly: true,
  },
};

/** Read and decrypt the session from an incoming NextRequest. */
export async function getSession(req: NextRequest): Promise<SessionData> {
  const cookieValue = req.cookies.get(sessionOptions.cookieName)?.value;
  if (!cookieValue) return {};
  try {
    return await unsealData<SessionData>(cookieValue, {
      password: sessionOptions.password as string,
      ttl: sessionOptions.ttl,
    });
  } catch {
    return {};
  }
}
