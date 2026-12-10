# Release Checklist

> **Current Status:** All local engineering, security, accessibility, and build gates are **GREEN**. External cloud provisioning, legal text sign-off (`P38`), preview deployment (`P40`), and production launch approval (`P41`) remain with the owner.

## Section A — Local Engineering & Security Gates (Verified 2026-12-10)

- [x] TypeScript strict check passes (`npm run typecheck` — 0 errors)
- [x] ESLint passes (`npm run lint` — 0 errors, 0 warnings)
- [x] Unit, domain & optimistic rollback tests pass (`npm run test` — 24/24)
- [x] Fresh database migration install passes (`npx supabase db reset` — `001`–`008`)
- [x] pgTAP RLS & security tests pass (`npx supabase test db` — 32/32)
- [x] Multi-account real Supabase integration suite passes (`npm run test:integration` — 26/26)
- [x] Authoritative server-side prayer start-time enforcement verified (`upsert_my_prayer` + NOAA PL/pgSQL)
- [x] Granular 5-category consent + zero sensitive field exposure + instant revocation verified
- [x] Bilateral blocking + 5-way concurrent circle invite race + ownership transfer verified
- [x] Admin zero-access to raw `prayer_logs` and `qaza_records` verified
- [x] Chromium & Firefox E2E tests pass (0 console/network errors)
- [x] WCAG 2.2 AA (`axe-core`) 0 violations across light & dark themes + keyboard skip-link verified
- [x] 8-viewport responsive check (`320px`–`1920px`) passes with 0 horizontal overflow
- [x] Visual screenshots inspected and defects fixed
- [x] Production build optimized (`npm run build` — 0 chunk warnings, `/dev/showcase` stripped)
- [x] Journey I production preview + strict CSP smoke test passes (`production-preview.spec.ts`)
- [x] `npm audit` reports 0 vulnerabilities
- [x] Secret scan clean (`TRACKED_FILES_CLEAN`, `CLIENT_BUNDLE_SECRETS_CLEAN`)

## Section B — External Provisioning & Owner Sign-Off (Pending Owner)

- [ ] Push repository to GitHub and confirm GitHub Actions CI passes (including WebKit with `--with-deps`)
- [ ] Create Supabase cloud project (prefer Mumbai `ap-south-1`), configure custom free-tier SMTP, and verify regional availability/quotas
- [ ] Apply migrations `001`–`008` via `npx supabase db push` and deploy `delete-account` Edge Function
- [ ] Configure Supabase Auth Site URL & Redirect URLs (`/auth/callback`, `/reset-password`)
- [ ] Optional: configure Google OAuth credentials in Google Cloud Console + Supabase Dashboard and set `VITE_ENABLE_GOOGLE_OAUTH=true`
- [ ] Review and approve `/privacy` and `/terms` wording (`P38`)
- [ ] Deploy Vercel Preview (`P40`) and execute live smoke tests (invite flow, email verification, prayer log, dark mode, nested route refresh, Edge Function account deletion on disposable test account)
- [ ] Bootstrap owner super-admin in `public.admin_roles` and generate initial family/friends invite codes
- [ ] Run initial `pg_dump` backup & local restore verification drill
- [ ] Explicit owner approval for production launch (`P41`)

