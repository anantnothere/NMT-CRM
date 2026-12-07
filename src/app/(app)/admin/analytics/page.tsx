import Link from "next/link";
import type { Metadata } from "next";
import { Clock3, Medal, ShieldCheck, Sparkles, ThumbsDown, Trophy, UserCheck, Users, UsersRound } from "lucide-react";
import { Card, CardHeader, EmptyState, PageHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MemberBarChart, StatusDistributionChart } from "@/components/dashboard/charts";
import { ActivityFeed, PipelineChart } from "@/components/dashboard/widgets";
import { requireAdmin } from "@/lib/auth";
import { fetchLeaderboard } from "@/lib/admin-data";
import { localDateToUtc } from "@/lib/dates";
import { fetchActivities, fetchMemberNames, fetchStats } from "@/lib/queries";
import { cn, firstParam } from "@/lib/utils";

export const metadata: Metadata = { title: "Analytics" };

export default async function AnalyticsPage({ searchParams }: PageProps<"/admin/analytics">) {
  const { supabase, profile } = await requireAdmin();
  const sp = await searchParams;
  const fromStr = firstParam(sp.from) ?? "";
  const toStr = firstParam(sp.to) ?? "";
  const from = fromStr ? localDateToUtc(fromStr) : null;
  const toStart = toStr ? localDateToUtc(toStr) : null;
  const to = toStart ? new Date(toStart.getTime() + 86400000) : null;

  const [stats, leaderAll, leaderRange, activities, names] = await Promise.all([
    fetchStats(supabase, "all"),
    fetchLeaderboard(supabase),
    from || to ? fetchLeaderboard(supabase, from, to) : Promise.resolve(null),
    fetchActivities(supabase, { limit: 15 }),
    fetchMemberNames(supabase),
  ]);
  const leaders = (leaderRange ?? leaderAll).filter((m) => m.approval_status === "approved" || m.total_contacts > 0);

  const overview = [
    { label: "Registered members", value: leaderAll.length, icon: Users, tone: "bg-soft text-primary" },
    { label: "Pending registrations", value: leaderAll.filter((m) => m.approval_status === "pending").length, icon: Clock3, tone: "bg-amber-50 text-amber-600", href: "/admin/members?status=pending" },
    { label: "Active members", value: leaderAll.filter((m) => m.approval_status === "approved").length, icon: UserCheck, tone: "bg-emerald-50 text-emerald-600" },
    { label: "Total contacts", value: stats.total, icon: UsersRound, tone: "bg-slate-100 text-navy", href: "/admin/database" },
    { label: "Rejected leads", value: stats.rejected, icon: ThumbsDown, tone: "bg-red-50 text-red-600", href: "/admin/database?status=rejected" },
    { label: "Positive leads", value: stats.positive, icon: Sparkles, tone: "bg-emerald-50 text-emerald-600", href: "/admin/database?status=positive" },
    { label: "Sponsored companies", value: stats.sponsored, icon: Trophy, tone: "bg-blue-600 text-white", href: "/admin/database?status=sponsored" },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={
          <span className="flex items-center gap-2">
            Admin Control Centre <ShieldCheck className="h-5 w-5 text-primary" />
          </span>
        }
        description="Team-wide sponsorship performance at a glance."
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-7">
        {overview.map(({ label, value, icon: Icon, tone, href }) => {
          const body = (
            <>
              <span className={cn("flex h-8 w-8 items-center justify-center rounded-lg", tone)}>
                <Icon className="h-4 w-4" />
              </span>
              <div className="mt-3 text-2xl font-semibold text-navy tabular-nums">{value.toLocaleString("en-IN")}</div>
              <div className="mt-0.5 text-[12.5px] font-medium text-slate-500">{label}</div>
            </>
          );
          return href ? (
            <Link key={label} href={href} className="rounded-2xl border border-line bg-white p-4 shadow-card transition-colors hover:border-blue-200">
              {body}
            </Link>
          ) : (
            <div key={label} className="rounded-2xl border border-line bg-white p-4 shadow-card">
              {body}
            </div>
          );
        })}
      </div>

      <Card>
        <CardHeader
          title={
            <span className="flex items-center gap-2">
              <Medal className="h-4 w-4 text-primary" /> Team leaderboard
            </span>
          }
          description={from || to ? "Contacts added and calls logged in the selected date range" : "All time · ranked by sponsorships, then positive leads"}
          action={
            <form className="flex flex-wrap items-end gap-2" action="/admin/analytics">
              <label className="text-[11px] font-medium text-slate-500">
                From
                <Input type="date" name="from" defaultValue={fromStr} className="mt-0.5 h-8 w-36 text-[13px]" />
              </label>
              <label className="text-[11px] font-medium text-slate-500">
                To
                <Input type="date" name="to" defaultValue={toStr} className="mt-0.5 h-8 w-36 text-[13px]" />
              </label>
              <Button size="sm" type="submit">
                Apply
              </Button>
              {from || to ? (
                <Link href="/admin/analytics" className="h-8 px-2 text-[13px] leading-8 text-muted hover:text-navy">
                  Reset
                </Link>
              ) : null}
            </form>
          }
          className="flex-col sm:flex-row"
        />
        {leaders.length === 0 ? (
          <EmptyState title="No data yet" description="Once members add contacts, rankings appear here." className="py-10" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13.5px]">
              <thead>
                <tr className="border-y border-line bg-slate-50/70 text-[11.5px] font-semibold tracking-wide text-slate-500 uppercase">
                  <th className="w-12 py-2.5 pl-5">#</th>
                  <th className="px-3 py-2.5">Member</th>
                  <th className="px-3 py-2.5 text-right">Total contacts</th>
                  <th className="px-3 py-2.5 text-right">Contacted</th>
                  <th className="px-3 py-2.5 text-right">Calls logged</th>
                  <th className="px-3 py-2.5 text-right">Positive leads</th>
                  <th className="px-3 py-2.5 text-right">Sponsorships</th>
                  <th className="py-2.5 pr-5 pl-3 text-right">Conversion</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {leaders.map((m, i) => (
                  <tr key={m.user_id} className="hover:bg-blue-50/30">
                    <td className="py-3 pl-5">
                      <span
                        className={cn(
                          "flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold",
                          i === 0 ? "bg-amber-100 text-amber-700" : i === 1 ? "bg-slate-200 text-slate-700" : i === 2 ? "bg-orange-100 text-orange-700" : "text-slate-400",
                        )}
                      >
                        {i + 1}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <Link href={`/admin/members/${m.user_id}`} className="font-medium text-navy hover:text-primary">
                        {m.full_name}
                      </Link>
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums">{m.total_contacts}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{m.contacted}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{m.calls_logged}</td>
                    <td className="px-3 py-3 text-right text-emerald-700 tabular-nums">{m.positive}</td>
                    <td className="px-3 py-3 text-right font-semibold text-primary tabular-nums">{m.sponsored}</td>
                    <td className="py-3 pr-5 pl-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <div className="hidden h-1.5 w-16 overflow-hidden rounded-full bg-slate-100 sm:block">
                          <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, m.conversion)}%` }} />
                        </div>
                        <span className="w-12 font-medium text-navy tabular-nums">{m.conversion}%</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="Sponsorships & positive leads by member" description="Top 8 members" />
          <div className="px-3 pb-2">
            <MemberBarChart data={leaders.map((m) => ({ name: m.full_name.split(" ")[0]!, positive: m.positive, sponsored: m.sponsored }))} />
          </div>
          <div className="flex gap-4 border-t border-line px-5 py-3 text-xs text-slate-600">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-blue-600" /> Sponsored
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" /> Positive leads
            </span>
          </div>
        </Card>
        <Card>
          <CardHeader title="Team pipeline" />
          <div className="px-5 pb-4">
            <PipelineChart stats={stats} />
          </div>
          <div className="border-t border-line px-3 pt-3">
            <StatusDistributionChart counts={stats} />
          </div>
        </Card>
      </div>

      <ActivityFeed items={activities} names={names.map} currentUserId={profile.id} title="Global activity feed" description="Everything happening across the team" />
    </div>
  );
}
