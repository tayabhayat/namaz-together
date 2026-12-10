# Deployment, Backup & Rollback Runbook

> **Status:** Prepared and locally verified against `vite preview` + local Supabase Docker stack. **No remote or production deployment has been performed.** Production deployment requires explicit owner approval (`P41`).

## Target Free-Tier Infrastructure

- **Frontend Hosting:** Vercel Hobby (non-commercial personal/hobby use, free subdomain or custom domain)
- **Backend / Database / Auth / Storage / Edge Functions:** Supabase Free Tier (prefer Mumbai `ap-south-1` if available)
- **Source Control & CI:** GitHub + GitHub Actions (`.github/workflows/ci.yml`)
- **Transactional Auth Email:** Free-tier custom SMTP provider (e.g., Resend or Brevo) configured in Supabase Auth (Supabase Free built-in email is rate-limited to ~2 emails/hour and intended for testing only)

Verify current free-tier terms, inactivity pausing rules (Supabase Free projects pause after 7 days of inactivity), bandwidth, and database storage quotas directly before launch:
- https://vercel.com/pricing
- https://supabase.com/pricing

## Step-by-Step Deployment Overview

Full exact commands and dashboard settings are documented in [docs/PRODUCTION_SETUP.md](PRODUCTION_SETUP.md). Summary:

1. Create GitHub repository and push verified `main` branch.
2. Create Supabase cloud project (separate from local Docker). **Never** use `supabase db reset` against production.
3. Configure Supabase Auth URLs (`Site URL`, Redirect URLs for `/auth/callback` and `/reset-password`), custom SMTP, and optional Google OAuth provider.
4. Push reviewed forward-only migrations (`supabase/migrations/001`–`009`) via `npx supabase db push` and deploy Edge Function `npx supabase functions deploy delete-account`. Default registration mode is **open registration** (single-step signup with auto-generated unique username and one-click email confirmation link); admins can toggle **invite-only** mode anytime from `/admin`.
5. Import repository in Vercel (Framework: Vite, Build: `npm run build`, Output: `dist`), configure public env vars (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_ENABLE_GOOGLE_OAUTH`). Never set `SUPABASE_SERVICE_ROLE_KEY` in Vercel or any `VITE_` variable.
6. Verify `vercel.json` SPA rewrites and security headers on Vercel Preview Deployment against a non-production/staging Supabase project (`P40`).
7. Bootstrap initial owner super-admin via SQL Editor (`insert into public.admin_roles ...`), issue first registration invite, and verify live smoke tests.
8. Obtain explicit owner approval before promoting to production (`P41`).

## Backup & Restore Procedure (Free-Tier Compatible)

Supabase Free tier does not include automated daily point-in-time recovery (PITR). Use periodic logical backups via `pg_dump` stored securely offline/encrypted by the owner:

```bash
# Logical backup (run from owner machine using direct DB connection string, never committed)
pg_dump --format=custom --no-owner --no-privileges "$PROD_DATABASE_URL" > "namaz-together-backup-$(date +%Y-%m-%d).dump"

# Verify backup integrity against a disposable LOCAL Postgres container (NEVER overwrite prod during a drill!)
npx supabase db reset
pg_restore --clean --if-exists --no-owner --no-privileges --dbname="postgresql://postgres:postgres@127.0.0.1:54322/postgres" "namaz-together-backup-YYYY-MM-DD.dump"
```

## Rollback Procedure

### Frontend Rollback (Instant)
1. Open Vercel Dashboard -> Project -> Deployments.
2. Select the previous known-good production deployment and click **Promote to Production** (or **Instant Rollback**).
3. Verify `/login`, `/privacy`, and authenticated `/` load cleanly with expected CSP headers.

### Edge Function Rollback
1. Check out the previous known-good Git tag/commit locally.
2. Re-deploy `npx supabase functions deploy delete-account`.

### Database Rollback Policy
- **Never** execute destructive blind down-migrations or `supabase db reset` on production.
- All schema changes are forward-only SQL migrations. If a migration introduces a defect:
  1. Immediately revert frontend deployment if UI-incompatible.
  2. Author and locally test a reviewed **forward-fix migration** (e.g., `009_fix_...sql`) with `npx supabase db reset && npx supabase test db`.
  3. Only for catastrophic data corruption, restore from the latest verified `pg_dump` backup after putting the app in maintenance/read-only mode.
