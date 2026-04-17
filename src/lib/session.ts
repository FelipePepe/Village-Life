import { getIronSession, type IronSession, type SessionOptions } from "iron-session";
import { cookies } from "next/headers";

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

export async function getSession(): Promise<IronSession<SessionData>> {
  const cookieStore = await cookies();
  return getIronSession<SessionData>(cookieStore, sessionOptions);
}
