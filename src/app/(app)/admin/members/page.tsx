import Link from "next/link";
import type { Metadata } from "next";
import { Clock3, Users } from "lucide-react";
import { Card, CardHeader, EmptyState, PageHeader } from "@/components/ui/card";
import { MemberActions } from "@/components/admin/member-actions";
import { requireAdmin } from "@/lib/auth";
import { fetchLeaderboard } from "@/lib/admin-data";
import { formatDate } from "@/lib/dates";
import { cn, firstParam, initials } from "@/lib/utils";

export const metadata: Metadata = { title: "Team Members" };

const STATUS_STYLE = {
  approved: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  pending: "bg-amber-50 text-amber-700 ring-amber-200",
  rejected: "bg-red-50 text-red-700 ring-red-200",
  suspended: "bg-slate-100 text-slate-600 ring-slate-200",
};
const FILTERS = ["all", "pending", "approved", "suspended", "rejected"] as const;

export default async function MembersPage({ searchParams }: PageProps<"/admin/members">) {
  const { supabase, profile } = await requireAdmin();
  const f = firstParam((await searchParams).status) ?? "all";
  const filter = (FILTERS as readonly string[]).includes(f) ? f : "all";
  const all = await fetchLeaderboard(supabase);
  const pending = all.filter((m) => m.approval_status === "pending");
  const rows = (filter === "all" ? all : all.filter((m) => m.approval_status === filter)).sort(
    (a, b) => +new Date(b.created_at) - +new Date(a.created_at),
  );
  const count = (s: string) => (s === "all" ? all.length : all.filter((m) => m.approval_status === s).length);

  return (
    <>
      <PageHeader title="Team Members" description="Approve registrations, manage access and review each member's numbers." />

      {pending.length > 0 ? (
        <Card className="mb-6 border-amber-200 bg-amber-50/30">
          <CardHeader
            title={
              <span className="flex items-center gap-2">
                <Clock3 className="h-4 w-4 text-amber-600" /> {pending.length} registration{pending.length === 1 ? "" : "s"} awaiting approval
              </span>
            }
            description="New members can't access the CRM until you approve them."
          />
          <ul className="divide-y divide-amber-100 px-2 pb-2">
            {pending.map((m) => (
              <li key={m.user_id} className="flex flex-col gap-3 rounded-xl px-3 py-3 sm:flex-row sm:items-center">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-xs font-semibold text-navy ring-1 ring-amber-200">
                    {initials(m.full_name)}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate font-medium text-navy">{m.full_name}</div>
                    <div className="truncate text-[13px] text-slate-500">
                      {m.email} · registered {formatDate(m.created_at)}
                    </div>
                  </div>
                </div>
                <MemberActions id={m.user_id} name={m.full_name} status={m.approval_status} />
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <div className="mb-4 flex gap-1 overflow-x-auto">
        {FILTERS.map((s) => (
          <Link
            key={s}
            href={s === "all" ? "/admin/members" : `/admin/members?status=${s}`}
            className={cn(
              "flex shrink-0 items-center gap-2 rounded-[10px] border px-3 py-1.5 text-[13px] font-medium capitalize",
              filter === s ? "border-navy bg-navy text-white" : "border-line bg-white text-slate-600 hover:text-navy",
            )}
          >
            {s}
            <span className={cn("rounded-md px-1.5 text-[11px] tabular-nums", filter === s ? "bg-white/15" : "bg-slate-100 text-slate-500")}>{count(s)}</span>
          </Link>
        ))}
      </div>

      <Card className="overflow-hidden">
        {rows.length === 0 ? (
          <EmptyState icon={<Users className="h-5 w-5" />} title="No members here" description="Members who register will show up in this list." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13.5px]">
              <thead>
                <tr className="border-b border-line bg-slate-50/70 text-[11.5px] font-semibold tracking-wide text-slate-500 uppercase">
                  <th className="py-2.5 pr-3 pl-5">Name</th>
                  <th className="px-3 py-2.5">Email</th>
                  <th className="px-3 py-2.5">Registered</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5 text-right">Contacts</th>
                  <th className="px-3 py-2.5 text-right">Positive</th>
                  <th className="px-3 py-2.5 text-right">Sponsored</th>
                  <th className="py-2.5 pr-5 pl-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((m) => (
                  <tr key={m.user_id} className="hover:bg-blue-50/30">
                    <td className="py-3 pr-3 pl-5">
                      <Link href={`/admin/members/${m.user_id}`} className="flex items-center gap-3 hover:text-primary">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-navy text-[11px] font-semibold text-white">
                          {initials(m.full_name)}
                        </span>
                        <span className="font-medium whitespace-nowrap text-navy">
                          {m.full_name}
                          {m.role === "admin" ? <span className="ml-1.5 rounded bg-navy px-1.5 py-0.5 text-[10px] font-semibold text-white">ADMIN</span> : null}
                        </span>
                      </Link>
                    </td>
                    <td className="max-w-56 truncate px-3 py-3 text-slate-600">{m.email}</td>
                    <td className="px-3 py-3 whitespace-nowrap text-slate-500">{formatDate(m.created_at)}</td>
                    <td className="px-3 py-3">
                      <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ring-1 ring-inset", STATUS_STYLE[m.approval_status])}>
                        {m.approval_status}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right text-navy tabular-nums">{m.total_contacts}</td>
                    <td className="px-3 py-3 text-right text-emerald-700 tabular-nums">{m.positive}</td>
                    <td className="px-3 py-3 text-right font-semibold text-primary tabular-nums">{m.sponsored}</td>
                    <td className="py-3 pr-5 pl-3">
                      <MemberActions id={m.user_id} name={m.full_name} status={m.approval_status} isSelf={m.user_id === profile.id} compact />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
