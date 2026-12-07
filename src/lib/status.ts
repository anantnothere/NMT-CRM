export const STATUSES = ["not_contacted", "rejected", "on_hold", "positive", "sponsored"] as const;
export type SponsorshipStatus = (typeof STATUSES)[number];

export const STATUS_META: Record<
  SponsorshipStatus,
  { label: string; short: string; colorName: string; meaning: string; badge: string; dot: string; hex: string }
> = {
  not_contacted: {
    label: "Not Contacted",
    short: "Not Contacted",
    colorName: "White",
    meaning: "No communication has happened yet.",
    badge: "bg-white text-navy ring-line",
    dot: "bg-white ring-1 ring-[#b8c0cc]",
    hex: "#B8C0CC",
  },
  rejected: {
    label: "Rejected",
    short: "Rejected",
    colorName: "Red",
    meaning: "Contacted, but did not agree to sponsor.",
    badge: "bg-white text-navy ring-line",
    dot: "bg-red-500",
    hex: "#EF4444",
  },
  on_hold: {
    label: "On Hold",
    short: "On Hold",
    colorName: "Yellow",
    meaning: "Needs more time or wants to reconsider.",
    badge: "bg-white text-navy ring-line",
    dot: "bg-amber-400",
    hex: "#F59E0B",
  },
  positive: {
    label: "Positive Lead",
    short: "Positive",
    colorName: "Green",
    meaning: "Interested, high probability of sponsoring.",
    badge: "bg-white text-navy ring-line",
    dot: "bg-emerald-500",
    hex: "#10B981",
  },
  sponsored: {
    label: "Sponsored",
    short: "Sponsored",
    colorName: "Blue",
    meaning: "Sponsorship has been confirmed.",
    badge: "bg-white text-navy ring-line",
    dot: "bg-blue-600",
    hex: "#2563EB",
  },
};

export function isStatus(v: unknown): v is SponsorshipStatus {
  return typeof v === "string" && (STATUSES as readonly string[]).includes(v);
}
