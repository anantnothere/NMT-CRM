"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { changePasswordAction, updateNameAction } from "@/app/actions/profile";

export function NameForm({ name }: { name: string }) {
  const router = useRouter();
  const [value, setValue] = useState(name);
  const [pending, start] = useTransition();
  return (
    <form
      className="flex flex-col gap-3 sm:flex-row sm:items-end"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const res = await updateNameAction(value);
          if (!res.ok) return void toast.error(res.error);
          toast.success("Name updated");
          router.refresh();
        });
      }}
    >
      <Field label="Full name" htmlFor="full_name" className="flex-1">
        <Input id="full_name" value={value} onChange={(e) => setValue(e.target.value)} maxLength={100} required />
      </Field>
      <Button type="submit" loading={pending} disabled={value.trim() === name || value.trim().length < 2}>
        Save
      </Button>
    </form>
  );
}

export function PasswordForm() {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const fd = new FormData(form);
        setError(null);
        start(async () => {
          const res = await changePasswordAction(String(fd.get("current")), String(fd.get("next")), String(fd.get("confirm")));
          if (!res.ok) return setError(res.error);
          form.reset();
          toast.success("Password changed");
        });
      }}
    >
      <Field label="Current password" htmlFor="current">
        <Input id="current" name="current" type="password" autoComplete="current-password" required />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="New password" htmlFor="next" hint="At least 8 characters, with a letter and a number.">
          <Input id="next" name="next" type="password" autoComplete="new-password" required minLength={8} />
        </Field>
        <Field label="Confirm new password" htmlFor="confirm">
          <Input id="confirm" name="confirm" type="password" autoComplete="new-password" required />
        </Field>
      </div>
      {error ? (
        <p role="alert" className="text-[13px] text-red-600">
          {error}
        </p>
      ) : null}
      <Button type="submit" loading={pending}>
        Change password
      </Button>
    </form>
  );
}
