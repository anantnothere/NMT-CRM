import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "./supabase/server";

export type Role = "admin" | "member";
export type ApprovalStatus = "pending" | "approved" | "rejected" | "suspended";

export type Profile = {
  id: string;
  full_name: string;
  email: string;
  role: Role;
  approval_status: ApprovalStatus;
  created_at: string;
  approved_at: string | null;
};

/** Current user + profile, read from the database (never trusted from the client). */
export const getSession = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { supabase, user: null, profile: null as Profile | null };
  const { data: profile } = await supabase
    .from("profiles")
    .select("id, full_name, email, role, approval_status, created_at, approved_at")
    .eq("id", user.id)
    .maybeSingle<Profile>();
  return { supabase, user, profile: profile ?? null };
});

/** Require a signed-in, approved user. Redirects otherwise. */
export async function requireApproved() {
  const s = await getSession();
  if (!s.user) redirect("/login");
  if (!s.profile || s.profile.approval_status !== "approved") redirect("/pending");
  return { ...s, user: s.user, profile: s.profile };
}

/** Require an approved admin. Non-admins are sent to the dashboard. */
export async function requireAdmin() {
  const s = await requireApproved();
  if (s.profile.role !== "admin") redirect("/dashboard");
  return s;
}
