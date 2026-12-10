# Mini-step implementation roadmap
Execute sequentially; each task is a separate reviewable change. For each: implement, test relevant acceptance, update PROGRESS.md, commit. Do not skip gates.

## Foundation
- [x] P01 — Confirm open decisions and release scope. *(Verified locally)*
- [x] P02 — Initialize Git repository and Vite TypeScript scaffold. *(Verified locally)*
- [x] P03 — Pin dependencies and configure lint/typecheck/test scripts. *(Verified locally)*
- [x] P04 — Create design tokens and responsive shell. *(Verified locally; Inter bundled locally, WCAG 2.2 AA tokens, strict CSP, `scroll-mt-16` skip-link target)*
- [x] P05 — Set up local Supabase and generated types. *(Verified locally; Docker without sudo, `supabase@3.5.0`, Postgres/Auth/Storage/API/Mailpit verified, no remote link, real `src/types/database.ts` regenerated across migrations 001–008)*
- [ ] P06 — Configure CI and preview deployment. *(Configured locally in `.github/workflows/ci.yml` and `vercel.json`; live GitHub Actions execution and Vercel preview await external repo/hosting setup)*

## Accounts
- [x] P07 — Create profile/settings migrations and RLS tests. *(Verified locally)*
- [x] P08 — Implement signup and email verification. *(Verified locally)*
- [x] P09 — Implement login/logout and password reset. *(Verified locally; Google OAuth feature-flagged via `VITE_ENABLE_GOOGLE_OAUTH`)*
- [x] P10 — Implement onboarding and username validation. *(Verified locally)*
- [x] P11 — Implement privacy settings and auth guards. *(Verified locally)*
- [x] P12 — Test cross-account isolation. *(Verified locally — 12/12 real DB integration tests + pgTAP)*

## Prayer tracking
- [x] P13 — Create prayer log schema and own-write RPCs. *(Verified locally)*
- [x] P14 — Implement local date/timezone helpers and tests. *(Verified locally)*
- [x] P15 — Implement daily tracker and optimistic rollback. *(Verified locally)*
- [x] P16 — Implement date navigation and history calendar. *(Verified locally)*
- [x] P17 — Implement streak/consistency functions and tests. *(Verified locally)*
- [x] P18 — Implement analytics charts and accessible summaries. *(Verified locally)*

## Community
- [x] P19 — Create blocks and consent summary RPCs. *(Verified locally — Migration 004)*
- [x] P20 — Test anonymous/other-user/revocation access. *(Verified locally — pgTAP 003 + Phase 4–6 integration suite)*
- [x] P21 — Build paginated directory and member profiles. *(Verified locally — `CommunityPage`, `MemberProfilePage`, keyset pagination)*
- [x] P22 — Implement follow/block and supportive reactions. *(Verified locally — bilateral blocks, allowlisted reactions, notification trigger)*
- [x] P23 — Create circle membership and invite migrations. *(Verified locally — Migration 005)*
- [x] P24 — Implement invite acceptance and circle sharing UI. *(Verified locally — `CirclesPage`, `CircleDetailPage`, consent isolation)*
- [x] P25 — Test membership races and permission boundaries. *(Verified locally — 5-way concurrent circle invite race, ownership transfer, leave/remove revocation)*

## Extended features
- [x] P26 — Implement prayer time settings and calculation tests. *(Verified locally — Adhan JS domain + unit tests + authoritative PostgreSQL NOAA solar start-time enforcement in Migration 007)*
- [x] P27 — Implement next-prayer display and in-site reminders. *(Verified locally — Dashboard + PrayerTimesPage live countdown & gentle open-tab reminders)*
- [x] P28 — Implement challenges and participation. *(Verified locally — Migration 006 + `ChallengesPage`, optional & non-competitive)*
- [x] P29 — Implement private Qaza tracker. *(Verified locally — Migration 007 + `QazaPage`, strictly private from members & admins)*
- [x] P30 — Implement notifications and preferences. *(Verified locally — Migration 007 + `NotificationsPage`, inbox + reminder toggles)*
- [x] P31 — Implement light/dark theme and responsive polish. *(Verified locally — 8 viewports `320–1920px`, light/dark/system, visual screenshot review & fixes)*

## Operations
- [x] P32 — Create report/admin/audit migrations and policies. *(Verified locally — Migration 008)*
- [x] P33 — Build moderation and aggregate admin dashboard. *(Verified locally — `AdminPage`, zero private worship access for admins)*
- [x] P34 — Implement account export. *(Verified locally — `export_my_data` RPC + JSON/CSV downloads in Profile Settings)*
- [x] P35 — Implement verified account deletion. *(Verified locally — `request_account_deletion` RPC + `supabase/functions/delete-account/index.ts` Edge Function + UI confirmation dialog)*
- [x] P36 — Run full RLS and security regression suite. *(Verified locally — 32/32 pgTAP + 26/26 real local Supabase integration tests + secret scan + 0 npm vulnerabilities)*
- [x] P37 — Run accessibility/browser/performance tests. *(Verified locally — Chromium & Firefox E2E, WCAG 2.2 AA `axe-core` 0 violations, keyboard skip-link, manual vendor chunking; WebKit blocked on host OS `libicu74`/`libjpeg-turbo8` documented in `KNOWN_LIMITATIONS.md`)*
- [ ] P38 — Review privacy notice and terms with owner. *(Implemented and a11y-verified locally at `/privacy` and `/terms`; awaiting owner legal/wording sign-off)*
- [x] P39 — Verify free plan and backup/restore procedures. *(Free-tier constraints, fresh local DB reset verified, `pg_dump` backup/restore & rollback runbook documented in `docs/DEPLOYMENT.md` & `docs/PRODUCTION_SETUP.md`; live cloud drill occurs after cloud project creation)*
- [ ] P40 — Deploy preview and run smoke tests. *(Local production-equivalent `vite preview` + strict CSP Journey I smoke test PASSED; live Vercel preview awaits external setup)*
- [ ] P41 — Obtain owner approval and deploy production. *(Held at release checkpoint awaiting explicit owner approval)*
- [x] P42 — Record launch checks and rollback instructions. *(Recorded in `docs/RELEASE_CHECKLIST.md`, `docs/DEPLOYMENT.md`, `docs/PRODUCTION_SETUP.md`, and `docs/OWNER_ACTIONS.md`)*
