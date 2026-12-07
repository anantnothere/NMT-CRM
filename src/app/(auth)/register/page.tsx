import Link from "next/link";
import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { BackLink, RegisterForm } from "@/components/auth/forms";

export const metadata: Metadata = { title: "Register" };

export default function RegisterPage() {
  return (
    <AuthShell quip="new champ?? we got snacks. (we don’t) 🍪">
      <BackLink />
      <h1 className="text-2xl font-semibold tracking-tight text-navy">Join the NMT team</h1>
      <p className="mt-1.5 mb-7 text-sm text-muted">Create your account — an admin will approve it shortly.</p>
      <RegisterForm />
      <p className="mt-6 text-center text-sm text-muted">
        Already registered?{" "}
        <Link href="/login" className="font-medium text-primary hover:underline">
          Log in
        </Link>
      </p>
    </AuthShell>
  );
}
