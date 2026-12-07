/**
 * Public configuration (safe for the browser).
 *
 * The URL and anon/publishable key are public by design (RLS protects the data).
 * Defaults point at the production NMT project so a deploy works even if the
 * Vercel environment variables are missing or mistyped; env vars still win when valid.
 */
const DEFAULT_SUPABASE_URL = "https://lzkrsrncuxalslritliz.supabase.co";
const DEFAULT_SUPABASE_ANON_KEY = "sb_publishable_IN9k8ABUodeCUVpRV-b3Mw_1W_M29lo";

function cleanUrl(v: string | undefined) {
  const s = (v ?? "").trim().replace(/^["']|["']$/g, "");
  if (!/^https?:\/\/[^\s]+$/i.test(s)) return "";
  // People often paste the REST endpoint or a trailing slash.
  return s.replace(/\/(rest|auth)\/v1\/?.*$/i, "").replace(/\/+$/, "");
}

function cleanKey(v: string | undefined) {
  const s = (v ?? "").trim().replace(/^["']|["']$/g, "");
  return /^(eyJ[\w-]+\.[\w-]+\.[\w-]+|sb_publishable_[\w-]+)$/.test(s) ? s : "";
}

const envUrl = cleanUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
const envKey = cleanKey(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) || cleanKey(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);

// Only use env values as a pair, so a URL from one project is never mixed with another project's key.
const useEnv = Boolean(envUrl && envKey);
export const SUPABASE_URL = useEnv ? envUrl : DEFAULT_SUPABASE_URL;
export const SUPABASE_ANON_KEY = useEnv ? envKey : DEFAULT_SUPABASE_ANON_KEY;
export const SUPABASE_CONFIG_SOURCE = useEnv ? "environment" : "built-in default";

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

/** Timezone used for "today / overdue / upcoming" follow-up buckets. */
export const APP_TIMEZONE = "Asia/Kolkata";

export const MAX_IMPORT_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_IMPORT_ROWS = 5000;
