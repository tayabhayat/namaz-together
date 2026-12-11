# Known Limitations & Honest Platform Boundaries

This document transparently records accepted product trade-offs, operational details, and free-tier platform boundaries for the live release at **https://namaz-together.vercel.app**.

## 1. Accepted Initial-Release Authentication Trade-Offs (Owner-Approved)

- **No Independent Email Verification:** By owner decision for this small, free, friends-and-family web app, hosted Supabase email/password Auth runs with email confirmation disabled (`enable_confirmations = false`). Registered email addresses act as sign-in credentials rather than independently verified identities. All database authorization and ownership checks rely authoritatively on authenticated account UUIDs (`auth.uid()`).
- **No Automated Email Password Recovery:** Because no external SMTP/Brevo email provider is connected in the initial release, email-based "Forgot Password" reset is hidden/disabled. Authenticated users can securely change their password anytime from **Profile & Settings** after confirming their current password.
- **Google OAuth Disabled:** Google OAuth (and other external identity-linking providers) remain disabled and must not be enabled while email confirmation is OFF without first re-enabling email verification and auditing Supabase automatic identity-linking security.

## 2. Deployment & CI Boundaries

- **Vercel Automatic GitHub Push Connection:** The Vercel CLI (`vercel git connect`) returned HTTP 400 (`You need to add a Login Connection to your GitHub account first`) for CLI account `tayabhayat36-5821`, so `namaz-together` currently deploys cleanly via `npx vercel --prod`. To enable automatic deploys on every GitHub `main` push, connect `tayabhayat/namaz-together` directly in **https://vercel.com/idiot2/namaz-together/settings/git**.
- **Manual Database Migrations:** Frontend deployments on Vercel do not automatically apply SQL migrations. Future schema migrations must be pushed explicitly via `npx supabase db push --remote` (after dry-run review) followed by `npx supabase unlink`.
- **WebKit Local Host Library Constraint:** Chromium and Firefox E2E tests passed locally; WebKit could not launch on the local Fedora host due to missing root-level `libicu74`/`libjpeg-turbo8` libraries.

## 3. Product & Free-Tier Platform Boundaries

- **Supabase Free Tier ($0/month):** 500 MB database, 50,000 MAUs, 1 GB storage, 500k Edge Function invocations/month, 5 GB egress/month, 1-day log retention, **auto-pauses after 7 days of inactivity** (data preserved; unpause from Supabase Dashboard), and no automated PITR backups (mitigated via periodic owner `pg_dump` backups in `docs/DEPLOYMENT.md`).
- **Vercel Hobby ($0/month):** Strictly non-commercial personal use, 100 GB Fast Data Transfer/month, 1M CDN requests, 100 deployments/day, 1 concurrent build.
- **Browser Prayer Reminders (Open-Tab Best Effort):** In-site and optional browser notifications operate while the site is open; delivery is not guaranteed when the browser tab is closed.
- **Astronomical Prayer Estimates:** Client Adhan JS and server PostgreSQL NOAA calculations agree within `<= 5` minutes; local mosque schedules may differ slightly, and the app is not a religious ruling.
- **Consent Revocation Recall:** Revoking a sharing preference takes effect immediately on subsequent server requests and clears local caches, but previously viewed or screenshotted information cannot be recalled.
