import Link from "next/link";
import type { Metadata } from "next";
import { Download, Upload } from "lucide-react";
import { PageHeader } from "@/components/ui/card";
import { buttonClass } from "@/components/ui/button";
import { AddContactButton, ContactsTable } from "@/components/contacts/contacts-table";
import { requireApproved } from "@/lib/auth";
import { fetchContacts, fetchStats, parseFilters } from "@/lib/queries";

export const metadata: Metadata = { title: "Contacts" };

export default async function ContactsPage({ searchParams }: PageProps<"/contacts">) {
  const { supabase, profile } = await requireApproved();
  const filters = parseFilters(await searchParams);
  const isAdmin = profile.role === "admin";
  const [{ rows, total }, stats] = await Promise.all([
    // Admins see everyone's contacts in the Global Database; here, only their own.
    fetchContacts(supabase, filters, { mineOnly: isAdmin ? profile.id : undefined }),
    fetchStats(supabase, "mine"),
  ]);

  return (
    <>
      <PageHeader
        title="Contacts"
        description={isAdmin ? "Contacts you own. Use the Global Database to see the whole team." : "Your assigned and shared sponsor leads."}
        actions={
          <>
            <a href="/api/export?type=mine" className={buttonClass("outline", "md", "max-sm:flex-1")}>
              <Download className="h-4 w-4" /> Export
            </a>
            <Link href="/contacts/import" className={buttonClass("outline", "md", "max-sm:flex-1")}>
              <Upload className="h-4 w-4" /> Import<span className="hidden sm:inline">&nbsp;Contacts</span>
            </Link>
            <AddContactButton className="max-lg:hidden" />
          </>
        }
      />
      <ContactsTable rows={rows} total={total} filters={filters} counts={stats as unknown as Record<string, number>} mode="mine" />
    </>
  );
}
