import Link from "next/link";
import {
  ArrowRight,
  CalendarCheck2,
  CalendarClock,
  MessageSquareText,
  Pencil,
  Phone,
  PhoneCall,
  Plus,
  RefreshCcw,
  Share2,
  Upload,
  UserCheck,
} from "lucide-react";
import { Card, CardHeader, EmptyState } from "@/components/ui/card";
import { StatusBadge } from "@/components/contacts/status";
import { relativeTime } from "@/lib/dates";
import type { ActivityRow, Stats } from "@/lib/types";
import { cn, pct } from "@/lib/utils";

/** Six figures on one surface separated by hairlines. Numbers carry the page; no decorative icons. */
export function KpiCards({ stats, href = "/contacts" }: { stats: Stats; href?: string }) {
  const t = stats.total;
  const contacted = t - stats.not_contacted;
  const items = [
    { label: "Total contacts", value: t, sub: `${pct(contacted, t)}% contacted`, status: null },
    { label: "Yet to contact", value: stats.not_contacted, sub: `${pct(stats.not_contacted, t)}% of total`, status: "not_contacted" },
    { label: "Positive leads", value: stats.positive, sub: `${pct(stats.positive, contacted)}% of contacted`, status: "positive" },
    { label: "On hold", value: stats.on_hold, sub: `${pct(stats.on_hold, contacted)}% of contacted`, status: "on_hold" },
    { label: "Rejected", value: stats.rejected, sub: `${pct(stats.rejected, contacted)}% of contacted`, status: "rejected" },
    { label: "Sponsorships confirmed", value: stats.sponsored, sub: `${pct(stats.sponsored, contacted)}% conversion`, status: "sponsored" },
  ];
  return (
    <div className="grid grid-cols-2 gap-px overflow-hidden rounded-[14px] border border-line bg-line md:grid-cols-3 xl:grid-cols-6">
      {items.map(({ label, value, sub, status }) => (
        <Link key={label} href={status ? `${href}?status=${status}` : href} className="bg-white px-5 py-4 transition-colors hover:bg-canvas">
          <div className="truncate text-[12px] text-muted">{label}</div>
          <div className="mt-1.5 text-[22px] leading-tight font-semibold tracking-tight text-navy tabular">
            {value}
          </div>
          <div className="mt-1 truncate text-[11px] text-faint">{sub}</div>
        </Link>
      ))}
    </div>
  );
}

export function FollowUpHighlights({ stats }: { stats: Stats }) {
  const items = [
    { key: "today", label: "Follow-ups due today", value: stats.follow_ups_today },
    { key: "overdue", label: "Overdue follow-ups", value: stats.follow_ups_overdue },
    { key: "upcoming", label: "Upcoming follow-ups", value: stats.follow_ups_upcoming },
  ];
  return (
    <div className="grid gap-px overflow-hidden rounded-[14px] border border-line bg-line sm:grid-cols-3">
      {items.map(({ key, label, value }) => (
        <Link
          key={key}
          href={`/follow-ups?view=${key}`}
          className="group flex items-center justify-between gap-3 bg-white px-5 py-3.5 transition-colors hover:bg-canvas"
        >
          <span className="text-[13px] text-muted">{label}</span>
          <span className="flex items-center gap-2">
            <span className={cn("text-[17px] font-semibold tabular", key === "overdue" && value > 0 ? "text-danger" : "text-navy")}>{value}</span>
            <ArrowRight className="h-3.5 w-3.5 text-faint transition-transform group-hover:translate-x-0.5" />
          </span>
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
    { label: "Total contacts", value: t, color: "#1C4980" },
    { label: "Contacted", value: contacted, color: "#1C4980" },
    { label: "Interested (positive + sponsored)", value: interested, color: "#1C4980" },
    { label: "Sponsored", value: stats.sponsored, color: "#FFB900" },
  ];
  return (
    <div className="space-y-4" role="list" aria-label="Sponsorship pipeline">
      {stages.map((s, i) => {
        const w = t ? Math.max((s.value / t) * 100, s.value ? 2 : 0) : 0;
        const conv = i > 0 && stages[i - 1]!.value ? Math.round((s.value / stages[i - 1]!.value) * 100) : null;
        return (
          <div key={s.label} role="listitem">
            <div className="mb-1.5 flex items-baseline justify-between gap-3 text-[13px]">
              <span className="text-muted">{s.label}</span>
              <span className="text-faint tabular">
                <span className="font-semibold text-navy">{s.value.toLocaleString("en-IN")}</span>
                {conv !== null ? <span className="ml-2 text-[11px] text-faint">{conv}% of previous</span> : null}
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-canvas ring-1 ring-line ring-inset">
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
        <ul className="px-2 pb-2">
          {items.map((a) => {
            const Icon = ICONS[a.activity_type] ?? RefreshCcw;
            const who = a.user_id === currentUserId ? "You" : (a.user_id && names[a.user_id]) || "A team member";
            return (
              <li key={a.id} className="flex items-start gap-3 border-b border-line/70 px-3 py-3 last:border-0">
                <Icon className="mt-0.5 h-4 w-4 shrink-0 text-faint" />
                <div className="min-w-0 flex-1 text-[13px] leading-relaxed text-muted">
                  <span className="font-medium text-navy">{who}</span> {describe(a)}
                  <div className="text-[11px] text-faint">{relativeTime(a.created_at)}</div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
