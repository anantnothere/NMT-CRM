import { redirect } from "next/navigation";
import type { Metadata } from "next";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { AuthShell } from "@/components/auth/auth-shell";
import { Button, buttonClass } from "@/components/ui/button";
import { getSession } from "@/lib/auth";
import { signOutAction } from "@/app/actions/auth";

export const metadata: Metadata = { title: "Awaiting approval" };

const copy = {
  pending: {
    title: "Your registration is pending approval",
    body: "An admin will review your registration shortly. You'll be able to access the CRM as soon as you're approved.",
  },
  rejected: {
    title: "Your registration was not approved",
    body: "An admin has declined this registration. If you think this is a mistake, please reach out to the NMT team lead.",
  },
  suspended: {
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

  return (
    <AuthShell>
      <Card className="p-7">
      <h1 className="text-xl font-semibold text-primary">{c.title}</h1>
      <p className="mt-2 text-[13px] leading-relaxed text-muted">{c.body}</p>

      <div className="mt-6 rounded-lg border border-line bg-canvas px-4 py-3 text-[13px]">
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
          Check again
        </Link>
        <form action={signOutAction} className="flex-1">
          <Button variant="outline" className="w-full" type="submit">
            Sign out
          </Button>
        </form>
      </div>
      </Card>
    </AuthShell>
  );
}
