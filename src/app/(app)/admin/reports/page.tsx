import type { Metadata } from "next";
import { CalendarClock, Database, Download, FileSpreadsheet, ScrollText, Sparkles, ThumbsDown, Trophy, User } from "lucide-react";
import { Card, CardHeader, EmptyState, PageHeader } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { requireAdmin } from "@/lib/auth";
import { formatDateTime } from "@/lib/dates";
import { fetchMemberNames } from "@/lib/queries";

export const metadata: Metadata = { title: "Reports" };

const EXPORTS = [
  { type: "all", title: "All contacts", description: "The entire team contact database", icon: Database },
  { type: "positive", title: "Positive leads", description: "Green — high probability sponsors", icon: Sparkles },
  { type: "sponsored", title: "Sponsored companies", description: "Blue — confirmed sponsorships", icon: Trophy },
  { type: "rejected", title: "Rejected companies", description: "Red — declined to sponsor", icon: ThumbsDown },
  { type: "followups", title: "Follow-up list", description: "All scheduled and completed follow-ups", icon: CalendarClock },
];

type Audit = { id: number; actor_id: string | null; action: string; target_type: string | null; target_id: string | null; details: Record<string, unknown>; created_at: string };

function describeAudit(a: Audit, names: Record<string, string>) {
  const target = a.target_id && names[a.target_id] ? names[a.target_id] : "a member";
  const count = typeof a.details?.count === "number" ? a.details.count : undefined;
  switch (a.action) {
    case "member.approved":
      return `Approved ${target}`;
    case "member.rejected":
      return `Rejected ${target}`;
    case "member.suspended":
      return `Suspended ${target}`;
    case "contacts.assign":
      return `Reassigned ${count ?? ""} contact(s) to ${target}`;
    case "contacts.share":
      return `Shared ${count ?? ""} contact(s) with ${target}`;
    case "contacts.delete":
      return `Deleted ${count ?? ""} contact(s)`;
    default:
      if (a.action.startsWith("export.")) return `Exported ${a.action.slice(7)} (${String(a.details?.rows ?? 0)} rows)`;
      return a.action;
  }
}

export default async function ReportsPage() {
  const { supabase } = await requireAdmin();
  const [members, audit, profiles] = await Promise.all([
    fetchMemberNames(supabase),
    supabase.from("audit_logs").select("*").order("created_at", { ascending: false }).limit(50),
    supabase.from("profiles").select("id, full_name"),
  ]);
  const names = Object.fromEntries((profiles.data ?? []).map((p) => [p.id, p.full_name])) as Record<string, string>;
  const logs = (audit.data ?? []) as Audit[];

  return (
    <div className="space-y-6">
      <PageHeader title="Reports & Exports" description="Download CSV exports. Every export is recorded in the audit log." />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {EXPORTS.map(({ type, title, description, icon: Icon }) => (
          <a
            key={type}
            href={`/api/export?type=${type}`}
            className="group flex items-center gap-4 rounded-2xl border border-line bg-white p-4 shadow-card transition-all hover:-translate-y-px hover:border-blue-200"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-soft text-primary">
              <Icon className="h-5 w-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[14px] font-semibold text-navy">{title}</span>
              <span className="block text-[12.5px] text-muted">{description}</span>
            </span>
            <Download className="h-4 w-4 text-slate-300 group-hover:text-primary" />
          </a>
        ))}
        <Card className="p-4">
          <form action="/api/export" className="flex h-full flex-col justify-between gap-3">
            <input type="hidden" name="type" value="member" />
            <div className="flex items-center gap-2 text-[14px] font-semibold text-navy">
              <User className="h-4 w-4 text-primary" /> Individual member contacts
            </div>
            <div className="flex gap-2">
              <Select name="owner" required defaultValue="" aria-label="Member">
                <option value="" disabled>
                  Choose member…
                </option>
                {members.list.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.full_name}
                  </option>
                ))}
              </Select>
              <Button type="submit" variant="outline">
                <FileSpreadsheet className="h-4 w-4" />
              </Button>
            </div>
          </form>
        </Card>
      </div>

      <Card>
        <CardHeader
          title={
            <span className="flex items-center gap-2">
              <ScrollText className="h-4 w-4 text-primary" /> Audit log
            </span>
          }
          description="Important admin actions: approvals, suspensions, reassignments, deletions and exports"
        />
        {logs.length === 0 ? (
          <EmptyState title="No admin actions recorded yet" className="py-10" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="border-y border-line bg-slate-50/70 text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                  <th className="py-2.5 pl-5">When</th>
                  <th className="px-3 py-2.5">Who</th>
                  <th className="py-2.5 pr-5 pl-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {logs.map((a) => (
                  <tr key={a.id}>
                    <td className="py-2.5 pl-5 whitespace-nowrap text-slate-500">{formatDateTime(a.created_at)}</td>
                    <td className="px-3 py-2.5 font-medium whitespace-nowrap text-navy">{(a.actor_id && names[a.actor_id]) || "System"}</td>
                    <td className="py-2.5 pr-5 pl-3 text-slate-600">{describeAudit(a, names)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
