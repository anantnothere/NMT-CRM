import Link from "next/link";
import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { BackLink, LoginForm } from "@/components/auth/forms";
import { firstParam } from "@/lib/utils";

export const metadata: Metadata = { title: "Team member login" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  const next = firstParam(sp.next);
  const err = firstParam(sp.error);
  return (
    <AuthShell quip="welcome back gng, those calls won’t dial themselves 📞">
      <BackLink />
      <h1 className="text-2xl font-semibold tracking-tight text-navy">Welcome back, Champ</h1>
      <p className="mt-1.5 mb-7 text-sm text-muted">Sign in to your NMT team account.</p>
      <LoginForm mode="member" next={next} notice={err === "link" ? "That link is invalid or has expired." : undefined} />
      <p className="mt-6 text-center text-sm text-muted">
        New to the team?{" "}
        <Link href="/register" className="font-medium text-primary hover:underline">
          Register as a member
        </Link>
      </p>
      <p className="mt-2 text-center text-xs text-muted">
        <Link href="/admin-login" className="hover:text-navy hover:underline">
          Admin login
        </Link>
      </p>
    </AuthShell>
  );
}
