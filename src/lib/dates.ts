import { APP_TIMEZONE } from "./env";

const dateFmt = new Intl.DateTimeFormat("en-IN", { timeZone: APP_TIMEZONE, day: "numeric", month: "short", year: "numeric" });
const dateTimeFmt = new Intl.DateTimeFormat("en-IN", {
  timeZone: APP_TIMEZONE,
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
});
const timeFmt = new Intl.DateTimeFormat("en-IN", { timeZone: APP_TIMEZONE, hour: "numeric", minute: "2-digit" });

export function formatDate(v: string | Date | null | undefined) {
  if (!v) return "—";
  return dateFmt.format(new Date(v));
}
export function formatDateTime(v: string | Date | null | undefined) {
  if (!v) return "—";
  return dateTimeFmt.format(new Date(v));
}
export function formatTime(v: string | Date) {
  return timeFmt.format(new Date(v));
}

/** Offset (minutes) of APP_TIMEZONE from UTC at a given instant. */
function tzOffsetMinutes(at: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: APP_TIMEZONE,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(at);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return Math.round((asUtc - at.getTime()) / 60000);
}

/** Start and end (exclusive) of "today" in the app timezone, as UTC Dates. */
export function todayBounds(now = new Date()) {
  const off = tzOffsetMinutes(now);
  const local = new Date(now.getTime() + off * 60000);
  const startLocalMs = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate());
  const start = new Date(startLocalMs - off * 60000);
  const end = new Date(start.getTime() + 86400000);
  return { start, end };
}

/** Convert a "YYYY-MM-DD" date (app timezone) to the UTC instant of its midnight. */
export function localDateToUtc(date: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const [y, m, d] = date.split("-").map(Number);
  const guess = new Date(Date.UTC(y!, m! - 1, d!));
  if (isNaN(guess.getTime())) return null;
  const off = tzOffsetMinutes(guess);
  return new Date(guess.getTime() - off * 60000);
}

/** Convert "YYYY-MM-DDTHH:mm" (app timezone, from <input type=datetime-local>) to UTC. */
export function localDateTimeToUtc(value: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!m) return null;
  const guess = new Date(Date.UTC(+m[1]!, +m[2]! - 1, +m[3]!, +m[4]!, +m[5]!));
  if (isNaN(guess.getTime())) return null;
  return new Date(guess.getTime() - tzOffsetMinutes(guess) * 60000);
}

/** Format a UTC instant as "YYYY-MM-DDTHH:mm" in the app timezone. */
export function toLocalInputValue(d: Date) {
  const off = tzOffsetMinutes(d);
  const l = new Date(d.getTime() + off * 60000);
  return l.toISOString().slice(0, 16);
}

export function greeting(now = new Date()) {
  const hour = Number(new Intl.DateTimeFormat("en-US", { timeZone: APP_TIMEZONE, hour: "numeric", hourCycle: "h23" }).format(now));
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export function relativeTime(v: string | Date) {
  const diff = Date.now() - new Date(v).getTime();
  const s = Math.round(diff / 1000);
  if (s < 60) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  if (d < 7) return `${d}d ago`;
  return formatDate(v);
}
