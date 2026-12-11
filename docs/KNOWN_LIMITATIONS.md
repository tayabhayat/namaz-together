# Known Limitations & Honest Platform Boundaries

This document transparently records accepted product trade-offs, environment constraints, and free-tier platform boundaries.

## 1. Accepted Initial-Release Authentication Trade-Offs (Owner-Approved)

- **No Independent Email Verification:** By owner decision for this small, free, friends-and-family web app, Supabase email/password auth runs with email confirmation disabled (`enable_confirmations = false` locally; **Confirm email: OFF** in hosted Supabase). Consequently, registered email addresses are sign-in credentials rather than independently verified identities. All database authorization and ownership checks rely authoritatively on authenticated account UUIDs (`auth.uid()`).
- **No Automated Email Password Recovery:** Because no external SMTP/Brevo email provider is connected in the initial release, email-based "Forgot Password" reset is hidden/disabled rather than presenting a broken flow. Authenticated users can securely change their password anytime from **Profile & Settings** after confirming their current password.
- **Google OAuth Disabled:** Google OAuth (and other external identity-linking providers) remain disabled and MUST NOT be enabled while email confirmation is OFF without first re-enabling email verification and auditing Supabase automatic identity-linking security.

## 2. Local Environment & Pre-Launch Boundaries

- **WebKit on Local Linux Host:** Playwright Chromium and Firefox passed Phases 4–6 E2E locally; WebKit could not launch locally due to missing root-level OS libraries (`libicu74`, `libjpeg-turbo8`). GitHub Actions CI (`ubuntu-latest` with `npx playwright install --with-deps`) can run WebKit.
- **No Remote Deployment Executed Yet:** GitHub push, Supabase Cloud setup, Vercel Preview (`P40`), and Production promotion (`P41`) await owner execution using `docs/PRODUCTION_SETUP.md`.
- **Edge Function `delete-account`:** Core database cleanup (`request_account_deletion`) is verified locally; smoke-test the deployed Deno Edge Function on a disposable test account during Preview verification (`P40`).
- **Pre-Launch Legal Review (`P38`):** `/privacy` and `/terms` accurately describe confirmation-free auth and password change behavior, and await owner review + replacement of `[OWNER_CONTACT_EMAIL_PLACEHOLDER]`.

## 3. Product & Free-Tier Platform Boundaries

- **Browser Prayer Reminders (Open-Tab Best Effort):** In-site and optional browser notifications work while the site is open; no guaranteed background push when closed.
- **Astronomical Prayer Estimates:** Client Adhan JS and server PostgreSQL NOAA calculations agree within `<= 5` minutes; local mosque schedules may vary slightly.
- **Consent Revocation Recall:** Revoking a sharing preference takes effect immediately on subsequent server responses and clears local caches, but previously viewed/screenshotted information cannot be recalled.
- **Supabase Free Tier Inactivity & Backups:** Supabase Free projects pause after 7 days of inactivity and do not include automated PITR (mitigated via owner `pg_dump` backups in `docs/DEPLOYMENT.md`).
