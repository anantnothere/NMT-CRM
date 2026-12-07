-- =============================================================================
-- NMT – NITT Fest Marketing Team
-- Core schema, Row Level Security, triggers and RPC functions.
--
-- Security model (enforced in the database, never only in the UI):
--   * Every authenticated user has a row in public.profiles.
--   * New users are role = 'member', approval_status = 'pending'.
--   * Only APPROVED users can read or write CRM data (contacts, notes, ...).
--   * A member can access a contact only if they own it or an admin shared it
--     with them. Admins can access everything.
--   * Role / approval status can only be changed by an admin through
--     SECURITY DEFINER functions that write an audit log entry.
-- =============================================================================

create extension if not exists pgcrypto;
create extension if not exists pg_trgm;

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type public.user_role as enum ('admin', 'member');
create type public.approval_status as enum ('pending', 'approved', 'rejected', 'suspended');
create type public.sponsorship_status as enum ('not_contacted', 'rejected', 'on_hold', 'positive', 'sponsored');

-- ---------------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------------
create table public.profiles (
  id              uuid primary key references auth.users (id) on delete cascade,
  full_name       text not null check (char_length(trim(full_name)) between 2 and 100),
  email           text not null unique,
  role            public.user_role not null default 'member',
  approval_status public.approval_status not null default 'pending',
  approved_at     timestamptz,
  approved_by     uuid references public.profiles (id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index profiles_status_idx on public.profiles (approval_status);

-- ---------------------------------------------------------------------------
-- Helper functions (SECURITY DEFINER so they can be used inside RLS policies
-- without recursive policy evaluation). They only ever look at auth.uid().
-- ---------------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and approval_status = 'approved'
  );
$$;

create or replace function public.is_approved()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and approval_status = 'approved'
  );
$$;

-- Phone normalisation. Mirrors src/lib/phone.ts. Returns NULL for invalid input.
--   * strips spaces, dashes, dots, parentheses
--   * 10-digit Indian mobile (6-9xxxxxxxxx)  -> +91xxxxxxxxxx
--   * 0 + 10 digits                           -> +91xxxxxxxxxx
--   * 91 + 10 digits                          -> +91xxxxxxxxxx
--   * 00 prefix                               -> +
--   * otherwise must be 7-15 digits (optionally with leading +)
create or replace function public.normalize_phone(raw text)
returns text
language plpgsql immutable
set search_path = ''
as $$
declare
  s text;
  has_plus boolean;
  digits text;
begin
  if raw is null then return null; end if;
  s := regexp_replace(trim(raw), '[\s\-\.\(\)]', '', 'g');
  if s = '' then return null; end if;
  has_plus := left(s, 1) = '+';
  if has_plus then s := substr(s, 2); end if;
  if s !~ '^[0-9]+$' then return null; end if;
  digits := s;
  if not has_plus and left(digits, 2) = '00' then
    digits := substr(digits, 3);
    has_plus := true;
  end if;
  if not has_plus then
    if digits ~ '^[6-9][0-9]{9}$' then return '+91' || digits; end if;
    if digits ~ '^0[6-9][0-9]{9}$' then return '+91' || substr(digits, 2); end if;
    if digits ~ '^91[6-9][0-9]{9}$' then return '+' || digits; end if;
  end if;
  if char_length(digits) < 7 or char_length(digits) > 15 then return null; end if;
  if has_plus then return '+' || digits; end if;
  return digits;
end;
$$;

-- ---------------------------------------------------------------------------
-- Contacts
-- ---------------------------------------------------------------------------
create table public.contacts (
  id                 uuid primary key default gen_random_uuid(),
  company_name       text not null check (char_length(trim(company_name)) between 1 and 200),
  person_name        text not null default '' check (char_length(person_name) <= 150),
  phone_number       text not null check (char_length(phone_number) between 5 and 30),
  phone_normalized   text generated always as (public.normalize_phone(phone_number)) stored,
  sponsorship_status public.sponsorship_status not null default 'not_contacted',
  owner_id           uuid not null default auth.uid() references public.profiles (id) on delete restrict,
  assigned_by        uuid references public.profiles (id) on delete set null,
  created_by         uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  last_contacted_at  timestamptz,
  follow_up_date     timestamptz,
  constraint contacts_phone_valid check (phone_normalized is not null)
);
-- One phone number = one contact across the whole team (prevents two members
-- calling the same sponsor and prevents accidental duplicate imports).
create unique index contacts_phone_unique on public.contacts (phone_normalized);
create index contacts_owner_idx on public.contacts (owner_id, created_at desc);
create index contacts_status_idx on public.contacts (sponsorship_status);
create index contacts_created_idx on public.contacts (created_at desc);
create index contacts_follow_up_idx on public.contacts (follow_up_date) where follow_up_date is not null;
create index contacts_company_trgm on public.contacts using gin (company_name gin_trgm_ops);
create index contacts_person_trgm on public.contacts using gin (person_name gin_trgm_ops);
create index contacts_phone_trgm on public.contacts using gin (phone_number gin_trgm_ops);

-- Explicit sharing of a contact with additional members (admin only).
create table public.contact_shares (
  contact_id uuid not null references public.contacts (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  shared_by  uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  primary key (contact_id, user_id)
);
create index contact_shares_user_idx on public.contact_shares (user_id);

create or replace function public.can_access_contact(p_contact_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.is_approved() and (
    public.is_admin()
    or exists (select 1 from public.contacts c where c.id = p_contact_id and c.owner_id = auth.uid())
    or exists (select 1 from public.contact_shares s where s.contact_id = p_contact_id and s.user_id = auth.uid())
  );
$$;

-- ---------------------------------------------------------------------------
-- Notes, activities, follow-ups, audit log
-- ---------------------------------------------------------------------------
create table public.contact_notes (
  id         uuid primary key default gen_random_uuid(),
  contact_id uuid not null references public.contacts (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  note       text not null check (char_length(trim(note)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index contact_notes_contact_idx on public.contact_notes (contact_id, created_at desc);

create table public.contact_activities (
  id            uuid primary key default gen_random_uuid(),
  contact_id    uuid references public.contacts (id) on delete cascade,
  user_id       uuid references public.profiles (id) on delete set null default auth.uid(),
  activity_type text not null check (activity_type in (
    'created', 'imported', 'call_initiated', 'call_logged', 'status_changed',
    'note_added', 'follow_up_scheduled', 'follow_up_completed', 'assigned', 'shared', 'updated'
  )),
  old_status    public.sponsorship_status,
  new_status    public.sponsorship_status,
  description   text check (char_length(description) <= 2000),
  created_at    timestamptz not null default now()
);
create index contact_activities_contact_idx on public.contact_activities (contact_id, created_at desc);
create index contact_activities_user_idx on public.contact_activities (user_id, created_at desc);
create index contact_activities_created_idx on public.contact_activities (created_at desc);
create index contact_activities_type_idx on public.contact_activities (activity_type, created_at desc);

create table public.follow_ups (
  id           uuid primary key default gen_random_uuid(),
  contact_id   uuid not null references public.contacts (id) on delete cascade,
  user_id      uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  scheduled_at timestamptz not null,
  note         text not null default '' check (char_length(note) <= 500),
  completed_at timestamptz,
  completed_by uuid references public.profiles (id) on delete set null,
  created_at   timestamptz not null default now()
);
create index follow_ups_pending_idx on public.follow_ups (scheduled_at) where completed_at is null;
create index follow_ups_contact_idx on public.follow_ups (contact_id);
create index follow_ups_user_idx on public.follow_ups (user_id, scheduled_at);

create table public.audit_logs (
  id          bigint generated always as identity primary key,
  actor_id    uuid references public.profiles (id) on delete set null,
  action      text not null,
  target_type text,
  target_id   text,
  details     jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);
create index audit_logs_created_idx on public.audit_logs (created_at desc);

-- Fixed-window rate limiting for authentication endpoints (server-side only).
create table public.rate_limits (
  key          text primary key,
  window_start timestamptz not null default now(),
  hits         integer not null default 0
);

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------

-- New auth user -> pending member profile. Role is ALWAYS 'member' here,
-- regardless of any metadata the client sends at sign-up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, email)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(new.email, '@', 1)),
    lower(new.email)
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

-- Defence in depth: even if a policy were misconfigured, a non-admin can never
-- change role / approval status / email of any profile.
-- SECURITY INVOKER on purpose: current_user is then the API role
-- ('authenticated'), while admin RPCs (SECURITY DEFINER) run as the owner.
create or replace function public.guard_profile_update()
returns trigger
language plpgsql security invoker set search_path = ''
as $$
begin
  if current_user in ('postgres', 'supabase_admin', 'service_role') then
    return new;
  end if;
  if (new.role is distinct from old.role
      or new.approval_status is distinct from old.approval_status
      or new.email is distinct from old.email
      or new.approved_by is distinct from old.approved_by
      or new.approved_at is distinct from old.approved_at)
     and not public.is_admin() then
    raise exception 'Not allowed to change role, approval status or email' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger profiles_guard before update on public.profiles
  for each row execute function public.guard_profile_update();

-- Contacts: members cannot re-assign ownership; activity logging.
create or replace function public.contacts_before_write()
returns trigger
language plpgsql security invoker set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.company_name := trim(new.company_name);
    new.person_name := trim(coalesce(new.person_name, ''));
    new.phone_number := trim(new.phone_number);
    if not public.is_admin() and auth.uid() is not null then
      new.owner_id := auth.uid();
      new.assigned_by := null;
    end if;
    if new.sponsorship_status <> 'not_contacted' and new.last_contacted_at is null then
      new.last_contacted_at := now();
    end if;
    return new;
  end if;

  -- UPDATE
  new.company_name := trim(new.company_name);
  new.person_name := trim(coalesce(new.person_name, ''));
  new.phone_number := trim(new.phone_number);
  new.updated_at := now();
  if auth.uid() is not null and not public.is_admin() then
    if new.owner_id is distinct from old.owner_id or new.assigned_by is distinct from old.assigned_by
       or new.created_by is distinct from old.created_by or new.created_at is distinct from old.created_at then
      raise exception 'Only an admin can reassign contacts' using errcode = '42501';
    end if;
  end if;
  if new.sponsorship_status is distinct from old.sponsorship_status
     and new.sponsorship_status <> 'not_contacted' then
    new.last_contacted_at := now();
  end if;
  return new;
end;
$$;

create trigger contacts_before_write before insert or update on public.contacts
  for each row execute function public.contacts_before_write();

create or replace function public.contacts_after_write()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if coalesce(current_setting('nmt.bulk_import', true), '') <> 'on' then
      insert into public.contact_activities (contact_id, user_id, activity_type, new_status, description)
      values (new.id, auth.uid(), 'created', new.sponsorship_status, 'Added ' || new.company_name);
    end if;
    return new;
  end if;

  if new.sponsorship_status is distinct from old.sponsorship_status then
    insert into public.contact_activities (contact_id, user_id, activity_type, old_status, new_status, description)
    values (new.id, auth.uid(), 'status_changed', old.sponsorship_status, new.sponsorship_status, new.company_name);
  end if;
  if new.owner_id is distinct from old.owner_id then
    insert into public.contact_activities (contact_id, user_id, activity_type, description)
    values (new.id, auth.uid(), 'assigned',
            'Assigned ' || new.company_name || ' to ' ||
            coalesce((select full_name from public.profiles where id = new.owner_id), 'member'));
  end if;
  if new.company_name is distinct from old.company_name
     or new.person_name is distinct from old.person_name
     or new.phone_number is distinct from old.phone_number then
    insert into public.contact_activities (contact_id, user_id, activity_type, description)
    values (new.id, auth.uid(), 'updated', 'Edited details of ' || new.company_name);
  end if;
  return new;
end;
$$;

create trigger contacts_after_write after insert or update on public.contacts
  for each row execute function public.contacts_after_write();

-- Keep contacts.follow_up_date = earliest pending follow-up.
create or replace function public.sync_follow_up_date()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  cid uuid;
begin
  cid := coalesce(new.contact_id, old.contact_id);
  update public.contacts c
     set follow_up_date = (
       select min(f.scheduled_at) from public.follow_ups f
        where f.contact_id = cid and f.completed_at is null)
   where c.id = cid;
  if tg_op = 'INSERT' then
    insert into public.contact_activities (contact_id, user_id, activity_type, description)
    values (new.contact_id, auth.uid(), 'follow_up_scheduled',
            coalesce(nullif(new.note, ''), 'Follow-up scheduled'));
  elsif tg_op = 'UPDATE' and new.completed_at is not null and old.completed_at is null then
    insert into public.contact_activities (contact_id, user_id, activity_type, description)
    values (new.contact_id, auth.uid(), 'follow_up_completed',
            coalesce(nullif(new.note, ''), 'Follow-up completed'));
  end if;
  return coalesce(new, old);
end;
$$;

create trigger follow_ups_sync after insert or update or delete on public.follow_ups
  for each row execute function public.sync_follow_up_date();

create or replace function public.follow_ups_before_update()
returns trigger language plpgsql set search_path = '' as $$
begin
  -- Immutable columns
  new.contact_id := old.contact_id;
  new.user_id := old.user_id;
  new.created_at := old.created_at;
  if new.completed_at is not null and old.completed_at is null then
    new.completed_by := auth.uid();
  end if;
  return new;
end;
$$;

create trigger follow_ups_before_update before update on public.follow_ups
  for each row execute function public.follow_ups_before_update();

create or replace function public.notes_after_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.contact_activities (contact_id, user_id, activity_type, description)
  values (new.contact_id, new.user_id, 'note_added', left(new.note, 200));
  return new;
end;
$$;

create trigger notes_after_insert after insert on public.contact_notes
  for each row execute function public.notes_after_insert();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.contacts enable row level security;
alter table public.contact_shares enable row level security;
alter table public.contact_notes enable row level security;
alter table public.contact_activities enable row level security;
alter table public.follow_ups enable row level security;
alter table public.audit_logs enable row level security;
alter table public.rate_limits enable row level security;

-- Tighten table privileges first; RLS policies then decide row visibility.
revoke all on all tables in schema public from anon;
revoke all on public.profiles, public.contacts, public.contact_shares, public.contact_notes,
              public.contact_activities, public.follow_ups, public.audit_logs, public.rate_limits
  from authenticated;

grant select on public.profiles to authenticated;
grant update (full_name) on public.profiles to authenticated;
grant select, insert, update, delete on public.contacts to authenticated;
grant select, insert, delete on public.contact_shares to authenticated;
grant select, insert on public.contact_notes to authenticated;
grant select, insert on public.contact_activities to authenticated;
grant select, insert, update, delete on public.follow_ups to authenticated;
grant select on public.audit_logs to authenticated;
-- rate_limits: no access for anon/authenticated at all.

-- profiles
create policy "profiles: read own" on public.profiles
  for select to authenticated using (id = auth.uid());
create policy "profiles: admin reads all" on public.profiles
  for select to authenticated using (public.is_admin());
create policy "profiles: update own name" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- contacts
create policy "contacts: read accessible" on public.contacts
  for select to authenticated using (
    public.is_approved() and (
      owner_id = auth.uid()
      or public.is_admin()
      or exists (select 1 from public.contact_shares s where s.contact_id = contacts.id and s.user_id = auth.uid())
    )
  );
create policy "contacts: insert own" on public.contacts
  for insert to authenticated with check (
    public.is_approved() and (owner_id = auth.uid() or public.is_admin())
  );
create policy "contacts: update accessible" on public.contacts
  for update to authenticated
  using (
    public.is_approved() and (
      owner_id = auth.uid()
      or public.is_admin()
      or exists (select 1 from public.contact_shares s where s.contact_id = contacts.id and s.user_id = auth.uid())
    )
  )
  with check (public.is_approved());
create policy "contacts: admin deletes" on public.contacts
  for delete to authenticated using (public.is_admin());

-- contact_shares
create policy "shares: read own or admin" on public.contact_shares
  for select to authenticated using (public.is_approved() and (user_id = auth.uid() or public.is_admin()));
create policy "shares: admin inserts" on public.contact_shares
  for insert to authenticated with check (public.is_admin());
create policy "shares: admin deletes" on public.contact_shares
  for delete to authenticated using (public.is_admin());

-- contact_notes
create policy "notes: read accessible" on public.contact_notes
  for select to authenticated using (public.can_access_contact(contact_id));
create policy "notes: insert accessible" on public.contact_notes
  for insert to authenticated with check (user_id = auth.uid() and public.can_access_contact(contact_id));

-- contact_activities (append-only)
create policy "activities: read accessible" on public.contact_activities
  for select to authenticated using (
    public.is_approved() and (
      public.is_admin()
      or (contact_id is null and user_id = auth.uid())
      or (contact_id is not null and public.can_access_contact(contact_id))
    )
  );
create policy "activities: insert own calls" on public.contact_activities
  for insert to authenticated with check (
    user_id = auth.uid()
    and activity_type in ('call_initiated', 'call_logged')
    and contact_id is not null
    and public.can_access_contact(contact_id)
  );

-- follow_ups
create policy "follow_ups: read accessible" on public.follow_ups
  for select to authenticated using (public.can_access_contact(contact_id));
create policy "follow_ups: insert accessible" on public.follow_ups
  for insert to authenticated with check (user_id = auth.uid() and public.can_access_contact(contact_id));
create policy "follow_ups: update accessible" on public.follow_ups
  for update to authenticated using (public.can_access_contact(contact_id))
  with check (public.can_access_contact(contact_id));
create policy "follow_ups: delete own or admin" on public.follow_ups
  for delete to authenticated using (
    public.is_approved() and (user_id = auth.uid() or public.is_admin()));

-- audit_logs (written only by SECURITY DEFINER functions)
create policy "audit: admin reads" on public.audit_logs
  for select to authenticated using (public.is_admin());

-- Names of approved members (no emails) for display in shared activity
-- history. Runs with owner rights, filtered so only approved users get rows.
create view public.member_directory with (security_barrier = true) as
  select id, full_name, role
  from public.profiles
  where approval_status = 'approved' and public.is_approved();
revoke all on public.member_directory from anon;
grant select on public.member_directory to authenticated;

-- ---------------------------------------------------------------------------
-- RPC functions
-- ---------------------------------------------------------------------------

-- Internal: write an audit record (not callable by clients).
create or replace function public.write_audit(p_action text, p_target_type text, p_target_id text, p_details jsonb)
returns void
language sql security definer set search_path = ''
as $$
  insert into public.audit_logs (actor_id, action, target_type, target_id, details)
  values (auth.uid(), p_action, p_target_type, p_target_id, coalesce(p_details, '{}'::jsonb));
$$;
revoke execute on function public.write_audit(text, text, text, jsonb) from public, anon, authenticated;

-- Admin: approve / reject / suspend / reactivate a member.
create or replace function public.admin_set_member_status(p_user_id uuid, p_status public.approval_status)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_old public.approval_status;
begin
  if not public.is_admin() then
    raise exception 'Admin privileges required' using errcode = '42501';
  end if;
  if p_user_id = auth.uid() then
    raise exception 'You cannot change your own account status' using errcode = '42501';
  end if;
  select approval_status into v_old from public.profiles where id = p_user_id for update;
  if not found then
    raise exception 'Member not found' using errcode = 'P0002';
  end if;
  if exists (select 1 from public.profiles where id = p_user_id and role = 'admin') then
    raise exception 'Admin accounts cannot be changed here' using errcode = '42501';
  end if;
  update public.profiles
     set approval_status = p_status,
         approved_at = case when p_status = 'approved' then coalesce(approved_at, now()) else approved_at end,
         approved_by = case when p_status = 'approved' then auth.uid() else approved_by end
   where id = p_user_id;
  perform public.write_audit('member.' || p_status::text, 'profile', p_user_id::text,
    jsonb_build_object('from', v_old, 'to', p_status));
end;
$$;

-- Admin: reassign contacts to a member.
create or replace function public.admin_assign_contacts(p_contact_ids uuid[], p_owner_id uuid)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_count integer;
begin
  if not public.is_admin() then
    raise exception 'Admin privileges required' using errcode = '42501';
  end if;
  if not exists (select 1 from public.profiles where id = p_owner_id and approval_status = 'approved') then
    raise exception 'Contacts can only be assigned to an approved member' using errcode = '22023';
  end if;
  update public.contacts
     set owner_id = p_owner_id, assigned_by = auth.uid()
   where id = any(p_contact_ids) and owner_id is distinct from p_owner_id;
  get diagnostics v_count = row_count;
  perform public.write_audit('contacts.assign', 'profile', p_owner_id::text,
    jsonb_build_object('count', v_count, 'contact_ids', to_jsonb(p_contact_ids)));
  return v_count;
end;
$$;

-- Admin: share contacts with an additional member (owner unchanged).
create or replace function public.admin_share_contacts(p_contact_ids uuid[], p_user_id uuid)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_count integer;
begin
  if not public.is_admin() then
    raise exception 'Admin privileges required' using errcode = '42501';
  end if;
  if not exists (select 1 from public.profiles where id = p_user_id and approval_status = 'approved') then
    raise exception 'Contacts can only be shared with an approved member' using errcode = '22023';
  end if;
  insert into public.contact_shares (contact_id, user_id, shared_by)
  select c.id, p_user_id, auth.uid() from public.contacts c
   where c.id = any(p_contact_ids) and c.owner_id <> p_user_id
  on conflict do nothing;
  get diagnostics v_count = row_count;
  insert into public.contact_activities (contact_id, user_id, activity_type, description)
  select c.id, auth.uid(), 'shared',
         'Shared with ' || (select full_name from public.profiles where id = p_user_id)
    from public.contacts c where c.id = any(p_contact_ids) and c.owner_id <> p_user_id;
  perform public.write_audit('contacts.share', 'profile', p_user_id::text,
    jsonb_build_object('count', v_count, 'contact_ids', to_jsonb(p_contact_ids)));
  return v_count;
end;
$$;

-- Admin: delete contacts (audited).
create or replace function public.admin_delete_contacts(p_contact_ids uuid[])
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_count integer;
  v_names jsonb;
begin
  if not public.is_admin() then
    raise exception 'Admin privileges required' using errcode = '42501';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'company', company_name, 'phone', phone_number)), '[]'::jsonb)
    into v_names from public.contacts where id = any(p_contact_ids);
  delete from public.contacts where id = any(p_contact_ids);
  get diagnostics v_count = row_count;
  perform public.write_audit('contacts.delete', 'contact', null,
    jsonb_build_object('count', v_count, 'contacts', v_names));
  return v_count;
end;
$$;

-- Admin: record an export in the audit log.
create or replace function public.log_export(p_kind text, p_rows integer)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_approved() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  perform public.write_audit('export.' || left(p_kind, 40), 'export', null,
    jsonb_build_object('rows', p_rows));
end;
$$;

-- Bulk import. Runs as definer (to write the single 'imported' activity) but
-- always inserts contacts owned by the caller (auth.uid()). Duplicates (by normalised phone) are skipped, never
-- silently overwritten; the caller gets back the skipped phone numbers.
create or replace function public.import_contacts(p_rows jsonb)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_inserted integer;
  v_total integer;
  v_dupes jsonb;
begin
  if not public.is_approved() then
    raise exception 'Your account is not approved' using errcode = '42501';
  end if;
  if jsonb_typeof(p_rows) <> 'array' then
    raise exception 'Rows must be an array' using errcode = '22023';
  end if;
  v_total := jsonb_array_length(p_rows);
  if v_total > 5000 then
    raise exception 'A single import is limited to 5000 rows' using errcode = '22023';
  end if;

  perform set_config('nmt.bulk_import', 'on', true);

  -- Phones that already exist anywhere in the team database.
  -- (Only the phone strings are reported back, never other members' records.)
  select coalesce(jsonb_agg(distinct r ->> 'phone_number'), '[]'::jsonb) into v_dupes
    from jsonb_array_elements(p_rows) r
   where exists (
     select 1 from public.contacts c
      where c.phone_normalized = public.normalize_phone(r ->> 'phone_number'));

  with src as (
    select distinct on (public.normalize_phone(r ->> 'phone_number'))
           trim(r ->> 'company_name') as company_name,
           trim(coalesce(r ->> 'person_name', '')) as person_name,
           trim(r ->> 'phone_number') as phone_number
      from jsonb_array_elements(p_rows) r
     where public.normalize_phone(r ->> 'phone_number') is not null
       and char_length(trim(coalesce(r ->> 'company_name', ''))) between 1 and 200
       and char_length(coalesce(r ->> 'person_name', '')) <= 150
       and char_length(trim(r ->> 'phone_number')) between 5 and 30
  ), ins as (
    insert into public.contacts (company_name, person_name, phone_number, owner_id, created_by)
    select company_name, person_name, phone_number, auth.uid(), auth.uid() from src
    on conflict (phone_normalized) do nothing
    returning 1
  )
  select count(*) into v_inserted from ins;

  perform set_config('nmt.bulk_import', 'off', true);

  if v_inserted > 0 then
    insert into public.contact_activities (contact_id, user_id, activity_type, description)
    values (null, auth.uid(), 'imported', 'Imported ' || v_inserted || ' contact' ||
            case when v_inserted = 1 then '' else 's' end);
  end if;

  return jsonb_build_object('inserted', v_inserted, 'submitted', v_total,
                            'skipped', v_total - v_inserted, 'duplicates', v_dupes);
end;
$$;

-- Which of these phones already exist in the team database? Returns only the
-- normalised phone strings (no other data) so members can preview duplicates.
create or replace function public.existing_phones(p_phones text[])
returns setof text
language sql stable security definer set search_path = ''
as $$
  select c.phone_normalized from public.contacts c
   where public.is_approved()
     and c.phone_normalized = any(
       select public.normalize_phone(p) from unnest(p_phones) p where p is not null);
$$;

-- Log a call outcome (and optionally change status) in one step.
create or replace function public.log_call(p_contact_id uuid, p_outcome text, p_new_status public.sponsorship_status default null)
returns void
language plpgsql security invoker set search_path = ''
as $$
begin
  if not public.can_access_contact(p_contact_id) then
    raise exception 'Contact not found' using errcode = '42501';
  end if;
  insert into public.contact_activities (contact_id, user_id, activity_type, description)
  values (p_contact_id, auth.uid(), 'call_logged', left(coalesce(nullif(trim(p_outcome), ''), 'Call logged'), 2000));
  update public.contacts
     set last_contacted_at = now(),
         sponsorship_status = coalesce(p_new_status, sponsorship_status)
   where id = p_contact_id;
end;
$$;

-- Status counts for the caller's scope.
--   p_scope = 'mine'   -> contacts the caller owns or that are shared with them
--   p_scope = 'all'    -> every contact (admin only; members get 'mine')
--   p_owner            -> a specific member (admin only, or yourself)
create or replace function public.contact_stats(p_scope text default 'mine', p_owner uuid default null)
returns table (
  total bigint, not_contacted bigint, rejected bigint, on_hold bigint, positive bigint, sponsored bigint,
  calls_logged bigint, follow_ups_today bigint, follow_ups_overdue bigint, follow_ups_upcoming bigint
)
language plpgsql stable security definer set search_path = ''
as $$
#variable_conflict use_column
declare
  v_admin boolean := public.is_admin();
  v_owner uuid;
  v_all boolean;
  v_today_start timestamptz := (date_trunc('day', now() at time zone 'Asia/Kolkata')) at time zone 'Asia/Kolkata';
  v_today_end timestamptz := v_today_start + interval '1 day';
begin
  if not public.is_approved() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  v_all := v_admin and p_scope = 'all' and p_owner is null;
  v_owner := case when p_owner is not null and (v_admin or p_owner = auth.uid()) then p_owner else auth.uid() end;

  return query
  with scope as (
    select c.* from public.contacts c
     where v_all
        or c.owner_id = v_owner
        or (p_owner is null and exists (select 1 from public.contact_shares s where s.contact_id = c.id and s.user_id = v_owner))
  )
  select
    (select count(*) from scope),
    (select count(*) from scope where sponsorship_status = 'not_contacted'),
    (select count(*) from scope where sponsorship_status = 'rejected'),
    (select count(*) from scope where sponsorship_status = 'on_hold'),
    (select count(*) from scope where sponsorship_status = 'positive'),
    (select count(*) from scope where sponsorship_status = 'sponsored'),
    (select count(*) from public.contact_activities a
      where a.activity_type = 'call_logged'
        and (v_all or a.user_id = v_owner)),
    (select count(*) from public.follow_ups f join scope s on s.id = f.contact_id
      where f.completed_at is null and f.scheduled_at >= v_today_start and f.scheduled_at < v_today_end),
    (select count(*) from public.follow_ups f join scope s on s.id = f.contact_id
      where f.completed_at is null and f.scheduled_at < v_today_start),
    (select count(*) from public.follow_ups f join scope s on s.id = f.contact_id
      where f.completed_at is null and f.scheduled_at >= v_today_end);
end;
$$;

-- Admin leaderboard / member table. Optional date range applies to when
-- contacts were added and when calls were logged.
create or replace function public.team_leaderboard(p_from timestamptz default null, p_to timestamptz default null)
returns table (
  user_id uuid, full_name text, email text, approval_status public.approval_status, role public.user_role,
  created_at timestamptz, total_contacts bigint, contacted bigint, positive bigint, on_hold bigint,
  rejected bigint, sponsored bigint, calls_logged bigint, conversion numeric
)
language plpgsql stable security definer set search_path = ''
as $$
#variable_conflict use_column
begin
  if not public.is_admin() then
    raise exception 'Admin privileges required' using errcode = '42501';
  end if;
  return query
  select p.id, p.full_name, p.email, p.approval_status, p.role, p.created_at,
         count(c.id),
         count(c.id) filter (where c.sponsorship_status <> 'not_contacted'),
         count(c.id) filter (where c.sponsorship_status = 'positive'),
         count(c.id) filter (where c.sponsorship_status = 'on_hold'),
         count(c.id) filter (where c.sponsorship_status = 'rejected'),
         count(c.id) filter (where c.sponsorship_status = 'sponsored'),
         (select count(*) from public.contact_activities a
           where a.user_id = p.id and a.activity_type = 'call_logged'
             and (p_from is null or a.created_at >= p_from)
             and (p_to is null or a.created_at < p_to)),
         case when count(c.id) filter (where c.sponsorship_status <> 'not_contacted') = 0 then 0
              else round(100.0 * count(c.id) filter (where c.sponsorship_status = 'sponsored')
                         / count(c.id) filter (where c.sponsorship_status <> 'not_contacted'), 1) end
    from public.profiles p
    left join public.contacts c on c.owner_id = p.id
         and (p_from is null or c.created_at >= p_from)
         and (p_to is null or c.created_at < p_to)
   group by p.id
   order by count(c.id) filter (where c.sponsorship_status = 'sponsored') desc,
            count(c.id) filter (where c.sponsorship_status = 'positive') desc,
            count(c.id) desc;
end;
$$;

-- Server-side rate limiting (called only with the service role key).
create or replace function public.consume_rate_limit(p_key text, p_limit integer, p_window_seconds integer)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  v_hits integer;
begin
  insert into public.rate_limits as r (key, window_start, hits)
  values (p_key, now(), 1)
  on conflict (key) do update
    set hits = case when r.window_start < now() - make_interval(secs => p_window_seconds) then 1 else r.hits + 1 end,
        window_start = case when r.window_start < now() - make_interval(secs => p_window_seconds) then now() else r.window_start end
  returning hits into v_hits;
  -- opportunistic cleanup
  delete from public.rate_limits where window_start < now() - interval '1 day';
  return v_hits <= p_limit;
end;
$$;
revoke execute on function public.consume_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_rate_limit(text, integer, integer) to service_role;

-- Lock down function execution: nothing is callable by anonymous users;
-- internal helpers are not callable by signed-in users either.
revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated;
revoke execute on function public.write_audit(text, text, text, jsonb) from authenticated;
revoke execute on function public.consume_rate_limit(text, integer, integer) from authenticated;
revoke execute on function public.handle_new_user() from authenticated;
grant execute on function public.consume_rate_limit(text, integer, integer) to service_role;
alter default privileges in schema public revoke execute on functions from public, anon;
