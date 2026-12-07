import { CalendarDays, Mail, Phone, PhoneCall, ShieldCheck } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/card";
import { StatusDistributionChart } from "./charts";
import { ActivityFeed, PipelineChart } from "./widgets";
import { formatDate } from "@/lib/dates";
import type { Profile } from "@/lib/auth";
import type { ActivityRow, Stats } from "@/lib/types";
import { STATUS_META } from "@/lib/status";
import { cn, initials, pct } from "@/lib/utils";

export function MemberProfileView({
  member,
  stats,
  callsInitiated,
  activities,
  names,
  currentUserId,
  actions,
}: {
  member: Pick<Profile, "id" | "full_name" | "email" | "role" | "approval_status" | "created_at">;
  stats: Stats;
  callsInitiated: number;
  activities: ActivityRow[];
  names: Record<string, string>;
  currentUserId: string;
  actions?: React.ReactNode;
}) {
  const contacted = stats.total - stats.not_contacted;
  const conversion = pct(stats.sponsored, contacted);
  const metrics = [
    { label: "Total contacts", value: stats.total },
    { label: "Calls initiated", value: callsInitiated, icon: Phone, hint: "Times the dialer was opened" },
    { label: "Calls logged", value: stats.calls_logged, icon: PhoneCall, hint: "Outcomes recorded" },
    { label: "Positive leads", value: stats.positive, dot: STATUS_META.positive.dot },
    { label: "On hold", value: stats.on_hold, dot: STATUS_META.on_hold.dot },
    { label: "Rejected", value: stats.rejected, dot: STATUS_META.rejected.dot },
    { label: "Sponsorships confirmed", value: stats.sponsored, dot: STATUS_META.sponsored.dot },
    { label: "Conversion rate", value: `${conversion}%`, hint: "Sponsored ÷ contacted", strong: true },
  ];

  return (
    <div className="space-y-6">
      <Card className="p-5">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-[14px] bg-navy text-xl font-semibold text-white">
            {initials(member.full_name)}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-semibold text-navy">{member.full_name}</h2>
              {member.role === "admin" ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-navy px-2 py-0.5 text-[11px] font-semibold text-white">
                  <ShieldCheck className="h-3 w-3" /> Admin
                </span>
              ) : null}
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize",
                  member.approval_status === "approved"
                    ? "bg-success-soft text-success"
                    : member.approval_status === "pending"
                      ? "bg-brand-soft text-[#8a6100]"
                      : "bg-danger-soft text-danger",
                )}
              >
                {member.approval_status}
              </span>
            </div>
            <div className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-muted">
              <span className="inline-flex items-center gap-1.5">
                <Mail className="h-3.5 w-3.5" /> {member.email}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="h-3.5 w-3.5" /> Registered {formatDate(member.created_at)}
              </span>
            </div>
          </div>
          {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
        </div>
      </Card>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {metrics.map((m) => (
          <div key={m.label} className={cn("rounded-[14px] border bg-white p-4 ", m.strong ? "border-primary/30 bg-soft" : "border-line")}>
            <div className="flex items-center gap-1.5 text-[12.5px] font-medium text-muted">
              {m.dot ? <span className={cn("h-2.5 w-2.5 rounded-full", m.dot)} /> : null}
              {m.label}
            </div>
            <div className={cn("mt-2 text-2xl font-semibold tabular-nums", m.strong ? "text-primary" : "text-navy")}>
              {typeof m.value === "number" ? m.value.toLocaleString("en-IN") : m.value}
            </div>
            {m.hint ? <div className="mt-0.5 text-[11px] text-faint">{m.hint}</div> : null}
          </div>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <div className="space-y-6">
          <Card>
            <CardHeader title="Pipeline" />
            <div className="px-5 pb-5">
              <PipelineChart stats={stats} />
            </div>
          </Card>
          <Card>
            <CardHeader title="Status distribution" />
            <div className="px-3 pb-3">
              <StatusDistributionChart counts={stats} />
            </div>
          </Card>
        </div>
        <ActivityFeed items={activities} names={names} currentUserId={currentUserId} title="Recent activity" />
      </div>
    </div>
  );
}
