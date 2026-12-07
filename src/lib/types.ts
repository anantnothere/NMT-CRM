import type { SponsorshipStatus } from "./status";

export type ContactRow = {
  id: string;
  company_name: string;
  person_name: string;
  phone_number: string;
  phone_normalized: string;
  sponsorship_status: SponsorshipStatus;
  owner_id: string;
  created_at: string;
  updated_at: string;
  last_contacted_at: string | null;
  follow_up_date: string | null;
  owner?: { full_name: string } | null;
};

export type ActivityRow = {
  id: string;
  contact_id: string | null;
  user_id: string | null;
  activity_type: string;
  old_status: SponsorshipStatus | null;
  new_status: SponsorshipStatus | null;
  description: string | null;
  created_at: string;
  contact?: { company_name: string } | null;
};

export type MemberOption = { id: string; full_name: string };

export type Stats = {
  total: number;
  not_contacted: number;
  rejected: number;
  on_hold: number;
  positive: number;
  sponsored: number;
  calls_logged: number;
  follow_ups_today: number;
  follow_ups_overdue: number;
  follow_ups_upcoming: number;
};

export const EMPTY_STATS: Stats = {
  total: 0,
  not_contacted: 0,
  rejected: 0,
  on_hold: 0,
  positive: 0,
  sponsored: 0,
  calls_logged: 0,
  follow_ups_today: 0,
  follow_ups_overdue: 0,
  follow_ups_upcoming: 0,
};
