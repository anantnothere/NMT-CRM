"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Download,
  FileSpreadsheet,
  Loader2,
  RotateCcw,
  UploadCloud,
  XCircle,
} from "lucide-react";
import { Button, buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type Row = {
  row: number;
  company_name: string;
  person_name: string;
  phone_number: string;
  normalized: string | null;
  status: "valid" | "invalid" | "duplicate_file" | "duplicate_db";
  errors: string[];
};
type Analysis = {
  fileName: string;
  totalRows: number;
  emptyRows: number;
  valid: number;
  invalid: number;
  duplicates: number;
  importable: number;
  rows: Row[];
};

const MAX_BYTES = 5 * 1024 * 1024;

function downloadCsv(name: string, lines: string[][]) {
  const esc = (s: string) => {
    let v = s ?? "";
    if (/^[=@\t\r]/.test(v) || (/^[+-]/.test(v) && !/^[+-][0-9\s]+$/.test(v))) v = "'" + v;
    return /[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
  };
  const csv = "﻿" + lines.map((l) => l.map(esc).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadTemplate() {
  downloadCsv("nmt-contacts-template.csv", [
    ["Company Name", "Person Name", "Number"],
    ["Tata Motors", "Rahul Sharma", "9876543210"],
    ["Reliance Industries", "Amit Verma", "9876543211"],
    ["Hindustan Unilever", "Priya Singh", "9876543212"],
  ]);
}

export function ImportWizard() {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const [busy, setBusy] = useState<"upload" | "import" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [tab, setTab] = useState<"all" | "importable" | "invalid" | "duplicates">("all");
  const [result, setResult] = useState<{ inserted: number; skipped: number } | null>(null);

  async function upload(file: File) {
    setError(null);
    setResult(null);
    if (!/\.(csv|xlsx)$/i.test(file.name)) return setError("Only .csv and .xlsx files are supported.");
    if (file.size > MAX_BYTES) return setError("File is larger than 5 MB. Split it into smaller files.");
    setBusy("upload");
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/import/preview", { method: "POST", body: fd });
      const data = await res.json().catch(() => ({ error: "Unexpected server response." }));
      if (!res.ok) return setError(data.error ?? "Upload failed.");
      setAnalysis(data);
      setTab(data.invalid + data.duplicates > 0 ? "all" : "importable");
    } catch {
      setError("Network error — check your connection and try again.");
    } finally {
      setBusy(null);
      if (input.current) input.current.value = "";
    }
  }

  async function commit() {
    if (!analysis) return;
    const rows = analysis.rows
      .filter((r) => r.status === "valid")
      .map(({ company_name, person_name, phone_number }) => ({ company_name, person_name, phone_number }));
    setBusy("import");
    try {
      const res = await fetch("/api/import/commit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rows }),
      });
      const data = await res.json().catch(() => ({ error: "Unexpected server response." }));
      if (!res.ok) return void toast.error(data.error ?? "Import failed.");
      setResult({ inserted: data.inserted, skipped: data.skipped });
      toast.success(`Imported ${data.inserted} contact${data.inserted === 1 ? "" : "s"}`);
      router.refresh();
    } catch {
      toast.error("Network error — nothing was imported. Try again.");
    } finally {
      setBusy(null);
    }
  }

  function errorReport() {
    if (!analysis) return;
    const bad = analysis.rows.filter((r) => r.status !== "valid");
    downloadCsv(`nmt-import-errors-${Date.now()}.csv`, [
      ["Row", "Company Name", "Person Name", "Number", "Problem"],
      ...bad.map((r) => [String(r.row), r.company_name, r.person_name, r.phone_number, r.errors.join("; ")]),
    ]);
  }

  function reset() {
    setAnalysis(null);
    setResult(null);
    setError(null);
  }

  if (result) {
    return (
      <Card className="animate-fade-in p-10 text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
          <CheckCircle2 className="h-7 w-7" />
        </div>
        <h2 className="text-xl font-semibold text-navy">
          {result.inserted} contact{result.inserted === 1 ? "" : "s"} imported
        </h2>
        <p className="mt-1 text-sm text-muted">
          {result.skipped > 0
            ? `${result.skipped} row${result.skipped === 1 ? " was" : "s were"} skipped because the number was added to the database in the meantime.`
            : "Everything went in cleanly. Time to start calling!"}
        </p>
        <div className="mt-6 flex justify-center gap-2">
          <Link href="/contacts" className={buttonClass("primary")}>
            Go to contacts
          </Link>
          <Button variant="outline" onClick={reset}>
            Import another file
          </Button>
        </div>
      </Card>
    );
  }

  if (!analysis) {
    return (
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div>
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDrag(true);
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDrag(false);
              const f = e.dataTransfer.files?.[0];
              if (f) upload(f);
            }}
            onClick={() => !busy && input.current?.click()}
            onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && input.current?.click()}
            role="button"
            tabIndex={0}
            aria-label="Upload a CSV or Excel file"
            className={cn(
              "flex min-h-72 cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed bg-white p-8 text-center transition-all",
              drag ? "border-primary bg-soft" : "border-slate-200 hover:border-primary/50 hover:bg-slate-50/50",
            )}
          >
            {busy === "upload" ? (
              <>
                <Loader2 className="h-10 w-10 animate-spin text-primary" />
                <p className="mt-4 text-sm font-medium text-navy">Reading and validating your file…</p>
              </>
            ) : (
              <>
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-soft text-primary">
                  <UploadCloud className="h-7 w-7" />
                </div>
                <p className="mt-4 text-[15px] font-semibold text-navy">Drag & drop your file here</p>
                <p className="mt-1 text-sm text-muted">
                  or <span className="font-medium text-primary">browse</span> — .xlsx or .csv, up to 5 MB / 5,000 rows
                </p>
              </>
            )}
            <input
              ref={input}
              type="file"
              accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) upload(f);
              }}
            />
          </div>
          {error ? (
            <div role="alert" className="mt-4 flex gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          ) : null}
        </div>

        <Card className="p-5">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-primary" />
            <h2 className="text-[15px] font-semibold text-navy">How to prepare your Excel file</h2>
          </div>
          <p className="mt-2 text-[13px] text-slate-600">Your file must contain exactly these column headers in the first row:</p>
          <div className="mt-3 overflow-hidden rounded-xl border border-line text-[13px]">
            <div className="grid grid-cols-3 bg-navy font-semibold text-white">
              {["Company Name", "Person Name", "Number"].map((h) => (
                <div key={h} className="px-3 py-2">
                  {h}
                </div>
              ))}
            </div>
            {[
              ["Tata Motors", "Rahul Sharma", "9876543210"],
              ["Reliance Industries", "Amit Verma", "9876543211"],
              ["Hindustan Unilever", "Priya Singh", "9876543212"],
            ].map((r) => (
              <div key={r[2]} className="grid grid-cols-3 border-t border-line text-slate-600">
                {r.map((c) => (
                  <div key={c} className="truncate px-3 py-2">
                    {c}
                  </div>
                ))}
              </div>
            ))}
          </div>
          <ol className="mt-4 list-decimal space-y-1.5 pl-5 text-[13px] text-slate-600 marker:text-slate-400">
            <li>Keep the column names in the first row.</li>
            <li>Do not merge cells.</li>
            <li>Keep one contact per row.</li>
            <li>Do not leave company name or phone number empty.</li>
            <li>Save as .xlsx or .csv.</li>
            <li>Upload the file and preview the contacts.</li>
            <li>Confirm import.</li>
          </ol>
          <div className="mt-4 rounded-xl bg-soft p-3 text-xs leading-relaxed text-slate-600">
            <strong className="text-navy">Tip:</strong> 10-digit Indian mobile numbers are saved as +91 automatically. Leading zeros and
            international prefixes are preserved. Numbers already in the team database are flagged as duplicates and never overwritten.
          </div>
          <Button variant="outline" className="mt-4 w-full" onClick={downloadTemplate}>
            <Download className="h-4 w-4" /> Download sample template
          </Button>
        </Card>
      </div>
    );
  }

  const filtered = analysis.rows.filter((r) =>
    tab === "all" ? true : tab === "importable" ? r.status === "valid" : tab === "invalid" ? r.status === "invalid" : r.status.startsWith("duplicate"),
  );
  const shown = filtered.slice(0, 500);

  return (
    <div className="animate-fade-in space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex min-w-0 items-center gap-2 rounded-xl border border-line bg-white px-3 py-2 text-sm">
          <FileSpreadsheet className="h-4 w-4 shrink-0 text-primary" />
          <span className="truncate font-medium text-navy">{analysis.fileName}</span>
        </div>
        <Button variant="ghost" size="sm" onClick={reset}>
          <RotateCcw className="h-3.5 w-3.5" /> Choose another file
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <Stat label="Total rows detected" value={analysis.totalRows} hint={analysis.emptyRows ? `${analysis.emptyRows} empty row(s) ignored` : undefined} />
        <Stat label="Valid contacts" value={analysis.valid} tone="emerald" />
        <Stat label="Invalid contacts" value={analysis.invalid} tone="red" />
        <Stat label="Duplicate contacts" value={analysis.duplicates} tone="amber" />
        <Stat label="Importable contacts" value={analysis.importable} tone="blue" highlight />
      </div>

      <Card>
        <div className="flex flex-col gap-3 border-b border-line p-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex gap-1 overflow-x-auto" role="tablist">
            {(
              [
                ["all", "All", analysis.rows.length],
                ["importable", "Importable", analysis.importable],
                ["invalid", "Invalid", analysis.invalid],
                ["duplicates", "Duplicates", analysis.duplicates],
              ] as const
            ).map(([k, l, n]) => (
              <button
                key={k}
                role="tab"
                aria-selected={tab === k}
                onClick={() => setTab(k)}
                className={cn(
                  "shrink-0 rounded-lg px-3 py-1.5 text-[13px] font-medium",
                  tab === k ? "bg-navy text-white" : "text-slate-600 hover:bg-slate-100",
                )}
              >
                {l} <span className="ml-1 opacity-70 tabular-nums">{n}</span>
              </button>
            ))}
          </div>
          {analysis.invalid + analysis.duplicates > 0 ? (
            <Button variant="outline" size="sm" onClick={errorReport}>
              <Download className="h-3.5 w-3.5" /> Download error report
            </Button>
          ) : null}
        </div>
        <div className="max-h-[460px] overflow-auto">
          <table className="w-full text-left text-[13px]">
            <thead className="sticky top-0 bg-slate-50 text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-2.5">Row</th>
                <th className="px-3 py-2.5">Company Name</th>
                <th className="px-3 py-2.5">Person Name</th>
                <th className="px-3 py-2.5">Number</th>
                <th className="px-3 py-2.5">Result</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {shown.map((r) => (
                <tr key={r.row} className={cn(r.status === "invalid" && "bg-red-50/40", r.status.startsWith("duplicate") && "bg-amber-50/40")}>
                  <td className="px-4 py-2 text-slate-400 tabular-nums">{r.row}</td>
                  <td className="max-w-56 truncate px-3 py-2 font-medium text-navy">{r.company_name || <em className="text-red-500">empty</em>}</td>
                  <td className="max-w-44 truncate px-3 py-2 text-slate-600">{r.person_name || "—"}</td>
                  <td className="px-3 py-2 text-slate-700 tabular-nums">
                    {r.phone_number || <em className="text-red-500">empty</em>}
                    {r.normalized && r.normalized !== r.phone_number ? <span className="ml-1.5 text-xs text-slate-400">→ {r.normalized}</span> : null}
                  </td>
                  <td className="px-3 py-2">
                    {r.status === "valid" ? (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Ready
                      </span>
                    ) : r.status === "invalid" ? (
                      <span className="inline-flex items-start gap-1 text-xs font-medium text-red-700">
                        <XCircle className="mt-px h-3.5 w-3.5 shrink-0" /> {r.errors.join("; ")}
                      </span>
                    ) : (
                      <span className="inline-flex items-start gap-1 text-xs font-medium text-amber-800">
                        <Copy className="mt-px h-3.5 w-3.5 shrink-0" /> {r.errors.join("; ")}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
              {shown.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-sm text-muted">
                    Nothing in this view.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
          {filtered.length > shown.length ? (
            <p className="border-t border-line px-4 py-2.5 text-center text-xs text-muted">
              Showing the first 500 of {filtered.length} rows. All rows are included in the import and error report.
            </p>
          ) : null}
        </div>
      </Card>

      <div className="flex flex-col-reverse gap-3 rounded-2xl border border-line bg-white p-4 shadow-card sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-start gap-2 text-[13px] text-slate-600">
          {analysis.invalid + analysis.duplicates > 0 ? (
            <>
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
              {analysis.invalid + analysis.duplicates} row(s) will not be imported. Download the error report to fix and re-upload them.
            </>
          ) : (
            <>
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" /> All rows look good.
            </>
          )}
        </p>
        <div className="flex gap-2">
          <Button variant="outline" onClick={reset}>
            Cancel
          </Button>
          <Button disabled={analysis.importable === 0} loading={busy === "import"} onClick={commit}>
            Import {analysis.importable} contact{analysis.importable === 1 ? "" : "s"}
          </Button>
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value, tone, hint, highlight }: { label: string; value: number; tone?: "emerald" | "red" | "amber" | "blue"; hint?: string; highlight?: boolean }) {
  const tones = { emerald: "text-emerald-600", red: "text-red-600", amber: "text-amber-600", blue: "text-primary" };
  return (
    <div className={cn("rounded-2xl border bg-white p-4 shadow-card", highlight ? "border-primary/40 ring-2 ring-blue-50" : "border-line")}>
      <div className={cn("text-2xl font-semibold tabular-nums", tone ? tones[tone] : "text-navy")}>{value.toLocaleString("en-IN")}</div>
      <div className="mt-0.5 text-xs font-medium text-slate-500">{label}</div>
      {hint ? <div className="mt-1 text-[11px] text-slate-400">{hint}</div> : null}
    </div>
  );
}
