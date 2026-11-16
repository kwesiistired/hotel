# Hotel Management System: Implementation Report

**Stack:** Expo (React Native + web) · Supabase (Postgres, Edge Functions, Storage, pg_cron) · hosted online.

## 1. Architecture
The Expo app never talks to the database. All reads/writes go through one Edge Function (`api`) which uses the
service-role key. RLS is enabled on every table with **no policies**, so the public anon key can read nothing.
Passwords, pepper, TOTP secrets and JWT signing all live server-side.

## 2. Identification & authentication
- **Identification:** unique email → user row.
- **Factor 1:** password, verified against the stored hash.
- **Factor 2:** TOTP (RFC 6238, 30s codes, ±1 window) from any authenticator app. The TOTP secret is encrypted
  at rest with **AES-256-GCM** (`ENC_KEY`). 2FA is enabled only after the user proves a first valid code.
- Session: HS256 JWT (2h) signed with `JWT_SECRET`.

## 3. Hashing algorithm, salt & pepper (`supabase/functions/_shared/crypto.ts`)
| Item | Value |
|---|---|
| Algorithm | **Argon2id** (memory 19 MiB, 2 iterations, parallelism 1, 32-byte output) |
| Salt | 16 random bytes per user (`crypto.randomBytes`), stored in `users.salt` |
| Pepper | Secret from env var `PEPPER` (`.env` locally, Supabase secrets in production). Never in the DB or the app |
| Flow | `HMAC-SHA256(key=PEPPER, salt + password)` → Argon2id → encoded hash stored in `users.password_hash` |
Why: the salt defeats rainbow tables and makes identical passwords hash differently; the pepper means a stolen
database alone cannot be brute-forced; Argon2id is memory-hard against GPU cracking.

## 4. Authorization (rules)
Roles: **admin, auditor, manager, receptionist, housekeeping, guest.** The `permissions` table maps role → action;
every endpoint calls `can(actor, action, target)`. 
- **Auditor** = all admin permissions **except** `roles.change`, and any action whose target is an admin is refused
  (delete admin, create admin, etc.). Restoring config keeps the admin role's permissions untouched.
- Public sign-up creates guests only. Staff are created by admin/auditor. First admin via one-time `bootstrap`.

## 5. Deleted users
`delete_user()` copies the row into `deleted_users` (with who/when) before removing it from `users`.
Bookings keep `guest_id` without a foreign key, so history is preserved.

## 6. Backups & restore points
- **Auto backup:** `pg_cron` calls the `backup` function nightly (02:00 UTC); it writes a full JSON dump to the private
  Storage bucket `backups`. Also enable Supabase's own daily backups in the dashboard.
- **Restore points:** snapshots contain **configuration only** (the `permissions` table). Restoring one never
  modifies users, rooms, bookings or any data. All of this is audit-logged.

## 7. Audit log
Login success/failure, 2FA failures, role changes, user create/delete, bookings, snapshots, restores.

## Deploy (hosted online)
1. Create a project at supabase.com. SQL Editor → paste `supabase/migrations/001_init.sql` → Run.
2. `cp .env.example .env`, fill every value (generate with `openssl rand -hex 32`).
3. `npm i -g supabase && supabase login && supabase link --project-ref <REF>`
4. `supabase secrets set --env-file .env && supabase functions deploy api --no-verify-jwt && supabase functions deploy backup --no-verify-jwt`
5. Create first admin (once):
   `curl -X POST https://<REF>.supabase.co/functions/v1/api -H "apikey: <ANON>" -H "Content-Type: application/json" -d '{"action":"bootstrap","token":"<BOOTSTRAP_TOKEN>","email":"admin@hotel.com","full_name":"Admin","password":"<10+ chars>"}'`
6. Uncomment/run the `cron.schedule` block in the SQL file (fill ref + CRON_SECRET).
7. App: `cd app && cp .env.example .env` (API URL + anon key) → `npm install && npx expo export -p web`
8. Upload `app/dist` to Netlify / Vercel / Cloudflare Pages (or `npx eas-cli deploy`): that's your public link.
   Mobile: `npx expo start` and scan with Expo Go.
