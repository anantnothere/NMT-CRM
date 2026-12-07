"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { passwordSchema } from "@/lib/validation";
import type { ActionResult } from "./contacts";

export async function updateNameAction(fullName: string): Promise<ActionResult> {
  const { supabase, user } = await getSession();
  if (!user) return { ok: false, error: "Please sign in again." };
  const p = z.string().trim().min(2, "Enter your full name").max(100).safeParse(fullName);
  if (!p.success) return { ok: false, error: p.error.issues[0]!.message };
  const { error } = await supabase.from("profiles").update({ full_name: p.data }).eq("id", user.id);
  if (error) return { ok: false, error: "Couldn't update your name." };
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function changePasswordAction(current: string, next: string, confirm: string): Promise<ActionResult> {
  const { supabase, user } = await getSession();
  if (!user?.email) return { ok: false, error: "Please sign in again." };
  const p = passwordSchema.safeParse(next);
  if (!p.success) return { ok: false, error: p.error.issues[0]!.message };
  if (next !== confirm) return { ok: false, error: "New passwords do not match." };
  if (!(await rateLimit(`pwchange:${user.id}:${await clientIp()}`, 5, 900))) {
    return { ok: false, error: "Too many attempts. Try again in 15 minutes." };
  }
  // Re-verify the current password before allowing a change.
  const { error: authErr } = await supabase.auth.signInWithPassword({ email: user.email, password: current });
  if (authErr) return { ok: false, error: "Your current password is incorrect." };
  const { error } = await supabase.auth.updateUser({ password: next });
  if (error) return { ok: false, error: error.message.includes("different") ? "Choose a password different from your current one." : "Couldn't change your password." };
  return { ok: true };
}
