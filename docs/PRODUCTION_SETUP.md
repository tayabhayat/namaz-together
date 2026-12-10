# Production Setup Guide (Free-Tier Stack)

Follow this step-by-step runbook to deploy **Namaz Together** on free-tier infrastructure without exposing secrets or weakening RLS.

## 1. GitHub Repository & CI

1. Create a private or public GitHub repository (e.g., `namaz-together`).
2. Push the verified `main` branch:
   ```bash
   git remote add origin <your-github-repo-url>
   git push -u origin main
   ```
3. Verify `.github/workflows/ci.yml` runs cleanly in GitHub Actions (typecheck, lint, unit tests, production build).

## 2. Supabase Cloud Project (Free Tier)

1. Open https://supabase.com/dashboard -> **New project**.
2. Choose **Mumbai (`ap-south-1`)** if available on the Free tier (lowest latency for Lahore/Pakistan; verify availability and latency during creation).
3. Save the generated database password securely in a password manager (never in Git).
4. **Link & push reviewed migrations (NEVER run `db reset` on production):**
   ```bash
   npx supabase login
   npx supabase link --project-ref <your-project-ref>
   npx supabase db push
   ```
   *(Applies forward-only migrations `001`–`009`, setting default `registration_mode = 'open'` with optional admin `invite_only` toggle.)*
5. **Deploy the Account Deletion Edge Function:**
   ```bash
   npx supabase functions deploy delete-account
   ```
   *(Supabase automatically injects `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` into Edge Functions server-side — verify in Project Settings -> Edge Functions -> Secrets.)*

## 3. Authentication, Custom SMTP & Optional Google OAuth

1. **Custom SMTP (Strongly Recommended for Friends & Family):**
   - Supabase Free built-in email is capped at ~2 emails/hour.
   - Sign up for a free-tier SMTP provider (e.g., Resend or Brevo), verify a sender domain/address, and configure SMTP under **Supabase Dashboard -> Project Settings -> Auth -> SMTP Settings**.
2. **Auth URL Configuration (Authentication -> URL Configuration):**
   - **Site URL:** `https://<your-vercel-domain>`
   - **Additional Redirect URLs:**
     - `https://<your-vercel-domain>/auth/callback`
     - `https://<your-vercel-domain>/reset-password`
     - `https://<your-preview-domain>/auth/callback` *(for preview testing)*
     - `https://<your-preview-domain>/reset-password`
3. **Email Confirmations:** Keep **Confirm email** enabled (`Authentication -> Providers -> Email`) so Supabase sends a secure one-click confirmation link without faking email verification or creating OAuth pre-account takeover risk. Clicking the link automatically activates the user's membership and opens `/` directly (zero OTP entry and zero extra onboarding screens). Custom SMTP (Step 3.1) is required in production for confirmation links and password recovery.
4. **Optional Google OAuth (PKCE):**
   - In Google Cloud Console -> APIs & Services -> Credentials -> Create OAuth 2.0 Client ID (Web application).
   - Authorized redirect URI: `https://<your-project-ref>.supabase.co/auth/v1/callback`
   - Paste Client ID & Secret into **Supabase Dashboard -> Authentication -> Providers -> Google**.
   - Only after completing this step, set `VITE_ENABLE_GOOGLE_OAUTH=true` in Vercel. Leave it `false` until Google OAuth is live so users never see a non-functional button.

## 4. Vercel Hobby Deployment

1. Open https://vercel.com -> **Add New Project** -> Import your GitHub repository.
2. Confirm settings:
   - **Framework Preset:** `Vite`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
3. Add **Environment Variables** (public browser variables ONLY):
   - `VITE_SUPABASE_URL` = `https://<your-project-ref>.supabase.co`
   - `VITE_SUPABASE_PUBLISHABLE_KEY` = `<your Supabase anon/publishable key>`
   - `VITE_ENABLE_GOOGLE_OAUTH` = `false` *(change to `true` only after Step 3.4)*
   - **NEVER** add `SUPABASE_SERVICE_ROLE_KEY` to Vercel!
4. `vercel.json` automatically configures SPA route rewrites (`/(.*) -> /index.html`) and strict production headers (CSP, HSTS, X-Frame-Options, XCTO, Referrer-Policy, Permissions-Policy, COOP).
5. Deploy a **Preview** build first (`P40`), run live smoke tests, then promote to **Production** (`P41`).

## 5. Initial Owner Admin Bootstrap (One-Time SQL)

With open registration enabled by default:
1. Register your own account through `https://<your-vercel-domain>/register` and confirm your email link (or create it in **Supabase Dashboard -> Authentication -> Users -> Add user**).
2. Copy your Auth User UUID from **Supabase Dashboard -> Authentication -> Users**, then open **SQL Editor** and run (replacing `<OWNER_USER_UUID>`):
   ```sql
   insert into public.admin_roles (user_id, role)
   values ('<OWNER_USER_UUID>', 'super_admin')
   on conflict (user_id) do update set role = 'super_admin';
   ```
   *(If you created the user directly in the Dashboard rather than `/register`, also ensure a `memberships` row exists: `insert into public.memberships (user_id, status) values ('<OWNER_USER_UUID>', 'pending_onboarding') on conflict (user_id) do nothing;`)*
3. Refresh the app — the **Administration** section appears in your sidebar, giving access to `/admin` (where you can manage members, announcements, reports, audit logs, and optionally switch registration between Open and Invite-only mode).
4. Remember to unlink local dev from production if you linked it (`rm -rf supabase/.temp`) so local `npx supabase` commands always target Docker only.

