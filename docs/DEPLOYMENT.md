# Deployment, Backup & Rollback Runbook

> **Status:** **Deployed and verified live in Production (2026-12-12).**

## Live Production Environment (3 Free-Tier Platforms)

| Platform | Resource | Plan & Region | Notes |
|---|---|---|---|
| **GitHub** | `https://github.com/tayabhayat/namaz-together` | Private (`main`) | GitHub Actions CI (`ci.yml`) verified green |
| **Supabase** | `namaz-together` (`pidmgbtpexijdwrqxiuv`) | Free, Mumbai (`ap-south-1`) | Migrations `001–010`, all 22 tables RLS-enabled, private `avatars` bucket, `delete-account` Edge Function (`verify_jwt: true`), confirmation-free email/password Auth (`site_url = https://namaz-together.vercel.app`) |
| **Vercel** | `namaz-together` (`idiot2`) | Hobby ($0/mo) | Live at **https://namaz-together.vercel.app**, HTTPS, Vite build, SPA rewrites, strict CSP/HSTS headers, public `VITE_SUPABASE_*` env vars only |

No additional external services (no Brevo, custom SMTP, Google Cloud, OAuth, or SMS providers) are used.

## Free-Tier Limits (Verified December 2026)

- **Supabase Free ($0/mo):** 500 MB database, 50,000 MAUs, 1 GB Storage, 500k Edge Function invocations/month, 5 GB egress/month, 2 active projects per org, 1-day log retention, **auto-pauses after 7 days of inactivity** (data preserved; restore in Supabase Dashboard), no automated PITR backups.
- **Vercel Hobby ($0/mo):** Strictly non-commercial personal use, 100 GB Fast Data Transfer/month, 1M CDN requests, 100 deployments/day, 1 concurrent build.

## Future Update Process

Frontend deployments do **not** automatically apply database migrations.

1. Make and test changes locally against local Supabase (`127.0.0.1:54321`).
2. Run `npm run typecheck && npm run lint && npm run test && npm run build`.
3. Commit changes and push to `origin/main` (verify GitHub Actions CI passes).
4. Verify the resulting Vercel deployment at `https://namaz-together.vercel.app` (once GitHub is linked in Vercel Project Settings -> Git, pushes to `main` deploy automatically; otherwise deploy with `npx vercel --prod`).
5. Apply any new forward-only SQL migrations separately:
   ```bash
   npx supabase link --project-ref pidmgbtpexijdwrqxiuv
   npx supabase db push --remote --dry-run
   npx supabase db push --remote
   npx supabase unlink   # unlink immediately so local CLI stays isolated
   ```

## Backup & Restore Procedure (Free-Tier Compatible)

Supabase Free does not include automated PITR. Take periodic logical backups with `pg_dump` stored offline/encrypted by the owner:

```bash
# Logical backup (run from owner machine using direct DB URL from Supabase Dashboard, never committed)
pg_dump --format=custom --no-owner --no-privileges "$PROD_DATABASE_URL" > "namaz-together-backup-$(date +%Y-%m-%d).dump"

# Verify backup restore against a disposable LOCAL container (never overwrite production!)
npx supabase db reset
pg_restore --clean --if-exists --no-owner --no-privileges --dbname="postgresql://postgres:postgres@127.0.0.1:54322/postgres" "namaz-together-backup-YYYY-MM-DD.dump"
```

## Rollback Procedure

- **Frontend (Instant):** Vercel Dashboard -> Deployments -> Promote previous known-good deployment.
- **Edge Function:** Check out previous Git commit -> `npx supabase functions deploy delete-account --remote=pidmgbtpexijdwrqxiuv --use-api`.
- **Database:** Forward-only migrations only. Never run blind down-migrations or `supabase db reset` on production. Author a reviewed forward-fix migration (`011_...sql`), test locally, then `npx supabase db push --remote`.
