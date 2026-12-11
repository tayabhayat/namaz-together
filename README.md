# Namaz Together

A free, non-commercial, English-only, desktop-first responsive Namaz tracking web application for friends and family. Built with privacy by default, granular opt-in community sharing, authoritative server-side security, and minimal modern neutral design.

## Production Deployment

- **Live Website:** https://namaz-together.vercel.app
- **Repository:** https://github.com/tayabhayat/namaz-together *(private, branch `main`)*
- **Hosting Stack (Free Tier, 3 Platforms Only):**
  - **GitHub:** Private source repository & GitHub Actions CI
  - **Supabase Free (`ap-south-1`, Mumbai):** Project `namaz-together` (`pidmgbtpexijdwrqxiuv`) — Auth (confirmation-free email/password), PostgreSQL + RLS (`migrations 001–010`), private `avatars` Storage bucket, `delete-account` Edge Function
  - **Vercel Hobby:** Project `namaz-together` (`https://namaz-together.vercel.app`) — Vite static SPA, strict CSP/HSTS headers, SPA rewrites

No custom SMTP, Brevo, Google Cloud, OAuth, SMS, or paid services are required.

## Core Capabilities

- **Simple Accounts & Open Registration:** Single-screen signup (`Full name`, `Email`, `Password` with show/hide toggle, `Terms & Privacy`) with immediate automatic sign-in, auto-generated unique username (editable in Settings), default Lahore/Asia/Karachi/Karachi/Hanafi settings, authenticated password change in Settings, and optional admin-controlled invite-only mode.
- **Daily Prayer Tracking & Analytics:** Five daily prayers (`Fajr`, `Dhuhr`, `Asr`, `Maghrib`, `Isha`) with `prayed`, `missed`, `excused`, and neutral `unlogged` states; explicit IANA timezones; optimistic updates with rollback; monthly history calendar; personal streaks; Recharts analytics and 16-week activity map.
- **Consent-First Community & Private Circles:** Alphabetic opt-in member directory, 6 independent privacy flags (all OFF by default) with instant revocation, follow/unfollow, bilateral blocking, supportive reactions, and invite-only prayer circles with ownership transfer and consent isolation.
- **Prayer Timings, Challenges, Private Qaza & Reminders:** Adhan JS timing engine paired with authoritative PostgreSQL NOAA solar start-time enforcement inside `upsert_my_prayer`, next-prayer countdown, optional non-competitive challenges, strictly private Qaza ledger, and in-app notifications.
- **Administration, Export & Account Deletion:** Aggregate-only admin moderation dashboard (`/admin`, admins have zero access to raw `prayer_logs` or `qaza_records`), JSON/CSV personal data export, verified account deletion (`request_account_deletion` + `delete-account` Edge Function), Privacy Policy (`/privacy`), and Terms of Use (`/terms`).

## Prerequisites

- Node.js 22 LTS (verified on `v22.22.2`) and npm 10
- Git
- Docker Engine usable **without sudo** (`id -nG` includes `docker`) for local Supabase

## Local Development

```bash
npm ci
npx supabase start        # local Supabase (127.0.0.1:54321-54323, confirmation-disabled auth)
npx supabase status
npm run dev               # http://localhost:5173/
```

Configure `.env.local` (never committed):
```env
VITE_SUPABASE_URL=http://127.0.0.1:54321
VITE_SUPABASE_PUBLISHABLE_KEY=<local publishable key from supabase status>
```

## Future Updates & Deployment Workflow

Frontend deployments do **not** automatically apply database migrations. To ship future updates safely:

1. Make changes locally and verify against local Supabase.
2. Run `npm run typecheck && npm run lint && npm run test && npm run build`.
3. Commit cleanly and `git push origin main` (verify GitHub Actions CI passes).
4. Verify the resulting Vercel production deployment (or run `npx vercel --prod` if deploying via CLI).
5. If new forward-only migrations (`011_...sql`) were added, apply them separately using `npx supabase link --project-ref pidmgbtpexijdwrqxiuv`, `npx supabase db push --remote --dry-run`, `npx supabase db push --remote`, then immediately unlink (`rm -rf supabase/.temp`).

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md), [docs/PRODUCTION_SETUP.md](docs/PRODUCTION_SETUP.md), and [docs/KNOWN_LIMITATIONS.md](docs/KNOWN_LIMITATIONS.md) for backup, rollback, and free-tier boundary details.
