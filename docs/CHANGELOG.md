# Changelog

All notable milestone changes in **Namaz Together** are documented here.

## [1.0.0] — 2026-12-12 (Production Release — GitHub + Supabase Free + Vercel Hobby)

- **GitHub:** Created private repository `https://github.com/tayabhayat/namaz-together`, pushed `main`, and verified GitHub Actions CI (`ci.yml`) passed.
- **Supabase Cloud (`pidmgbtpexijdwrqxiuv`, Free, Mumbai `ap-south-1`):** Applied forward-only Migrations `001–010`, verified RLS on all 22 public tables and private `avatars` bucket, deployed `delete-account` Edge Function (`ACTIVE`, `verify_jwt: true`), configured confirmation-free Auth (`enable_confirmations = false`, Google OAuth OFF, `site_url = https://namaz-together.vercel.app`), and granted `super_admin` to confirmed production owner account (`@tayyab_hayyat`).
- **Vercel Hobby (`namaz-together`):** Deployed live production SPA at **https://namaz-together.vercel.app** with HTTPS, strict CSP/HSTS/security headers, SPA rewrites, and public `VITE_SUPABASE_*` variables only.
- **Legal & Docs:** Replaced `[OWNER_CONTACT_EMAIL_PLACEHOLDER]` with `tayabhayat36@gmail.com` in `/privacy` and `/terms`, added `.vercel/` to `.gitignore`, verified 22/22 live production smoke tests (including live `delete-account` Edge Function), unlinked local Supabase CLI to keep local dev isolated, and updated all release documentation.

## [0.1.0-rc.4] — 2026-12-11 (Final Anti-AI-Slop Design & Content Polish)

- **Installed Writing Skills:** Audited and installed `anti-ai-slop-writing` (`SKILL.md`, `references/banned-words.md`, `NOTICE.md`) and `no-ai-slop` (`SKILL.md`, `eval.md`, `agents/openai.yaml`, `LICENSE`) into `.agents/skills/` and updated `docs/SKILLS_REGISTRY.md` (13 total skills).
- **Brand & Design Tokens:** Created original minimal vector mihrab-and-crescent mark (`src/components/brand/BrandMark.tsx`) and `public/favicon.svg` (linked in `index.html`), replacing generic `ShieldCheck` branding; recalibrated `src/styles/tokens.css` to clean neutral light surfaces and true neutral charcoal dark surfaces (removing murky green dark-mode wash while preserving WCAG 2.2 AA contrast); refined shared `Card`, `Badge`, `Button`, `Progress`, `Table`, and `EmptyState`/`ErrorState` primitives.
- **Layout & Visual Restraint:** Redesigned `AuthLayout`, `LoginPage`, and `RegisterPage` for balanced whitespace and clear primary CTA; consolidated the Dashboard right rail into a single hairline-divided summary surface (removing nested gray boxes and decorative `Sparkles`/`Clock`/`Flame` corner icons), unified date navigation into a flat toolbar, and column-aligned all five daily prayer rows; fixed mobile 375px header truncation; fixed Analytics daily bar Y-axis (`0–5`) and disabled sluggish bar-grow animation; flattened nested toggle boxes in Privacy and Notifications; unified Prayer Times countdown + schedule panel; fixed Circle Detail sharing toggle alignment; upgraded Settings sub-navigation to underlined tabs; replaced badge clutter in `SharedProgressView` with clean typographic stats.
- **Humanized UI Copy:** Audited and edited user-facing copy across all pages and `src/lib/errors.ts` against `anti-ai-slop-writing` and `no-ai-slop` (eliminated em-dash clusters, repetitive status hints, and robotic disclaimers while retaining all required privacy, astronomical-timing, and recovery disclosures). Zero changes to backend schema, migrations, RLS, or auth logic.

## [0.1.0-rc.3] — 2026-12-11 (Confirmation-Free Simple Auth & Pure 3-Platform Deployment)

- **Migration `010` (`20261211000010_010_confirmation_free_auth.sql`) & `supabase/config.toml`:** Configured Supabase Auth with `enable_confirmations = false` (no SMTP/Brevo/email confirmation required), dropped email-confirmation triggers and blockers across community/sharing/circle/export/deletion RPCs while keeping `auth.uid()` UUID authorization, `memberships`, RLS, suspension, admin isolation, and privacy-off-by-default intact; added built-in rolling hourly open-signup rate limiting (`rate_limit_events`).
- **Auth & Settings UI:** Simplified `/register` to Full name, Email, Password (show/hide), and Terms/Privacy acceptance (auto-applying Lahore/Asia/Karachi/Karachi/Hanafi defaults, auto-generating unique username, and immediately signing in straight to `/`); simplified `/login` (removed nonfunctional Forgot Password link and open-mode invite links); removed verification reminder banner and email-confirmation guards; added reauthenticated **Change Password** form in **Profile & Settings**; updated `/privacy` and `/terms`.
- **Deployment Docs:** Simplified `README.md`, `.env.example`, `DEPLOYMENT.md`, `PRODUCTION_SETUP.md`, `OWNER_ACTIONS.md`, `KNOWN_LIMITATIONS.md`, and `DECISIONS.md` to a pure 3-platform stack (**GitHub + Supabase + Vercel**).

## [0.1.0-rc.2] — 2026-12-10 (Open Registration Default, Combined Signup & Admin Navigation)

- **Migration `009` (`20261210000009_009_open_registration_and_verification_gates.sql`):** Switched default `app_settings.registration_mode` to `'open'` (retaining `'invite_only'` as an admin toggle), added `profiles.terms_accepted_at`, `private.generate_unique_username`, atomic single-step `register_and_activate_account` RPC (auto-generating unique usernames & activating membership from signup metadata without extra onboarding screens), and server-side `email_not_verified` gates across community, sharing, circle, challenge, report, export, and deletion boundaries.
- **UI & Navigation:** Added prominent `"Create an account"` CTA and password show/hide toggle on `/login`; simplified `/register` to Full Name, Email, Password (show/hide), City (defaulting to Lahore, Pakistan with synced timezone/method/madhab), and Terms & Privacy acceptance; promoted `Administration` into a dedicated sidebar section visible strictly to authorized admins; added a dismissible email verification reminder banner in `AppShell`.

## [0.1.0-rc.1] — 2026-12-10 (Phases 4–6 Complete Locally — Release Candidate)

### Added — Phase 4: Consent-First Community & Private Circles (`P19–P25`)
- **Migration `004` (`20261210000004_004_social_blocks_community_rpcs.sql`):** `follows`, `blocks`, bilateral `private.is_blocked_between`, `private.compute_member_current_streak`, `private.build_authorized_progress`, `list_community_directory` (alphabetic keyset pagination), `get_member_profile`, `follow_member`/`unfollow_member`/`list_my_following`, `block_member`/`unblock_member`/`list_my_blocks`, and authorized private `avatars` Storage RLS policy.
- **Migration `005` (`20261210000005_005_circles_and_invites.sql`):** `circles`, `circle_members`, `circle_invites` (SHA-256 hashed, single-use, expiring, revocable, atomic redemption), circle CRUD/invite/sharing/ownership-transfer/leave-remove RPCs, and circle co-member avatar policy.
- **Migration `006` (`20261210000006_006_reactions_and_challenges.sql`):** `reactions` (positive enum, rate-limited, no self/blocked/unshared reactions), `challenges`, and `challenge_members` with optional non-competitive RPCs.
- **UI:** `CommunityPage`, `MemberProfilePage`, `SharedProgressView`, `MemberAvatar`, `CirclesPage`, `CircleDetailPage`.

### Added — Phase 5: Prayer Timing, Server Enforcement, Challenges, Qaza & Notifications (`P26–P31`)
- **Migration `007` (`20261210000007_007_qaza_notifications_server_timing.sql`):** Authoritative PostgreSQL NOAA solar astronomy (`private.calculate_prayer_start_utc`) enforced inside `upsert_my_prayer` (resolving Phase 3 timing limitation), `get_my_server_prayer_times`, strictly private `qaza_records` + RPCs, `notifications` + reaction trigger + read RPCs.
- **Domain & UI:** Adhan JS timing engine (`src/features/prayer-times/domain/prayer-times.ts`, 11 city presets, `tests/unit/prayer-times.test.ts`), `PrayerTimesPage`, Dashboard next-prayer countdown + pre-start UI alignment + announcements banner + gentle open-tab reminders, `ChallengesPage`, `QazaPage`, `NotificationsPage`.

### Added — Phase 6: Administration, Export, Account Deletion & Release Hardening (`P32–P42`)
- **Migration `008` (`20261210000008_008_reports_announcements_admin_audit_export.sql`):** `revoked_at` on `registration_invites`, `audit_logs`, `announcements`, `reports`, aggregate-only admin RPCs (zero access to raw `prayer_logs` or `qaza_records`), `submit_report`, `list_announcements`, `export_my_data`, `request_account_deletion` (owned-circle guard).
- **Edge Function:** `supabase/functions/delete-account/index.ts` for verified server-side account & avatar removal.
- **UI & Security:** `AdminPage`, `RequireAdmin` route guard, `LegalPages` (`/privacy`, `/terms`, 404), JSON/CSV personal data export & verified deletion flow in `ProfileSettingsPage`, `VITE_ENABLE_GOOGLE_OAUTH` feature flag, `Permissions-Policy: geolocation=(self)`, Rollup `manualChunks` code splitting, `scroll-mt-16` skip-link polish.
- **Tests & Docs:** `supabase/tests/003_full_security_rls.test.sql` (32/32 pgTAP), `tests/integration/phase4-6-complete.test.ts` (26/26 real DB integration), `tests/e2e/phase4-6-release.spec.ts` (Chromium + Firefox), `tests/e2e/production-preview.spec.ts` (Journey I strict CSP preview), and full release documentation (`SECURITY_AUDIT.md`, `TEST_REPORT.md`, `RELEASE_CHECKLIST.md`, `PRODUCTION_SETUP.md`, `OWNER_ACTIONS.md`, `KNOWN_LIMITATIONS.md`).

## [0.0.3] — 2026-12-09 (Phase 3 — `4d3dc00`)
- Implemented Prayer Tracking (`P13–P18`): Migrations `002` & `003`, local date/timezone engine, daily dashboard with optimistic rollback, monthly history calendar, streak & consistency analytics, Recharts & 16-week heatmap.

## [0.0.2] — 2026-12-08 (Phase 2 — `b9ee9a3`)
- Completed `P05` local Supabase setup and Phase 2 (`P07–P12`): Migration `001`, invite-only registration, auth/onboarding/settings/privacy pages, strict CSP (`public/theme-init.js`), multi-account security test suite.

## [0.0.1] — 2026-12-08 (Phase 1 — `8d65ed6`, `0849acb`)
- Workspace setup, documentation audit, 11 audited skills, React/Vite/TypeScript/Tailwind CSS v4 UI foundation, responsive shell, light/dark WCAG 2.2 AA tokens, CI & Vercel configs.

