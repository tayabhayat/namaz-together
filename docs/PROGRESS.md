# Progress Ledger

> **Current Checkpoint:** Phase 2 (`P07–P12`) + `P05` complete and verified locally against real local Supabase. Stopped at the Phase 2 checkpoint awaiting owner review before Phase 3 (`P13–P18`).

## Status legend

| Label | Meaning |
|---|---|
| **Verified locally** | Implemented, with acceptance checks executed on this machine and actual output recorded |
| **Configured, not externally verified** | Files exist and pass local checks, but the external system (GitHub Actions, Vercel, Google OAuth) has not executed them |
| **Blocked** | Cannot proceed until a named prerequisite is resolved |
| **Deferred** | Intentionally postponed to a later task/phase, by decision |
| **Not started** | No work done |

## Task ledger

| Task | Status | Actual Verification Evidence (2026-12-08) |
|---|---|---|
| P00–P03 | Verified locally | Repo initialized, docs audited, 8 third-party + 3 custom skills with licenses preserved, `npm ci` + `npm audit` = **0 vulnerabilities**. |
| P04 Tokens, UI kit & shell | Verified locally | Bundled Inter (`@fontsource-variable/inter`), neutral grey disabled buttons, aligned showcase error card, strict CSP (moved theme script to `public/theme-init.js`, removed `script-src 'unsafe-inline'`, narrowed `img-src`, added HSTS/COOP, mirrored in `vite.config.ts` preview headers). Playwright 8-viewport & axe-core WCAG 2.2 AA: **PASS**. |
| P05 Local Supabase & types | **Verified locally** | Verified `id -nG` includes `docker`, `docker version` client=29.9.3/server=29.9.3 without sudo. Pinned `supabase@3.5.0` devDependency. Started local stack (`npx supabase start`), confirmed `NO_REMOTE_LINK_OK`, verified Postgres (`54322`), GoTrue Auth (`v2.199.0`), Storage, API (`54321`), and Mailpit (`54324`). Generated real types into `src/types/database.ts` (297 lines). |
| P06 CI & preview config | **Deferred (configured locally)** | `.github/workflows/ci.yml` and hardened `vercel.json` ready; live CI run and Vercel preview deferred per owner decision. |
| P07 Migration 001 + RLS tests | **Verified locally** | `supabase/migrations/20261208000001_001_accounts_membership_privacy.sql` applied cleanly via `npx supabase db reset`. Dedicated `memberships` table (zero client writes), `admin_roles` (zero client grants), `app_settings`, `registration_invites` (SHA-256 hashed, expiring, single-use, atomic), `rate_limit_events`, `profiles`, `user_settings`, `privacy_settings` (all 6 flags `false`), private `avatars` bucket (2 MiB, jpeg/png/webp). **pgTAP (`npx supabase test db`): 12/12 PASS.** |
| P08–P09 Auth, Invites, OAuth, Reset | **Verified locally** *(Google live round-trip deferred)* | Implemented `/login`, `/invite` (`#t=` fragment stripped immediately), `/register`, `/verify-email`, `/forgot-password`, `/reset-password`, `/auth/callback` (PKCE), `AuthProvider` (cache clearing on sign-out & user switch). Google OAuth UI + PKCE wiring implemented and DB invite parity verified; live Google provider round-trip deferred until owner OAuth credentials are configured. |
| P10 Onboarding & Usernames | **Verified locally** | `/onboarding` pre-fills Lahore, Pakistan / `Asia/Karachi` / Karachi / Hanafi defaults, normalizes lowercase unique usernames, blocks reserved names, sets all 6 privacy flags `false`, activates membership atomically. |
| P11 Profile, Avatar, Privacy & Guards | **Verified locally** | Implemented `/settings` (display name, controlled username change, canvas WebP EXIF-stripping private avatar upload + 300s signed URL, prayer defaults), `/settings/privacy` (6 independent opt-in switches, live shared-field preview, instant server revocation), `/unauthorized`, `/suspended`, and `RequireActiveMember`/`RequireSession` guards. |
| P12 Multi-account Security Suite | **Verified locally** | `npm run test:integration` (`tests/integration/phase2-security.test.ts`): **12/12 test groups PASS** against real local Supabase accounts — anon denial, uninvited email & Google OAuth denial, expired/reused invites, 10-way concurrent invite race (exactly 1 winner), cross-account read/write denial, privilege escalation denial, suspended-user lockout, case-insensitive username collision, private avatar cross-user denial, default-off consent & revocation, 6th-attempt rate limiting (`rate_limited`), admin open-registration toggle. |
| P13–P42 | Not started | Awaiting Phase 2 checkpoint review & Phase 3 authorization. |

## 2026-12-08 Phase 2 Regression Summary

| Check | Command | Result |
|---|---|---|
| Typecheck | `npm run typecheck` | **PASS** (0 errors against generated `src/types/database.ts`) |
| Lint | `npm run lint` | **PASS** (0 errors, 0 warnings) |
| Unit tests | `npm run test` | **PASS** (10/10 across `foundation.test.tsx` and `auth-utils.test.ts`) |
| Production build | `npm run build` | **PASS** (`PROD_BUNDLE_CLEAN`, Inter `.woff2` bundled locally) |
| Database RLS (pgTAP) | `npx supabase test db` | **PASS** (12/12) |
| Multi-account security | `npm run test:integration` | **PASS** (12/12 against live local Supabase) |
| E2E + 8 viewports + axe | `npx playwright test` | **PASS** (11/11 — 0 WCAG 2.2 AA violations, 0 overflow, 0 console errors) |
| Dependency audit | `npm audit` | **PASS** (0 vulnerabilities) |
