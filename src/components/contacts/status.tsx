"use client";
import { Check, ChevronDown } from "lucide-react";
import { STATUS_META, STATUSES, type SponsorshipStatus } from "@/lib/status";
import { cn } from "@/lib/utils";
import { DropdownContent, DropdownItem, DropdownMenu, DropdownTrigger } from "@/components/ui/dropdown";

export function StatusDot({ status, className }: { status: SponsorshipStatus; className?: string }) {
  return <span className={cn("inline-block h-2.5 w-2.5 shrink-0 rounded-full", STATUS_META[status].dot, className)} />;
}

export function StatusBadge({ status, className }: { status: SponsorshipStatus; className?: string }) {
  const m = STATUS_META[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap ring-1 ring-inset",
        m.badge,
        className,
      )}
    >
      <StatusDot status={status} className="h-2 w-2" />
      {m.label}
    </span>
  );
}

/** Colour selector used directly in table rows. */
export function StatusSelect({
  value,
  onChange,
  disabled,
}: {
  value: SponsorshipStatus;
  onChange: (s: SponsorshipStatus) => void;
  disabled?: boolean;
}) {
  return (
    <DropdownMenu>
      <DropdownTrigger
        disabled={disabled}
        aria-label={`Status: ${STATUS_META[value].label}. Change status`}
        className="group inline-flex cursor-pointer items-center gap-1 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-60"
      >
        <StatusBadge status={value} className="transition-shadow group-hover:shadow-sm" />
        <ChevronDown className="h-3.5 w-3.5 text-slate-400 transition-colors group-hover:text-slate-600" />
      </DropdownTrigger>
      <DropdownContent align="start" className="w-60">
        {STATUSES.map((s) => (
          <DropdownItem key={s} onSelect={() => s !== value && onChange(s)} className="py-2">
            <StatusDot status={s} className="!h-3 !w-3" />
            <div className="min-w-0 flex-1">
              <div className="font-medium text-navy">{STATUS_META[s].label}</div>
              <div className="truncate text-[11px] text-slate-500">{STATUS_META[s].meaning}</div>
            </div>
            {s === value ? <Check className="!text-primary" /> : null}
          </DropdownItem>
        ))}
      </DropdownContent>
    </DropdownMenu>
  );
}

export function StatusLegend({ className }: { className?: string }) {
  return (
    <div className={cn("flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-600", className)}>
      {STATUSES.map((s) => (
        <div key={s} className="flex items-center gap-1.5" title={STATUS_META[s].meaning}>
          <StatusDot status={s} />
          <span className="font-medium text-navy">{STATUS_META[s].colorName}</span>
          <span className="text-slate-500">— {STATUS_META[s].label}</span>
        </div>
      ))}
    </div>
  );
}
