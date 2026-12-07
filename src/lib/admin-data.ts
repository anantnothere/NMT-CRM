import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

export type LeaderRow = {
  user_id: string;
  full_name: string;
  email: string;
  approval_status: "pending" | "approved" | "rejected" | "suspended";
  role: "admin" | "member";
  created_at: string;
  total_contacts: number;
  contacted: number;
  positive: number;
  on_hold: number;
  rejected: number;
  sponsored: number;
  calls_logged: number;
  conversion: number;
};

export async function fetchLeaderboard(supabase: SupabaseClient, from?: Date | null, to?: Date | null) {
  const { data, error } = await supabase.rpc("team_leaderboard", {
    p_from: from ? from.toISOString() : null,
    p_to: to ? to.toISOString() : null,
  });
  if (error) console.error("[leaderboard]", error.message);
  return ((data ?? []) as LeaderRow[]).map((r) => ({
    ...r,
    total_contacts: Number(r.total_contacts),
    contacted: Number(r.contacted),
    positive: Number(r.positive),
    on_hold: Number(r.on_hold),
    rejected: Number(r.rejected),
    sponsored: Number(r.sponsored),
    calls_logged: Number(r.calls_logged),
    conversion: Number(r.conversion),
  }));
}
