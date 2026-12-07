import Link from "next/link";
import type { Metadata } from "next";
import { Card } from "@/components/ui/card";
import { AuthShell } from "@/components/auth/auth-shell";
import { BackLink, LoginForm } from "@/components/auth/forms";

export const metadata: Metadata = { title: "Admin login" };

export default function AdminLoginPage() {
  return (
    <AuthShell>
      <BackLink />
      <Card className="p-7">
      <h1 className="text-xl font-semibold text-primary">Admin sign in</h1>
      <p className="mt-1 mb-6 text-[13px] text-muted">Manage members, contacts and team performance.</p>
      <LoginForm mode="admin" />
      <p className="mt-6 text-center text-[13px] text-muted">
        Not an admin?{" "}
        <Link href="/login" className="font-medium text-primary hover:underline">
          Team member login
        </Link>
      </p>
      </Card>
    </AuthShell>
  );
}
