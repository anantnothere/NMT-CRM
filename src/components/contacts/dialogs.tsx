"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowRight,
  CalendarCheck2,
  CalendarClock,
  CheckCircle2,
  Loader2,
  MessageSquareText,
  Phone,
  PhoneCall,
  Plus,
  RefreshCcw,
  Share2,
  UserCheck,
  Pencil,
  Upload,
} from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/input";
import { StatusBadge, StatusDot } from "./status";
import {
  addNoteAction,
  createContactAction,
  getContactHistoryAction,
  logCallAction,
  scheduleFollowUpAction,
  updateContactAction,
  type HistoryItem,
} from "@/app/actions/contacts";
import { STATUSES, STATUS_META, type SponsorshipStatus } from "@/lib/status";
import { formatDateTime, toLocalInputValue } from "@/lib/dates";
import { formatPhone } from "@/lib/phone";
import { cn } from "@/lib/utils";
import type { ContactRow } from "@/lib/types";

type Base = { open: boolean; onOpenChange: (v: boolean) => void };

/* ------------------------------------------------------------------ */
/* Add / edit contact                                                  */
/* ------------------------------------------------------------------ */
// Each dialog mounts its body only while open, so form state starts fresh every time.
export function ContactFormDialog(props: Base & { contact?: ContactRow | null }) {
  return props.open ? <ContactFormInner {...props} /> : null;
}

function ContactFormInner({ open, onOpenChange, contact }: Base & { contact?: ContactRow | null }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const editing = Boolean(contact);

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const input = {
      company_name: String(fd.get("company_name") ?? ""),
      person_name: String(fd.get("person_name") ?? ""),
      phone_number: String(fd.get("phone_number") ?? ""),
    };
    start(async () => {
      const res = editing ? await updateContactAction(contact!.id, input) : await createContactAction(input);
      if (!res.ok) {
        setErrors(res.fieldErrors ?? {});
        if (!res.fieldErrors) toast.error(res.error);
        return;
      }
      toast.success(editing ? "Contact updated" : `${input.company_name} added to your contacts`);
      onOpenChange(false);
      router.refresh();
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? "Edit contact" : "Add contact"}
      description={editing ? "Update the company, person or number." : "Add a sponsor lead to your list."}
    >
      <form id="contact-form" onSubmit={submit} className="space-y-4" noValidate>
        <Field label="Company name" htmlFor="company_name" error={errors.company_name}>
          <Input
            id="company_name"
            name="company_name"
            required
            autoFocus
            maxLength={200}
            defaultValue={contact?.company_name}
            placeholder="e.g. Tata Motors"
            aria-invalid={!!errors.company_name}
          />
        </Field>
        <Field label="Person name" htmlFor="person_name" error={errors.person_name}>
          <Input
            id="person_name"
            name="person_name"
            maxLength={150}
            defaultValue={contact?.person_name}
            placeholder="e.g. Rahul Sharma"
            aria-invalid={!!errors.person_name}
          />
        </Field>
        <Field
          label="Phone number"
          htmlFor="phone_number"
          error={errors.phone_number}
          hint="10-digit Indian numbers get +91 automatically. Include the country code for others."
        >
          <Input
            id="phone_number"
            name="phone_number"
            type="tel"
            inputMode="tel"
            required
            maxLength={30}
            defaultValue={contact?.phone_number}
            placeholder="9876543210"
            aria-invalid={!!errors.phone_number}
          />
        </Field>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" loading={pending}>
            {editing ? "Save changes" : "Add contact"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

/* ------------------------------------------------------------------ */
/* Status picker (big tiles)                                           */
/* ------------------------------------------------------------------ */
function StatusTiles({ value, onChange }: { value: SponsorshipStatus | null; onChange: (s: SponsorshipStatus | null) => void }) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Sponsorship status">
      {STATUSES.map((s) => {
        const active = value === s;
        return (
          <button
            type="button"
            key={s}
            role="radio"
            aria-checked={active}
            onClick={() => onChange(active ? null : s)}
            className={cn(
              "flex items-center gap-2 rounded-[10px] border px-3 py-2.5 text-left text-[13px] font-medium transition-all",
              active ? "border-primary bg-soft text-navy ring-2 ring-blue-100" : "border-line text-slate-600 hover:border-slate-300 hover:bg-slate-50",
            )}
          >
            <StatusDot status={s} className="h-3 w-3" />
            {STATUS_META[s].short}
          </button>
        );
      })}
    </div>
  );
}

function defaultFollowUp() {
  const d = new Date(Date.now() + 86400000);
  d.setMinutes(0, 0, 0);
  return toLocalInputValue(d).slice(0, 11) + "10:00";
}

/* ------------------------------------------------------------------ */
/* Log call outcome                                                    */
/* ------------------------------------------------------------------ */
export function LogCallDialog(props: Base & { contact: ContactRow | null }) {
  return props.open && props.contact ? <LogCallInner {...props} contact={props.contact} /> : null;
}

function LogCallInner({ open, onOpenChange, contact }: Base & { contact: ContactRow }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [status, setStatus] = useState<SponsorshipStatus | null>(null);
  const [outcome, setOutcome] = useState("");
  const [withFollowUp, setWithFollowUp] = useState(false);
  const [when, setWhen] = useState(defaultFollowUp);
  const [fuNote, setFuNote] = useState("");

  function save() {
    start(async () => {
      const res = await logCallAction({
        contactId: contact.id,
        outcome,
        status,
        followUpAt: withFollowUp ? when : undefined,
        followUpNote: fuNote,
      });
      if (!res.ok) return void toast.error(res.error);
      toast.success("Call logged", { description: status ? `Status set to ${STATUS_META[status].label}` : undefined });
      onOpenChange(false);
      router.refresh();
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="How did the call go?"
      description={`${contact.company_name}${contact.person_name ? " · " + contact.person_name : ""} · ${formatPhone(contact.phone_number)}`}
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Skip
          </Button>
          <Button onClick={save} loading={pending}>
            Save call log
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[13px] font-medium text-slate-700">Update status</span>
            <span className="text-xs text-muted">
              Currently <StatusBadge status={contact.sponsorship_status} className="ml-1 py-0.5" />
            </span>
          </div>
          <StatusTiles value={status} onChange={setStatus} />
        </div>
        <Field label="Call outcome / notes" htmlFor="outcome">
          <Textarea
            id="outcome"
            value={outcome}
            onChange={(e) => setOutcome(e.target.value)}
            maxLength={2000}
            rows={3}
            placeholder="e.g. Spoke to marketing head, asked us to email the deck."
          />
        </Field>
        <div className="rounded-xl border border-line p-3.5">
          <label className="flex cursor-pointer items-center gap-2.5 text-[13px] font-medium text-navy">
            <input
              type="checkbox"
              checked={withFollowUp}
              onChange={(e) => setWithFollowUp(e.target.checked)}
              className="h-4 w-4 rounded accent-[#2563EB]"
            />
            <CalendarClock className="h-4 w-4 text-primary" /> Schedule a follow-up
          </label>
          {withFollowUp ? (
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <Input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} aria-label="Follow-up date and time" />
              <Input value={fuNote} onChange={(e) => setFuNote(e.target.value)} maxLength={500} placeholder="What to follow up on" aria-label="Follow-up note" />
            </div>
          ) : null}
        </div>
        <p className="text-xs text-muted">
          NMT doesn’t record or track calls automatically — this log is what you enter here.
        </p>
      </div>
    </Dialog>
  );
}

/* ------------------------------------------------------------------ */
/* Schedule follow-up                                                  */
/* ------------------------------------------------------------------ */
export function FollowUpDialog(props: Base & { contact: ContactRow | null }) {
  return props.open && props.contact ? <FollowUpInner {...props} contact={props.contact} /> : null;
}

function FollowUpInner({ open, onOpenChange, contact }: Base & { contact: ContactRow }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [when, setWhen] = useState(defaultFollowUp);
  const [note, setNote] = useState("");

  const presets = [
    { label: "Tomorrow", days: 1 },
    { label: "In 3 days", days: 3 },
    { label: "Next week", days: 7 },
  ];

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Schedule follow-up"
      description={contact.company_name}
      footer={
        <>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            loading={pending}
            onClick={() =>
              start(async () => {
                const res = await scheduleFollowUpAction(contact.id, when, note);
                if (!res.ok) return void toast.error(res.error);
                toast.success("Follow-up scheduled");
                onOpenChange(false);
                router.refresh();
              })
            }
          >
            Schedule
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          {presets.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => {
                const d = new Date(Date.now() + p.days * 86400000);
                setWhen(toLocalInputValue(d).slice(0, 11) + "10:00");
              }}
              className="rounded-full border border-line px-3 py-1 text-xs font-medium text-slate-600 hover:border-primary hover:text-primary"
            >
              {p.label}
            </button>
          ))}
        </div>
        <Field label="Date & time" htmlFor="fu-when">
          <Input id="fu-when" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
        </Field>
        <Field label="Note" htmlFor="fu-note">
          <Input id="fu-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="e.g. Send sponsorship deck, confirm budget" />
        </Field>
      </div>
    </Dialog>
  );
}

/* ------------------------------------------------------------------ */
/* Add note                                                            */
/* ------------------------------------------------------------------ */
export function NoteDialog(props: Base & { contact: ContactRow | null }) {
  return props.open && props.contact ? <NoteInner {...props} contact={props.contact} /> : null;
}

function NoteInner({ open, onOpenChange, contact }: Base & { contact: ContactRow }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [note, setNote] = useState("");
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Add note"
      description={contact.company_name}
      footer={
        <>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            loading={pending}
            disabled={!note.trim()}
            onClick={() =>
              start(async () => {
                const res = await addNoteAction(contact.id, note);
                if (!res.ok) return void toast.error(res.error);
                toast.success("Note added");
                onOpenChange(false);
                router.refresh();
              })
            }
          >
            Save note
          </Button>
        </>
      }
    >
      <Textarea
        autoFocus
        value={note}
        onChange={(e) => setNote(e.target.value)}
        maxLength={2000}
        rows={5}
        placeholder="Anything the team should know about this lead…"
        aria-label="Note"
      />
      <div className="mt-1.5 text-right text-[11px] text-muted">{note.length}/2000</div>
    </Dialog>
  );
}

/* ------------------------------------------------------------------ */
/* History                                                             */
/* ------------------------------------------------------------------ */
const ACT_ICON: Record<string, React.ComponentType<{ className?: string }>> = {
  created: Plus,
  imported: Upload,
  call_initiated: Phone,
  call_logged: PhoneCall,
  status_changed: RefreshCcw,
  note: MessageSquareText,
  follow_up: CalendarClock,
  assigned: UserCheck,
  shared: Share2,
  updated: Pencil,
};

function historyTitle(h: HistoryItem) {
  switch (h.type) {
    case "created":
      return "Contact added";
    case "call_initiated":
      return "Opened dialer";
    case "call_logged":
      return "Call logged";
    case "status_changed":
      return "Status changed";
    case "note":
      return "Note";
    case "follow_up":
      return h.completed_at ? "Follow-up completed" : "Follow-up scheduled";
    case "assigned":
      return "Reassigned";
    case "shared":
      return "Shared";
    case "updated":
      return "Details edited";
    default:
      return h.type;
  }
}

export function HistoryDialog(props: Base & { contact: ContactRow | null }) {
  return props.open && props.contact ? <HistoryInner {...props} contact={props.contact} /> : null;
}

function HistoryInner({ open, onOpenChange, contact }: Base & { contact: ContactRow }) {
  const [items, setItems] = useState<HistoryItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    getContactHistoryAction(contact.id).then((res) => {
      if (!alive) return;
      if (res.ok) setItems(res.data ?? []);
      else setError(res.error);
    });
    return () => {
      alive = false;
    };
  }, [contact.id]);
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={contact.company_name} description="Activity, notes and follow-ups" size="lg">
      <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 p-3 text-[13px]">
        <StatusBadge status={contact.sponsorship_status} />
        <span className="text-slate-400">·</span>
        <span className="text-slate-600">{contact.person_name || "No contact person"}</span>
        <span className="text-slate-400">·</span>
        <span className="text-slate-600 tabular-nums">{formatPhone(contact.phone_number)}</span>
      </div>
      {error ? <p className="py-8 text-center text-sm text-red-600">{error}</p> : null}
      {!items && !error ? (
        <div className="flex justify-center py-12 text-muted">
          <Loader2 className="h-5 w-5 animate-spin" />
        </div>
      ) : null}
      {items && items.length === 0 ? <p className="py-10 text-center text-sm text-muted">No history yet.</p> : null}
      {items && items.length > 0 ? (
        <ol className="relative space-y-1">
          {items.map((h) => {
            const Icon = ACT_ICON[h.type] ?? (h.type === "follow_up" && h.completed_at ? CalendarCheck2 : CheckCircle2);
            return (
              <li key={`${h.kind}-${h.id}`} className="relative flex gap-3 rounded-xl px-2 py-2.5 hover:bg-slate-50">
                <span
                  className={cn(
                    "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
                    h.kind === "note" ? "bg-amber-50 text-amber-600" : h.kind === "follow_up" ? "bg-violet-50 text-violet-600" : "bg-soft text-primary",
                  )}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 text-[13px]">
                    <span className="font-semibold text-navy">{historyTitle(h)}</span>
                    <span className="text-muted">
                      by {h.by} · {formatDateTime(h.at)}
                    </span>
                  </div>
                  {h.type === "status_changed" && h.new_status ? (
                    <div className="mt-1.5 flex items-center gap-1.5">
                      {h.old_status ? <StatusBadge status={h.old_status} className="py-0.5" /> : null}
                      <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                      <StatusBadge status={h.new_status} className="py-0.5" />
                    </div>
                  ) : null}
                  {h.kind === "follow_up" && h.scheduled_at ? (
                    <div className="mt-0.5 text-[13px] text-slate-600">
                      Due {formatDateTime(h.scheduled_at)}
                      {h.completed_at ? ` · done ${formatDateTime(h.completed_at)}` : ""}
                    </div>
                  ) : null}
                  {h.text && h.type !== "status_changed" && h.type !== "created" ? (
                    <p className="mt-0.5 text-[13px] whitespace-pre-wrap text-slate-600">{h.text}</p>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ol>
      ) : null}
    </Dialog>
  );
}
