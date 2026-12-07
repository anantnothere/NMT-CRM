import { apiSession, json } from "@/lib/api";
import { analyse, collectPhones, ImportError, readTable } from "@/lib/import";
import { MAX_IMPORT_FILE_BYTES } from "@/lib/env";

export async function POST(request: Request) {
  const s = await apiSession();
  if ("error" in s) return s.error;

  const len = Number(request.headers.get("content-length") ?? 0);
  if (len > MAX_IMPORT_FILE_BYTES + 64 * 1024) return json({ error: "File is larger than 5 MB." }, 413);

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return json({ error: "Upload a .csv or .xlsx file." }, 400);
  }
  const file = form.get("file");
  if (!(file instanceof File)) return json({ error: "No file uploaded." }, 400);
  if (file.size === 0) return json({ error: "The file is empty." }, 400);
  if (file.size > MAX_IMPORT_FILE_BYTES) return json({ error: "File is larger than 5 MB." }, 413);
  if (!/\.(csv|xlsx)$/i.test(file.name)) return json({ error: "Only .csv and .xlsx files are supported." }, 415);

  try {
    const table = await readTable(file);
    if (table.length < 2) return json({ error: "The file has no contact rows below the header." }, 422);

    // Look up which numbers already exist in the team database (phones only).
    const phones = collectPhones(table);
    const existing = new Set<string>();
    for (let i = 0; i < phones.length; i += 1000) {
      const { data, error } = await s.supabase.rpc("existing_phones", { p_phones: phones.slice(i, i + 1000) });
      if (error) throw error;
      for (const p of (data ?? []) as string[]) existing.add(p);
    }
    return json(analyse(table, file.name.slice(0, 120), existing));
  } catch (e) {
    if (e instanceof ImportError) return json({ error: e.message }, 422);
    console.error("[import/preview]", e);
    return json({ error: "We couldn't read this file. Check the format and try again." }, 500);
  }
}
