import { NextResponse } from "next/server";
import { SUPABASE_ANON_KEY, SUPABASE_CONFIG_SOURCE, SUPABASE_URL } from "@/lib/env";

export const dynamic = "force-dynamic";

/** Non-secret diagnostics: which Supabase project the app talks to and whether it is reachable. */
export async function GET() {
  let auth: { ok: boolean; status?: number; error?: string } = { ok: false };
  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/settings`, {
      headers: { apikey: SUPABASE_ANON_KEY },
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    const body = res.ok ? ((await res.json()) as { mailer_autoconfirm?: boolean; disable_signup?: boolean }) : null;
    auth = {
      ok: res.ok,
      status: res.status,
      ...(body ? { signup_enabled: !body.disable_signup, email_confirmation_required: !body.mailer_autoconfirm } : {}),
    };
  } catch (e) {
    auth = { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
  return NextResponse.json({
    supabase_host: new URL(SUPABASE_URL).host,
    config_source: SUPABASE_CONFIG_SOURCE,
    key_type: SUPABASE_ANON_KEY.startsWith("sb_publishable_") ? "publishable" : "anon (JWT)",
    service_role_key_set: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
    site_url_set: Boolean(process.env.NEXT_PUBLIC_SITE_URL),
    auth,
  });
}
