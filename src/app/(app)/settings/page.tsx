import type { Metadata } from "next";
import { LogOut, ShieldCheck } from "lucide-react";
import { Card, CardHeader, PageHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusLegend } from "@/components/contacts/status";
import { NameForm, PasswordForm } from "@/components/settings/settings-forms";
import { TAGLINE } from "@/components/brand/logo";
import { requireApproved } from "@/lib/auth";
import { formatDate } from "@/lib/dates";
import { signOutAction } from "@/app/actions/auth";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const { profile } = await requireApproved();
  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title="Settings" description="Manage your profile and security." />

      <Card>
        <CardHeader title="Profile" />
        <div className="space-y-5 px-5 pb-5">
          <NameForm name={profile.full_name} />
          <dl className="grid gap-4 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs text-muted">Email</dt>
              <dd className="mt-0.5 truncate font-medium text-navy">{profile.email}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Role</dt>
              <dd className="mt-0.5 flex items-center gap-1 font-medium text-navy capitalize">
                {profile.role === "admin" ? <ShieldCheck className="h-3.5 w-3.5 text-primary" /> : null}
                {profile.role === "admin" ? "Admin" : "Team member"}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Member since</dt>
              <dd className="mt-0.5 font-medium text-navy">{formatDate(profile.created_at)}</dd>
            </div>
          </dl>
          <p className="text-xs text-muted">Your email and role can only be changed by an admin.</p>
        </div>
      </Card>

      <Card>
        <CardHeader title="Password" description="Use a strong password you don't use anywhere else." />
        <div className="px-5 pb-5">
          <PasswordForm />
        </div>
      </Card>

      <Card>
        <CardHeader title="Status colour guide" description="What each colour means across NMT" />
        <div className="px-5 pb-5">
          <StatusLegend />
        </div>
      </Card>

      <Card className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="text-[13px] font-semibold tracking-wide text-navy">NMT · NITT FEST MARKETING TEAM</div>
          <div className="text-xs text-muted">{TAGLINE}</div>
        </div>
        <form action={signOutAction}>
          <Button variant="outline" type="submit">
            <LogOut className="h-4 w-4" /> Sign out
          </Button>
        </form>
      </Card>
    </div>
  );
}
