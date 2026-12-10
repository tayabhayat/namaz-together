# Namaz Together

A free, non-commercial, English-only, desktop-first responsive Namaz tracking web application for friends and family. Built with privacy by default, granular opt-in community sharing, authoritative server-side security, and minimal modern neutral design.

**Release Classification:**
- **Implementation complete** (Phases 1–6 feature scope, migrations `001`–`008`, Edge Function `delete-account`, and tests)
- **Locally verified** (against real local Supabase Docker stack, Chromium & Firefox E2E, WCAG 2.2 AA, 8 viewports, strict CSP production preview)
- **Ready for production configuration** (NOT deployed to production; requires owner cloud provisioning and explicit approval — see [docs/OWNER_ACTIONS.md](docs/OWNER_ACTIONS.md) and [docs/PRODUCTION_SETUP.md](docs/PRODUCTION_SETUP.md))

## Core Capabilities

- **Accounts & Invite-Only Access (`P07–P12`)**: Cryptographically random, SHA-256 hashed, expiring, single-use registration invitations; email verification; password reset; optional feature-flagged Google OAuth (`VITE_ENABLE_GOOGLE_OAUTH`); server-controlled `memberships` lifecycle; unique case-insensitive usernames; private EXIF-stripped WebP avatars; 6 independent privacy flags (all OFF by default).
- **Daily Prayer Tracking & Analytics (`P13–P18`)**: Five daily prayers (`Fajr`, `Dhuhr`, `Asr`, `Maghrib`, `Isha`) with `prayed`, `missed`, `excused`, and neutral `unlogged` states; explicit IANA timezones (default `Asia/Karachi`); optimistic updates with rollback; monthly history calendar; streaks (fully excused days neutral, open today never breaks streak); Recharts analytics and 16-week heatmap.
- **Consent-First Community & Private Circles (`P19–P25`)**: Alphabetic opt-in member directory, granular 5-category progress sharing with instant revocation, follow/unfollow, bilateral blocking, supportive reactions (`Dua`, `MashaAllah`, `Keep going`, `Encouragement`), and invite-only prayer circles with ownership transfer and consent isolation.
- **Prayer Timings, Challenges, Private Qaza & Reminders (`P26–P31`)**: Real Adhan JS timing engine (default Lahore, Karachi method, Hanafi Asr) paired with authoritative PostgreSQL NOAA solar start-time enforcement inside `upsert_my_prayer`, next-prayer countdown, optional non-competitive challenges, strictly private Qaza ledger, in-app notifications, and opt-in reminder preferences.
- **Administration, Export & Account Deletion (`P32–P42`)**: Aggregate-only admin moderation dashboard (admins have zero access to raw `prayer_logs` or `qaza_records`), invite management, open/invite-only registration toggle, community announcements, reports queue, audit logs, JSON/CSV personal data export, verified account deletion (`request_account_deletion` + `delete-account` Edge Function), Privacy Policy (`/privacy`), and Terms of Use (`/terms`).

## Prerequisites

- Node.js 22 LTS (verified on `v22.22.2`) and npm 10
- Git
- Docker Engine usable **without sudo** (`id -nG` includes `docker`) for local Supabase

## Local Development & Verification

```bash
# 1. Install dependencies cleanly from lockfile
npm ci

# 2. Start isolated local Supabase stack (127.0.0.1:54321-54324, Mailpit at :54324)
npx supabase start
npx supabase status

# 3. Configure local-only .env.local (never commit)
# VITE_SUPABASE_URL=http://127.0.0.1:54321
# VITE_SUPABASE_PUBLISHABLE_KEY=<local publishable key from supabase status>
# VITE_ENABLE_GOOGLE_OAUTH=false

# 4. Run development server (http://127.0.0.1:5173/)
npm run dev

# 5. Verification suite
npm run typecheck
npm run lint
npm run test                    # Vitest unit, domain & optimistic rollback tests
npx supabase db reset           # Fresh install of migrations 001-008
npx supabase test db            # 32 pgTAP RLS & security tests
npm run test:integration        # 26 real local Supabase multi-account security tests
npm run build                   # Optimized production bundle -> dist/
npx playwright test --project=chromium --workers=2
npx playwright test --project=firefox
npm audit
```

## Documentation Index

- [AGENTS.md](AGENTS.md) — Engineering & security guardrails
- [docs/PROGRESS.md](docs/PROGRESS.md) — Full task-by-task verification ledger (`P01–P42`)
- [docs/TASKS.md](docs/TASKS.md) — Implementation roadmap status
- [docs/DECISIONS.md](docs/DECISIONS.md) — Approved product & architecture decisions
- [docs/SECURITY_AUDIT.md](docs/SECURITY_AUDIT.md) — Security, RLS, privacy & CSP audit
- [docs/TEST_REPORT.md](docs/TEST_REPORT.md) — Executed test results & coverage evidence
- [docs/PRODUCTION_SETUP.md](docs/PRODUCTION_SETUP.md) — Step-by-step free-tier Supabase + Vercel + SMTP + OAuth guide
- [docs/OWNER_ACTIONS.md](docs/OWNER_ACTIONS.md) — Concrete checklist of owner actions required for live launch
- [docs/RELEASE_CHECKLIST.md](docs/RELEASE_CHECKLIST.md) — Pre-launch verification & rollback checklist
- [docs/KNOWN_LIMITATIONS.md](docs/KNOWN_LIMITATIONS.md) — Honest environment & platform boundaries
- [docs/CHANGELOG.md](docs/CHANGELOG.md) — Milestone release history
