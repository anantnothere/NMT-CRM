/**
 * Phone normalisation — mirrors public.normalize_phone() in the database.
 * Returns null when the number is invalid.
 */
export function normalizePhone(raw: string | null | undefined): string | null {
  if (raw == null) return null;
  let s = String(raw).trim().replace(/[\s\-.()]/g, "");
  if (!s) return null;
  let hasPlus = s.startsWith("+");
  if (hasPlus) s = s.slice(1);
  if (!/^[0-9]+$/.test(s)) return null;
  let digits = s;
  if (!hasPlus && digits.startsWith("00")) {
    digits = digits.slice(2);
    hasPlus = true;
  }
  if (!hasPlus) {
    if (/^[6-9][0-9]{9}$/.test(digits)) return "+91" + digits;
    if (/^0[6-9][0-9]{9}$/.test(digits)) return "+91" + digits.slice(1);
    if (/^91[6-9][0-9]{9}$/.test(digits)) return "+" + digits;
  }
  if (digits.length < 7 || digits.length > 15) return null;
  return hasPlus ? "+" + digits : digits;
}

/** Build a tel: URI for the device dialer. */
export function telHref(phone: string): string {
  const n = normalizePhone(phone);
  return "tel:" + (n ?? phone.replace(/[^0-9+]/g, ""));
}

/** Pretty print for display: +91 98765 43210 */
export function formatPhone(phone: string): string {
  const n = normalizePhone(phone);
  if (n && /^\+91[0-9]{10}$/.test(n)) return `+91 ${n.slice(3, 8)} ${n.slice(8)}`;
  return phone;
}
