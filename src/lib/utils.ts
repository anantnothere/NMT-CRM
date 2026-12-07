import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
}

export function pct(part: number, total: number) {
  if (!total) return 0;
  return Math.round((part / total) * 1000) / 10;
}

export function firstParam(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

/** Map database / network errors to safe, human-friendly messages. */
export function friendlyError(err: unknown, fallback = "Something went wrong. Please try again."): string {
  const e = err as { code?: string; message?: string } | null;
  if (!e) return fallback;
  switch (e.code) {
    case "23505":
      return "This phone number already exists in the team database.";
    case "23514":
      return "Some fields are invalid. Please check the phone number and company name.";
    case "42501":
      return e.message && !/row-level security/i.test(e.message) ? e.message : "You don't have permission to do that.";
    case "22023":
    case "P0002":
      return e.message ?? fallback;
  }
  return fallback;
}
