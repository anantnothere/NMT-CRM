import Link from "next/link";
import type { Metadata } from "next";
import { ShieldCheck } from "lucide-react";
import { AuthShell } from "@/components/auth/auth-shell";
import { BackLink, LoginForm } from "@/components/auth/forms";

export const metadata: Metadata = { title: "Admin login" };

export default function AdminLoginPage() {
  return (
    <AuthShell quip="boss mode activated 🫡">
      <BackLink />
      <div className="mb-4 inline-flex items-center gap-1.5 rounded-full bg-navy px-2.5 py-1 text-[11px] font-semibold tracking-wide text-white">
        <ShieldCheck className="h-3.5 w-3.5" /> ADMIN
      </div>
      <h1 className="text-2xl font-semibold tracking-tight text-navy">Admin sign in</h1>
      <p className="mt-1.5 mb-7 text-sm text-muted">Manage members, contacts and team performance.</p>
      <LoginForm mode="admin" />
      <p className="mt-6 text-center text-sm text-muted">
        Not an admin?{" "}
        <Link href="/login" className="font-medium text-primary hover:underline">
          Team member login
        </Link>
      </p>
    </AuthShell>
  );
}
