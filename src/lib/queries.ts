import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { localDateToUtc } from "./dates";
import { isStatus } from "./status";
import { EMPTY_STATS, type ActivityRow, type MemberOption, type Stats } from "./types";
import { firstParam } from "./utils";

export const CONTACT_COLUMNS =
  "id, company_name, person_name, phone_number, phone_normalized, sponsorship_status, owner_id, created_at, updated_at, last_contacted_at, follow_up_date";

export const SORTS = {
  recent: { label: "Recently added", column: "created_at", ascending: false },
  oldest: { label: "Oldest first", column: "created_at", ascending: true },
  company: { label: "Company name (A–Z)", column: "company_name", ascending: true },
  followup: { label: "Follow-up date", column: "follow_up_date", ascending: true },
  status: { label: "Sponsorship status", column: "sponsorship_status", ascending: false },
} as const;
export type SortKey = keyof typeof SORTS;

export type ContactFilters = {
  q: string;
  status: string;
  owner: string;
  from: string;
  to: string;
  sort: SortKey;
  page: number;
  per: number;
};

export function parseFilters(sp: Record<string, string | string[] | undefined>): ContactFilters {
  const sort = firstParam(sp.sort) ?? "recent";
  const per = Number(firstParam(sp.per) ?? 25);
  return {
    q: (firstParam(sp.q) ?? "").slice(0, 100),
    status: isStatus(firstParam(sp.status)) ? firstParam(sp.status)! : "all",
    owner: firstParam(sp.owner) ?? "",
    from: firstParam(sp.from) ?? "",
    to: firstParam(sp.to) ?? "",
    sort: (sort in SORTS ? sort : "recent") as SortKey,
    page: Math.max(1, Math.floor(Number(firstParam(sp.page) ?? 1)) || 1),
    per: [25, 50, 100].includes(per) ? per : 25,
  };
}

/** Strip characters that have meaning in PostgREST filter syntax. */
export function sanitizeSearch(q: string) {
  return q.replace(/[,()*%\\"':]/g, " ").replace(/\s+/g, " ").trim();
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Builds the contacts query. RLS already restricts rows to what the user may
 * see; `mineOnly` narrows an admin's personal "Contacts" page to their own.
 */
export async function fetchContacts(
  supabase: SupabaseClient,
  f: ContactFilters,
  opts: { mineOnly?: string; withOwner?: boolean } = {},
) {
  const select = opts.withOwner ? `${CONTACT_COLUMNS}, owner:profiles!contacts_owner_id_fkey(full_name)` : CONTACT_COLUMNS;
  let query = supabase.from("contacts").select(select, { count: "exact" });

  if (opts.mineOnly) query = query.eq("owner_id", opts.mineOnly);
  if (f.status !== "all") query = query.eq("sponsorship_status", f.status);
  if (opts.withOwner && UUID_RE.test(f.owner)) query = query.eq("owner_id", f.owner);
  const q = sanitizeSearch(f.q);
  if (q) {
    const digits = q.replace(/[^0-9]/g, "");
    const parts = [`company_name.ilike.*${q}*`, `person_name.ilike.*${q}*`, `phone_number.ilike.*${q}*`];
    if (digits.length >= 3) parts.push(`phone_normalized.ilike.*${digits}*`);
    query = query.or(parts.join(","));
  }
  const from = f.from ? localDateToUtc(f.from) : null;
  const to = f.to ? localDateToUtc(f.to) : null;
  if (from) query = query.gte("created_at", from.toISOString());
  if (to) query = query.lt("created_at", new Date(to.getTime() + 86400000).toISOString());

  const s = SORTS[f.sort];
  query = query.order(s.column, { ascending: s.ascending, nullsFirst: false });
  if (s.column !== "created_at") query = query.order("created_at", { ascending: false });
  query = query.order("id");

  const start = (f.page - 1) * f.per;
  const { data, count, error } = await query.range(start, start + f.per - 1);
  if (error) console.error("[contacts]", error.message);
  return { rows: (data ?? []) as unknown as import("./types").ContactRow[], total: count ?? 0, error };
}

export async function fetchStats(supabase: SupabaseClient, scope: "mine" | "all", owner?: string): Promise<Stats> {
  const { data, error } = await supabase.rpc("contact_stats", { p_scope: scope, p_owner: owner ?? null });
  if (error) {
    console.error("[stats]", error.message);
    return EMPTY_STATS;
  }
  const row = (Array.isArray(data) ? data[0] : data) ?? {};
  const out = { ...EMPTY_STATS };
  for (const k of Object.keys(out) as (keyof Stats)[]) out[k] = Number(row[k] ?? 0);
  return out;
}

export async function fetchActivities(
  supabase: SupabaseClient,
  opts: { limit?: number; userId?: string; contactIds?: string[] } = {},
) {
  let q = supabase
    .from("contact_activities")
    .select("id, contact_id, user_id, activity_type, old_status, new_status, description, created_at, contact:contacts(company_name)")
    .order("created_at", { ascending: false })
    .limit(opts.limit ?? 10);
  if (opts.userId) q = q.eq("user_id", opts.userId);
  const { data, error } = await q;
  if (error) console.error("[activities]", error.message);
  return (data ?? []) as unknown as ActivityRow[];
}

/** id -> name map for approved members (no emails exposed). */
export async function fetchMemberNames(supabase: SupabaseClient) {
  const { data } = await supabase.from("member_directory").select("id, full_name").order("full_name");
  const list = (data ?? []) as MemberOption[];
  return { list, map: Object.fromEntries(list.map((m) => [m.id, m.full_name])) as Record<string, string> };
}
