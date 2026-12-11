# Production Setup Record (GitHub + Supabase + Vercel)

Namaz Together is deployed on **three free-tier platforms only** (**GitHub**, **Supabase Free**, and **Vercel Hobby**). No custom SMTP, Brevo, Google Cloud, OAuth, SMS, or paid services are used.

---

## 1. GitHub (Private Source Repository)

- **Repository:** `https://github.com/tayabhayat/namaz-together` (Private)
- **Default Branch:** `main`
- **CI Workflow:** `.github/workflows/ci.yml` (`npm ci`, `typecheck`, `lint`, `test`, `build`, `npm audit --audit-level=high`)

---

## 2. Supabase Cloud (Auth, PostgreSQL, Storage & Edge Functions)

- **Organization:** `Namaz Together` (`xklnoxkhooznewgbrggy`, Free plan)
- **Project:** `namaz-together`
- **Project Reference:** `pidmgbtpexijdwrqxiuv`
- **Region:** Mumbai (`ap-south-1`)
- **API URL:** `https://pidmgbtpexijdwrqxiuv.supabase.co`
- **Applied Migrations (10/10, forward-only):**
  - `20261208000001_001_accounts_membership_privacy.sql`
  - `20261209000002_002_prayer_logs.sql`
  - `20261209000003_003_prayer_rls_and_rpcs.sql`
  - `20261210000004_004_social_blocks_community_rpcs.sql`
  - `20261210000005_005_circles_and_invites.sql`
  - `20261210000006_006_reactions_and_challenges.sql`
  - `20261210000007_007_qaza_notifications_server_timing.sql`
  - `20261210000008_008_reports_announcements_admin_audit_export.sql`
  - `20261210000009_009_open_registration_and_verification_gates.sql`
  - `20261211000010_010_confirmation_free_auth.sql`
- **Deployed Edge Function:** `delete-account` (`ACTIVE`, `verify_jwt: true`)
- **Storage:** Private bucket `avatars` (`public = false`, 2 MiB limit, `image/jpeg`, `image/png`, `image/webp`)
- **Hosted Auth Configuration:**
  - `auth.email.enabled = true`
  - `auth.email.enable_confirmations = false` (immediate sign-in without SMTP/OTP)
  - `auth.external.google.enabled = false`
  - `auth.site_url = "https://namaz-together.vercel.app"`
  - `auth.additional_redirect_urls = ["https://namaz-together.vercel.app/auth/callback"]`
- **Registration Mode:** `open` (`public.app_settings`), privacy sharing disabled by default.
- **Local Isolation:** Local CLI unlinked (`npx supabase unlink`) after deployment so local commands default strictly to `127.0.0.1:54321`.

---

## 3. Vercel (Frontend Hosting)

- **Project:** `namaz-together` (team `idiot2`, Hobby plan)
- **Production URL:** `https://namaz-together.vercel.app`
- **Build Settings:** Framework `Vite`, Build Command `npm run build`, Output Directory `dist`
- **Public Environment Variables (Production & Preview only):**
  - `VITE_SUPABASE_URL`
  - `VITE_SUPABASE_PUBLISHABLE_KEY`
  - `VITE_ENABLE_GOOGLE_OAUTH=false`
  - *(Zero service-role keys, secret keys, or database passwords in Vercel.)*
- **Routing & Headers (`vercel.json`):** SPA fallback rewrite + HSTS, strict CSP (`https://*.supabase.co`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `COOP`.

---

## 4. Production Owner Super-Admin Bootstrap (Completed)

- Confirmed production owner account (`@tayyab_hayyat`, UUID `e449d6df-3af4-4ff8-8f10-e1fccacfcde2`) registered privately via `/register` and granted `super_admin` in `public.admin_roles` via trusted SQL bootstrap.
- Verified `get_my_account_state()` (`is_admin: true`, `membership_status: active`), `admin_get_aggregate_metrics()` (aggregate-only access), and ordinary non-admin denial (`ERROR 42501: forbidden`).

---

## Optional Future Integrations (Not Required)

- **Custom SMTP & Email-Based Password Recovery / Verification:** Connect a transactional email provider in Supabase Auth SMTP Settings, re-enable **Confirm email**, and expose password-recovery routes only after verifying delivery.
- **Google OAuth:** Do **not** enable Google OAuth or any identity-linking provider while **Confirm email** is OFF without first re-enabling email verification and auditing automatic account linking.
