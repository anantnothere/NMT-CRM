"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { friendlyError } from "@/lib/utils";
import { uuidSchema } from "@/lib/validation";
import type { ActionResult } from "./contacts";

/**
 * These actions are convenience wrappers. Authorisation is enforced again in
 * the database: every RPC below checks public.is_admin() itself.
 */
async function adminClient() {
  const { supabase, profile } = await getSession();
  if (!profile || profile.role !== "admin" || profile.approval_status !== "approved") return null;
  return supabase;
}
const DENIED = { ok: false as const, error: "Admin privileges required." };
const idsSchema = z.array(uuidSchema).min(1, "Select at least one contact").max(1000, "Select at most 1000 contacts at a time");

export async function setMemberStatusAction(
  userId: string,
  status: "approved" | "rejected" | "suspended",
): Promise<ActionResult> {
  const supabase = await adminClient();
  if (!supabase) return DENIED;
  if (!uuidSchema.safeParse(userId).success || !["approved", "rejected", "suspended"].includes(status)) {
    return { ok: false, error: "Invalid request." };
  }
  const { error } = await supabase.rpc("admin_set_member_status", { p_user_id: userId, p_status: status });
  if (error) return { ok: false, error: friendlyError(error) };
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function assignContactsAction(ids: string[], ownerId: string): Promise<ActionResult<{ count: number }>> {
  const supabase = await adminClient();
  if (!supabase) return DENIED;
  const p = idsSchema.safeParse(ids);
  if (!p.success) return { ok: false, error: p.error.issues[0]!.message };
  if (!uuidSchema.safeParse(ownerId).success) return { ok: false, error: "Pick a member." };
  const { data, error } = await supabase.rpc("admin_assign_contacts", { p_contact_ids: p.data, p_owner_id: ownerId });
  if (error) return { ok: false, error: friendlyError(error) };
  revalidatePath("/", "layout");
  return { ok: true, data: { count: Number(data ?? 0) } };
}

export async function shareContactsAction(ids: string[], userId: string): Promise<ActionResult<{ count: number }>> {
  const supabase = await adminClient();
  if (!supabase) return DENIED;
  const p = idsSchema.safeParse(ids);
  if (!p.success) return { ok: false, error: p.error.issues[0]!.message };
  if (!uuidSchema.safeParse(userId).success) return { ok: false, error: "Pick a member." };
  const { data, error } = await supabase.rpc("admin_share_contacts", { p_contact_ids: p.data, p_user_id: userId });
  if (error) return { ok: false, error: friendlyError(error) };
  revalidatePath("/", "layout");
  return { ok: true, data: { count: Number(data ?? 0) } };
}

export async function deleteContactsAction(ids: string[]): Promise<ActionResult<{ count: number }>> {
  const supabase = await adminClient();
  if (!supabase) return DENIED;
  const p = idsSchema.safeParse(ids);
  if (!p.success) return { ok: false, error: p.error.issues[0]!.message };
  const { data, error } = await supabase.rpc("admin_delete_contacts", { p_contact_ids: p.data });
  if (error) return { ok: false, error: friendlyError(error) };
  revalidatePath("/", "layout");
  return { ok: true, data: { count: Number(data ?? 0) } };
}
