import { redirect } from "next/navigation";
import type { Metadata } from "next";
import Link from "next/link";
import { Ban, Clock3, RefreshCw, XCircle } from "lucide-react";
import { AuthShell } from "@/components/auth/auth-shell";
import { Button, buttonClass } from "@/components/ui/button";
import { getSession } from "@/lib/auth";
import { signOutAction } from "@/app/actions/auth";

export const metadata: Metadata = { title: "Awaiting approval" };

const copy = {
  pending: {
    icon: Clock3,
    tone: "bg-amber-50 text-amber-600",
    title: "Your registration is pending approval",
    body: "Thanks for joining NMT! An admin will review your registration shortly. You'll be able to access the CRM as soon as you're approved.",
  },
  rejected: {
    icon: XCircle,
    tone: "bg-red-50 text-red-600",
    title: "Your registration was not approved",
    body: "An admin has declined this registration. If you think this is a mistake, please reach out to the NMT team lead.",
  },
  suspended: {
    icon: Ban,
    tone: "bg-slate-100 text-slate-600",
    title: "Your account is suspended",
    body: "Access to the CRM has been paused by an admin. Please contact the NMT team lead to reactivate your account.",
  },
};

export default async function PendingPage() {
  const { user, profile } = await getSession();
  if (!user) redirect("/login");
  if (profile?.approval_status === "approved") redirect("/dashboard");
  const state = (profile?.approval_status ?? "pending") as keyof typeof copy;
  const c = copy[state] ?? copy.pending;
  const Icon = c.icon;

  return (
    <AuthShell quip={state === "pending" ? "sit tight gng, admin’s on it ⏳" : "uh oh… talk to the boss 😬"}>
      <div className={`mb-6 flex h-14 w-14 items-center justify-center rounded-2xl ${c.tone}`}>
        <Icon className="h-7 w-7" />
      </div>
      <h1 className="text-2xl font-semibold tracking-tight text-navy">{c.title}</h1>
      <p className="mt-3 text-[15px] leading-relaxed text-slate-600">{c.body}</p>

      <div className="mt-6 rounded-2xl border border-line bg-slate-50/70 p-4 text-sm">
        <div className="flex justify-between gap-4 py-1">
          <span className="text-muted">Name</span>
          <span className="font-medium text-navy">{profile?.full_name ?? "—"}</span>
        </div>
        <div className="flex justify-between gap-4 py-1">
          <span className="text-muted">Email</span>
          <span className="truncate font-medium text-navy">{profile?.email ?? user.email}</span>
        </div>
        <div className="flex justify-between gap-4 py-1">
          <span className="text-muted">Status</span>
          <span className="font-medium text-navy capitalize">{state}</span>
        </div>
      </div>

      <div className="mt-6 flex gap-2">
        <Link href="/pending" className={buttonClass("primary", "md", "flex-1")} prefetch={false}>
          <RefreshCw className="h-4 w-4" /> Check again
        </Link>
        <form action={signOutAction} className="flex-1">
          <Button variant="outline" className="w-full" type="submit">
            Sign out
          </Button>
        </form>
      </div>
    </AuthShell>
  );
}
