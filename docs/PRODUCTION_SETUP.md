# Production Setup Guide (GitHub + Supabase + Vercel)

Namaz Together requires **only three free-tier platforms** for initial launch: **GitHub**, **Supabase**, and **Vercel**. No custom SMTP, Brevo, Google Cloud, OAuth, SMS, or external email service is required.

---

## Step 1 — GitHub (Source Repository)

1. Create a GitHub repository (private or public).
2. Push your verified local `main` branch:
   ```bash
   git remote add origin <your-github-repo-url>
   git push -u origin main
   ```
3. *(Optional)* Confirm `.github/workflows/ci.yml` passes in the Actions tab.

---

## Step 2 — Supabase (Auth, Database, Storage & Edge Function)

1. Open https://supabase.com/dashboard -> **New project**.
2. Choose **Mumbai (`ap-south-1`)** if available on the Free tier (lowest latency for Pakistan). Store your generated database password safely offline.
3. **Configure Confirmation-Free Email/Password Auth:**
   - Go to **Authentication -> Providers -> Email**.
   - Ensure **Enable Email provider** is **ON**.
   - Set **Confirm email** to **OFF** *(equivalent to `enable_confirmations = false` in local `supabase/config.toml`; allows immediate automatic sign-in on registration without external SMTP/Brevo)*.
   - Keep **Google** and other OAuth providers **OFF** while email confirmation is disabled (see Optional Future Integrations below).
4. **Configure Site URL:**
   - Go to **Authentication -> URL Configuration**.
   - Set **Site URL** to `https://<your-vercel-domain>`.
5. **Apply Reviewed Forward-Only Migrations (`001`–`010`) — NEVER run `db reset` on production:**
   ```bash
   npx supabase login
   npx supabase link --project-ref <your-project-ref>
   npx supabase db push
   ```
6. **Deploy the Account Deletion Edge Function:**
   ```bash
   npx supabase functions deploy delete-account
   ```
   *(Supabase injects `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` server-side automatically.)*
7. **Unlink local CLI immediately afterward** so local commands never accidentally touch production:
   ```bash
   rm -rf supabase/.temp
   ```

---

## Step 3 — Vercel (Frontend Hosting)

1. Open https://vercel.com -> **Add New Project** -> Import your GitHub repository.
2. Confirm build settings:
   - **Framework Preset:** `Vite`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
3. Add **only two public environment variables**:
   - `VITE_SUPABASE_URL` = `https://<your-project-ref>.supabase.co`
   - `VITE_SUPABASE_PUBLISHABLE_KEY` = `<your Supabase anon/publishable key>`
   - **NEVER** add `SUPABASE_SERVICE_ROLE_KEY` to Vercel or any `VITE_` variable.
4. `vercel.json` automatically configures SPA rewrites (`/(.*) -> /index.html`) and strict security headers (CSP, HSTS, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `COOP`).
5. Deploy a **Preview** build first (`P40`), run smoke tests (register a test account -> immediate dashboard, login/logout, prayer log, change password, dark mode, nested route refresh), then promote to **Production** (`P41`).

---

## Step 4 — One-Time Owner Super-Admin Bootstrap

1. Register your own account via `https://<your-vercel-domain>/register` (lands immediately on `/`).
2. Copy your account UUID from **Supabase Dashboard -> Authentication -> Users**.
3. Open **Supabase Dashboard -> SQL Editor** and run (replacing `<OWNER_USER_UUID>`):
   ```sql
   insert into public.admin_roles (user_id, role)
   values ('<OWNER_USER_UUID>', 'super_admin')
   on conflict (user_id) do update set role = 'super_admin';
   ```
4. Reload the app — the **Administration -> Admin Dashboard** section appears in your sidebar (`/admin`).

---

## Optional Future Integrations (Not Required for Launch)

Only consider these later if the community expands beyond trusted friends and family:
- **Custom SMTP & Email-Based Password Recovery / Verification:** Connect a transactional email provider in Supabase Auth SMTP Settings, re-enable **Confirm email**, and expose password-recovery routes only after testing end-to-end delivery.
- **Google OAuth:** Do **NOT** enable Google OAuth or any identity-linking provider while **Confirm email** is OFF without first re-enabling email verification and auditing Supabase automatic identity-linking behavior to prevent pre-account takeover.
