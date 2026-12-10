# Decisions and Open Issues

> **Last Updated:** 2026-12-10 (Final Local Release Checkpoint — Phases 1–6 Complete Locally)

## Approved Product & Technical Decisions

1. **Application identity:** **Namaz Together** — free, non-commercial, English-only, desktop-first responsive web application for friends and family (no native mobile apps, no PWA install requirement initially, no ads or subscriptions).
2. **Design direction:** Minimal modern neutral palette with restrained green accents, locally bundled Inter typography (`@fontsource-variable/inter`), light/dark/system themes, WCAG 2.2 AA verified contrast tokens, no generic AI dashboard clutter.
3. **Registration & access control (Updated 2026-12-10, Migration `009`):** **Open registration by default** (`app_settings.registration_mode = 'open'`) with a simplified single-step signup form (Full Name, Email, Password with show/hide, City defaulting to Lahore, Pakistan with consistent timezone/calculation defaults, Terms & Privacy acceptance) that automatically generates a unique username (editable in Settings) and activates basic membership in one step without extra onboarding screens. **Invite-only mode remains fully supported** as an administrator-controlled toggle in `/admin`, backed by cryptographically random, SHA-256 hashed, expiring, single-use invitation tokens consumed atomically.
4. **Email verification & Supabase Auth security (Updated 2026-12-10):** Supabase Auth keeps `enable_confirmations = true` (one-click email confirmation link; no manual OTP entry) because disabling confirmations in Supabase GoTrue auto-sets `email_confirmed_at = now()` on unowned emails, which would fake verification and introduce OAuth pre-account takeover risk. Clicking the single confirmation link activates membership and lands directly on `/`. Additionally, PostgreSQL enforces `private.is_email_confirmed()` on all community, directory, sharing, follow, reaction, circle, challenge, report, export, and deletion boundaries, paired with a dismissible reminder banner in `AppShell` for any unverified active session.
5. **Authentication methods & Google OAuth feature flag:** Both Email/Password (with confirmation link & password reset) and Google OAuth (PKCE) are implemented and enforce identical membership rules. To ensure no broken login button appears before credentials exist, `"Continue with Google"` renders only when `VITE_ENABLE_GOOGLE_OAUTH=true` (defaults to `false`).
5. **Default prayer settings (all user-editable):**
   - Default city: **Lahore, Pakistan** (`31.5204, 74.3587`, city-center coordinates only; browser geolocation is strictly opt-in on user click and rounded to 2 decimal places)
   - Default timezone: **Asia/Karachi**
   - Default calculation method: **Karachi**
   - Default Asr method: **Hanafi**
6. **Granular community sharing consent:** `privacy_settings` stores 6 independent flags (all `false` by default): 1 discoverability flag (`directory_visible`) plus 5 independent progress-sharing categories (`share_daily_count`, `share_prayer_indicators`, `share_weekly_summary`, `share_monthly_summary`, `share_current_streak`). Never expose missed-prayer statuses, excused statuses or reasons, Qaza records, private notes, email addresses, exact locations, or private denominators that could indirectly reveal excused status. Revocation takes effect immediately on subsequent server reads; previously viewed data cannot be recalled.
7. **Authoritative server-side prayer start-time enforcement (ADR — Phase 5, resolving Phase 3 limitation):** Implemented pure PostgreSQL NOAA solar astronomy (`private.calculate_prayer_start_utc` in Migration `007`), supporting all 11 Adhan calculation methods and Hanafi/Shafi Asr shadow ratios. `public.upsert_my_prayer` enforces `now() >= (v_start_utc - interval '2 minutes')` for current-day `prayed` and `missed` statuses using authoritative server `now()`, while keeping `excused` allowed on today and strictly rejecting future dates. Verified agreement within `<= 5` minutes against Adhan JS across all 5 daily prayers and verified direct RPC pre-start bypass rejection with zero Edge Function cold-start overhead or quota burn.
8. **Community announcements:** Implemented in Migration `008` (`announcements` table + `list_announcements` / `admin_publish_announcement` / `admin_archive_announcement` RPCs), rendered calmly on Dashboard and Community pages.
9. **Audience age policy:** **Adults only** in the initial release; no guardian consent system required initially.
10. **Supabase hosting region:** Prefer **Mumbai (`ap-south-1`)** if available and suitable; verify current free-tier availability and latency when creating the cloud project.
11. **Private avatar storage:** Avatars stored in a **private** Supabase Storage bucket (`avatars`), client-side EXIF-stripped and re-encoded to WebP (`max 512x512`, `<= 2 MB`, no SVG), served via 5-minute signed URLs to authorized active members only (self, directory-visible non-blocked members, or circle co-members).
12. **Circle ownership & safe account deletion:** Users owning circles with other members must transfer ownership or explicitly confirm circle deletion (`p_delete_owned_circles = true`) before `request_account_deletion` executes. Final `auth.users` deletion is handled via the server-side `delete-account` Edge Function (`supabase/functions/delete-account/index.ts`) using `SUPABASE_SERVICE_ROLE_KEY` exclusively on the server.
13. **Responsive verification matrix:** Unified on 8 viewport widths: `320px, 375px, 390px, 768px, 1024px, 1280px, 1440px, 1920px`.
14. **Strict CSP & Security Headers:** Externalized theme initialization to `/public/theme-init.js` so `script-src 'self'` has zero `'unsafe-inline'` or `'unsafe-eval'`. Updated `Permissions-Policy` to `camera=(), microphone=(), geolocation=(self)` so user-initiated approximate city lookup works while keeping third-party frames, camera, and microphone blocked.
15. **Bundle optimization:** Route-level `React.lazy()` code splitting plus Rollup `manualChunks` (`vendor-react`, `vendor-supabase`, `vendor-radix`, `vendor-charts`, `vendor-motion`) eliminates Vite chunk warnings and keeps Recharts deferred strictly to `/analytics`.

## Remaining Owner Actions Before Production Launch

See [docs/OWNER_ACTIONS.md](docs/OWNER_ACTIONS.md) and [docs/PRODUCTION_SETUP.md](docs/PRODUCTION_SETUP.md):
- Provision GitHub repository, Supabase cloud project (prefer Mumbai `ap-south-1`), custom free-tier SMTP (required because Supabase Free built-in SMTP is limited to 2 emails/hour), optional Google OAuth credentials, and Vercel Hobby project.
- Bootstrap the initial super-admin via SQL Editor after creating the owner account.
- Review and approve `/privacy` and `/terms` (`P38`).
- Run a preview deployment smoke test (`P40`) and approve production deployment (`P41`).
- Run an initial cloud `pg_dump` backup verification drill after first deployment.
