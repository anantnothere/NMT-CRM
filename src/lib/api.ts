import "server-only";
import { NextResponse } from "next/server";
import { getSession } from "./auth";

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

/** Resolve the caller from the session cookie; API routes never trust client-supplied identity. */
export async function apiSession() {
  const s = await getSession();
  if (!s.user) return { error: json({ error: "Not signed in." }, 401) } as const;
  if (!s.profile || s.profile.approval_status !== "approved") {
    return { error: json({ error: "Your account is not approved." }, 403) } as const;
  }
  return { ...s, user: s.user, profile: s.profile } as const;
}
