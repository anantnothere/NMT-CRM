import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ArrowLeft, Database, Download } from "lucide-react";
import { PageHeader } from "@/components/ui/card";
import { buttonClass } from "@/components/ui/button";
import { MemberActions } from "@/components/admin/member-actions";
import { MemberProfileView } from "@/components/dashboard/member-profile";
import { requireAdmin, type Profile } from "@/lib/auth";
import { loadMemberPerformance } from "@/lib/member-data";
import { uuidSchema } from "@/lib/validation";

export const metadata: Metadata = { title: "Member profile" };

export default async function MemberProfilePage({ params }: PageProps<"/admin/members/[id]">) {
  const { supabase, profile: me } = await requireAdmin();
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) notFound();
  const { data: member } = await supabase
    .from("profiles")
    .select("id, full_name, email, role, approval_status, created_at, approved_at")
    .eq("id", id)
    .maybeSingle<Profile>();
  if (!member) notFound();
  const data = await loadMemberPerformance(supabase, id);

  return (
    <>
      <Link href="/admin/members" className="mb-3 inline-flex items-center gap-1.5 text-[13px] text-muted hover:text-navy">
        <ArrowLeft className="h-3.5 w-3.5" /> Team members
      </Link>
      <PageHeader title="Member profile" description="Individual calling statistics and conversions." />
      <MemberProfileView
        member={member}
        currentUserId={me.id}
        {...data}
        actions={
          <>
            <Link href={`/admin/database?owner=${member.id}`} className={buttonClass("outline", "sm")}>
              <Database className="h-3.5 w-3.5" /> Contacts / assign
            </Link>
            <a href={`/api/export?type=member&owner=${member.id}`} className={buttonClass("outline", "sm")}>
              <Download className="h-3.5 w-3.5" /> Export
            </a>
            <MemberActions id={member.id} name={member.full_name} status={member.approval_status} isSelf={member.id === me.id} />
          </>
        }
      />
    </>
  );
}
