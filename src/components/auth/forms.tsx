"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { ArrowLeft, Eye, EyeOff, MailCheck, ShieldCheck } from "lucide-react";
import { loginAction, registerAction, type FormState } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";

function PasswordInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input {...props} type={show ? "text" : "password"} className="pr-10" />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        className="absolute top-1/2 right-2 -translate-y-1/2 rounded-md p-1.5 text-slate-400 hover:text-navy"
        aria-label={show ? "Hide password" : "Show password"}
      >
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

function FormError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <div role="alert" className="rounded-[10px] border border-red-200 bg-red-50 px-3.5 py-2.5 text-[13px] text-red-700">
      {message}
    </div>
  );
}

export function BackLink() {
  return (
    <Link href="/" className="mb-8 inline-flex items-center gap-1.5 text-[13px] text-muted transition-colors hover:text-navy">
      <ArrowLeft className="h-3.5 w-3.5" /> All options
    </Link>
  );
}

export function LoginForm({ mode, next, notice }: { mode: "member" | "admin"; next?: string; notice?: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(loginAction, {});
  const fe = state.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-4" noValidate>
      <input type="hidden" name="mode" value={mode} />
      {next ? <input type="hidden" name="next" value={next} /> : null}
      <FormError message={state.error ?? notice} />
      <Field label={mode === "admin" ? "Admin email" : "Email address"} htmlFor="email" error={fe.email}>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          autoFocus
          required
          defaultValue={state.values?.email}
          aria-invalid={!!fe.email}
          placeholder="you@example.com"
        />
      </Field>
      <Field label="Password" htmlFor="password" error={fe.password}>
        <PasswordInput id="password" name="password" autoComplete="current-password" required aria-invalid={!!fe.password} />
      </Field>
      <Button type="submit" size="lg" className="w-full" loading={pending}>
        {mode === "admin" ? (
          <>
            <ShieldCheck className="h-4 w-4" /> Sign in as Admin
          </>
        ) : (
          "Sign in"
        )}
      </Button>
    </form>
  );
}

export function RegisterForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(registerAction, {});
  const fe = state.fieldErrors ?? {};
  if (state.success) {
    return (
      <div className="rounded-2xl border border-blue-100 bg-soft p-6 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-white text-primary shadow-card">
          <MailCheck className="h-6 w-6" />
        </div>
        <h2 className="text-base font-semibold text-navy">Registration received</h2>
        <p className="mt-2 text-sm text-slate-600">{state.success}</p>
        <Link href="/login" className="mt-5 inline-block text-sm font-medium text-primary hover:underline">
          Go to login
        </Link>
      </div>
    );
  }
  return (
    <form action={action} className="space-y-4" noValidate>
      <FormError message={state.error} />
      <Field label="Full name" htmlFor="full_name" error={fe.full_name}>
        <Input
          id="full_name"
          name="full_name"
          autoComplete="name"
          autoFocus
          required
          defaultValue={state.values?.full_name}
          aria-invalid={!!fe.full_name}
          placeholder="Your full name"
        />
      </Field>
      <Field label="Official email address" htmlFor="email" error={fe.email}>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          defaultValue={state.values?.email}
          aria-invalid={!!fe.email}
          placeholder="you@nitt.edu"
        />
      </Field>
      <Field label="Password" htmlFor="password" error={fe.password} hint="At least 8 characters, with a letter and a number.">
        <PasswordInput id="password" name="password" autoComplete="new-password" required aria-invalid={!!fe.password} />
      </Field>
      <Field label="Confirm password" htmlFor="confirm_password" error={fe.confirm_password}>
        <PasswordInput
          id="confirm_password"
          name="confirm_password"
          autoComplete="new-password"
          required
          aria-invalid={!!fe.confirm_password}
        />
      </Field>
      <Button type="submit" size="lg" className="w-full" loading={pending}>
        Create account
      </Button>
      <p className="text-center text-xs text-muted">New accounts are reviewed by an admin before they can access the CRM.</p>
    </form>
  );
}
