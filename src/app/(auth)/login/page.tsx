import Link from "next/link";
import type { Metadata } from "next";
import { Card } from "@/components/ui/card";
import { AuthShell } from "@/components/auth/auth-shell";
import { BackLink, LoginForm } from "@/components/auth/forms";
import { firstParam } from "@/lib/utils";

export const metadata: Metadata = { title: "Team member login" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  const next = firstParam(sp.next);
  const err = firstParam(sp.error);
  return (
    <AuthShell>
      <BackLink />
      <Card className="p-7">
      <h1 className="text-xl font-semibold text-primary">Sign in</h1>
      <p className="mt-1 mb-6 text-[13px] text-muted">Sign in to your NMT team account.</p>
      <LoginForm mode="member" next={next} notice={err === "link" ? "That link is invalid or has expired." : undefined} />
      <p className="mt-6 text-center text-[13px] text-muted">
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
      </Card>
    </AuthShell>
  );
}
