# Known Limitations & Honest Environment Boundaries

This document transparently records every environment constraint, platform boundary, and deferred external check so nothing is hidden or overclaimed.

## 1. Local Environment & Verification Boundaries

- **WebKit Browser on Local Linux Host:** Playwright WebKit binary (`webkit-2248`) is installed, but launching WebKit on this machine failed immediately because host Linux OS libraries `libicu74` and `libjpeg-turbo8` are not installed (installing them requires root `sudo apt-get`). Chromium and Firefox both passed 100% of Phases 4–6 E2E tests locally. GitHub Actions CI (`ubuntu-latest` with `npx playwright install --with-deps`) can run all three engines.
- **No Live Cloud Execution Yet:** GitHub Actions CI (`P06`), Vercel Preview (`P40`), Production Deployment (`P41`), Supabase Cloud custom SMTP delivery, live Google OAuth round-trip, and live cloud execution of the `delete-account` Edge Function have not been run against remote servers because cloud provisioning requires owner credentials and approval.
- **Edge Function `delete-account`:** The core database cleanup/lockout RPC (`request_account_deletion`) is fully verified in `tests/integration/phase4-6-complete.test.ts` (including owned-circle guard and instant post-deletion RLS denial). The Deno Edge Function wrapper (`supabase/functions/delete-account/index.ts`) that deletes the avatar storage object and `auth.users` row via server-only service role should be smoke-tested on a disposable account immediately after `npx supabase functions deploy delete-account` (`P40`).

## 2. Product & Free-Tier Platform Boundaries

- **Browser Prayer Reminders (Open-Tab Best Effort):** Web notifications and in-site prayer reminders work while the site is open (and browser notifications require explicit user permission). No guaranteed background push delivery exists when the browser is closed, consistent with the approved free-tier web-only scope (no native app, no paid push service).
- **Calculated Prayer Times vs. Local Mosque Schedules:** Both client Adhan JS and server PostgreSQL NOAA solar astronomy produce astronomical estimates (agreeing within `<= 5` minutes). Local mosque jama'at schedules may differ slightly; the UI explicitly notes this disclaimer and never presents calculations as a religious ruling.
- **Consent Revocation Recall:** Revoking any sharing preference immediately prevents subsequent server responses from returning that field, and clears local query caches. Information already viewed or copied by another member prior to revocation cannot be recalled.
- **Supabase Free Tier Inactivity & Email Limits:** Supabase Free tier pauses projects after 7 consecutive days of inactivity, caps built-in Auth SMTP at ~2 emails/hour (mitigated by configuring free custom SMTP during `PRODUCTION_SETUP.md`), and does not include automated PITR (mitigated by owner `pg_dump` backups in `docs/DEPLOYMENT.md`).
- **Pre-Launch Legal Review (`P38`):** `/privacy` and `/terms` are implemented, linked, and accessibility-verified, but await owner wording review before inviting real friends and family.

