/** Serialise rows to CSV (RFC 4180) with protection against formula injection. */
export function toCsv(headers: string[], rows: (string | number | null | undefined)[][]): string {
  const esc = (v: string | number | null | undefined) => {
    let s = v == null ? "" : String(v);
    // Neutralise spreadsheet formula injection (=, +, -, @, tab, CR) except plain phone numbers like +91...
    if (/^[=@\t\r]/.test(s) || (/^[+-]/.test(s) && !/^[+-][0-9\s]+$/.test(s))) s = "'" + s;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [headers, ...rows].map((r) => r.map(esc).join(",")).join("\r\n") + "\r\n";
}
