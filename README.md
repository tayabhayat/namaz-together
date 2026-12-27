# Namaz Together

A free, non-commercial, English-only, mobile-first and desktop-responsive Namaz tracking web application (PWA) for friends and family. Built with privacy by default, independent opt-in sharing for Friends and Prayer Circles, background Web Push reminders, and server-enforced PostgreSQL security.

## Production Deployment

- **Live Website:** https://namaz-together.vercel.app
- **Repository:** https://github.com/tayabhayat/namaz-together *(private, branch `main`)*
- **Hosting Stack ($0/month recurring, 3 Free-Tier Platforms Only):**
  - **GitHub:** Private source repository and GitHub Actions CI (`.github/workflows/ci.yml`)
  - **Supabase Free (`ap-south-1`, Mumbai):** Project `namaz-together` (`pidmgbtpexijdwrqxiuv`) running confirmation-free email/password Auth, PostgreSQL + RLS (`migrations 001–014`), `pg_cron` + `pg_net` push scheduler, private `avatars` Storage bucket, and `delete-account` + `push-dispatch` Edge Functions
  - **Vercel Hobby:** Project `namaz-together` (`https://namaz-together.vercel.app`) serving the Vite static PWA, `/sw.js`, `/manifest.webmanifest`, strict CSP/HSTS headers, and SPA rewrites

No custom SMTP, Brevo, Google Cloud, OAuth, SMS, or paid third-party services are required.

## Core V2 Capabilities

- **Installable PWA & Mobile-First Ergonomics:** Standalone Web App Manifest (`Namaz Together` / `Namaz`), original vector mihrab-and-crescent icons (`192`, `512`, maskable, Apple Touch), safe service worker precaching only public shell assets (`/offline.html`, controlled update banner, automatic cache wipe on sign-out), five-tab mobile bottom navigation (`Today`, `Progress`, `Friends`, `Circles`, `More`), `>= 44px` mobile touch targets, bottom-sheet mobile dialogs, and safe-area support across `320px–1440px`.
- **Simple Accounts & Open Registration:** Four-field signup (`Full name`, `Email`, `Password` with show/hide toggle, `Terms & Privacy`) with immediate sign-in, auto-generated unique username, Lahore/`Asia/Karachi`/Karachi/Hanafi defaults, authenticated password change in Settings, and optional admin invite-only mode.
- **One-Tap Daily Prayer Tracking & Progress:** Five daily prayers (`Fajr`, `Dhuhr`, `Asr`, `Maghrib`, `Isha`) with `prayed`, `missed`, `excused`, whole-day excused helper, and neutral `unlogged` state; explicit IANA timezones; optimistic updates with rollback; monthly calendar; personal streaks; Recharts analytics, 16-week activity map, personal milestones, weekly recaps, and local PNG/WhatsApp progress share cards (`Weekly`, `Monthly`, `Milestones`, `Challenge`).
- **Background Web Push Notifications:** RFC 8291/8292 VAPID Web Push via `push-dispatch` Edge Function + `pg_cron` minute scheduler. Supports prayer-time reminders, advance offsets (`5/10/15/30 min`), unlogged follow-ups, daily check-ins, circle invites, encouragement reactions, challenges, weekly recaps, quiet hours, multi-device management, test push, and shared-browser sign-out cleanup.
- **Friends & Private Prayer Circles:** `Following` updates feed with supportive reactions (`MashaAllah`, `Dua`, `Keep going`, `Encouragement`), `Find Friends` opt-in member search, bilateral blocking, and private Prayer Circles with `Daily` / `Weekly` / `Monthly` progress views, independent per-circle sharing consent, WhatsApp invite links, and direct `@username` invitations.
- **Administration, Export & Account Deletion:** Aggregate-only `/admin` dashboard (zero admin access to raw `prayer_logs` or `qaza_records`), runtime **Release & Notification Controls** (`admin_set_feature_flags`), JSON/CSV personal data export, and verified account deletion (`delete-account` Edge Function).

## Local Development

```bash
npm ci
npx supabase start        # local Supabase (127.0.0.1:54321-54323, confirmation-disabled auth)
npm run dev               # http://127.0.0.1:5173/
```

Configure `.env.local` (git-ignored):
```env
VITE_SUPABASE_URL=http://127.0.0.1:54321
VITE_SUPABASE_PUBLISHABLE_KEY=<local publishable key from supabase status>
# Optional for local Web Push UI testing:
# VITE_VAPID_PUBLIC_KEY=<base64url P-256 public key>
```

## Verification & Deployment Workflow

1. Run local checks:
   ```bash
   npm run typecheck && npm run lint && npm run test && npm run test:integration && npm run build
   npx playwright test --project=chromium --workers=1
   ```
2. Commit and push to `origin/main`, then verify GitHub Actions CI passes.
3. Apply any new additive migrations (`015_...sql`) and Edge Function updates to `pidmgbtpexijdwrqxiuv`, deploy Vercel preview first, then promote/deploy production (`npx vercel --prod`) and unlink local Supabase CLI (`npx supabase unlink`).

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md), [docs/PRODUCTION_SETUP.md](docs/PRODUCTION_SETUP.md), and [docs/KNOWN_LIMITATIONS.md](docs/KNOWN_LIMITATIONS.md) for push capacity estimates, backup, and rollback procedures.
