import Link from "next/link";
import type { Metadata } from "next";
import { Card } from "@/components/ui/card";
import { AuthShell } from "@/components/auth/auth-shell";
import { BackLink, RegisterForm } from "@/components/auth/forms";

export const metadata: Metadata = { title: "Register" };

export default function RegisterPage() {
  return (
    <AuthShell>
      <BackLink />
      <Card className="p-7">
      <h1 className="text-xl font-semibold text-primary">Join the NMT team</h1>
      <p className="mt-1 mb-6 text-[13px] text-muted">Create your account. An admin approves new members.</p>
      <RegisterForm />
      <p className="mt-6 text-center text-[13px] text-muted">
        Already registered?{" "}
        <Link href="/login" className="font-medium text-primary hover:underline">
          Log in
        </Link>
      </p>
      </Card>
    </AuthShell>
  );
}
