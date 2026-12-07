"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { loginSchema, registerSchema } from "@/lib/validation";

export type FormState = {
  error?: string;
  fieldErrors?: Record<string, string>;
  success?: string;
  values?: Record<string, string>;
};

function fieldErrors(issues: { path: PropertyKey[]; message: string }[]) {
  const out: Record<string, string> = {};
  for (const i of issues) {
    const k = String(i.path[0] ?? "form");
    if (!out[k]) out[k] = i.message;
  }
  return out;
}

function safeNext(next: FormDataEntryValue | null) {
  const n = typeof next === "string" ? next : "";
  return n.startsWith("/") && !n.startsWith("//") && !n.startsWith("/\\") ? n : "/dashboard";
}

async function siteOrigin() {
  const env = (process.env.NEXT_PUBLIC_SITE_URL ?? "").trim().replace(/\/+$/, "");
  if (env) return env;
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  return host ? `${h.get("x-forwarded-proto") ?? "https"}://${host}` : "";
}

function allowedDomain(email: string) {
  const list = (process.env.ALLOWED_EMAIL_DOMAINS ?? "")
    .split(",")
    .map((d) => d.trim().toLowerCase())
    .filter(Boolean);
  if (!list.length) return true;
  const domain = email.split("@")[1] ?? "";
  return list.some((d) => domain === d || domain.endsWith("." + d));
}

export async function registerAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const raw = {
    full_name: String(formData.get("full_name") ?? ""),
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
    confirm_password: String(formData.get("confirm_password") ?? ""),
  };
  const values = { full_name: raw.full_name, email: raw.email };
  const parsed = registerSchema.safeParse(raw);
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error.issues), values };

  const ip = await clientIp();
  if (!(await rateLimit(`register:ip:${ip}`, 5, 3600))) {
    return { error: "Too many registration attempts. Please try again later.", values };
  }
  if (!allowedDomain(parsed.data.email)) {
    return { fieldErrors: { email: "Please use your official email address." }, values };
  }

  const supabase = await createClient();

  // Primary path: email-free registration (account is confirmed, profile is pending approval).
  const { data: result, error: rpcError } = await supabase.rpc("register_member", {
    p_email: parsed.data.email,
    p_password: parsed.data.password,
    p_full_name: parsed.data.full_name,
    p_client_key: ip,
  });

  if (!rpcError) {
    switch (result) {
      case "ok": {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: parsed.data.email,
          password: parsed.data.password,
        });
        if (signInError) {
          return { success: "Account created. Sign in as a team member — an admin will approve you shortly." };
        }
        redirect("/pending");
      }
      case "exists":
        return { fieldErrors: { email: "An account with this email already exists. Try logging in." }, values };
      case "weak_password":
        return { fieldErrors: { password: "Use 8–72 characters with at least one letter and one number." }, values };
      case "invalid_email":
        return { fieldErrors: { email: "Enter a valid email address" }, values };
      case "invalid_name":
        return { fieldErrors: { full_name: "Enter your full name" }, values };
      case "rate_limited":
        return { error: "Too many registration attempts. Please try again later.", values };
      default:
        console.error("[register] unexpected result", result);
        return { error: "We couldn't create your account. Please try again.", values };
    }
  }

  // Fallback (function not deployed yet): standard Supabase sign-up.
  console.error("[register] rpc failed, falling back to signUp:", rpcError.code, rpcError.message);
  const site = await siteOrigin();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: { full_name: parsed.data.full_name },
      emailRedirectTo: site ? `${site}/auth/callback?next=/pending` : undefined,
    },
  });

  if (error) {
    if (/already registered|already exists/i.test(error.message)) {
      return { fieldErrors: { email: "An account with this email already exists. Try logging in." }, values };
    }
    if (/password/i.test(error.message)) return { fieldErrors: { password: error.message }, values };
    if (error.status === 429 || /rate limit/i.test(error.message)) {
      return { error: "Too many sign-up emails were sent recently. Please wait a few minutes and try again.", values };
    }
    if (/signups? not allowed|disabled/i.test(error.message)) {
      return { error: "New registrations are currently turned off. Please contact the admin.", values };
    }
    if (/error sending|sending confirmation|smtp/i.test(error.message)) {
      return { error: "Your account couldn't be created because the confirmation email failed to send. Please contact the admin.", values };
    }
    console.error("[register]", error.status, error.name, error.message);
    return { error: `We couldn't create your account (${error.message || error.name}). Please try again.`, values };
  }

  if (data.session) redirect("/pending");
  return {
    success:
      "Almost there! Check your inbox to confirm your email. After confirming, an admin will review and approve your registration.",
  };
}

export async function loginAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const mode = formData.get("mode") === "admin" ? "admin" : "member";
  const raw = { email: String(formData.get("email") ?? ""), password: String(formData.get("password") ?? "") };
  const values = { email: raw.email };
  const parsed = loginSchema.safeParse(raw);
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error.issues), values };

  const ip = await clientIp();
  const [ipOk, emailOk] = await Promise.all([
    rateLimit(`login:ip:${ip}`, 30, 900),
    rateLimit(`login:email:${parsed.data.email}`, 8, 900),
  ]);
  if (!ipOk || !emailOk) {
    return { error: "Too many sign-in attempts. Please wait 15 minutes and try again.", values };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error || !data.user) {
    if (error && /email not confirmed/i.test(error.message)) {
      return { error: "Please confirm your email address first — check your inbox for the link.", values };
    }
    if (error && (error.status === 0 || error.status === undefined || error.status >= 500 || /fetch/i.test(error.message))) {
      console.error("[login]", error.status, error.name, error.message);
      return { error: "Couldn't reach the sign-in service. Please try again in a moment.", values };
    }
    return { error: "Invalid email or password.", values };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, approval_status")
    .eq("id", data.user.id)
    .maybeSingle();

  if (mode === "admin" && profile?.role !== "admin") {
    // Local scope: only end the session just created, not the user's other devices.
    await supabase.auth.signOut({ scope: "local" });
    return { error: "This account does not have admin access. Use “Login as Team Member” instead.", values };
  }
  if (!profile || profile.approval_status !== "approved") redirect("/pending");
  redirect(mode === "admin" ? "/admin/analytics" : safeNext(formData.get("next")));
}

export async function signOutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/");
}
