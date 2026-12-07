import { AppShell } from "@/components/shell/app-shell";
import { requireApproved } from "@/lib/auth";
import { fetchStats } from "@/lib/queries";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { supabase, profile } = await requireApproved();
  const isAdmin = profile.role === "admin";

  const [stats, pending] = await Promise.all([
    fetchStats(supabase, "mine"),
    isAdmin
      ? supabase.from("profiles").select("id", { count: "exact", head: true }).eq("approval_status", "pending")
      : Promise.resolve({ count: 0 }),
  ]);

  return (
    <AppShell
      user={{ name: profile.full_name, email: profile.email, role: profile.role }}
      dueCount={stats.follow_ups_today + stats.follow_ups_overdue}
      pendingMembers={pending.count ?? 0}
    >
      {children}
    </AppShell>
  );
}
