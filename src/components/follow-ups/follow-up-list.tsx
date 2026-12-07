"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, CalendarClock, Phone, Trash2 } from "lucide-react";
import { StatusBadge } from "@/components/contacts/status";
import { LogCallDialog } from "@/components/contacts/dialogs";
import { completeFollowUpAction, deleteFollowUpAction, callInitiatedAction } from "@/app/actions/contacts";
import { formatDateTime, relativeTime } from "@/lib/dates";
import { formatPhone, telHref } from "@/lib/phone";
import { cn } from "@/lib/utils";
import type { ContactRow } from "@/lib/types";
import type { SponsorshipStatus } from "@/lib/status";

export type FollowUpItem = {
  id: string;
  scheduled_at: string;
  note: string;
  completed_at: string | null;
  user_id: string;
  contact: {
    id: string;
    company_name: string;
    person_name: string;
    phone_number: string;
    sponsorship_status: SponsorshipStatus;
    owner_id: string;
  } | null;
};

export function FollowUpList({ items, view, currentUserId, isAdmin }: { items: FollowUpItem[]; view: string; currentUserId: string; isAdmin: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [busy, setBusy] = useState<string | null>(null);
  const [done, setDone] = useState<Set<string>>(new Set());
  const [callContact, setCallContact] = useState<ContactRow | null>(null);

  function complete(id: string) {
    setBusy(id);
    start(async () => {
      const res = await completeFollowUpAction(id);
      setBusy(null);
      if (!res.ok) return void toast.error(res.error);
      setDone((d) => new Set(d).add(id));
      toast.success("Follow-up completed 🎉");
      router.refresh();
    });
  }
  function remove(id: string) {
    setBusy(id);
    start(async () => {
      const res = await deleteFollowUpAction(id);
      setBusy(null);
      if (!res.ok) return void toast.error(res.error);
      toast.success("Follow-up removed");
      router.refresh();
    });
  }

  return (
    <>
      <ul className="divide-y divide-line">
        {items.map((f) => {
          if (!f.contact) return null;
          const c = f.contact;
          const overdue = !f.completed_at && new Date(f.scheduled_at) < new Date();
          const isDone = Boolean(f.completed_at) || done.has(f.id);
          return (
            <li key={f.id} className={cn("flex flex-col gap-3 px-4 py-4 transition-opacity sm:flex-row sm:items-center sm:px-5", done.has(f.id) && "opacity-50")}>
              <div className="flex min-w-0 flex-1 items-start gap-3">
                <span
                  className={cn(
                    "mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px]",
                    isDone ? "bg-emerald-50 text-emerald-600" : overdue ? "bg-red-50 text-red-600" : "bg-soft text-primary",
                  )}
                >
                  {isDone ? <Check className="h-[18px] w-[18px]" /> : <CalendarClock className="h-[18px] w-[18px]" />}
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-navy">{c.company_name}</span>
                    <StatusBadge status={c.sponsorship_status} className="px-2 py-0 text-[11px]" />
                  </div>
                  <div className="mt-0.5 text-[13px] text-slate-500">
                    {c.person_name || "—"} · <span className="tabular-nums">{formatPhone(c.phone_number)}</span>
                  </div>
                  {f.note ? <p className="mt-1 text-[13px] text-slate-700">{f.note}</p> : null}
                </div>
              </div>
              <div className="flex items-center gap-2 sm:justify-end">
                <div className={cn("mr-1 text-right text-xs", overdue ? "font-medium text-red-600" : "text-slate-500")}>
                  <div>{formatDateTime(f.scheduled_at)}</div>
                  <div className="text-slate-400">{f.completed_at ? `done ${relativeTime(f.completed_at)}` : overdue ? `overdue · ${relativeTime(f.scheduled_at)}` : ""}</div>
                </div>
                {!isDone ? (
                  <>
                    <a
                      href={telHref(c.phone_number)}
                      onClick={() => {
                        void callInitiatedAction(c.id);
                        setTimeout(
                          () =>
                            setCallContact({
                              ...c,
                              phone_normalized: c.phone_number,
                              created_at: "",
                              updated_at: "",
                              last_contacted_at: null,
                              follow_up_date: null,
                            }),
                          700,
                        );
                      }}
                      className="inline-flex h-8 items-center gap-1.5 rounded-[10px] border border-line bg-white px-3 text-[13px] font-medium text-navy hover:border-primary hover:text-primary"
                      aria-label={`Call ${c.company_name}`}
                    >
                      <Phone className="h-3.5 w-3.5" /> Call
                    </a>
                    <button
                      onClick={() => complete(f.id)}
                      disabled={pending && busy === f.id}
                      className="inline-flex h-8 items-center gap-1.5 rounded-[10px] bg-emerald-600 px-3 text-[13px] font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
                    >
                      <Check className="h-3.5 w-3.5" /> Done
                    </button>
                  </>
                ) : null}
                {(f.user_id === currentUserId || isAdmin) && view !== "completed" ? (
                  <button
                    onClick={() => remove(f.id)}
                    disabled={pending && busy === f.id}
                    className="rounded-lg p-2 text-slate-300 hover:bg-red-50 hover:text-red-600"
                    aria-label="Remove follow-up"
                    title="Remove follow-up"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
      <LogCallDialog open={!!callContact} onOpenChange={(v) => !v && setCallContact(null)} contact={callContact} />
    </>
  );
}
