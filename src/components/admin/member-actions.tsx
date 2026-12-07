"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Ban, Check, Eye, MoreHorizontal, RotateCcw, UserCheck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { DropdownContent, DropdownItem, DropdownMenu, DropdownSeparator, DropdownTrigger } from "@/components/ui/dropdown";
import { setMemberStatusAction } from "@/app/actions/admin";

type Status = "pending" | "approved" | "rejected" | "suspended";
type Target = "approved" | "rejected" | "suspended";

const LABEL: Record<Target, string> = { approved: "approve", rejected: "reject", suspended: "suspend" };

export function MemberActions({ id, name, status, isSelf, compact }: { id: string; name: string; status: Status; isSelf?: boolean; compact?: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [confirm, setConfirm] = useState<Target | null>(null);

  function run(target: Target) {
    start(async () => {
      const res = await setMemberStatusAction(id, target);
      if (!res.ok) return void toast.error(res.error);
      toast.success(
        target === "approved" ? (status === "pending" ? `${name} approved — welcome to NMT!` : `${name} reactivated`) : target === "rejected" ? `${name}'s registration rejected` : `${name} suspended`,
      );
      setConfirm(null);
      router.refresh();
    });
  }

  if (isSelf) {
    return compact ? (
      <Link href={`/admin/members/${id}`} className="text-[13px] font-medium text-primary hover:underline">
        View
      </Link>
    ) : null;
  }

  return (
    <div className="flex items-center justify-end gap-1.5">
      {status === "pending" ? (
        <>
          <Button size="sm" onClick={() => run("approved")} loading={pending && !confirm}>
            <Check className="h-3.5 w-3.5" /> Approve
          </Button>
          <Button size="sm" variant="outline" onClick={() => setConfirm("rejected")}>
            <X className="h-3.5 w-3.5" /> Reject
          </Button>
        </>
      ) : null}
      {status === "suspended" || status === "rejected" ? (
        <Button size="sm" variant="soft" onClick={() => run("approved")} loading={pending && !confirm}>
          <RotateCcw className="h-3.5 w-3.5" /> {status === "rejected" ? "Approve" : "Reactivate"}
        </Button>
      ) : null}
      {!compact && status === "approved" ? (
        <Button size="sm" variant="outline" onClick={() => setConfirm("suspended")}>
          <Ban className="h-3.5 w-3.5" /> Suspend
        </Button>
      ) : null}
      {compact ? (
        <DropdownMenu>
          <DropdownTrigger className="rounded-lg p-2 text-slate-400 outline-none hover:bg-slate-100 hover:text-navy" aria-label={`More actions for ${name}`}>
            <MoreHorizontal className="h-4 w-4" />
          </DropdownTrigger>
          <DropdownContent>
            <DropdownItem asChild>
              <Link href={`/admin/members/${id}`}>
                <Eye /> View profile
              </Link>
            </DropdownItem>
            <DropdownItem asChild>
              <Link href={`/admin/database?owner=${id}`}>
                <UserCheck /> View / assign contacts
              </Link>
            </DropdownItem>
            {status === "approved" ? (
              <>
                <DropdownSeparator />
                <DropdownItem danger onSelect={() => setConfirm("suspended")}>
                  <Ban /> Suspend member
                </DropdownItem>
              </>
            ) : null}
          </DropdownContent>
        </DropdownMenu>
      ) : null}

      <ConfirmDialog
        open={!!confirm}
        onOpenChange={(v) => !v && setConfirm(null)}
        title={confirm ? `${LABEL[confirm][0]!.toUpperCase()}${LABEL[confirm].slice(1)} ${name}?` : ""}
        description={
          confirm === "suspended"
            ? "They will immediately lose access to the CRM. Their contacts stay in the database and can be reassigned. You can reactivate them later."
            : "They won't be able to access the CRM. You can approve them later if needed."
        }
        confirmLabel={confirm ? LABEL[confirm][0]!.toUpperCase() + LABEL[confirm].slice(1) : ""}
        destructive
        loading={pending}
        onConfirm={() => confirm && run(confirm)}
      />
    </div>
  );
}
