# Security & Privacy Audit Report

> **Audit Date:** 2026-12-10
> **Scope:** Database schema & RLS (`migrations 001–008`), PostgreSQL RPCs, Storage policies, Edge Function (`delete-account`), frontend auth/routing, CSP & security headers, dependency hygiene, and secret scanning.
> **Verification Environment:** Real local Supabase stack (`supabase@3.5.0`, PostgreSQL + GoTrue + PostgREST + Storage) and local `vite preview` with production security headers.

## 1. Authentication & Membership Authorization

- **Server-Controlled Membership Model:** Authentication in `auth.users` does NOT grant application access. Every protected table and RPC checks `private.is_active_member()` against `public.memberships` (`status = 'active'`).
- **Invite-Only Default + Admin Toggle:** `app_settings.registration_mode` defaults to `'invite_only'`. Registration invite tokens are 256-bit cryptographically random, stored only as SHA-256 hashes (`token_hash`), expiring, single-use, revocable, rate-limited (5 failed attempts/hour), and redeemed atomically (`SELECT ... FOR UPDATE`).
- **OAuth Parity & Safe Flagging:** Email/Password and Google OAuth (PKCE) route through identical `/auth/callback` and `memberships` checks. The Google OAuth button is hidden unless `VITE_ENABLE_GOOGLE_OAUTH=true` to prevent broken buttons before credentials exist.
- **Anti-Escalation:** Ordinary members have ZERO write privileges on `memberships`, `admin_roles`, `app_settings`, `registration_invites`, `audit_logs`, `announcements`, or `reports` status updates. Verified by pgTAP and direct REST/RPC negative tests.

## 2. Row Level Security & Least Privilege

- **RLS Enabled Everywhere:** Verified via pgTAP (`001`, `002`, `003` — **32/32 PASS**) across all 20 application tables (`app_settings`, `admin_roles`, `memberships`, `registration_invites`, `rate_limit_events`, `profiles`, `user_settings`, `privacy_settings`, `prayer_logs`, `follows`, `blocks`, `circles`, `circle_members`, `circle_invites`, `reactions`, `challenges`, `challenge_members`, `qaza_records`, `notifications`, `audit_logs`, `announcements`, `reports`).
- **Zero Anonymous Table Access:** `anon` role has zero table privileges across all application tables and zero execute privileges on protected RPCs (`get_registration_mode` is the sole intentional public read RPC returning `'invite_only' | 'open'`).
- **Direct Write Revocation:** Direct client `INSERT`/`UPDATE`/`DELETE` is revoked on `prayer_logs`, `qaza_records`, `follows`, `blocks`, `circles`, `circle_members`, `circle_invites`, `reactions`, `challenges`, `challenge_members`, `notifications`, `reports`, `announcements`, and `audit_logs`. All mutations pass through `SECURITY DEFINER` RPCs with `SET search_path = ''`, explicit input validation, ownership checks, and rate limits.
- **Admin Isolation from Private Worship Data:** Administrators have ZERO `SELECT` policy on other members' `prayer_logs` or `qaza_records`. Verified explicitly in `phase4-6-complete.test.ts` Test 6 (admin queries return `0` rows).

## 3. Privacy & Consent Boundaries

- **All Sharing Off by Default:** All 6 flags in `privacy_settings` (`directory_visible`, `share_daily_count`, `share_prayer_indicators`, `share_weekly_summary`, `share_monthly_summary`, `share_current_streak`) default to `false`.
- **Server-Filtered Payloads Only:** `private.build_authorized_progress()` constructs only opted-in fields on the server. Verified via JSON payload inspection that **zero** `missed`, `excused`, `eligible`, `denominator`, `coverage`, `qaza`, `email`, or `city_lat`/`city_lng` values ever appear in community/profile/circle responses.
- **Instant Revocation:** Disabling any privacy flag immediately removes that field from the next server response and invalidates client React Query caches (`clearSensitiveCaches()`). Note: previously viewed information cannot be recalled after revocation.
- **Bilateral Blocking:** `private.is_blocked_between(a, b)` enforces mutual invisibility across directory searches, `/u/:username`, following lists (automatically deleted on block), reactions, circle progress views, and private avatar signed URLs.
- **Private Avatar Storage:** `avatars` bucket is private (`public = false`). Uploads strip EXIF/GPS via HTML Canvas WebP re-encoding (`<= 512x512`, `<= 2 MB`, SVG rejected). Signed URLs expire in 300 seconds and are restricted by Storage RLS to self, directory-visible non-blocked active members, or circle co-members.

## 4. Authoritative Server-Side Prayer Timing Enforcement

- Resolved the Phase 3 limitation in Migration `007` via `private.calculate_prayer_start_utc` (PL/pgSQL NOAA solar astronomy supporting all 11 calculation methods + Hanafi/Shafi Asr).
- `upsert_my_prayer` enforces server `now() >= (v_start_utc - interval '2 minutes')` for current-day `prayed` and `missed` statuses, preventing client clock spoofing or direct REST/RPC early logging while permitting `excused` on today and rejecting future local dates.

## 5. HTTP Security Headers, CSP & Secret Hygiene

Verified live via Journey I (`tests/e2e/production-preview.spec.ts` against `vite preview` mirroring `vercel.json`):
- `Content-Security-Policy`: `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://*.supabase.co; font-src 'self' data:; connect-src 'self' https://*.supabase.co wss://*.supabase.co; frame-ancestors 'none'; base-uri 'self'; form-action 'self';` (Zero `'unsafe-eval'`, zero inline scripts — `theme-init.js` loaded externally from `'self'`).
- `X-Frame-Options: DENY`
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=(self)`
- `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload` (in `vercel.json`)
- `Cross-Origin-Opener-Policy: same-origin`
- **Secret Scan:** `git ls-files` clean (`TRACKED_FILES_CLEAN`); zero `service_role` / `sb_secret_` references in `src/`, `public/`, `index.html`, or `vercel.json` (`CLIENT_BUNDLE_SECRETS_CLEAN`).
- **Production Bundle Hygiene:** `/dev/showcase` completely stripped from `dist/` (`PROD_BUNDLE_CLEAN`) and renders 404 in `vite preview`.
- **Dependency Audit:** `npm audit` reported **0 vulnerabilities** (`2026-12-10`).

## 6. Residual Risks / Post-Provisioning Checks

- Live Google OAuth round-trip, live custom SMTP email delivery, and live Edge Function (`delete-account`) invocation on Supabase Cloud have not been tested until cloud infrastructure is provisioned by the owner.
- Confirm Supabase Auth rate-limit settings and Vercel production headers after first live preview deployment (`P40`).

