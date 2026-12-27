# Known Limitations & Honest Platform Boundaries

This document records accepted product trade-offs, device behavior boundaries, and free-tier hosting limits for Namaz Together V2 at **https://namaz-together.vercel.app**.

## 1. Accepted Authentication Trade-Offs (Owner-Approved)

- **No Independent Email Verification:** Hosted Supabase email/password Auth runs with email confirmation disabled (`enable_confirmations = false`) for this free friends-and-family web app. Email addresses act as sign-in identifiers rather than verified addresses; all authorization relies on `auth.uid()` UUIDs.
- **No Automated Email Password Recovery:** Because no external SMTP service is connected, unauthenticated email password reset is hidden. Signed-in users can change their password anytime in **Profile & Settings** after reauthenticating with their current password.
- **Google OAuth Disabled:** External OAuth identity providers remain disabled while email confirmation is turned off.

## 2. PWA & Mobile Push Notification Boundaries

- **iPhone / iPad Requires Home Screen Installation (iOS 16.4+):** Apple restricts Web Push on iOS and iPadOS to web apps added to the Home Screen from Safari (`Share -> Add to Home Screen`) and opened in standalone mode. Regular Safari tabs on iOS cannot subscribe to Web Push; the app detects this state and displays step-by-step installation instructions.
- **Best-Effort Delivery & OS Battery Management:** Web Push delivery relies on browser push services (FCM on Android/Chromium, APNs on iOS/macOS, Mozilla Autopush on Firefox) and a 1-minute `pg_cron` dispatch cycle. Focus modes, Do Not Disturb, aggressive Android OEM battery optimization, expired push endpoints, or lack of internet connectivity can delay or suppress notifications.
- **Physical Mobile Hardware Testing Not Performed in CI:** Headless Chromium tests verify manifest validity, service worker registration, VAPID key wiring, device subscription/revocation RPCs, and Edge Function authorization, but actual lock-screen push arrival on physical Android phones and physical iPhones has **NOT** been tested from this server environment. Follow the 4-step owner verification checklist in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).
- **Offline Prayer Writes Disabled by Design:** While offline, the service worker serves the cached public app shell and `/offline.html` fallback, and prayer write controls are disabled with a clear offline banner rather than queueing unauthenticated local mutations on shared devices.

## 3. Free-Tier Hosting & Operational Boundaries

- **Supabase Free Tier ($0/month):** 500 MB database, 50,000 MAUs, 1 GB storage, 500k Edge Function invocations/month, 5 GB egress/month, 1-day log retention, and no automated PITR backups (use periodic `pg_dump` backups in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)). Minute-level `pg_cron` dispatch uses ~43,200 base invocations/month (~8.6% of quota) and scales comfortably through ~100–500 active push users before batch/retention tuning is needed.
- **Vercel Hobby ($0/month):** Non-commercial personal use, 100 GB Fast Data Transfer/month, 1M CDN requests. Automatic GitHub push deployments require linking `tayabhayat/namaz-together` in Vercel Project Settings -> Git; CLI deployments via `npx vercel --prod` work directly.
- **Manual Additive SQL Migrations:** Vercel deployments do not run database migrations automatically. Apply new forward-only migrations explicitly to `pidmgbtpexijdwrqxiuv` and unlink the local CLI afterward.
- **Astronomical Prayer Estimates & Consent Recall:** Client Adhan JS and server PostgreSQL NOAA calculations agree within `<= 5` minutes; local mosque congregation times vary, and the app is not a religious ruling. Revoking sharing consent applies immediately on subsequent reads, though previously viewed or screenshotted data cannot be recalled.
