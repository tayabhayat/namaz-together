# Production Setup Record (GitHub + Supabase + Vercel)

Namaz Together V2 runs on **three free-tier platforms only** (**GitHub**, **Supabase Free**, and **Vercel Hobby**). No custom SMTP, Brevo, Google Cloud, OAuth, SMS, or paid services are used.

---

## 1. GitHub (Private Source Repository)

- **Repository:** `https://github.com/tayabhayat/namaz-together` (Private)
- **Default Branch:** `main`
- **CI Workflow:** `.github/workflows/ci.yml` (`npm ci`, `typecheck`, `lint`, `test`, `build`, `npm audit --audit-level=high`)

---

## 2. Supabase Cloud (Auth, PostgreSQL, Storage, Cron & Edge Functions)

- **Organization:** `Namaz Together` (`xklnoxkhooznewgbrggy`, Free plan)
- **Project:** `namaz-together` (`pidmgbtpexijdwrqxiuv`, Mumbai `ap-south-1`)
- **API URL:** `https://pidmgbtpexijdwrqxiuv.supabase.co`
- **Applied Migrations (`001–014`, additive forward-only):**
  - `001`–`010`: V1 accounts, memberships, privacy, prayer logs, NOAA server start-time check, community/blocks, circles, reactions/challenges, Qaza/notifications, admin/audit/export/deletion, open registration, confirmation-free auth.
  - `20261219000011_011_v2_push_notifications.sql`: `notification_preferences`, `push_subscriptions`, `notification_jobs`, `notification_delivery_logs`, RLS, device registration/revocation/sign-out RPCs, and `claim_due_notification_jobs_srv`.
  - `20261219000012_012_v2_circles_friends_milestones.sql`: V2 feature flags on `app_settings`, independent per-circle sharing columns (`share_prayer_indicators`, `share_monthly_summary`, `share_current_streak`), multi-use hashed `circle_invites`, `get_circle_detail` V2 progress output, `list_friends_activity_feed`, `user_milestones`, `mark_day_excused`, and `admin_set_feature_flags`.
  - `20261221000013_013_v2_push_scheduler_and_events.sql`: `pg_cron` + `pg_net` schedules (`namaz-push-dispatch` every minute, `namaz-notification-retention` daily at 03:15 UTC), `private.enqueue_event_push`, triggers for reactions/followers/milestones, and `invoke_push_dispatch_cron`.
  - `20261227000014_014_v2_notifications_and_circle_search.sql`: `circle_member_invites` table + RLS, `send_circle_member_invite`, `list_my_pending_circle_invites`, `respond_circle_member_invite`, circle-challenge notification trigger (`trg_challenges_notify_circle`), refined follower notification, and V2 cleanup in `request_account_deletion`.
- **Deployed Edge Functions:**
  - `delete-account` (`ACTIVE`, `verify_jwt: true`)
  - `push-dispatch` (`ACTIVE`, `verify_jwt: false` so `pg_cron` can invoke `sync_and_dispatch` via `x-cron-secret`, while `send_test` verifies caller user JWT via `supabase.auth.getUser`)
- **Configured Edge Function & Vault Secrets (Never Committed):**
  - Edge Function secrets: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `PUSH_CRON_SECRET`
  - Supabase Vault (`vault.decrypted_secrets`): `push_cron_secret`, `push_dispatch_url`
- **Storage:** Private bucket `avatars` (`public = false`, 2 MiB limit, `image/jpeg`, `image/png`, `image/webp`)
- **Hosted Auth Configuration:**
  - `auth.email.enabled = true`, `auth.email.enable_confirmations = false`
  - `auth.external.google.enabled = false`
  - `auth.site_url = "https://namaz-together.vercel.app"`
- **Local Isolation:** Local Supabase CLI is unlinked (`npx supabase unlink`) after production operations so local commands target `127.0.0.1:54321` only.

---

## 3. Vercel (Frontend & PWA Hosting)

- **Project:** `namaz-together` (team `idiot2`, Hobby plan)
- **Production URL:** `https://namaz-together.vercel.app`
- **Public Environment Variables:**
  - `VITE_SUPABASE_URL`
  - `VITE_SUPABASE_PUBLISHABLE_KEY`
  - `VITE_VAPID_PUBLIC_KEY` (ECDSA P-256 public key only; private key stays exclusively in Supabase Edge Function secrets)
  - `VITE_ENABLE_GOOGLE_OAUTH=false`
- **PWA & Security Headers (`vercel.json`):**
  - `/sw.js`: `Cache-Control: public, max-age=0, must-revalidate`, `Service-Worker-Allowed: /`
  - `/manifest.webmanifest`: `Content-Type: application/manifest+json`
  - Global security headers: HSTS, strict CSP (`default-src 'self'; worker-src 'self'; manifest-src 'self'; connect-src 'self' https://*.supabase.co wss://*.supabase.co`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `COOP`.

---

## 4. Production Owner Account Preservation

- Owner account `@tayyab_hayyat` (UUID `e449d6df-3af4-4ff8-8f10-e1fccacfcde2`) retains `super_admin` in `public.admin_roles`, along with all existing production member accounts, prayer records, Qaza entries, and privacy preferences.
