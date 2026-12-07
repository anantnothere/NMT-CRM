import { z } from "zod";
import { revalidatePath } from "next/cache";
import { apiSession, json } from "@/lib/api";
import { contactInputSchema } from "@/lib/validation";
import { MAX_IMPORT_ROWS } from "@/lib/env";

const bodySchema = z.object({ rows: z.array(z.unknown()).min(1).max(MAX_IMPORT_ROWS) });

export async function POST(request: Request) {
  const s = await apiSession();
  if ("error" in s) return s.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid request." }, 400);
  }
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) return json({ error: `Send between 1 and ${MAX_IMPORT_ROWS} rows.` }, 400);

  // Re-validate every row on the server — never trust the preview.
  const rows: z.infer<typeof contactInputSchema>[] = [];
  let rejected = 0;
  for (const r of parsed.data.rows) {
    const v = contactInputSchema.safeParse(r);
    if (v.success) rows.push(v.data);
    else rejected++;
  }
  if (!rows.length) return json({ error: "None of the rows are valid." }, 422);

  let inserted = 0;
  let skipped = 0;
  const duplicates: string[] = [];
  for (let i = 0; i < rows.length; i += 1000) {
    const { data, error } = await s.supabase.rpc("import_contacts", { p_rows: rows.slice(i, i + 1000) });
    if (error) {
      console.error("[import/commit]", error.message);
      return json({ error: "Import failed. No further rows were imported.", inserted }, 500);
    }
    const d = data as { inserted: number; skipped: number; duplicates: string[] };
    inserted += d.inserted;
    skipped += d.skipped;
    duplicates.push(...(d.duplicates ?? []));
  }
  revalidatePath("/", "layout");
  return json({ inserted, skipped: skipped + rejected, duplicates });
}
