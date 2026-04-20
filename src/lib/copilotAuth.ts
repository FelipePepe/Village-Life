import { NextResponse } from "next/server";
import { sessionOptions } from "@/lib/session";

export function isUnauthorizedCopilotError(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "status" in error &&
    error.status === 401
  );
}

export function invalidCopilotSessionResponse() {
  const response = NextResponse.json(
    { error: "Your GitHub session expired or Copilot access is no longer valid. Sign in again." },
    { status: 401 }
  );
  response.cookies.delete(sessionOptions.cookieName);
  return response;
}
