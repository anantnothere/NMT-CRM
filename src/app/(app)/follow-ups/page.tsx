import Link from "next/link";
import type { Metadata } from "next";
import { Card, EmptyState, PageHeader } from "@/components/ui/card";
import { buttonClass } from "@/components/ui/button";
import { FollowUpList, type FollowUpItem } from "@/components/follow-ups/follow-up-list";
import { requireApproved } from "@/lib/auth";
import { todayBounds } from "@/lib/dates";
import { fetchStats } from "@/lib/queries";
import { cn, firstParam } from "@/lib/utils";

export const metadata: Metadata = { title: "Follow-ups" };

const VIEWS = ["today", "overdue", "upcoming", "completed"] as const;

export default async function FollowUpsPage({ searchParams }: PageProps<"/follow-ups">) {
  const { supabase, profile } = await requireApproved();
  const sp = await searchParams;
  const v = firstParam(sp.view);
  const stats = await fetchStats(supabase, "mine");
  const defaultView = stats.follow_ups_overdue > 0 && stats.follow_ups_today === 0 ? "overdue" : "today";
  const view = (VIEWS as readonly string[]).includes(v ?? "") ? (v as (typeof VIEWS)[number]) : defaultView;
  const isAdmin = profile.role === "admin";
  const { start, end } = todayBounds();

  let q = supabase
    .from("follow_ups")
    .select(
      "id, scheduled_at, note, completed_at, user_id, contact:contacts!inner(id, company_name, person_name, phone_number, sponsorship_status, owner_id)",
    );
  // Admins: follow-ups on their own contacts (team-wide follow-ups live in Reports).
  if (isAdmin) q = q.eq("contact.owner_id", profile.id);
  if (view === "completed") q = q.not("completed_at", "is", null).order("completed_at", { ascending: false }).limit(100);
  else {
    q = q.is("completed_at", null);
    if (view === "today") q = q.gte("scheduled_at", start.toISOString()).lt("scheduled_at", end.toISOString());
    if (view === "overdue") q = q.lt("scheduled_at", start.toISOString());
    if (view === "upcoming") q = q.gte("scheduled_at", end.toISOString());
    q = q.order("scheduled_at", { ascending: true }).limit(300);
  }
  const { data, error } = await q;
  if (error) console.error("[follow-ups]", error.message);
  const items = (data ?? []) as unknown as FollowUpItem[];

  const tabs = [
    { key: "today", label: "Due today", count: stats.follow_ups_today },
    { key: "overdue", label: "Overdue", count: stats.follow_ups_overdue },
    { key: "upcoming", label: "Upcoming", count: stats.follow_ups_upcoming },
    { key: "completed", label: "Completed", count: null },
  ];
  const empty = {
    today: ["Nothing due today", "Enjoy the calm — or get ahead on tomorrow's calls."],
    overdue: ["No overdue follow-ups", "You're fully caught up. Nice work, Champ!"],
    upcoming: ["No upcoming follow-ups", "Schedule a follow-up from any contact's actions menu."],
    completed: ["No completed follow-ups yet", "Completed follow-ups will appear here."],
  }[view];

  return (
    <>
      <PageHeader
        title="Follow-ups"
        description="Never let a warm lead go cold."
        actions={
          <Link href="/contacts" className={buttonClass("outline")}>
            Schedule from contacts
          </Link>
        }
      />
      <div className="mb-4 flex gap-1 overflow-x-auto" role="tablist">
        {tabs.map((t) => (
          <Link
            key={t.key}
            href={`/follow-ups?view=${t.key}`}
            role="tab"
            aria-selected={view === t.key}
            className={cn(
              "flex shrink-0 items-center gap-2 rounded-[10px] border px-3.5 py-1.5 text-[13px] font-medium transition-colors",
              view === t.key ? "border-navy bg-navy text-white" : "border-line bg-white text-slate-600 hover:text-navy",
            )}
          >
            {t.label}
            {t.count !== null ? (
              <span
                className={cn(
                  "rounded-md px-1.5 text-[11px] tabular-nums",
                  view === t.key ? "bg-white/15" : t.key === "overdue" && t.count > 0 ? "bg-red-100 text-red-700" : "bg-slate-100 text-slate-500",
                )}
              >
                {t.count}
              </span>
            ) : null}
          </Link>
        ))}
      </div>
      <Card>
        {items.length === 0 ? (
          <EmptyState mascot title={empty[0]!} description={empty[1]} />
        ) : (
          <FollowUpList items={items} view={view} currentUserId={profile.id} isAdmin={isAdmin} />
        )}
      </Card>
    </>
  );
}
