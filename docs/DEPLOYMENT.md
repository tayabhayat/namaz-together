# Deployment, Backup & Rollback Runbook

> **Status:** Prepared and locally verified. **No remote or production deployment has been performed.** Production deployment requires explicit owner approval (`P41`).

## Target Free-Tier Stack (3 Platforms Only)

1. **GitHub** — Source code repository and optional CI (`.github/workflows/ci.yml`).
2. **Supabase (Free Tier)** — Email/password Auth (with **Confirm email: OFF**), PostgreSQL + RLS (`migrations 001–010`), private Storage (`avatars`), and `delete-account` Edge Function. Prefer Mumbai (`ap-south-1`) if available.
3. **Vercel (Hobby)** — Static Vite SPA hosting with `vercel.json` rewrites and strict CSP/security headers.

**No additional external services are required** for the initial release (no Brevo, no custom SMTP, no Google Cloud/OAuth, no SMS/OTP provider, no paid services).

Verify current free-tier terms and quotas before launch (including Supabase Free 7-day inactivity pausing):
- https://vercel.com/pricing
- https://supabase.com/pricing

## Step-by-Step Deployment Summary

Full instructions live in [docs/PRODUCTION_SETUP.md](PRODUCTION_SETUP.md):
1. Push verified `main` branch to GitHub.
2. Create Supabase cloud project, toggle **Authentication -> Providers -> Email -> Confirm email: OFF**, set Site URL, push forward-only migrations `001`–`010` via `npx supabase db push` (**never** `db reset`), and deploy `npx supabase functions deploy delete-account`.
3. Import GitHub repo into Vercel (Framework: Vite, Build: `npm run build`, Output: `dist`) with ONLY two public environment variables: `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. Never put `SUPABASE_SERVICE_ROLE_KEY` in Vercel or any `VITE_` variable.
4. Smoke-test on Preview (`P40`), register your owner account via `/register`, run the one-time `admin_roles` SQL bootstrap, and promote to Production (`P41`).

## Backup & Restore Procedure (Free-Tier Compatible)

Supabase Free tier does not include automated PITR. Take periodic logical backups with `pg_dump` stored offline/encrypted by the owner:

```bash
# Logical backup (run from owner machine using direct DB URL, never committed)
pg_dump --format=custom --no-owner --no-privileges "$PROD_DATABASE_URL" > "namaz-together-backup-$(date +%Y-%m-%d).dump"

# Verify backup restore against a disposable LOCAL container (never overwrite production!)
npx supabase db reset
pg_restore --clean --if-exists --no-owner --no-privileges --dbname="postgresql://postgres:postgres@127.0.0.1:54322/postgres" "namaz-together-backup-YYYY-MM-DD.dump"
```

## Rollback Procedure

- **Frontend (Instant):** Vercel Dashboard -> Deployments -> Promote previous known-good deployment.
- **Edge Function:** Check out previous Git commit -> `npx supabase functions deploy delete-account`.
- **Database:** Forward-only migrations only. Never run blind down-migrations or `supabase db reset` on production. Author a reviewed forward-fix migration (`011_...sql`), test locally, then `npx supabase db push`.
