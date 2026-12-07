#!/usr/bin/env node
/**
 * Securely provisions the initial NMT admin.
 *
 *   ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='…' npm run create-admin
 *
 * Reads NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY from the
 * environment (or .env.local). The password is never stored in code or logged.
 * Idempotent: re-running promotes/approves an existing account. Pass
 * --reset-password to also set the password on an existing account.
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

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const email = (process.env.ADMIN_EMAIL ?? "").trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD ?? "";
const name = process.env.ADMIN_NAME ?? "NMT Admin";
const resetPassword = process.argv.includes("--reset-password");

function fail(msg) {
  console.error(`✖ ${msg}`);
  process.exit(1);
}
if (!url || !serviceKey) fail("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.");
if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) fail("Set ADMIN_EMAIL to a valid email address.");
if (password.length < 12 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
  fail("ADMIN_PASSWORD must be at least 12 characters and include letters and numbers.");
}

const supabase = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

async function findUser() {
  for (let page = 1; page < 100; page++) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 200 });
    if (error) fail(`Could not list users: ${error.message}`);
    const hit = data.users.find((u) => u.email?.toLowerCase() === email);
    if (hit) return hit;
    if (data.users.length < 200) return null;
  }
  return null;
}

let user = await findUser();
if (!user) {
  const { data, error } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: name },
  });
  if (error) fail(`Could not create admin user: ${error.message}`);
  user = data.user;
  console.log(`✔ Created auth user ${email}`);
} else {
  console.log(`• Auth user ${email} already exists`);
  if (resetPassword) {
    const { error } = await supabase.auth.admin.updateUserById(user.id, { password, email_confirm: true });
    if (error) fail(`Could not reset password: ${error.message}`);
    console.log("✔ Password updated");
  }
}

const { error: upErr } = await supabase
  .from("profiles")
  .update({ role: "admin", approval_status: "approved", approved_at: new Date().toISOString() })
  .eq("id", user.id);
if (upErr) fail(`Could not promote profile: ${upErr.message}. Did you apply the database migration?`);

console.log(`✔ ${email} is an approved NMT admin. Sign in at /admin-login.`);
