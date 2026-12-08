# Pre-Development Research & Audit Findings

> **Audit Date:** 2026-12-08  
> **Scope:** Workspace inspection, documentation review, technology & free-tier verification, security/database audit.

---

## 1. Workspace & Toolchain Inspection

- **Workspace Root:** `/home/sudozen/Web Work/Namaz Web App`
- **Current Contents:**
  - `Namaz-Together-Development-Kit.zip`
  - `Namaz-Together-Development-Kit/namaz-together/` containing `AGENTS.md`, `README.md`, `.env.example`, and 17 files under `docs/`.
- **Git Status:** Not initialized (`.git` absent).
- **Local Toolchain Verified:**
  - `node`: `v22.22.2` (Node 22 LTS — matches `README.md`)
  - `npm`: `10.9.7` (`npx` available)
  - `git`: `2.55.0`
  - `docker`: `/usr/bin/docker` installed (daemon permissions to be verified at P05)
  - `supabase` CLI: not globally installed (use `npx supabase` or local devDependency)
  - `vercel` CLI: not globally installed (use GitHub integration or `npx vercel`)
- **Action Needed:** Confirm whether to promote `Namaz-Together-Development-Kit/namaz-together/*` to workspace root before P02 so Antigravity automatically discovers `AGENTS.md` and `.agents/skills/` at the repository root.

---

## 2. Documentation Audit: Gaps & Contradictions

All 20 files in the development kit were reviewed (`AGENTS.md`, `README.md`, `.env.example`, and all 17 `docs/*.md`). The core product requirements, privacy rules, security rules, and prayer semantics are internally coherent, with the following gaps/inconsistencies to resolve before implementation:

| # | Area | Finding | Recommended Resolution |
|---|---|---|---|
| 1 | **Viewport Matrix** | Master Instructions §7 require 8 widths (`320, 375, 390, 768, 1024, 1280, 1440, 1920`), while `TESTING_GUIDE.md` lists 5 (`320, 375, 768, 1024, 1440`). | Standardize Playwright & browser verification on all 8 widths. |
| 2 | **Community Announcements** | Master Instructions §8 include *Community announcements*, but `DATABASE_SCHEMA.md`, `API_CONTRACTS.md`, `FEATURE_SPECIFICATIONS.md`, and `TASKS.md` omit it. | Add `announcements` table (admin-write, authenticated-read via RLS) and UI banner/feed in Migration 008 / P32–P33. |
| 3 | **Dark-Mode Accessible Tokens** | `DESIGN_SYSTEM.md` defines light tokens (all pass WCAG AA) and dark surface/text tokens, but omits dark `border`, `primary`, and `danger` tokens. Light `#246A50` on dark `#1B2520` is ~2.5:1 (fails AA). | Add verified WCAG AA dark tokens (e.g., border `#2C3A33`, primary accent `#4EA885` for text/icons, `#2D8664` button fill with `#FFFFFF` text, danger `#E06C75`) and validate with automated contrast checks. |
| 4 | **`user_settings` Schema Fields** | `PRAYER_LOGIC.md` needs city coordinates for Adhan JS; `FEATURE_SPECIFICATIONS.md` requires Light/Dark/System theme; `AUTHENTICATION.md` requires onboarding completion tracking. `user_settings` lacks these columns. | Add `city_lat`, `city_lng` (nullable city-center coordinates only, never GPS), `theme` (`light \| dark \| system`), `updated_at`, and `onboarding_completed_at` (on `profiles`). |
| 5 | **Pre-Start-Time Validation** | `PRAYER_LOGIC.md` requires rejecting future local dates and pre-start current-day prayers server-side, or documenting limits if server timing is unavailable. Postgres cannot run Adhan JS natively. | Enforce `local_date <= (now() AT TIME ZONE v_tz)::date` strictly in Postgres `upsert_my_prayer` RPC; enforce pre-start current-day gating in UI (and document self-report boundary honestly per `PRAYER_LOGIC.md`). |
| 6 | **Schema Audit & Rate-Limit Fields** | `reactions` lacks `created_at` (needed for server-side rate limiting); `challenges` lacks `description`, `circle_id` (nullable), `created_at`; `prayer_logs` lacks `created_at`. | Add these columns and explicit check constraints in migrations 002 and 006. |
| 7 | **Avatar Storage Privacy** | `PRIVACY_RULES.md` forbids public internet profiles, yet a public Storage bucket would expose avatar URLs without auth. | Use a **private** `avatars` Storage bucket with path `<user_id>/avatar.<ext>`, strict MIME (`image/jpeg`, `image/png`, `image/webp` — no SVG), max 2 MB, and Storage RLS / signed URLs for authorized viewers. |
| 8 | **API Contracts Completeness** | `API_CONTRACTS.md` specifies 13 RPCs, omitting follows, blocks, member search, challenges, Qaza CRUD, notifications, reports, announcements, and admin moderation RPCs. | Expand typed contracts prior to each phase's migration. |
| 9 | **Owned Circles on Account Deletion** | `DATABASE_SCHEMA.md` notes owned circles must be explicitly transferred or deleted on account deletion. | Enforce a pre-deletion check in UI + `delete_my_account` Edge Function requiring explicit transfer or deletion choice before purging the account. |

---

## 3. Free-Tier Infrastructure Verification

### Supabase Free Tier
- **Quotas:** Max 2 active projects, 500 MB database, 1 GB file storage, 5 GB egress (+ 5 GB cached), 50,000 MAUs, 500,000 Edge Function invocations/month. More than sufficient for friends & family.
- **Critical Operational Constraints:**
  1. **Built-in SMTP Limit (2 emails/hour):** Supabase's default mailer is strictly for testing and will block real signups/resets. **Mitigation:** Configure a free-tier custom SMTP provider (e.g., Resend free tier: 100 emails/day) and/or enable Google OAuth.
  2. **Inactivity Pausing:** Free projects pause after **7 consecutive days of inactivity** (recoverable up to 1 year). **Mitigation:** Document dashboard resume procedure and communicate expectations to owner.
  3. **No Automated Backups / PITR:** Free plan does not include daily backups. **Mitigation:** Document and test manual `pg_dump` backup/restore procedures (P39) and optional scheduled encrypted export workflow.
- **API Keys:** Supabase now issues `sb_publishable_...` keys (replacing legacy `anon` JWT keys). `.env.example` already uses `VITE_SUPABASE_PUBLISHABLE_KEY`, which is aligned with `@supabase/supabase-js` v2 and PKCE auth flow.

### Vercel Hobby Plan
- **Quotas:** Non-commercial personal use only (matches Namaz Together's non-commercial requirement). 100 GB Fast Data Transfer/month, 200 projects, 45 min build limit.
- **SPA Routing:** Requires `vercel.json` rewrite rule (`/(.*) -> /index.html`) plus security headers (`Content-Security-Policy`, `X-Frame-Options: DENY` / `frame-ancestors 'none'`, `Referrer-Policy`, `X-Content-Type-Options: nosniff`).

---

## 4. Architecture & Security Evaluation

- **SPA + Supabase RLS/RPC Architecture:** Sound, low-maintenance, zero dedicated backend servers, fits free-tier constraints cleanly.
- **Authorization Boundary:**
  - Deny-by-default RLS on all tables.
  - `SECURITY DEFINER` RPCs for cross-user authorized reads (`list_community_progress`, `get_member_summary`, `list_circle_progress`) with `SET search_path = ''`, explicit `auth.uid()` checks, bilateral `blocks` checks, and minimal returned fields (completed count only — never excused/missed counts or denominator).
  - Admin operations strictly gated by server-managed `admin_roles` table; admins have **zero** access to `prayer_logs` or `qaza_records`.
  - Clear TanStack Query cache on sign-out, account switch, block, and privacy changes.
- **Prayer Time Calculations:** `adhan` (`batoulapps/adhan-js`) ships native TypeScript types and dual ESM/CJS support, runs 100% client-side with zero network/API cost, and supports Karachi method + Hanafi madhab natively.

