# Deployment, Capacity, Backup & Rollback Runbook

> **Status:** **Namaz Together V2 deployed and verified in Production (2026-12-27).**

## 1. Live Production Stack (3 Free-Tier Platforms)

| Platform | Resource | Plan & Region | V2 Production Configuration |
|---|---|---|---|
| **GitHub** | `https://github.com/tayabhayat/namaz-together` | Private (`main`) | GitHub Actions CI (`ci.yml`: `npm ci`, `typecheck`, `lint`, `test`, `build`, `npm audit --audit-level=high`) |
| **Supabase** | `namaz-together` (`pidmgbtpexijdwrqxiuv`) | Free, Mumbai (`ap-south-1`) | Migrations `001–014`, RLS enabled on all public tables, private `avatars` bucket, Edge Functions `delete-account` & `push-dispatch`, `pg_cron` jobs `namaz-push-dispatch` (`* * * * *`) & `namaz-notification-retention` (`15 3 * * *`), Vault secrets `push_cron_secret` & `push_dispatch_url` |
| **Vercel** | `namaz-together` (`idiot2`) | Hobby ($0/mo) | Live at **https://namaz-together.vercel.app**, `/sw.js` (`max-age=0, must-revalidate`), `/manifest.webmanifest`, strict CSP (`worker-src 'self'; manifest-src 'self'`), public `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, and `VITE_VAPID_PUBLIC_KEY` |

No paid third-party services, custom SMTP, Brevo, Google Cloud, OAuth, or SMS providers are used.

---

## 2. Free-Tier Web Push Capacity Analysis (10 to 1,000 Users)

Supabase Free provides **500,000 Edge Function invocations/month**, **500 MB PostgreSQL storage**, **50,000 MAUs**, and **5 GB egress/month**.

Because `pg_cron` triggers `push-dispatch` once per minute (`1,440` ticks/day ≈ `43,200` invocations/month) and each tick processes due jobs in batches rather than invoking one Edge Function per user, Edge Function usage scales gently:

| Active Push Users | Est. Monthly Edge Function Calls (`500k` limit) | Est. 30-Day Retained Job/Log Storage (`500 MB` limit) | Operational Assessment on Free Tier |
|---|---|---|---|
| **10 users** | ~43,500 (`8.7%`) | < 2 MB (~2k rows) | Runs with wide margin on Free tier. |
| **50 users** | ~44,500 (`8.9%`) | ~8 MB (~10k rows) | Runs comfortably on Free tier. |
| **100 users** | ~46,000 (`9.2%`) | ~16 MB (~20k rows) | Runs comfortably on Free tier. |
| **500 users** | ~58,000 (`11.6%`) | ~80 MB (~100k rows) | Within Free-tier quotas; if most users share one city/timezone, raise batch claim size in `push-dispatch` from `50` to `150` so prayer-minute bursts clear in 1–2 ticks. |
| **1,000 users** | ~75,000 (`15.0%`) | ~160 MB (~200k rows) | Fits monthly invocation cap, but simultaneous prayer-minute bursts (>250 users in one minute) and DB growth warrant lowering job retention from 30 days to 7 days or upgrading to Supabase Pro ($25/mo). |

Note: Active `pg_cron` database ticks keep the hosted Postgres instance active, preventing unexpected 7-day inactivity pauses while the scheduler is running.

---

## 3. Controlled Rollout & Instant Notification Pause

Administrators can pause background Web Push dispatch or disable individual V2 surfaces immediately **without redeploying**:

1. Sign in as an administrator and open **More -> Admin Dashboard** (`/admin`).
2. Under **Release & Notification Controls**, toggle **Background push scheduler** off (`app_settings.push_scheduler_enabled = false`).
3. Subsequent `push-dispatch` runs return `{"ok": true, "paused": true}` immediately without claiming jobs or sending push traffic.
4. Toggle **Push device registration** off (`push_notifications_enabled = false`) if you also want to block new browser subscriptions.

---

## 4. Physical Device Verification Steps (Owner Checklist)

Headless browser suites verify service worker registration, VAPID configuration, subscription RPCs, and Edge Function auth, while real OS lock-screen notification delivery requires physical hardware:

### Android (Chrome or Edge)
1. Open `https://namaz-together.vercel.app` in Chrome on Android and sign in.
2. Tap **Install** on the dashboard banner (or **More -> Install App & Help -> Install App**) and open the installed app from your Home Screen.
3. Open **Notifications** (bell icon in header), tap **Enable notifications**, and allow browser permission.
4. Lock the phone or background the app, or tap **Send test notification** under **Connected devices** from another session, and confirm the notification opens Namaz Together when tapped.

### iPhone / iPad (iOS/iPadOS 16.4+)
1. Open `https://namaz-together.vercel.app` in **Safari**.
2. Tap **Share -> Add to Home Screen -> Add**, then launch **Namaz** directly from your Home Screen (required by iOS for Web Push).
3. Open the bell icon (**Notifications**), tap **Enable notifications**, and allow iOS notification permission.
4. Tap **Send test notification** under **Connected devices** and confirm banner delivery.

---

## 5. Update, Backup & Rollback Procedures

### Deploying Updates
1. Verify locally: `npm run typecheck && npm run lint && npm run test && npm run test:integration && npm run build`.
2. Push to `origin/main` and confirm GitHub Actions CI passes.
3. Apply additive SQL migrations (`015_...sql`) to `pidmgbtpexijdwrqxiuv` (`npx supabase db push --remote --dry-run` -> `npx supabase db push --remote`, or via `npx supabase db query --remote` if port 5432 is firewalled).
4. Deploy updated Edge Functions if changed:
   ```bash
   npx supabase functions deploy push-dispatch --remote=pidmgbtpexijdwrqxiuv --use-api
   npx supabase functions deploy delete-account --remote=pidmgbtpexijdwrqxiuv --use-api
   ```
5. Deploy a Vercel preview first (`npx vercel`), verify, then deploy production (`npx vercel --prod`) and unlink local Supabase CLI (`npx supabase unlink`).

### Logical Database Backup (`pg_dump`)
```bash
pg_dump --format=custom --no-owner --no-privileges "$PROD_DATABASE_URL" > "namaz-together-backup-$(date +%Y-%m-%d).dump"
```

### Rollback
- **Push Traffic (0 seconds):** Turn off **Background push scheduler** in `/admin` -> **Release & Notification Controls**.
- **Frontend (Instant):** Promote the previous deployment in Vercel Dashboard -> Deployments. Since `/sw.js` is served with `Cache-Control: public, max-age=0, must-revalidate`, clients pick up the rolled-back service worker on next navigation/check.
- **Edge Functions:** Check out the previous Git commit and redeploy `push-dispatch` / `delete-account`.
- **Database:** Additive forward-only migrations only. Never run destructive down-migrations or `supabase db reset` against production.
