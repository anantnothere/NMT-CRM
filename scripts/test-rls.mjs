#!/usr/bin/env node
/**
 * Database security tests — run against a LOCAL Supabase stack only.
 *
 *   npx supabase start && npx supabase db reset && npm run create-admin && npm run test:db
 *
 * Creates throwaway users through the real Auth API and checks that Row Level
 * Security and the RPC permission checks behave as specified.
 */
import { readFileSync, existsSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

for (const file of [".env.local", ".env"]) {
  if (!existsSync(file)) continue;
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, "");
  }
}
const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!/127\.0\.0\.1|localhost/.test(URL_ ?? "")) {
  console.error("Refusing to run: test-rls only runs against a local Supabase (127.0.0.1).");
  process.exit(1);
}
const opts = { auth: { persistSession: false, autoRefreshToken: false } };
const service = createClient(URL_, SERVICE, opts);
const anon = createClient(URL_, ANON, opts);

let passed = 0;
let failed = 0;
function check(name, cond, extra) {
  if (cond) {
    passed++;
    console.log(`  ✔ ${name}`);
  } else {
    failed++;
    console.log(`  ✖ ${name}`, extra ?? "");
  }
}

const run = Date.now().toString(36);
const pw = "TestPassw0rd!x";
async function newUser(label) {
  const email = `${label}-${run}@test.local`;
  const c = createClient(URL_, ANON, opts);
  const { data, error } = await c.auth.signUp({ email, password: pw, options: { data: { full_name: `${label} ${run}` } } });
  if (error) throw error;
  if (!data.session) {
    const r = await c.auth.signInWithPassword({ email, password: pw });
    if (r.error) throw r.error;
  }
  return { c, id: data.user.id, email };
}
async function adminClient() {
  const c = createClient(URL_, ANON, opts);
  const { error } = await c.auth.signInWithPassword({ email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD });
  if (error) throw new Error("Admin login failed — run npm run create-admin first: " + error.message);
  return c;
}
let seq = Math.floor(Math.random() * 1e6);
const phone = () => `9${String(Date.now()).slice(-3)}${String(++seq).padStart(6, "0")}`;

console.log("\nNMT database security tests\n");
const admin = await adminClient();
const alice = await newUser("alice");
const bob = await newUser("bob");
const mallory = await newUser("mallory");

console.log("Registration & approval");
{
  const { data } = await alice.c.from("profiles").select("role, approval_status").eq("id", alice.id).single();
  check("new user is a pending member", data?.role === "member" && data?.approval_status === "pending", data);

  const evil = createClient(URL_, ANON, opts);
  const em = `evil-${run}@test.local`;
  await evil.auth.signUp({ email: em, password: pw, options: { data: { full_name: "Evil", role: "admin", approval_status: "approved" } } });
  const { data: ev } = await service.from("profiles").select("role, approval_status").eq("email", em).single();
  check("sign-up metadata cannot grant admin/approved", ev?.role === "member" && ev?.approval_status === "pending", ev);

  const { error: insErr } = await alice.c.from("contacts").insert({ company_name: "X", phone_number: phone(1), owner_id: alice.id });
  check("pending user cannot create contacts", !!insErr);

  const self = await alice.c.from("profiles").update({ role: "admin" }).eq("id", alice.id).select();
  check("user cannot promote self to admin", !!self.error || (self.data ?? []).length === 0, self.error?.message);
  const selfAppr = await alice.c.from("profiles").update({ approval_status: "approved" }).eq("id", alice.id).select();
  check("user cannot self-approve", !!selfAppr.error, selfAppr.error?.message);
  const rpc = await alice.c.rpc("admin_set_member_status", { p_user_id: alice.id, p_status: "approved" });
  check("member cannot call admin approval RPC", !!rpc.error);

  for (const u of [alice, bob, mallory]) {
    const { error } = await admin.rpc("admin_set_member_status", { p_user_id: u.id, p_status: "approved" });
    if (error) throw error;
  }
  const { data: after } = await alice.c.from("profiles").select("approval_status").eq("id", alice.id).single();
  check("admin can approve members", after?.approval_status === "approved");
  const nameUpd = await alice.c.from("profiles").update({ full_name: "Alice Renamed" }).eq("id", alice.id).select();
  check("user can update own name", !nameUpd.error && nameUpd.data?.length === 1, nameUpd.error?.message);
  const otherProfiles = await alice.c.from("profiles").select("id");
  check("member sees only own profile", otherProfiles.data?.length === 1);
  const audit = await alice.c.from("audit_logs").select("id");
  check("member cannot read audit log", (audit.data ?? []).length === 0);
  const adminAudit = await admin.from("audit_logs").select("id").limit(1);
  check("admin can read audit log", (adminAudit.data ?? []).length === 1);
}

console.log("\nContact isolation");
let aliceContact;
{
  const ins = await alice.c
    .from("contacts")
    .insert({ company_name: "Alice Corp", person_name: "A", phone_number: phone(2), owner_id: alice.id })
    .select()
    .single();
  check("approved member can add a contact", !ins.error, ins.error?.message);
  aliceContact = ins.data;
  check("phone is stored as normalised string with +91", aliceContact?.phone_normalized === "+91" + aliceContact?.phone_number);

  const spoof = await alice.c.from("contacts").insert({ company_name: "Spoof", phone_number: phone(3), owner_id: bob.id }).select().single();
  check("member cannot create a contact owned by someone else (owner forced to self)", !!spoof.error || spoof.data?.owner_id === alice.id, spoof.data);

  const bobRead = await bob.c.from("contacts").select("id").eq("id", aliceContact.id);
  check("other member cannot read the contact", (bobRead.data ?? []).length === 0);
  const bobUpd = await bob.c.from("contacts").update({ sponsorship_status: "rejected" }).eq("id", aliceContact.id).select();
  check("other member cannot update the contact", (bobUpd.data ?? []).length === 0);
  const bobNote = await bob.c.from("contact_notes").insert({ contact_id: aliceContact.id, user_id: bob.id, note: "hi" });
  check("other member cannot add notes to it", !!bobNote.error);
  const bobFu = await bob.c.from("follow_ups").insert({ contact_id: aliceContact.id, user_id: bob.id, scheduled_at: new Date().toISOString() });
  check("other member cannot schedule follow-ups on it", !!bobFu.error);
  const bobAct = await bob.c.from("contact_activities").select("id").eq("contact_id", aliceContact.id);
  check("other member cannot read its activity", (bobAct.data ?? []).length === 0);
  const bobCall = await bob.c.rpc("log_call", { p_contact_id: aliceContact.id, p_outcome: "x" });
  check("other member cannot log calls on it", !!bobCall.error);
  const bobStats = await bob.c.rpc("contact_stats", { p_scope: "all" });
  check("member 'all' stats are limited to own scope", Number(bobStats.data?.[0]?.total) === 0, bobStats.data);
  const bobStatsOther = await bob.c.rpc("contact_stats", { p_scope: "mine", p_owner: alice.id });
  check("member cannot read another member's stats", Number(bobStatsOther.data?.[0]?.total) === 0);
  const lb = await bob.c.rpc("team_leaderboard", {});
  check("member cannot read the leaderboard", !!lb.error);

  const owner = await alice.c.from("contacts").update({ owner_id: bob.id }).eq("id", aliceContact.id).select();
  check("member cannot reassign ownership", !!owner.error);
  const del = await alice.c.from("contacts").delete().eq("id", aliceContact.id).select();
  check("member cannot delete contacts", (del.data ?? []).length === 0);

  const dup = await bob.c.from("contacts").insert({ company_name: "Dup", phone_number: "+91 " + aliceContact.phone_number, owner_id: bob.id });
  check("duplicate phone (any format) is rejected team-wide", dup.error?.code === "23505", dup.error);
  const bad = await bob.c.from("contacts").insert({ company_name: "Bad", phone_number: "12abc", owner_id: bob.id });
  check("invalid phone is rejected by the database", !!bad.error);
  const ex = await bob.c.rpc("existing_phones", { p_phones: [aliceContact.phone_number, "9000000001"] });
  check("duplicate check reveals only the phone string", ex.data?.length === 1 && typeof ex.data[0] === "string");
}

console.log("\nStatus, calls, notes, follow-ups");
{
  const st = await alice.c.from("contacts").update({ sponsorship_status: "positive" }).eq("id", aliceContact.id).select().single();
  check("owner can change status", st.data?.sponsorship_status === "positive");
  check("last_contacted_at set on status change", !!st.data?.last_contacted_at);
  const act = await alice.c.from("contact_activities").select("activity_type, old_status, new_status").eq("contact_id", aliceContact.id).eq("activity_type", "status_changed");
  check("status change is logged in activity history", act.data?.[0]?.old_status === "not_contacted" && act.data?.[0]?.new_status === "positive");
  const fake = await alice.c.from("contact_activities").insert({ contact_id: aliceContact.id, user_id: alice.id, activity_type: "status_changed", new_status: "sponsored" });
  check("members cannot forge status-change activities", !!fake.error);
  const call = await alice.c.rpc("log_call", { p_contact_id: aliceContact.id, p_outcome: "Asked for deck", p_new_status: "on_hold" });
  check("owner can log a call with status", !call.error, call.error?.message);
  const note = await alice.c.from("contact_notes").insert({ contact_id: aliceContact.id, user_id: alice.id, note: "Send deck" });
  check("owner can add notes", !note.error);
  const when = new Date(Date.now() + 2 * 86400000).toISOString();
  const fu = await alice.c.from("follow_ups").insert({ contact_id: aliceContact.id, user_id: alice.id, scheduled_at: when, note: "Call back" }).select().single();
  check("owner can schedule follow-up", !fu.error);
  const c1 = await alice.c.from("contacts").select("follow_up_date").eq("id", aliceContact.id).single();
  check("contact follow_up_date syncs to next follow-up", new Date(c1.data.follow_up_date).getTime() === new Date(when).getTime());
  const done = await alice.c.from("follow_ups").update({ completed_at: new Date().toISOString() }).eq("id", fu.data.id).select().single();
  check("follow-up can be completed", !!done.data?.completed_at && done.data?.completed_by === alice.id);
  const c2 = await alice.c.from("contacts").select("follow_up_date").eq("id", aliceContact.id).single();
  check("follow_up_date clears after completion", c2.data.follow_up_date === null);
  const stats = await alice.c.rpc("contact_stats", { p_scope: "mine" });
  check("stats reflect the change", Number(stats.data?.[0]?.on_hold) === 1 && Number(stats.data?.[0]?.calls_logged) === 1, stats.data);
}

console.log("\nBulk import");
{
  const rows0 = phone();
  const rows = [
    { company_name: "Imp 1", person_name: "P1", phone_number: rows0 },
    { company_name: "Imp 2", person_name: "", phone_number: "0" + phone(6) },
    { company_name: "Imp dup", person_name: "", phone_number: aliceContact.phone_number },
    { company_name: "Imp dup in file", person_name: "", phone_number: "+91" + rows0 },
  ];
  const res = await bob.c.rpc("import_contacts", { p_rows: rows });
  check("import inserts new, skips duplicates", res.data?.inserted === 2 && res.data?.skipped === 2, res.data ?? res.error);
  const own = await bob.c.from("contacts").select("owner_id").in("company_name", ["Imp 1", "Imp 2"]);
  check("imported contacts are owned by the importer", own.data?.length === 2 && own.data.every((r) => r.owner_id === bob.id));
  const leading = await bob.c.from("contacts").select("phone_number").eq("company_name", "Imp 2").single();
  check("leading zero preserved in stored phone", leading.data?.phone_number?.startsWith("0"));
  const anonImp = await anon.rpc("import_contacts", { p_rows: rows });
  check("anonymous users cannot import", !!anonImp.error);
  const pend = await newUser("pending");
  const pendImp = await pend.c.rpc("import_contacts", { p_rows: rows });
  check("pending users cannot import", !!pendImp.error);
}

console.log("\nAdmin powers & sharing");
{
  const all = await admin.from("contacts").select("id");
  check("admin sees all contacts", (all.data ?? []).length >= 3);
  const share = await admin.rpc("admin_share_contacts", { p_contact_ids: [aliceContact.id], p_user_id: bob.id });
  check("admin can share a contact", share.data === 1, share.error);
  const bobSees = await bob.c.from("contacts").select("id").eq("id", aliceContact.id);
  check("shared member can now see it", bobSees.data?.length === 1);
  const malSees = await mallory.c.from("contacts").select("id").eq("id", aliceContact.id);
  check("unshared member still cannot", (malSees.data ?? []).length === 0);
  const malShare = await mallory.c.rpc("admin_share_contacts", { p_contact_ids: [aliceContact.id], p_user_id: mallory.id });
  check("member cannot share contacts to themselves", !!malShare.error);
  const malShareDirect = await mallory.c.from("contact_shares").insert({ contact_id: aliceContact.id, user_id: mallory.id });
  check("member cannot insert share rows directly", !!malShareDirect.error);

  const assign = await admin.rpc("admin_assign_contacts", { p_contact_ids: [aliceContact.id], p_owner_id: mallory.id });
  check("admin can reassign a contact", assign.data === 1, assign.error);
  const aliceLost = await alice.c.from("contacts").select("id").eq("id", aliceContact.id);
  check("previous owner loses access after reassignment", (aliceLost.data ?? []).length === 0);
  const malGot = await mallory.c.from("contacts").select("id").eq("id", aliceContact.id);
  check("new owner gains access", malGot.data?.length === 1);

  await admin.rpc("admin_set_member_status", { p_user_id: mallory.id, p_status: "suspended" });
  const malSusp = await mallory.c.from("contacts").select("id");
  check("suspended member loses all CRM access", (malSusp.data ?? []).length === 0);
  const selfSusp = await admin.rpc("admin_set_member_status", { p_user_id: (await admin.auth.getUser()).data.user.id, p_status: "suspended" });
  check("admin cannot suspend themselves", !!selfSusp.error);

  const lb = await admin.rpc("team_leaderboard", {});
  check("admin can read the leaderboard", Array.isArray(lb.data) && lb.data.length >= 4, lb.error);
  const delMember = await bob.c.rpc("admin_delete_contacts", { p_contact_ids: [aliceContact.id] });
  check("member cannot call admin delete", !!delMember.error);
  const del = await admin.rpc("admin_delete_contacts", { p_contact_ids: [aliceContact.id] });
  check("admin can delete contacts (audited)", del.data === 1);
  const log = await admin.from("audit_logs").select("action").eq("action", "contacts.delete").limit(1);
  check("deletion written to audit log", log.data?.length === 1);
}

console.log("\nAnonymous access");
{
  for (const t of ["profiles", "contacts", "contact_notes", "contact_activities", "follow_ups", "audit_logs", "rate_limits", "member_directory"]) {
    const r = await anon.from(t).select("*").limit(1);
    check(`anon cannot read ${t}`, !!r.error || (r.data ?? []).length === 0);
  }
  const rl = await alice.c.rpc("consume_rate_limit", { p_key: "x", p_limit: 1, p_window_seconds: 1 });
  check("signed-in users cannot call the rate limiter", !!rl.error);
}

console.log(`\n${passed} passed, ${failed} failed\n`);
process.exit(failed ? 1 : 0);
