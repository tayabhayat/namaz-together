# Implementation Plan — Namaz Together

> **Status:** Pre-Development Plan — Pending Owner Approval  
> **Baseline:** Aligned strictly with `docs/TASKS.md` (P01–P42), `docs/PRD.md`, `docs/ARCHITECTURE.md`, `docs/DATABASE_SCHEMA.md`, `docs/SECURITY_RULES.md`, `docs/PRIVACY_RULES.md`, and `docs/PRAYER_LOGIC.md`.

---

## 1. Proposed Project Directory Structure

Once approved (promoting the kit to repository root in P02):

```text
/
├── .agents/
│   └── skills/                   # Audited Antigravity workspace skills
├── .github/
│   └── workflows/
│       └── ci.yml                # lint, typecheck, unit tests, build, security audit
├── docs/                         # Complete product, architecture, security & audit docs
├── public/                       # Static assets (favicon, robots.txt disallowing private routes)
├── src/
│   ├── app/                      # Router, QueryClientProvider, AuthProvider, ThemeProvider, ErrorBoundary
│   ├── components/
│   │   ├── ui/                   # shadcn/ui accessible primitives
│   │   └── layout/               # Desktop 240px sidebar, mobile drawer, AppShell, PageHeader
│   ├── features/
│   │   ├── auth/                 # Login, register, forgot-password, callback, onboarding, auth guards
│   │   ├── prayers/              # Daily tracker, history calendar, domain logic (streaks, consistency, local dates)
│   │   ├── analytics/            # Weekly/monthly/yearly charts, heatmap, per-prayer stats, text equivalents
│   │   ├── community/            # Member directory, profiles, follow/block, supportive reactions
│   │   ├── circles/              # Private circles, invites, member management, circle sharing
│   │   ├── challenges/           # Consistency challenges & personal participation
│   │   ├── prayer-times/         # Adhan JS calculator, city/method/Asr settings, countdown, reminders
│   │   ├── qaza/                 # Private Qaza tracker (independent from daily logs)
│   │   ├── notifications/        # In-app notification center & reminder preferences
│   │   ├── settings/             # Profile, avatar, privacy controls, data export, account deletion
│   │   └── admin/                # Report queue, user moderation, announcements, aggregate stats, audit log
│   ├── lib/                      # supabase client, date/timezone helpers, error normalizer, query keys
│   ├── styles/                   # Design tokens (light + dark WCAG AA), Tailwind v4 @theme, global CSS
│   └── types/                    # Generated Supabase DB types + shared domain types
├── supabase/
│   ├── config.toml               # Local Supabase configuration
│   ├── migrations/               # 001..008 ordered SQL migrations (tables, constraints, RLS, RPCs)
│   ├── functions/
│   │   └── delete-account/       # Privileged Edge Function for verified account deletion
│   └── tests/                    # Multi-account & anon RLS authorization tests
├── tests/
│   ├── unit/                     # Vitest unit tests (prayer logic, dates, Zod schemas, Adhan)
│   └── e2e/                      # Playwright E2E, 8-viewport responsive & axe-core a11y tests
├── .env.example
├── AGENTS.md
├── README.md
├── package.json
├── tsconfig.json
├── vercel.json                   # SPA rewrite + CSP & security headers
└── vite.config.ts
```

---

## 2. Database Migration Plan (001–008)

Every migration includes explicit table constraints, indexes, `ALTER TABLE ... ENABLE ROW LEVEL SECURITY`, least-privilege `GRANT`/`REVOKE` statements, and automated multi-account RLS verification tests (anonymous, User A, User B, Admin):

1. **`001_enums_profiles_settings.sql`** — Enums (`prayer_name`, `prayer_status`, `theme_preference`, `circle_role`, `reaction_kind`, `report_status`), `profiles` (case-insensitive unique username, `onboarding_completed_at`), `user_settings` (timezone, city, city_lat/lng, calculation_method, madhab, theme, reminder_preferences), `privacy_settings` (defaults `false`), private `avatars` storage bucket policies.
2. **`002_prayer_logs.sql`** — `prayer_logs` with `PK(user_id, local_date, prayer)`, `timezone_at_entry`, `created_at`, `updated_at`, index `(user_id, local_date desc)`.
3. **`003_prayer_rls_and_rpcs.sql`** — Own-only RLS on `profiles`, `user_settings`, `privacy_settings`, `prayer_logs`; RPCs `upsert_my_prayer` (server-side timezone-aware non-future-date validation), `clear_my_prayer`, `list_my_prayers` (<= 366-day bound), `set_my_privacy`.
4. **`004_social_blocks_community_rpcs.sql`** — `follows`, `blocks` (no self-follow/self-block, reverse index); `SECURITY DEFINER` RPCs with `SET search_path = ''`: `list_community_progress` (keyset pagination, limit <= 50, consent + bilateral block checks, completed count only), `get_member_summary`, `search_directory`.
5. **`005_circles_and_invites.sql`** — `circles`, `circle_members` (`share_progress default false`), `circle_invites` (hashed single-use expiring tokens); atomic RPCs `create_circle`, `issue_circle_invite`, `accept_circle_invite`, `list_circle_progress`, `transfer_circle_ownership`, `leave_or_remove_circle_member`.
6. **`006_reactions_and_challenges.sql`** — `reactions` (unique per sender/recipient/date/kind + `created_at` for rate limiting), `challenges` (`end_date >= start_date`, optional `circle_id`), `challenge_members`; RPC `send_reaction` (consent + bilateral block + rate limit).
7. **`007_qaza_and_notifications.sql`** — `qaza_records` (strictly owner-only RLS, never exposed in community/admin RPCs), `notifications` (no private worship details of others).
8. **`008_reports_announcements_admin_audit.sql`** — `reports`, `announcements` (authenticated read, admin write), `admin_roles` (server-managed), `audit_logs` (no raw prayer data); role-checked admin RPCs (aggregate counts, moderation queue, announcements) + `export_my_data`.

---

## 3. Phased Execution Roadmap (Mapped to `docs/TASKS.md`)

We will execute strictly sequentially with a **phase gate** (verification + owner review) at the end of each phase:

### Phase 1 — Foundation (`P01–P06`)
- Confirm open decisions & workspace layout (`P01`).
- Initialize Git repo, promote kit files, scaffold Vite + React + TypeScript + Tailwind v4 + shadcn/ui (`P02`).
- Pin dependencies, configure ESLint, Prettier, Vitest, Playwright, and npm scripts (`P03`).
- Implement light/dark WCAG AA design tokens and responsive desktop-sidebar / mobile-drawer shell (`P04`).
- Initialize local Supabase stack (Docker) and TypeScript DB type generation (`P05`).
- Configure GitHub Actions CI (`lint`, `typecheck`, `test`, `build`) and Vercel `vercel.json` preview config (`P06`).

### Phase 2 — Accounts & Privacy (`P07–P12`)
- Apply Migration 001 + RLS tests (`P07`).
- Implement signup, email verification, PKCE callback, login/logout, password reset, optional Google OAuth (`P08–P09`).
- Build onboarding flow (unique username, timezone/city, calculation defaults, consent off by default) (`P10`).
- Build privacy settings UI (live preview of shared fields, instant revocation) and auth route guards (`P11`).
- Run automated cross-account & anonymous isolation tests (`P12`).

### Phase 3 — Core Prayer Tracking & Analytics (`P13–P18`)
- Apply Migrations 002–003 + RLS/RPC tests (`P13`).
- Build & unit-test pure domain modules: local date/timezone helpers (midnight, DST, leap day, timezone switches) (`P14`).
- Implement Daily Tracker (5 rows, explicit statuses, undo/edit, optimistic rollback, retry) (`P15`).
- Implement Date Navigation & History Calendar with day detail drawer/modal (`P16`).
- Build & unit-test streak, consistency, and logging coverage calculations (`P17`).
- Build Analytics dashboard (weekly/monthly/yearly Recharts + calendar heatmap + per-prayer stats + accessible text tables) (`P18`).

### Phase 4 — Community & Private Circles (`P19–P25`)
- Apply Migration 004 + comprehensive anon/other-user/revocation/block RLS tests (`P19–P20`).
- Build paginated Member Directory (alphabetic/recent, no worship rankings) and Member Profile summaries (`P21`).
- Implement Follow/Unfollow, Bilateral Blocking, and allowlisted Supportive Reactions (`P22`).
- Apply Migration 005 + build Circles UI (create, invite links, accept, leave/remove, ownership transfer, per-circle sharing toggle) (`P23–P24`).
- Test invite race conditions and membership permission boundaries (`P25`).

### Phase 5 — Extended Features (`P26–P31`)
- Implement Adhan JS prayer-time calculator, city/method/Asr settings, estimate disclaimer, and unit tests (`P26`).
- Implement Next-Prayer countdown and in-site / optional browser reminders (`P27`).
- Apply Migration 006 (challenges) & build Challenges UI (`P28`).
- Apply Migration 007 & build Private Qaza tracker (`P29`) and Notifications + preferences (`P30`).
- Full light/dark theme polish & 8-viewport responsive visual inspection (`P31`).

### Phase 6 — Operations, Security Audit & Launch (`P32–P42`)
- Apply Migration 008 (reports, announcements, admin_roles, audit_logs) + RLS tests (`P32`).
- Build Admin Dashboard (moderation queue, announcements, aggregate metrics, audit viewer — zero raw prayer access) (`P33`).
- Implement Personal Data Export (CSV/JSON) (`P34`) and Verified Account Deletion Edge Function (`P35`).
- Execute full RLS & security regression suite (`docs/SECURITY_AUDIT.md`) (`P36`).
- Execute Playwright cross-browser, 8-viewport responsive, axe-core accessibility, and Lighthouse performance audit (`docs/QA_REPORT.md`) (`P37`).
- Review Privacy Notice & Terms with owner (`P38`), verify free-tier quotas & backup/restore drill (`P39`).
- Preview deployment + smoke tests (`P40`), owner-approved production deployment (`P41`), launch checklist & rollback docs (`docs/LAUNCH_CHECKLIST.md`) (`P42`).

---

## 4. Verification Standards Per Task

Every task must pass before updating `docs/PROGRESS.md`:
1. `npm run typecheck` (TypeScript strict, 0 errors)
2. `npm run lint` (ESLint, 0 errors)
3. `npm run test` (Vitest unit/integration tests)
4. `npm run build` (clean Vite production build)
5. Browser visual & interactive verification (desktop + mobile screenshots, 0 console/network errors) for UI tasks
6. Multi-account + anonymous RLS tests for database tasks

