import type { SupabaseClient } from "@supabase/supabase-js";
import { apiSession, json } from "@/lib/api";
import { toCsv } from "@/lib/csv";
import { CONTACT_COLUMNS } from "@/lib/queries";
import { STATUS_META, isStatus, type SponsorshipStatus } from "@/lib/status";
import { formatDateTime } from "@/lib/dates";
import { uuidSchema } from "@/lib/validation";

const ADMIN_ONLY = new Set(["all", "member", "positive", "sponsored", "rejected", "on_hold", "not_contacted"]);
const PAGE = 1000;
const MAX_ROWS = 100_000;

type Row = {
  company_name: string;
  person_name: string;
  phone_number: string;
  sponsorship_status: SponsorshipStatus;
  created_at: string;
  last_contacted_at: string | null;
  follow_up_date: string | null;
  owner?: { full_name: string; email: string } | null;
};

export async function GET(request: Request) {
  const s = await apiSession();
  if ("error" in s) return s.error;
  const url = new URL(request.url);
  const type = url.searchParams.get("type") ?? "mine";
  const owner = url.searchParams.get("owner");
  const statusParam = url.searchParams.get("status");
  const isAdmin = s.profile.role === "admin";

  // Server-side permission check (RLS enforces row access as well).
  if (ADMIN_ONLY.has(type) && !isAdmin) return json({ error: "Admin privileges required." }, 403);
  if (!["mine", "followups", ...ADMIN_ONLY].includes(type)) return json({ error: "Unknown export type." }, 400);
  if (owner && !uuidSchema.safeParse(owner).success) return json({ error: "Invalid member." }, 400);

  const stamp = new Date().toISOString().slice(0, 10);

  if (type === "followups") {
    const rows: string[][] = [];
    for (let from = 0; from < MAX_ROWS; from += PAGE) {
      // RLS limits members to follow-ups on contacts they can access.
      const { data, error } = await followUpsQuery(s.supabase, isAdmin).range(from, from + PAGE - 1);
      if (error) return json({ error: "Export failed." }, 500);
      for (const f of data ?? []) {
        const c = f.contact as unknown as Row | null;
        if (!c) continue;
        rows.push([
          c.company_name,
          c.person_name,
          c.phone_number,
          STATUS_META[c.sponsorship_status].label,
          formatDateTime(f.scheduled_at),
          f.note ?? "",
          f.completed_at ? formatDateTime(f.completed_at) : "Pending",
          ...(isAdmin ? [c.owner?.full_name ?? ""] : []),
        ]);
      }
      if (!data || data.length < PAGE) break;
    }
    await s.supabase.rpc("log_export", { p_kind: "followups", p_rows: rows.length });
    return csvResponse(
      toCsv(["Company Name", "Person Name", "Number", "Status", "Follow-up At", "Note", "Completed", ...(isAdmin ? ["Owner"] : [])], rows),
      `nmt-follow-ups-${stamp}.csv`,
    );
  }

  const select = isAdmin ? `${CONTACT_COLUMNS}, owner:profiles!contacts_owner_id_fkey(full_name, email)` : CONTACT_COLUMNS;
  const status: SponsorshipStatus | null = isStatus(type) ? type : type === "positive" ? "positive" : isStatus(statusParam) ? statusParam : null;
  const out: string[][] = [];
  for (let from = 0; from < MAX_ROWS; from += PAGE) {
    let q = s.supabase.from("contacts").select(select).order("created_at", { ascending: true }).order("id");
    if (type === "mine" && isAdmin) q = q.eq("owner_id", s.user.id);
    if (isAdmin && owner && (type === "member" || type === "all" || status)) q = q.eq("owner_id", owner);
    if (status) q = q.eq("sponsorship_status", status);
    const { data, error } = await q.range(from, from + PAGE - 1);
    if (error) {
      console.error("[export]", error.message);
      return json({ error: "Export failed." }, 500);
    }
    for (const c of (data ?? []) as unknown as Row[]) {
      out.push([
        c.company_name,
        c.person_name,
        c.phone_number,
        STATUS_META[c.sponsorship_status].label,
        formatDateTime(c.created_at),
        c.last_contacted_at ? formatDateTime(c.last_contacted_at) : "",
        c.follow_up_date ? formatDateTime(c.follow_up_date) : "",
        ...(isAdmin ? [c.owner?.full_name ?? "", c.owner?.email ?? ""] : []),
      ]);
    }
    if (!data || data.length < PAGE) break;
  }
  await s.supabase.rpc("log_export", { p_kind: `${type}${owner ? ":member" : ""}`, p_rows: out.length });
  const headers = ["Company Name", "Person Name", "Number", "Status", "Added", "Last Contacted", "Next Follow-up", ...(isAdmin ? ["Owner", "Owner Email"] : [])];
  return csvResponse(toCsv(headers, out), `nmt-${type}-contacts-${stamp}.csv`);
}

function followUpsQuery(supabase: SupabaseClient, isAdmin: boolean) {
  return supabase
    .from("follow_ups")
    .select(
      isAdmin
        ? "scheduled_at, note, completed_at, contact:contacts(company_name, person_name, phone_number, sponsorship_status, owner:profiles!contacts_owner_id_fkey(full_name))"
        : "scheduled_at, note, completed_at, contact:contacts(company_name, person_name, phone_number, sponsorship_status)",
    )
    .order("scheduled_at", { ascending: true })
    .order("id");
}

function csvResponse(body: string, filename: string) {
  return new Response("﻿" + body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
