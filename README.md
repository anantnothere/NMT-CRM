# NMT — NITT Fest Marketing Team

**Every Connection. Every Conversation. Every Sponsorship.**

NMT is the sponsorship CRM for the NITT Fest marketing team: import sponsor lists from Excel/CSV, call
contacts in one tap, colour-code every conversation, schedule follow-ups, and track team performance —
with admin approval for every member and database-enforced privacy between members.

---

## Features

| Area | What you get |
| --- | --- |
| **Auth & roles** | Register → *pending* → admin approves. Separate member and admin logins. Pending, rejected and suspended screens. |
| **Contacts** | Add manually, edit, search (company / person / phone), filter by status, date added and member (admin), sort, paginate (25/50/100). Mobile card layout. |
| **Import** | Drag-and-drop `.xlsx` / `.csv` (≤ 5 MB, ≤ 5,000 rows). Server-side parsing & validation, preview with total / valid / invalid / duplicate / importable counts, downloadable error report. Nothing is silently discarded. |
| **Colour-coded status** | White = Not Contacted, Red = Rejected, Yellow = On Hold, Green = Positive Lead, Blue = Sponsored. One-click colour selector in every row; legend everywhere. |
| **One-click calling** | Every row has a Call button using `tel:+91…`. After dialling, a “How did the call go?” dialog logs the outcome, updates the status and optionally schedules a follow-up. Calls are **not** recorded or auto-tracked — only what the user logs. |
| **Follow-ups** | Today / overdue / upcoming / completed views, one-click completion, dashboard highlights and sidebar badge. |
| **History** | Per-contact timeline of status changes, calls, notes, follow-ups, edits, reassignments. |
| **Dashboard** | KPI cards, sponsorship pipeline, status distribution chart, recent activity. Members see their own numbers; admin sees the whole team. |
| **Admin** | Approve / reject / suspend / reactivate members; global contact database with bulk reassign, share and delete; leaderboard with date-range filter; member profiles; audit log; exports. |
| **Exports** | CSV exports for own contacts (members) and all / per-member / positive / sponsored / rejected / follow-ups (admin). Every export is audited. |

## Tech stack

Next.js 16 (App Router, TypeScript, Server Actions) · Tailwind CSS v4 · Radix UI primitives (shadcn-style
components in `src/components/ui`) · Supabase (Postgres, Auth, Row Level Security) · Recharts · PapaParse ·
ExcelJS · Lucide icons · Sonner toasts · Zod.

> **Why ExcelJS rather than SheetJS?** The `xlsx` package on the npm registry is frozen at 0.18.5, which has
> known prototype-pollution and ReDoS advisories; the patched SheetJS builds are only distributed from
> SheetJS's own CDN. Because NMT parses untrusted uploads on the server, it uses ExcelJS for `.xlsx` and
> PapaParse for `.csv`. If you prefer SheetJS, install it from `https://cdn.sheetjs.com` and swap
> `readTable()` in `src/lib/import.ts`.

---

## Quick start (local development)

Prerequisites: Node.js 20+, Docker (for the local Supabase stack).

```bash
npm install
cp .env.example .env.local

# 1. Start Supabase locally (Postgres + Auth) and apply the migration
npx supabase start          # prints the local URL, anon key and service_role key
npx supabase db reset       # applies supabase/migrations/*.sql

# 2. Put the printed values into .env.local:
#    NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
#    NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon key>
#    SUPABASE_SERVICE_ROLE_KEY=<service_role key>

# 3. Create the admin (see "Admin setup" below)
ADMIN_PASSWORD='choose-a-strong-password-123' npm run create-admin

# 4. Run the app
npm run dev                 # http://localhost:3000
```

Local Supabase has email confirmation disabled, so new registrations go straight to the *pending approval*
screen. Emails sent by local Auth are visible in Mailpit at http://127.0.0.1:54324.

If the Supabase variables are missing, the app shows a `/setup` page with these instructions — it never falls
back to a fake backend.

## Admin setup

The initial admin is **never hard-coded**. It is provisioned by `scripts/create-admin.mjs`, which uses the
service-role key (server-side only) to:

1. create the Auth user `ADMIN_EMAIL` (default in `.env.example`: `anantk344@gmail.com`) with `ADMIN_PASSWORD`,
   email pre-confirmed;
2. set that profile to `role = 'admin'`, `approval_status = 'approved'`.

```bash
ADMIN_EMAIL=anantk344@gmail.com ADMIN_PASSWORD='a-long-unique-password-2026' npm run create-admin
```

* The password must be ≥ 12 characters with letters and numbers. Pass it via the environment for that one
  command; it is not stored anywhere by the app and is not needed at runtime.
* The script is idempotent. If the account already exists it is promoted/approved; add `--reset-password`
  to also set a new password.
* Sign in at **/admin-login**.

To add another admin later, run the script with that person's email, or in the Supabase SQL editor:
`update public.profiles set role = 'admin', approval_status = 'approved' where email = 'person@example.com';`
There is deliberately no UI for promoting users.

## Production deployment

### 1. Supabase

1. Create a project at [supabase.com](https://supabase.com).
2. Apply the schema — either `npx supabase link --project-ref <ref> && npx supabase db push`, or paste
   `supabase/migrations/20261207000000_nmt_schema.sql` into the SQL editor and run it.
3. **Authentication → URL configuration**: set *Site URL* to your app URL and add
   `https://your-domain/auth/callback` to *Redirect URLs*.
4. **Authentication → Providers → Email**: keep *Confirm email* on (recommended). Members then confirm their
   email, land on the pending screen and wait for approval.
5. Optionally set a custom SMTP sender (Authentication → SMTP) — Supabase's built-in mailer is rate-limited.

### 2. Hosting (Vercel or any Node host)

Set the environment variables from `.env.example` (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
`SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SITE_URL`, optional `ALLOWED_EMAIL_DOMAINS`), then:

```bash
npm run build && npm start        # or deploy the repo to Vercel
```

### 3. Create the admin against production

From a trusted machine, with the production URL and service-role key in the environment:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://<ref>.supabase.co SUPABASE_SERVICE_ROLE_KEY=<key> \
ADMIN_EMAIL=anantk344@gmail.com ADMIN_PASSWORD='<strong password>' npm run create-admin
```

---

## Security model

Authorisation is enforced **in the database**, so it holds even if someone calls the Supabase API directly.

* **Row Level Security** on every table. A member can read/update a contact only if they own it or an admin
  shared it with them (`contact_shares`). Notes, activities and follow-ups inherit that rule via
  `can_access_contact()`. Admins (role `admin` *and* approved) can access everything.
* **Pending, rejected and suspended users** have no CRM access: every policy requires `is_approved()`.
* **No self-promotion**: sign-up always creates `member/pending` (client metadata is ignored);
  `authenticated` only has column-level UPDATE on `profiles.full_name`; a trigger blocks changes to role,
  approval status or email by non-admins. Status changes go through `admin_set_member_status()`, which checks
  `is_admin()`, refuses changes to the admin's own account, and writes the audit log.
* **Ownership can't be forged**: an insert trigger forces `owner_id = auth.uid()` for members, and updates
  to `owner_id` by non-admins are rejected. Reassignment/sharing/deletion are admin RPCs with audit logging.
* **Activity history is append-only**; members can only insert call-type activities on contacts they can access.
* **Duplicates**: phone numbers are normalised in the database (`normalize_phone`, stored generated column)
  with a team-wide unique index. Members can check which numbers already exist (`existing_phones`) without
  seeing anyone else's records.
* **Server**: every page and API route resolves the user from the session cookie and re-checks approval/role;
  inputs are validated with Zod; uploads are size/extension/magic-byte checked and parsed server-side;
  CSV exports neutralise spreadsheet formula injection.
* **Rate limiting**: login (per IP and per email), registration and password changes are limited with a
  database-backed counter (`consume_rate_limit`, callable only with the service role), on top of Supabase
  Auth's own limits.
* **Secrets**: the service-role key is only read in server code (`src/lib/supabase/admin.ts` is `server-only`);
  no admin password exists in the codebase.
* Security headers (frame denial, nosniff, HSTS, referrer policy) are set in `next.config.ts`.

## Testing

```bash
npm run typecheck   # TypeScript
npm run lint        # ESLint
npm run test:db     # 68 database security tests against the LOCAL Supabase stack
```

`npm run test:db` creates throwaway users through the real Auth API and verifies RLS and RPC rules: pending
users are locked out, no self-promotion, member isolation, sharing and reassignment, suspended users, import
ownership, duplicate detection, audit logging and anonymous access. It refuses to run against anything but
`127.0.0.1`. It needs the admin from `npm run create-admin` and `ADMIN_PASSWORD` in `.env.local`.

## Project structure

```
supabase/migrations/      Schema, RLS policies, triggers, RPC functions
scripts/create-admin.mjs  Secure admin provisioning
scripts/test-rls.mjs      Database security test suite
src/proxy.ts              Session refresh + route protection (Next 16 "proxy", formerly middleware)
src/app/(auth)/           Login, admin login, register
src/app/(app)/            Authenticated app: dashboard, contacts, import, follow-ups, performance, settings, admin/*
src/app/actions/          Server Actions (auth, contacts, admin, profile)
src/app/api/              Import preview/commit and CSV export route handlers
src/lib/                  Supabase clients, auth guards, queries, validation, phone & date helpers
src/components/           UI kit, app shell, contacts table & dialogs, dashboard widgets, import wizard
```

## Notes & limits

* Times and "today" boundaries use **Asia/Kolkata** (`APP_TIMEZONE` in `src/lib/env.ts`).
* 10-digit Indian mobiles (and `0`/`91`-prefixed forms) are dialled as `+91…`; other numbers need their
  country code. The number is stored as text exactly as entered.
* A phone number can exist only once across the whole team, so two members never cold-call the same sponsor.
* Members cannot delete contacts (admins can, with confirmation and an audit entry).
