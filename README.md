# Namaz Together

A free, non-commercial, English-only, desktop-first responsive Namaz tracking web application for friends and family. Built with privacy by default, granular opt-in community sharing, authoritative server-side security, and minimal modern neutral design.

**Release Classification:**
- **Implementation complete & locally verified**
- **Ready for 3-platform free-tier deployment:** **GitHub + Supabase + Vercel** *(no SMTP, Brevo, Google Cloud, OAuth, SMS, or paid third-party services required; not deployed remotely yet)*

## Core Capabilities

- **Simple Accounts & Open Registration:** Single-screen signup (`Full name`, `Email`, `Password` with show/hide toggle, `Terms & Privacy`) with immediate automatic sign-in, auto-generated unique username (editable in Settings), default Lahore/Asia/Karachi/Karachi/Hanafi settings, zero email confirmation/OTP/onboarding friction, authenticated password change in Settings, and optional admin-controlled invite-only mode.
- **Daily Prayer Tracking & Analytics:** Five daily prayers (`Fajr`, `Dhuhr`, `Asr`, `Maghrib`, `Isha`) with `prayed`, `missed`, `excused`, and neutral `unlogged` states; explicit IANA timezones; optimistic updates with rollback; monthly history calendar; personal streaks; Recharts analytics and 16-week heatmap.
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

## Deployment (3 Platforms Only)

See [docs/PRODUCTION_SETUP.md](docs/PRODUCTION_SETUP.md), [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md), and [docs/OWNER_ACTIONS.md](docs/OWNER_ACTIONS.md) for the exact step-by-step **GitHub -> Supabase -> Vercel** setup.
