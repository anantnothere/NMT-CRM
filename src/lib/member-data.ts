import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchActivities, fetchMemberNames, fetchStats } from "./queries";

/** Everything a member profile page needs. RLS + RPC checks gate access. */
export async function loadMemberPerformance(supabase: SupabaseClient, memberId: string) {
  const [stats, calls, activities, names] = await Promise.all([
    fetchStats(supabase, "mine", memberId),
    supabase
      .from("contact_activities")
      .select("id", { count: "exact", head: true })
      .eq("user_id", memberId)
      .eq("activity_type", "call_initiated"),
    fetchActivities(supabase, { userId: memberId, limit: 12 }),
    fetchMemberNames(supabase),
  ]);
  return { stats, callsInitiated: calls.count ?? 0, activities, names: names.map };
}
