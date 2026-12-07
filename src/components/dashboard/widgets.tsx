import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  CalendarCheck2,
  CalendarClock,
  CalendarDays,
  CircleDashed,
  MessageSquareText,
  Pencil,
  Phone,
  PhoneCall,
  Plus,
  RefreshCcw,
  Share2,
  ThumbsDown,
  Trophy,
  Upload,
  UserCheck,
  UsersRound,
  PauseCircle,
  Sparkles,
} from "lucide-react";
import { Card, CardHeader, EmptyState } from "@/components/ui/card";
import { StatusBadge } from "@/components/contacts/status";
import { relativeTime } from "@/lib/dates";
import { STATUS_META } from "@/lib/status";
import type { ActivityRow, Stats } from "@/lib/types";
import { cn, pct } from "@/lib/utils";

export function KpiCards({ stats, href = "/contacts" }: { stats: Stats; href?: string }) {
  const t = stats.total;
  const contacted = t - stats.not_contacted;
  const items = [
    { label: "Total Contacts", value: t, icon: UsersRound, tone: "bg-soft text-primary", sub: `${pct(contacted, t)}% contacted`, status: null },
    { label: "Yet to Contact", value: stats.not_contacted, icon: CircleDashed, tone: "bg-slate-100 text-slate-600", sub: `${pct(stats.not_contacted, t)}% of total`, status: "not_contacted" },
    { label: "Positive Leads", value: stats.positive, icon: Sparkles, tone: "bg-emerald-50 text-emerald-600", sub: `${pct(stats.positive, contacted)}% of contacted`, status: "positive" },
    { label: "On Hold", value: stats.on_hold, icon: PauseCircle, tone: "bg-amber-50 text-amber-600", sub: `${pct(stats.on_hold, contacted)}% of contacted`, status: "on_hold" },
    { label: "Rejected", value: stats.rejected, icon: ThumbsDown, tone: "bg-red-50 text-red-600", sub: `${pct(stats.rejected, contacted)}% of contacted`, status: "rejected" },
    {
      label: "Sponsorships Confirmed",
      value: stats.sponsored,
      icon: Trophy,
      tone: "bg-blue-600 text-white",
      sub: `${pct(stats.sponsored, contacted)}% conversion`,
      status: "sponsored",
    },
  ];
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-6">
      {items.map(({ label, value, icon: Icon, tone, sub, status }) => (
        <Link
          key={label}
          href={status ? `${href}?status=${status}` : href}
          className="group rounded-2xl border border-line bg-white p-4 shadow-card transition-all hover:-translate-y-px hover:border-blue-200"
        >
          <div className="flex items-start justify-between">
            <span className={cn("flex h-9 w-9 items-center justify-center rounded-[10px]", tone)}>
              <Icon className="h-[18px] w-[18px]" />
            </span>
            <ArrowRight className="h-3.5 w-3.5 text-slate-300 opacity-0 transition-opacity group-hover:opacity-100" />
          </div>
          <div className="mt-4 text-[26px] leading-none font-semibold tracking-tight text-navy tabular-nums">{value.toLocaleString("en-IN")}</div>
          <div className="mt-1.5 text-[13px] font-medium text-slate-600">{label}</div>
          <div className="mt-0.5 text-[11.5px] text-slate-400">{sub}</div>
        </Link>
      ))}
    </div>
  );
}

export function FollowUpHighlights({ stats }: { stats: Stats }) {
  const items = [
    { key: "today", label: "Due today", value: stats.follow_ups_today, icon: CalendarClock, tone: "text-primary bg-soft", ring: "border-blue-200" },
    { key: "overdue", label: "Overdue", value: stats.follow_ups_overdue, icon: AlertCircle, tone: "text-red-600 bg-red-50", ring: "border-red-200" },
    { key: "upcoming", label: "Upcoming", value: stats.follow_ups_upcoming, icon: CalendarDays, tone: "text-slate-600 bg-slate-100", ring: "border-line" },
  ];
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {items.map(({ key, label, value, icon: Icon, tone, ring }) => (
        <Link
          key={key}
          href={`/follow-ups?view=${key}`}
          className={cn(
            "flex items-center gap-3 rounded-2xl border bg-white px-4 py-3 shadow-card transition-colors hover:bg-slate-50/60",
            value > 0 && key !== "upcoming" ? ring : "border-line",
          )}
        >
          <span className={cn("flex h-9 w-9 items-center justify-center rounded-[10px]", tone)}>
            <Icon className="h-[18px] w-[18px]" />
          </span>
          <div className="flex-1">
            <div className="text-[13px] font-medium text-slate-600">Follow-ups {label.toLowerCase()}</div>
          </div>
          <span className={cn("text-xl font-semibold tabular-nums", value > 0 && key === "overdue" ? "text-red-600" : "text-navy")}>{value}</span>
        </Link>
      ))}
    </div>
  );
}

export function PipelineChart({ stats }: { stats: Stats }) {
  const t = stats.total;
  const contacted = t - stats.not_contacted;
  const interested = stats.positive + stats.sponsored;
  const stages = [
    { label: "Total contacts", value: t, color: "#14213D" },
    { label: "Contacted", value: contacted, color: "#1E40AF" },
    { label: "Interested (positive + sponsored)", value: interested, color: "#10B981" },
    { label: "Sponsored", value: stats.sponsored, color: "#2563EB" },
  ];
  return (
    <div className="space-y-4" role="list" aria-label="Sponsorship pipeline">
      {stages.map((s, i) => {
        const w = t ? Math.max((s.value / t) * 100, s.value ? 2 : 0) : 0;
        const conv = i > 0 && stages[i - 1]!.value ? Math.round((s.value / stages[i - 1]!.value) * 100) : null;
        return (
          <div key={s.label} role="listitem">
            <div className="mb-1.5 flex items-baseline justify-between gap-3 text-[13px]">
              <span className="font-medium text-slate-700">{s.label}</span>
              <span className="text-slate-500 tabular-nums">
                <span className="font-semibold text-navy">{s.value.toLocaleString("en-IN")}</span>
                {conv !== null ? <span className="ml-2 text-xs text-slate-400">{conv}% of previous</span> : null}
              </span>
            </div>
            <div className="h-3 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${w}%`, background: s.color }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  created: Plus,
  imported: Upload,
  call_initiated: Phone,
  call_logged: PhoneCall,
  status_changed: RefreshCcw,
  note_added: MessageSquareText,
  follow_up_scheduled: CalendarClock,
  follow_up_completed: CalendarCheck2,
  assigned: UserCheck,
  shared: Share2,
  updated: Pencil,
};

function describe(a: ActivityRow) {
  const company = <span className="font-medium text-navy">{a.contact?.company_name ?? "a contact"}</span>;
  switch (a.activity_type) {
    case "created":
      return <>added {company}</>;
    case "imported":
      return <>{(a.description ?? "imported contacts").replace(/^Imported/, "imported")}</>;
    case "call_initiated":
      return <>called {company}</>;
    case "call_logged":
      return <>logged a call with {company}</>;
    case "status_changed":
      return (
        <>
          moved {company} to {a.new_status ? <StatusBadge status={a.new_status} className="ml-0.5 px-2 py-0 align-middle text-[11px]" /> : "a new status"}
        </>
      );
    case "note_added":
      return <>added a note on {company}</>;
    case "follow_up_scheduled":
      return <>scheduled a follow-up with {company}</>;
    case "follow_up_completed":
      return <>completed a follow-up with {company}</>;
    case "assigned":
      return <>{(a.description ?? "reassigned a contact").replace(/^Assigned/, "assigned")}</>;
    case "shared":
      return <>shared {company}</>;
    case "updated":
      return <>edited {company}</>;
    default:
      return <>{a.description}</>;
  }
}

export function ActivityFeed({
  items,
  names,
  currentUserId,
  title = "Recent activity",
  description,
}: {
  items: ActivityRow[];
  names: Record<string, string>;
  currentUserId: string;
  title?: string;
  description?: string;
}) {
  return (
    <Card>
      <CardHeader title={title} description={description} />
      {items.length === 0 ? (
        <EmptyState icon={<RefreshCcw className="h-5 w-5" />} title="No activity yet" description="Calls, status updates and follow-ups will show up here." className="py-10" />
      ) : (
        <ul className="px-2 pb-3">
          {items.map((a) => {
            const Icon = ICONS[a.activity_type] ?? RefreshCcw;
            const who = a.user_id === currentUserId ? "You" : (a.user_id && names[a.user_id]) || "A team member";
            const tone =
              a.activity_type === "status_changed" && a.new_status
                ? a.new_status === "not_contacted"
                  ? "bg-slate-100 text-slate-500"
                  : `${STATUS_META[a.new_status].badge.split(" ").slice(0, 2).join(" ")}`
                : "bg-soft text-primary";
            return (
              <li key={a.id} className="flex items-start gap-3 rounded-xl px-3 py-2.5 hover:bg-slate-50">
                <span className={cn("mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg", tone)}>
                  <Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1 text-[13px] leading-relaxed text-slate-600">
                  <span className="font-medium text-navy">{who}</span> {describe(a)}
                  <div className="text-[11.5px] text-slate-400">{relativeTime(a.created_at)}</div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
