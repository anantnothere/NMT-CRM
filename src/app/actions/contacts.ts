"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { localDateTimeToUtc } from "@/lib/dates";
import { friendlyError } from "@/lib/utils";
import { contactInputSchema, statusSchema, uuidSchema } from "@/lib/validation";
import type { SponsorshipStatus } from "@/lib/status";

export type ActionResult<T = undefined> = { ok: true; data?: T } | { ok: false; error: string; fieldErrors?: Record<string, string> };

async function approvedClient() {
  const { supabase, user, profile } = await getSession();
  if (!user || !profile || profile.approval_status !== "approved") return null;
  return { supabase, user, profile };
}

function refresh() {
  revalidatePath("/", "layout");
}

const NOT_ALLOWED: ActionResult = { ok: false, error: "Your session has expired or your account is not approved." };

export async function createContactAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  const s = await approvedClient();
  if (!s) return NOT_ALLOWED;
  const parsed = contactInputSchema.safeParse(input);
  if (!parsed.success) {
    const fe: Record<string, string> = {};
    for (const i of parsed.error.issues) fe[String(i.path[0])] ??= i.message;
    return { ok: false, error: "Please fix the highlighted fields.", fieldErrors: fe };
  }
  const { data, error } = await s.supabase
    .from("contacts")
    .insert({ ...parsed.data, owner_id: s.user.id })
    .select("id")
    .single();
  if (error) {
    if (error.code === "23505") {
      return { ok: false, error: "This number is already in the team database.", fieldErrors: { phone_number: "This number already exists in the team database." } };
    }
    return { ok: false, error: friendlyError(error) };
  }
  refresh();
  return { ok: true, data: { id: data.id } };
}

export async function updateContactAction(id: string, input: unknown): Promise<ActionResult> {
  const s = await approvedClient();
  if (!s) return NOT_ALLOWED;
  if (!uuidSchema.safeParse(id).success) return { ok: false, error: "Invalid contact." };
  const parsed = contactInputSchema.safeParse(input);
  if (!parsed.success) {
    const fe: Record<string, string> = {};
    for (const i of parsed.error.issues) fe[String(i.path[0])] ??= i.message;
    return { ok: false, error: "Please fix the highlighted fields.", fieldErrors: fe };
  }
  const { data, error } = await s.supabase.from("contacts").update(parsed.data).eq("id", id).select("id");
  if (error) {
    if (error.code === "23505") {
      return { ok: false, error: "This number is already in the team database.", fieldErrors: { phone_number: "This number already exists in the team database." } };
    }
    return { ok: false, error: friendlyError(error) };
  }
  if (!data?.length) return { ok: false, error: "Contact not found or you don't have access to it." };
  refresh();
  return { ok: true };
}

export async function updateStatusAction(id: string, status: SponsorshipStatus): Promise<ActionResult> {
  const s = await approvedClient();
  if (!s) return NOT_ALLOWED;
  if (!uuidSchema.safeParse(id).success || !statusSchema.safeParse(status).success) {
    return { ok: false, error: "Invalid request." };
  }
  const { data, error } = await s.supabase.from("contacts").update({ sponsorship_status: status }).eq("id", id).select("id");
  if (error) return { ok: false, error: friendlyError(error) };
  if (!data?.length) return { ok: false, error: "Contact not found or you don't have access to it." };
  refresh();
  return { ok: true };
}

export async function addNoteAction(contactId: string, note: string): Promise<ActionResult> {
  const s = await approvedClient();
  if (!s) return NOT_ALLOWED;
  const parsed = z
    .object({ contactId: uuidSchema, note: z.string().trim().min(1, "Write a note first").max(2000) })
    .safeParse({ contactId, note });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]!.message };
  const { error } = await s.supabase
    .from("contact_notes")
    .insert({ contact_id: parsed.data.contactId, note: parsed.data.note, user_id: s.user.id });
  if (error) return { ok: false, error: friendlyError(error) };
  refresh();
  return { ok: true };
}

/** Records that the user tapped "Call". We cannot know whether the call connected. */
export async function callInitiatedAction(contactId: string): Promise<ActionResult> {
  const s = await approvedClient();
  if (!s) return NOT_ALLOWED;
  if (!uuidSchema.safeParse(contactId).success) return { ok: false, error: "Invalid contact." };
  const { error } = await s.supabase.from("contact_activities").insert({
    contact_id: contactId,
    user_id: s.user.id,
    activity_type: "call_initiated",
    description: "Opened dialer",
  });
  if (error) return { ok: false, error: friendlyError(error) };
  return { ok: true };
}

const logCallSchema = z.object({
  contactId: uuidSchema,
  outcome: z.string().trim().max(2000).default(""),
  status: statusSchema.nullable().optional(),
  followUpAt: z.string().optional(),
  followUpNote: z.string().trim().max(500).optional(),
});

export async function logCallAction(input: z.input<typeof logCallSchema>): Promise<ActionResult> {
  const s = await approvedClient();
  if (!s) return NOT_ALLOWED;
  const parsed = logCallSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Invalid call details." };
  const d = parsed.data;
  const { error } = await s.supabase.rpc("log_call", {
    p_contact_id: d.contactId,
    p_outcome: d.outcome || "Call logged",
    p_new_status: d.status ?? null,
  });
  if (error) return { ok: false, error: friendlyError(error) };
  if (d.followUpAt) {
    const at = localDateTimeToUtc(d.followUpAt);
    if (!at) return { ok: false, error: "Call saved, but the follow-up date is invalid." };
    const { error: fErr } = await s.supabase.from("follow_ups").insert({
      contact_id: d.contactId,
      user_id: s.user.id,
      scheduled_at: at.toISOString(),
      note: d.followUpNote ?? "",
    });
    if (fErr) return { ok: false, error: "Call saved, but the follow-up could not be scheduled." };
  }
  refresh();
  return { ok: true };
}

export async function scheduleFollowUpAction(contactId: string, when: string, note: string): Promise<ActionResult> {
  const s = await approvedClient();
  if (!s) return NOT_ALLOWED;
  if (!uuidSchema.safeParse(contactId).success) return { ok: false, error: "Invalid contact." };
  const at = localDateTimeToUtc(when);
  if (!at) return { ok: false, error: "Pick a valid date and time." };
  const trimmed = (note ?? "").trim();
  if (trimmed.length > 500) return { ok: false, error: "Keep the note under 500 characters." };
  const { error } = await s.supabase
    .from("follow_ups")
    .insert({ contact_id: contactId, user_id: s.user.id, scheduled_at: at.toISOString(), note: trimmed });
  if (error) return { ok: false, error: friendlyError(error) };
  refresh();
  return { ok: true };
}

export async function completeFollowUpAction(id: string): Promise<ActionResult> {
  const s = await approvedClient();
  if (!s) return NOT_ALLOWED;
  if (!uuidSchema.safeParse(id).success) return { ok: false, error: "Invalid follow-up." };
  const { data, error } = await s.supabase
    .from("follow_ups")
    .update({ completed_at: new Date().toISOString() })
    .eq("id", id)
    .is("completed_at", null)
    .select("id");
  if (error) return { ok: false, error: friendlyError(error) };
  if (!data?.length) return { ok: false, error: "Follow-up not found or already completed." };
  refresh();
  return { ok: true };
}

export async function deleteFollowUpAction(id: string): Promise<ActionResult> {
  const s = await approvedClient();
  if (!s) return NOT_ALLOWED;
  if (!uuidSchema.safeParse(id).success) return { ok: false, error: "Invalid follow-up." };
  const { data, error } = await s.supabase.from("follow_ups").delete().eq("id", id).select("id");
  if (error) return { ok: false, error: friendlyError(error) };
  if (!data?.length) return { ok: false, error: "You can only remove follow-ups you created." };
  refresh();
  return { ok: true };
}

export type HistoryItem = {
  id: string;
  kind: "activity" | "note" | "follow_up";
  type: string;
  text: string;
  by: string;
  at: string;
  old_status?: SponsorshipStatus | null;
  new_status?: SponsorshipStatus | null;
  scheduled_at?: string;
  completed_at?: string | null;
};

export async function getContactHistoryAction(contactId: string): Promise<ActionResult<HistoryItem[]>> {
  const s = await approvedClient();
  if (!s) return NOT_ALLOWED as ActionResult<HistoryItem[]>;
  if (!uuidSchema.safeParse(contactId).success) return { ok: false, error: "Invalid contact." };
  const [acts, notes, fus, names] = await Promise.all([
    s.supabase
      .from("contact_activities")
      .select("id, user_id, activity_type, old_status, new_status, description, created_at")
      .eq("contact_id", contactId)
      .neq("activity_type", "note_added")
      .order("created_at", { ascending: false })
      .limit(100),
    s.supabase
      .from("contact_notes")
      .select("id, user_id, note, created_at")
      .eq("contact_id", contactId)
      .order("created_at", { ascending: false })
      .limit(100),
    s.supabase
      .from("follow_ups")
      .select("id, user_id, scheduled_at, note, completed_at, created_at")
      .eq("contact_id", contactId)
      .order("scheduled_at", { ascending: false })
      .limit(50),
    s.supabase.from("member_directory").select("id, full_name"),
  ]);
  if (acts.error || notes.error || fus.error) return { ok: false, error: "Couldn't load history." };
  const nameOf = new Map((names.data ?? []).map((n) => [n.id as string, n.full_name as string]));
  const who = (id: string | null) => (id ? (id === s.user.id ? "You" : nameOf.get(id) ?? "Team member") : "System");

  const items: HistoryItem[] = [
    ...(acts.data ?? [])
      .filter((a) => !a.activity_type.startsWith("follow_up"))
      .map((a) => ({
        id: a.id,
        kind: "activity" as const,
        type: a.activity_type,
        text: a.description ?? "",
        by: who(a.user_id),
        at: a.created_at,
        old_status: a.old_status,
        new_status: a.new_status,
      })),
    ...(notes.data ?? []).map((n) => ({ id: n.id, kind: "note" as const, type: "note", text: n.note, by: who(n.user_id), at: n.created_at })),
    ...(fus.data ?? []).map((f) => ({
      id: f.id,
      kind: "follow_up" as const,
      type: "follow_up",
      text: f.note,
      by: who(f.user_id),
      at: f.created_at,
      scheduled_at: f.scheduled_at,
      completed_at: f.completed_at,
    })),
  ].sort((a, b) => +new Date(b.at) - +new Date(a.at));
  return { ok: true, data: items };
}
