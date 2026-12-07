"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import {
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  History,
  MessageSquarePlus,
  MoreHorizontal,
  Pencil,
  Phone,
  Search,
  Share2,
  SlidersHorizontal,
  Trash2,
  UserCheck,
  X,
  Upload,
  Plus,
} from "lucide-react";
import { Button, buttonClass } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/card";
import { DropdownContent, DropdownItem, DropdownLabel, DropdownMenu, DropdownSeparator, DropdownTrigger } from "@/components/ui/dropdown";
import { StatusLegend, StatusSelect } from "./status";
import { ContactFormDialog, FollowUpDialog, HistoryDialog, LogCallDialog, NoteDialog } from "./dialogs";
import { callInitiatedAction, updateStatusAction } from "@/app/actions/contacts";
import { assignContactsAction, deleteContactsAction, shareContactsAction } from "@/app/actions/admin";
import { STATUSES, STATUS_META, type SponsorshipStatus } from "@/lib/status";
import { formatDate, formatDateTime, relativeTime } from "@/lib/dates";
import { formatPhone, telHref } from "@/lib/phone";
import { cn } from "@/lib/utils";
import type { ContactRow, MemberOption } from "@/lib/types";

const SORT_OPTIONS = [
  ["recent", "Recently added"],
  ["oldest", "Oldest first"],
  ["company", "Company name"],
  ["followup", "Follow-up date"],
  ["status", "Sponsorship status"],
] as const;

type Filters = { q: string; status: string; owner: string; from: string; to: string; sort: string; page: number; per: number };
type Dlg = "edit" | "call" | "followup" | "note" | "history" | null;

export function ContactsTable({
  rows,
  total,
  filters,
  counts,
  mode,
  members = [],
}: {
  rows: ContactRow[];
  total: number;
  filters: Filters;
  counts: Record<string, number>;
  mode: "mine" | "global";
  members?: MemberOption[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [navPending, startNav] = useTransition();
  const [search, setSearch] = useState(filters.q);
  const [showFilters, setShowFilters] = useState(Boolean(filters.from || filters.to || filters.owner));
  const [optimistic, setOptimistic] = useState<Record<string, SponsorshipStatus>>({});
  const [dialog, setDialog] = useState<Dlg>(null);
  const [active, setActive] = useState<ContactRow | null>(null);
  const [adding, setAdding] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const isGlobal = mode === "global";

  // Sync local state when the server sends new props (render-time, no effect).
  const [prevQ, setPrevQ] = useState(filters.q);
  if (prevQ !== filters.q) {
    setPrevQ(filters.q);
    setSearch(filters.q);
  }
  const [prevRows, setPrevRows] = useState(rows);
  if (prevRows !== rows) {
    setPrevRows(rows);
    setOptimistic({});
    setSelected(new Set());
  }

  function setParams(patch: Record<string, string | number | null>, resetPage = true) {
    const sp = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === "" || v === "all") sp.delete(k);
      else sp.set(k, String(v));
    }
    if (resetPage && !("page" in patch)) sp.delete("page");
    startNav(() => router.replace(`${pathname}${sp.toString() ? "?" + sp.toString() : ""}`, { scroll: false }));
  }

  // Debounced search
  useEffect(() => {
    if (search === filters.q) return;
    const t = setTimeout(() => setParams({ q: search.trim() || null }), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const pages = Math.max(1, Math.ceil(total / filters.per));
  const startIdx = total === 0 ? 0 : (filters.page - 1) * filters.per + 1;
  const endIdx = Math.min(total, filters.page * filters.per);
  const statusOf = (c: ContactRow) => optimistic[c.id] ?? c.sponsorship_status;
  const hasFilters = Boolean(filters.q || filters.status !== "all" || filters.owner || filters.from || filters.to);

  async function changeStatus(c: ContactRow, s: SponsorshipStatus) {
    const prev = statusOf(c);
    setOptimistic((o) => ({ ...o, [c.id]: s }));
    const res = await updateStatusAction(c.id, s);
    if (!res.ok) {
      setOptimistic((o) => ({ ...o, [c.id]: prev }));
      toast.error(res.error);
      return;
    }
    toast.success(`${c.company_name} → ${STATUS_META[s].label}`);
    router.refresh();
  }

  function open(d: Dlg, c: ContactRow) {
    setActive({ ...c, sponsorship_status: statusOf(c) });
    setDialog(d);
  }

  function onCall(c: ContactRow) {
    void callInitiatedAction(c.id);
    // Give the OS dialer a moment to open, then prompt for the outcome.
    setTimeout(() => open("call", c), 700);
  }

  const allOnPage = rows.length > 0 && rows.every((r) => selected.has(r.id));

  const tabs = useMemo(
    () => [
      { key: "all", label: "All Contacts", count: counts.total ?? 0 },
      ...STATUSES.map((s) => ({ key: s, label: s === "positive" ? "Positive Leads" : STATUS_META[s].label, count: counts[s] ?? 0, status: s })),
    ],
    [counts],
  );

  return (
    <div className="space-y-4">
      {/* Status filter tabs */}
      <div className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1" role="tablist" aria-label="Filter by status">
        {tabs.map((t) => {
          const on = filters.status === t.key;
          return (
            <button
              key={t.key}
              role="tab"
              aria-selected={on}
              onClick={() => setParams({ status: t.key })}
              className={cn(
                "flex shrink-0 items-center gap-2 rounded-[10px] border px-3 py-1.5 text-[13px] font-medium transition-colors",
                on ? "border-navy bg-navy text-white" : "border-line bg-white text-slate-600 hover:border-slate-300 hover:text-navy",
              )}
            >
              {"status" in t && t.status ? (
                <span className={cn("h-2.5 w-2.5 rounded-full", STATUS_META[t.status].dot, on && t.status === "not_contacted" && "ring-white/60")} />
              ) : null}
              {t.label}
              <span className={cn("rounded-md px-1.5 text-[11px] tabular-nums", on ? "bg-white/15" : "bg-slate-100 text-slate-500")}>{t.count}</span>
            </button>
          );
        })}
      </div>

      <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-card">
        {/* Toolbar */}
        <div className="flex flex-col gap-3 border-b border-line p-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by company, person or phone…"
              className="pl-9"
              aria-label="Search contacts"
            />
            {search ? (
              <button
                onClick={() => setSearch("")}
                className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-navy"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>
          <div className="flex items-center gap-2">
            <Select value={filters.sort} onChange={(e) => setParams({ sort: e.target.value === "recent" ? null : e.target.value })} aria-label="Sort by" className="w-auto min-w-44">
              {SORT_OPTIONS.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </Select>
            <Button variant={showFilters ? "soft" : "outline"} onClick={() => setShowFilters((s) => !s)} aria-expanded={showFilters}>
              <SlidersHorizontal className="h-4 w-4" />
              <span className="hidden sm:inline">Filters</span>
            </Button>
          </div>
        </div>

        {showFilters ? (
          <div className="flex flex-wrap items-end gap-3 border-b border-line bg-slate-50/60 px-3 py-3">
            <label className="text-xs font-medium text-slate-600">
              Added from
              <Input type="date" value={filters.from} onChange={(e) => setParams({ from: e.target.value || null })} className="mt-1 w-40" />
            </label>
            <label className="text-xs font-medium text-slate-600">
              Added to
              <Input type="date" value={filters.to} onChange={(e) => setParams({ to: e.target.value || null })} className="mt-1 w-40" />
            </label>
            {isGlobal ? (
              <label className="text-xs font-medium text-slate-600">
                Assigned member
                <Select value={filters.owner} onChange={(e) => setParams({ owner: e.target.value || null })} className="mt-1 w-52">
                  <option value="">All members</option>
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.full_name}
                    </option>
                  ))}
                </Select>
              </label>
            ) : null}
            {hasFilters ? (
              <Button variant="ghost" size="sm" onClick={() => startNav(() => router.replace(pathname))} className="mb-0.5">
                <X className="h-3.5 w-3.5" /> Clear all
              </Button>
            ) : null}
          </div>
        ) : null}

        {/* Bulk bar */}
        {isGlobal && selected.size > 0 ? (
          <BulkBar ids={[...selected]} members={members} onDone={() => setSelected(new Set())} />
        ) : null}

        <div className={cn("relative transition-opacity", navPending && "opacity-60")}>
          {navPending ? <div className="absolute inset-x-0 top-0 h-0.5 animate-pulse bg-primary" /> : null}

          {rows.length === 0 ? (
            hasFilters ? (
              <EmptyState
                icon={<Search className="h-5 w-5" />}
                title="No contacts match your filters"
                description="Try a different search term or clear the filters."
                action={
                  <Button variant="outline" onClick={() => startNav(() => router.replace(pathname))}>
                    Clear filters
                  </Button>
                }
              />
            ) : (
              <EmptyState
                mascot
                title={isGlobal ? "The team database is empty" : "No contacts yet, gng"}
                description="Import your sponsor list from Excel/CSV or add a contact manually to get started."
                action={
                  <div className="flex flex-wrap justify-center gap-2">
                    <Link href="/contacts/import" className={buttonClass("primary")}>
                      <Upload className="h-4 w-4" /> Import contacts
                    </Link>
                    <Button variant="outline" onClick={() => setAdding(true)}>
                      <Plus className="h-4 w-4" /> Add manually
                    </Button>
                  </div>
                }
              />
            )
          ) : (
            <>
              {/* Desktop table */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full text-left text-[13.5px]">
                  <thead>
                    <tr className="border-b border-line bg-slate-50/70 text-[11.5px] font-semibold tracking-wide text-slate-500 uppercase">
                      {isGlobal ? (
                        <th className="w-10 py-2.5 pl-4">
                          <input
                            type="checkbox"
                            aria-label="Select all on this page"
                            checked={allOnPage}
                            onChange={(e) =>
                              setSelected((s) => {
                                const n = new Set(s);
                                rows.forEach((r) => (e.target.checked ? n.add(r.id) : n.delete(r.id)));
                                return n;
                              })
                            }
                            className="h-4 w-4 rounded accent-[#2563EB]"
                          />
                        </th>
                      ) : null}
                      <th className="py-2.5 pr-3 pl-4">Company</th>
                      <th className="px-3 py-2.5">Person</th>
                      <th className="px-3 py-2.5">Phone</th>
                      <th className="px-3 py-2.5">Status</th>
                      {isGlobal ? <th className="px-3 py-2.5">Owner</th> : null}
                      <th className="px-3 py-2.5">Last contacted</th>
                      <th className="px-3 py-2.5">Follow-up</th>
                      <th className="py-2.5 pr-4 pl-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {rows.map((c) => (
                      <tr key={c.id} className={cn("group transition-colors hover:bg-blue-50/40", selected.has(c.id) && "bg-blue-50/60")}>
                        {isGlobal ? (
                          <td className="py-3 pl-4">
                            <input
                              type="checkbox"
                              aria-label={`Select ${c.company_name}`}
                              checked={selected.has(c.id)}
                              onChange={(e) =>
                                setSelected((s) => {
                                  const n = new Set(s);
                                  if (e.target.checked) n.add(c.id);
                                  else n.delete(c.id);
                                  return n;
                                })
                              }
                              className="h-4 w-4 rounded accent-[#2563EB]"
                            />
                          </td>
                        ) : null}
                        <td className="max-w-64 py-3 pr-3 pl-4">
                          <div className="flex items-center gap-3">
                            <CompanyAvatar name={c.company_name} />
                            <span className="truncate font-medium text-navy" title={c.company_name}>
                              {c.company_name}
                            </span>
                          </div>
                        </td>
                        <td className="max-w-48 truncate px-3 py-3 text-slate-600">{c.person_name || <span className="text-slate-300">—</span>}</td>
                        <td className="px-3 py-3 whitespace-nowrap text-slate-700 tabular-nums">{formatPhone(c.phone_number)}</td>
                        <td className="px-3 py-3">
                          <StatusSelect value={statusOf(c)} onChange={(s) => changeStatus(c, s)} />
                        </td>
                        {isGlobal ? <td className="max-w-40 truncate px-3 py-3 text-slate-600">{c.owner?.full_name ?? "—"}</td> : null}
                        <td className="px-3 py-3 whitespace-nowrap text-slate-500" title={c.last_contacted_at ? formatDateTime(c.last_contacted_at) : undefined}>
                          {c.last_contacted_at ? relativeTime(c.last_contacted_at) : <span className="text-slate-300">Never</span>}
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap">
                          <FollowUpCell date={c.follow_up_date} />
                        </td>
                        <td className="py-3 pr-4 pl-3">
                          <RowActions c={c} onCall={onCall} open={open} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile cards */}
              <ul className="divide-y divide-line md:hidden">
                {rows.map((c) => (
                  <li key={c.id} className="px-4 py-3.5 active:bg-slate-50/80">
                    <div className="flex items-start gap-3">
                      {isGlobal ? (
                        <input
                          type="checkbox"
                          aria-label={`Select ${c.company_name}`}
                          checked={selected.has(c.id)}
                          onChange={(e) =>
                            setSelected((s) => {
                              const n = new Set(s);
                              if (e.target.checked) n.add(c.id);
                              else n.delete(c.id);
                              return n;
                            })
                          }
                          className="mt-3 h-4 w-4 rounded accent-[#2563EB]"
                        />
                      ) : null}
                      <button type="button" onClick={() => open("history", c)} className="flex min-w-0 flex-1 items-start gap-3 text-left" aria-label={`Open ${c.company_name} history`}>
                      <CompanyAvatar name={c.company_name} />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[15px] font-semibold text-navy">{c.company_name}</div>
                        <div className="truncate text-[13px] text-slate-500">
                          {c.person_name || "—"} · <span className="tabular-nums">{formatPhone(c.phone_number)}</span>
                        </div>
                        {isGlobal && c.owner ? <div className="mt-0.5 text-xs text-slate-400">Owner: {c.owner.full_name}</div> : null}
                      </div>
                      </button>
                      <a
                        href={telHref(c.phone_number)}
                        onClick={() => onCall(c)}
                        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary text-white shadow-md shadow-blue-600/30 transition-transform active:scale-90"
                        aria-label={`Call ${c.company_name}`}
                      >
                        <Phone className="h-[18px] w-[18px]" />
                      </a>
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-2">
                      <StatusSelect value={statusOf(c)} onChange={(s) => changeStatus(c, s)} />
                      <div className="flex items-center gap-2">
                        <FollowUpCell date={c.follow_up_date} hideEmpty />
                        <MoreMenu c={c} open={open} />
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>

        {/* Pagination */}
        {total > 0 ? (
          <div className="flex flex-col items-center justify-between gap-3 border-t border-line px-4 py-3 text-[13px] text-slate-500 sm:flex-row">
            <div>
              Showing <span className="font-medium text-navy tabular-nums">{startIdx}</span>–
              <span className="font-medium text-navy tabular-nums">{endIdx}</span> of{" "}
              <span className="font-medium text-navy tabular-nums">{total.toLocaleString("en-IN")}</span>
            </div>
            <div className="flex items-center gap-2">
              <Select value={filters.per} onChange={(e) => setParams({ per: e.target.value === "25" ? null : e.target.value })} className="h-8 w-auto text-[13px]" aria-label="Rows per page">
                {[25, 50, 100].map((n) => (
                  <option key={n} value={n}>
                    {n} / page
                  </option>
                ))}
              </Select>
              <Button
                variant="outline"
                size="icon-sm"
                disabled={filters.page <= 1}
                onClick={() => setParams({ page: filters.page - 1 > 1 ? filters.page - 1 : null }, false)}
                aria-label="Previous page"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="tabular-nums">
                {filters.page} / {pages}
              </span>
              <Button
                variant="outline"
                size="icon-sm"
                disabled={filters.page >= pages}
                onClick={() => setParams({ page: filters.page + 1 }, false)}
                aria-label="Next page"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        ) : null}
      </div>

      <StatusLegend className="px-1" />

      <ContactFormDialog open={adding} onOpenChange={setAdding} />
      <ContactFormDialog open={dialog === "edit"} onOpenChange={(v) => !v && setDialog(null)} contact={active} />
      <LogCallDialog open={dialog === "call"} onOpenChange={(v) => !v && setDialog(null)} contact={active} />
      <FollowUpDialog open={dialog === "followup"} onOpenChange={(v) => !v && setDialog(null)} contact={active} />
      <NoteDialog open={dialog === "note"} onOpenChange={(v) => !v && setDialog(null)} contact={active} />
      <HistoryDialog open={dialog === "history"} onOpenChange={(v) => !v && setDialog(null)} contact={active} />
    </div>
  );
}

function CompanyAvatar({ name }: { name: string }) {
  const palette = ["bg-blue-50 text-blue-700", "bg-indigo-50 text-indigo-700", "bg-sky-50 text-sky-700", "bg-slate-100 text-slate-700", "bg-cyan-50 text-cyan-700"];
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return (
    <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] text-[13px] font-semibold", palette[h % palette.length])}>
      {name.trim()[0]?.toUpperCase() ?? "?"}
    </span>
  );
}

function FollowUpCell({ date, hideEmpty }: { date: string | null; hideEmpty?: boolean }) {
  if (!date) return hideEmpty ? null : <span className="text-slate-300">—</span>;
  const d = new Date(date);
  const now = new Date();
  const overdue = d < now;
  const soon = !overdue && d.getTime() - now.getTime() < 86400000;
  return (
    <span
      title={formatDateTime(date)}
      className={cn(
        "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium",
        overdue ? "bg-red-50 text-red-700" : soon ? "bg-amber-50 text-amber-800" : "bg-slate-100 text-slate-600",
      )}
    >
      <CalendarClock className="h-3 w-3" />
      {overdue ? "Overdue · " : ""}
      {formatDate(date)}
    </span>
  );
}

function RowActions({ c, onCall, open }: { c: ContactRow; onCall: (c: ContactRow) => void; open: (d: Dlg, c: ContactRow) => void }) {
  return (
    <div className="flex items-center justify-end gap-1.5">
      <a
        href={telHref(c.phone_number)}
        onClick={() => onCall(c)}
        className="inline-flex h-8 items-center gap-1.5 rounded-[10px] bg-primary px-3 text-[13px] font-medium text-white shadow-sm shadow-blue-600/20 transition-colors hover:bg-primary-hover"
        aria-label={`Call ${c.company_name} at ${c.phone_number}`}
      >
        <Phone className="h-3.5 w-3.5" /> Call
      </a>
      <button
        onClick={() => open("followup", c)}
        className="hidden rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-navy xl:inline-flex"
        aria-label="Schedule follow-up"
        title="Schedule follow-up"
      >
        <CalendarClock className="h-4 w-4" />
      </button>
      <MoreMenu c={c} open={open} />
    </div>
  );
}

function MoreMenu({ c, open }: { c: ContactRow; open: (d: Dlg, c: ContactRow) => void }) {
  return (
    <DropdownMenu>
      <DropdownTrigger className="rounded-lg p-2 text-slate-400 transition-colors outline-none hover:bg-slate-100 hover:text-navy focus-visible:ring-2 focus-visible:ring-primary" aria-label={`More actions for ${c.company_name}`}>
        <MoreHorizontal className="h-4 w-4" />
      </DropdownTrigger>
      <DropdownContent>
        <DropdownItem onSelect={() => open("call", c)}>
          <Phone /> Log call outcome
        </DropdownItem>
        <DropdownItem onSelect={() => open("followup", c)}>
          <CalendarClock /> Schedule follow-up
        </DropdownItem>
        <DropdownItem onSelect={() => open("note", c)}>
          <MessageSquarePlus /> Add note
        </DropdownItem>
        <DropdownItem onSelect={() => open("history", c)}>
          <History /> View history
        </DropdownItem>
        <DropdownSeparator />
        <DropdownItem onSelect={() => open("edit", c)}>
          <Pencil /> Edit contact
        </DropdownItem>
      </DropdownContent>
    </DropdownMenu>
  );
}

function BulkBar({ ids, members, onDone }: { ids: string[]; members: MemberOption[]; onDone: () => void }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [mode, setMode] = useState<"assign" | "share" | "delete" | null>(null);
  const [member, setMember] = useState("");

  function run() {
    start(async () => {
      const res =
        mode === "delete" ? await deleteContactsAction(ids) : mode === "assign" ? await assignContactsAction(ids, member) : await shareContactsAction(ids, member);
      if (!res.ok) return void toast.error(res.error);
      const n = res.data?.count ?? 0;
      toast.success(mode === "delete" ? `Deleted ${n} contact${n === 1 ? "" : "s"}` : mode === "assign" ? `Reassigned ${n} contact${n === 1 ? "" : "s"}` : `Shared ${n} contact${n === 1 ? "" : "s"}`);
      setMode(null);
      onDone();
      router.refresh();
    });
  }

  return (
    <div className="animate-fade-in flex flex-wrap items-center gap-2 border-b border-line bg-navy px-4 py-2.5 text-white">
      <span className="text-[13px] font-medium">{ids.length} selected</span>
      <div className="ml-auto flex flex-wrap gap-2">
        <DropdownMenu>
          <DropdownTrigger className="inline-flex h-8 items-center gap-1.5 rounded-[10px] bg-white/10 px-3 text-[13px] font-medium hover:bg-white/20">
            <UserCheck className="h-3.5 w-3.5" /> Assign / share
          </DropdownTrigger>
          <DropdownContent>
            <DropdownLabel>Selected contacts</DropdownLabel>
            <DropdownItem onSelect={() => { setMember(""); setMode("assign"); }}>
              <UserCheck /> Reassign to member…
            </DropdownItem>
            <DropdownItem onSelect={() => { setMember(""); setMode("share"); }}>
              <Share2 /> Share with member…
            </DropdownItem>
          </DropdownContent>
        </DropdownMenu>
        <button onClick={() => setMode("delete")} className="inline-flex h-8 items-center gap-1.5 rounded-[10px] bg-red-500/90 px-3 text-[13px] font-medium hover:bg-red-500">
          <Trash2 className="h-3.5 w-3.5" /> Delete
        </button>
        <button onClick={onDone} className="inline-flex h-8 items-center rounded-[10px] px-2 text-[13px] text-blue-100 hover:text-white" aria-label="Clear selection">
          <X className="h-4 w-4" />
        </button>
      </div>

      <ConfirmDialog
        open={mode === "delete"}
        onOpenChange={(v) => !v && setMode(null)}
        title={`Delete ${ids.length} contact${ids.length === 1 ? "" : "s"}?`}
        description="This permanently removes the contacts with their notes, follow-ups and history. This action is logged and cannot be undone."
        confirmLabel="Delete permanently"
        destructive
        loading={pending}
        onConfirm={run}
      />
      <Dialog
        open={mode === "assign" || mode === "share"}
        onOpenChange={(v) => !v && setMode(null)}
        title={mode === "assign" ? "Reassign contacts" : "Share contacts"}
        description={
          mode === "assign"
            ? `Move ${ids.length} contact${ids.length === 1 ? "" : "s"} to another member. They become the owner.`
            : `Give another member access to ${ids.length} contact${ids.length === 1 ? "" : "s"}. The owner stays the same.`
        }
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setMode(null)}>
              Cancel
            </Button>
            <Button disabled={!member} loading={pending} onClick={run}>
              {mode === "assign" ? "Reassign" : "Share"}
            </Button>
          </>
        }
      >
        <Select value={member} onChange={(e) => setMember(e.target.value)} aria-label="Member">
          <option value="">Choose a member…</option>
          {members.map((m) => (
            <option key={m.id} value={m.id}>
              {m.full_name}
            </option>
          ))}
        </Select>
      </Dialog>
    </div>
  );
}

export function AddContactButton({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)} className={className}>
        <Plus className="h-4 w-4" /> Add Contact
      </Button>
      <ContactFormDialog open={open} onOpenChange={setOpen} />
    </>
  );
}
