import type { Metadata } from "next";
import { Download } from "lucide-react";
import { PageHeader } from "@/components/ui/card";
import { buttonClass } from "@/components/ui/button";
import { AddContactButton, ContactsTable } from "@/components/contacts/contacts-table";
import { requireAdmin } from "@/lib/auth";
import { fetchContacts, fetchMemberNames, fetchStats, parseFilters } from "@/lib/queries";

export const metadata: Metadata = { title: "Global Database" };

export default async function GlobalDatabasePage({ searchParams }: PageProps<"/admin/database">) {
  const { supabase } = await requireAdmin();
  const filters = parseFilters(await searchParams);
  const [{ rows, total }, stats, members] = await Promise.all([
    fetchContacts(supabase, filters, { withOwner: true }),
    fetchStats(supabase, "all"),
    fetchMemberNames(supabase),
  ]);
  const exportHref = `/api/export?type=all${filters.owner ? `&owner=${encodeURIComponent(filters.owner)}` : ""}${filters.status !== "all" ? `&status=${filters.status}` : ""}`;

  return (
    <>
      <PageHeader
        title="Global Database"
        description="Every contact across the team. Select rows to reassign, share or delete."
        actions={
          <>
            <a href={exportHref} className={buttonClass("outline", "md", "max-sm:flex-1")}>
              <Download className="h-4 w-4" /> Export {filters.owner || filters.status !== "all" ? "filtered" : "all"}
            </a>
            <AddContactButton className="max-lg:hidden" />
          </>
        }
      />
      <ContactsTable
        rows={rows}
        total={total}
        filters={filters}
        counts={stats as unknown as Record<string, number>}
        mode="global"
        members={members.list}
      />
    </>
  );
}
