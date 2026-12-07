import "server-only";
import Papa from "papaparse";
import ExcelJS from "exceljs";
import { normalizePhone } from "./phone";
import { MAX_IMPORT_ROWS } from "./env";

export type ImportRowStatus = "valid" | "invalid" | "duplicate_file" | "duplicate_db";
export type ImportRow = {
  row: number; // spreadsheet row number (1 = header)
  company_name: string;
  person_name: string;
  phone_number: string;
  normalized: string | null;
  status: ImportRowStatus;
  errors: string[];
};
export type ImportAnalysis = {
  fileName: string;
  totalRows: number;
  emptyRows: number;
  valid: number;
  invalid: number;
  duplicates: number;
  importable: number;
  rows: ImportRow[];
};

const HEADER_ALIASES: Record<"company_name" | "person_name" | "phone_number", string[]> = {
  company_name: ["companyname", "company"],
  person_name: ["personname", "person", "contactperson", "name"],
  phone_number: ["number", "phonenumber", "phone", "mobile", "mobilenumber", "contactnumber"],
};

export class ImportError extends Error {}

function cellToString(v: ExcelJS.CellValue): string {
  if (v == null) return "";
  if (typeof v === "number") {
    // Phone numbers typed into Excel become numbers; keep every digit.
    return Number.isInteger(v) ? BigInt(Math.round(v)).toString() : String(v);
  }
  if (typeof v === "string") return v;
  if (typeof v === "boolean") return v ? "TRUE" : "FALSE";
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === "object") {
    if ("richText" in v && Array.isArray(v.richText)) return v.richText.map((r) => r.text).join("");
    if ("text" in v && typeof v.text === "string") return v.text;
    if ("result" in v) return cellToString((v as { result?: ExcelJS.CellValue }).result ?? "");
    if ("error" in v) return "";
  }
  return String(v);
}

export async function readTable(file: File): Promise<string[][]> {
  const name = file.name.toLowerCase();
  const buf = Buffer.from(await file.arrayBuffer());
  if (name.endsWith(".csv")) {
    const text = buf.toString("utf8").replace(/^﻿/, "");
    if (text.includes("\u0000")) throw new ImportError("This doesn't look like a text CSV file.");
    const res = Papa.parse<string[]>(text, { skipEmptyLines: false });
    return (res.data as unknown[][]).map((r) => (Array.isArray(r) ? r.map((c) => (c == null ? "" : String(c))) : []));
  }
  if (name.endsWith(".xlsx")) {
    // XLSX is a ZIP archive: check the magic bytes before parsing.
    if (buf.length < 4 || buf[0] !== 0x50 || buf[1] !== 0x4b) throw new ImportError("This file is not a valid .xlsx workbook.");
    const wb = new ExcelJS.Workbook();
    try {
      await wb.xlsx.load(buf as unknown as ArrayBuffer);
    } catch {
      throw new ImportError("We couldn't read this Excel file. Re-save it as .xlsx and try again.");
    }
    const ws = wb.worksheets[0];
    if (!ws) throw new ImportError("The workbook has no sheets.");
    const out: string[][] = [];
    const max = Math.min(ws.rowCount, MAX_IMPORT_ROWS + 2);
    for (let r = 1; r <= max; r++) {
      const row = ws.getRow(r);
      const cells: string[] = [];
      for (let c = 1; c <= Math.max(row.cellCount, 3); c++) cells.push(cellToString(row.getCell(c).value).trim());
      out.push(cells);
    }
    if (ws.rowCount > MAX_IMPORT_ROWS + 1) out.push(["__too_many__"]);
    return out;
  }
  throw new ImportError("Unsupported file type. Upload a .csv or .xlsx file.");
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, "");

export function analyse(table: string[][], fileName: string, existing: Set<string>): ImportAnalysis {
  if (table.some((r) => r[0] === "__too_many__") || table.length - 1 > MAX_IMPORT_ROWS) {
    throw new ImportError(`A single import can contain at most ${MAX_IMPORT_ROWS.toLocaleString()} rows. Split the file and try again.`);
  }
  const header = (table[0] ?? []).map((h) => norm(String(h)));
  const idx = {} as Record<keyof typeof HEADER_ALIASES, number>;
  const missing: string[] = [];
  for (const [key, aliases] of Object.entries(HEADER_ALIASES) as [keyof typeof HEADER_ALIASES, string[]][]) {
    const i = header.findIndex((h) => aliases.includes(h));
    if (i === -1) missing.push(key === "company_name" ? "Company Name" : key === "person_name" ? "Person Name" : "Number");
    idx[key] = i;
  }
  if (missing.length) {
    throw new ImportError(
      `The first row must contain the headers Company Name | Person Name | Number. Missing: ${missing.join(", ")}.`,
    );
  }

  const rows: ImportRow[] = [];
  const seen = new Map<string, number>();
  let emptyRows = 0;
  for (let i = 1; i < table.length; i++) {
    const r = table[i] ?? [];
    const company_name = String(r[idx.company_name] ?? "").trim();
    const person_name = String(r[idx.person_name] ?? "").trim();
    const phone_number = String(r[idx.phone_number] ?? "").trim();
    if (!company_name && !person_name && !phone_number) {
      emptyRows++;
      continue;
    }
    const errors: string[] = [];
    if (!company_name) errors.push("Company name is empty");
    else if (company_name.length > 200) errors.push("Company name is longer than 200 characters");
    if (person_name.length > 150) errors.push("Person name is longer than 150 characters");
    let normalized: string | null = null;
    if (!phone_number) errors.push("Phone number is empty");
    else if (phone_number.length > 30) errors.push("Phone number is too long");
    else {
      normalized = normalizePhone(phone_number);
      if (!normalized) errors.push(`"${phone_number}" is not a valid phone number`);
    }
    let status: ImportRowStatus = errors.length ? "invalid" : "valid";
    if (status === "valid" && normalized) {
      if (seen.has(normalized)) {
        status = "duplicate_file";
        errors.push(`Same number as row ${seen.get(normalized)}`);
      } else if (existing.has(normalized)) {
        status = "duplicate_db";
        errors.push("Already in the team database");
      }
      if (!seen.has(normalized)) seen.set(normalized, i + 1);
    }
    rows.push({ row: i + 1, company_name, person_name, phone_number, normalized, status, errors });
  }

  const invalid = rows.filter((r) => r.status === "invalid").length;
  const duplicates = rows.filter((r) => r.status.startsWith("duplicate")).length;
  const importable = rows.filter((r) => r.status === "valid").length;
  return {
    fileName,
    totalRows: rows.length + emptyRows,
    emptyRows,
    valid: rows.length - invalid,
    invalid,
    duplicates,
    importable,
    rows,
  };
}

export function collectPhones(table: string[][]): string[] {
  const header = (table[0] ?? []).map((h) => norm(String(h)));
  const i = header.findIndex((h) => HEADER_ALIASES.phone_number.includes(h));
  if (i === -1) return [];
  const out = new Set<string>();
  for (const r of table.slice(1)) {
    const n = normalizePhone(String(r[i] ?? ""));
    if (n) out.add(n);
  }
  return [...out];
}
