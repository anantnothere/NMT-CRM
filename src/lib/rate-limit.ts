import "server-only";
import { headers } from "next/headers";
import { createAdminClient } from "./supabase/admin";

export async function clientIp() {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown").slice(0, 64);
}

/**
 * Database-backed fixed-window rate limit (works across serverless instances).
 * Returns true if the request is allowed. Fails open only if the service key is
 * missing, logging a warning — Supabase Auth applies its own limits as well.
 */
export async function rateLimit(key: string, limit: number, windowSeconds: number): Promise<boolean> {
  const admin = createAdminClient();
  if (!admin) {
    console.warn("[rate-limit] SUPABASE_SERVICE_ROLE_KEY not set; auth rate limiting disabled");
    return true;
  }
  const { data, error } = await admin.rpc("consume_rate_limit", {
    p_key: key,
    p_limit: limit,
    p_window_seconds: windowSeconds,
  });
  if (error) {
    console.error("[rate-limit]", error.message);
    return true;
  }
  return data === true;
}
