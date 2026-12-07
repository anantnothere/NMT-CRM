import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/ui/card";
import { ImportWizard } from "@/components/import/import-wizard";
import { requireApproved } from "@/lib/auth";

export const metadata: Metadata = { title: "Import Contacts" };

export default async function ImportPage() {
  await requireApproved();
  return (
    <>
      <Link href="/contacts" className="mb-3 inline-flex items-center gap-1.5 text-[13px] text-muted hover:text-navy">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to contacts
      </Link>
      <PageHeader title="Import Contacts" description="Upload an Excel or CSV file, preview every row, then confirm the import." />
      <ImportWizard />
    </>
  );
}
