# Release Checklist

> **Current Status:** **Production Deployed & Verified Live (2026-12-12)** at **https://namaz-together.vercel.app**.

## Section A — Local Engineering, Polish & Security Gates

- [x] TypeScript strict check passes (`npm run typecheck` — 0 errors)
- [x] ESLint passes (`npm run lint` — 0 errors, 0 warnings)
- [x] Unit, domain & optimistic rollback tests pass (`npm run test` — 24/24)
- [x] pgTAP RLS & security tests pass (`npx supabase test db` — 37/37)
- [x] Multi-account real Supabase integration suite passes (`phase2-security` 13/13 + `phase3-prayers` 6/6 + `phase4-6-complete` 8/8)
- [x] Authoritative server-side prayer start-time enforcement verified (`upsert_my_prayer` + NOAA PL/pgSQL)
- [x] Granular 5-category consent + zero sensitive field exposure + instant revocation verified
- [x] Bilateral blocking + 5-way concurrent circle invite race + ownership transfer verified
- [x] Admin zero-access to raw `prayer_logs` and `qaza_records` verified
- [x] Playwright Chromium & Firefox E2E tests pass (0 WCAG 2.2 AA violations, 0 overflow across all 8 viewports `320–1920px`)
- [x] Final anti-AI-slop visual & copy polish inspected across light/dark & desktop/mobile screenshots (`86bbf4c`)
- [x] Production build passes (`npm run build` — 0 chunk warnings, `/dev/showcase` stripped)
- [x] `npm audit` reports 0 vulnerabilities; secret scan clean

## Section B — Production Deployment & Live Verification (2026-12-12)

- [x] Private GitHub repository created (`https://github.com/tayabhayat/namaz-together`) and GitHub Actions CI passes
- [x] Hosted Supabase Free project created (`pidmgbtpexijdwrqxiuv`, Mumbai `ap-south-1`)
- [x] Migrations `001–010` applied via `npx supabase db push --remote` (all 22 tables RLS-enabled, `registration_mode = open`, private `avatars` bucket verified)
- [x] Edge Function `delete-account` deployed (`ACTIVE`, `verify_jwt: true`) and verified live (401 unauthenticated, clean deletion authenticated)
- [x] Hosted Auth configured (`enable_confirmations = false`, Google OAuth OFF, `site_url = https://namaz-together.vercel.app`)
- [x] Legal contact email (`tayabhayat36@gmail.com`) updated on `/privacy` and `/terms` (`P38`)
- [x] Vercel Hobby project `namaz-together` deployed at `https://namaz-together.vercel.app` with HTTPS, strict CSP/HSTS headers, and public `VITE_SUPABASE_*` variables only
- [x] Targeted live production smoke test passed (**22/22 PASS**) and all disposable smoke accounts removed
- [x] Production owner account (`@tayyab_hayyat`, UUID `e449d6df-3af4-4ff8-8f10-e1fccacfcde2`) confirmed and granted `super_admin`; admin RPC verified for owner and `forbidden` verified for non-admin
- [x] Local Supabase CLI unlinked (`npx supabase unlink`) and local development environment preserved
- [ ] Optional 1-click Vercel Dashboard step: connect `tayabhayat/namaz-together` under https://vercel.com/idiot2/namaz-together/settings/git for automatic deploys on every `main` push
- [ ] Owner ongoing: periodic offline `pg_dump` backups per `docs/DEPLOYMENT.md`
