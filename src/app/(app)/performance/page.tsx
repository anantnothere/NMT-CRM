import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/card";
import { MemberProfileView } from "@/components/dashboard/member-profile";
import { requireApproved } from "@/lib/auth";
import { loadMemberPerformance } from "@/lib/member-data";

export const metadata: Metadata = { title: "My Performance" };

export default async function PerformancePage() {
  const { supabase, profile } = await requireApproved();
  const data = await loadMemberPerformance(supabase, profile.id);
  return (
    <>
      <PageHeader title="My Performance" description="Your calling activity and conversions. Only you and the admin can see this." />
      <MemberProfileView member={profile} currentUserId={profile.id} {...data} />
    </>
  );
}
