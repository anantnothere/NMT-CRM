import Link from "next/link";
import type { Metadata } from "next";
import { Upload } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/card";
import { buttonClass } from "@/components/ui/button";
import { AddContactButton } from "@/components/contacts/contacts-table";
import { StatusLegend } from "@/components/contacts/status";
import { StatusDistributionChart } from "@/components/dashboard/charts";
import { ActivityFeed, FollowUpHighlights, KpiCards, PipelineChart } from "@/components/dashboard/widgets";
import { requireApproved } from "@/lib/auth";
import { greeting } from "@/lib/dates";
import { fetchActivities, fetchMemberNames, fetchStats } from "@/lib/queries";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const { supabase, profile } = await requireApproved();
  const isAdmin = profile.role === "admin";
  const [stats, myStats, activities, names] = await Promise.all([
    fetchStats(supabase, isAdmin ? "all" : "mine"),
    isAdmin ? fetchStats(supabase, "mine") : Promise.resolve(null),
    fetchActivities(supabase, { limit: 12 }),
    fetchMemberNames(supabase),
  ]);
  const followStats = myStats ?? stats;
  const firstName = profile.full_name.split(" ")[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight text-navy sm:text-2xl">
            {greeting()}, {firstName} 👋
          </h1>
          <p className="mt-1 text-sm text-muted">
            Welcome to NMT. Let&apos;s get those sponsorships!
            {isAdmin ? <span className="ml-1 text-slate-400">Showing consolidated team statistics.</span> : null}
          </p>
        </div>
        <div className="hidden gap-2 lg:flex">
          <Link href="/contacts/import" className={buttonClass("outline")}>
            <Upload className="h-4 w-4" /> Import
          </Link>
          <AddContactButton />
        </div>
      </div>

      <KpiCards stats={stats} href={isAdmin ? "/admin/database" : "/contacts"} />
      <FollowUpHighlights stats={followStats} />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          <Card>
            <CardHeader title="Sponsorship pipeline" description={isAdmin ? "Across the whole team" : "From first call to confirmed sponsor"} />
            <div className="px-5 pb-5">
              <PipelineChart stats={stats} />
            </div>
          </Card>
          <Card>
            <CardHeader title="Status distribution" description="How every contact is colour-coded right now" />
            <div className="px-3 pb-2">
              <StatusDistributionChart counts={stats} />
            </div>
            <div className="border-t border-line px-5 py-3">
              <StatusLegend />
            </div>
          </Card>
        </div>
        <ActivityFeed
          items={activities}
          names={names.map}
          currentUserId={profile.id}
          description={isAdmin ? "Latest actions across the team" : "Latest actions on your contacts"}
        />
      </div>
    </div>
  );
}
