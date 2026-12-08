# Decisions and Open Issues

> **Last Updated:** 2026-12-08 (Phase 1 Approval — `P01`)

## Approved Product & Technical Decisions

1. **Application identity:** **Namaz Together** — free, non-commercial, English-only, desktop-first responsive web application for friends and family (no native mobile apps, no PWA install requirement initially, no ads or subscriptions).
2. **Design direction:** Minimal modern neutral palette with restrained green accents, light/dark/system themes, WCAG 2.2 AA verified contrast tokens, no generic AI dashboard clutter.
3. **Registration & access control:** **Invite-only initially**, backed by server-enforced, cryptographically random, hashed, expiring, single-use invitation tokens consumed atomically. Includes an **administrator-controlled configuration toggle** (`app_settings.registration_mode`) to enable open registration in the future without redeployment.
4. **Authentication methods:** Both **Email/Password** (with verification & password reset) and **Google OAuth** are approved. Both flows enforce the exact same invitation and community access requirements.
5. **Default prayer settings (all user-editable):**
   - Default city: **Lahore, Pakistan** (city-center coordinates only; never precise GPS)
   - Default timezone: **Asia/Karachi**
   - Default calculation method: **Karachi**
   - Default Asr method: **Hanafi**
6. **Granular community sharing consent:** All sharing preferences are **off by default**. Registered members explicitly opt in per category:
   - Daily completed prayer count
   - Individual completed prayer indicators
   - Weekly progress summaries
   - Monthly progress summaries
   - Current streak visibility
   - Never expose missed-prayer statuses, excused statuses or reasons, Qaza records, private notes, email addresses, exact locations, or private denominators that could indirectly reveal excused status.
7. **Community announcements:** Approved for Phase 6 (`P32–P33`), stored in `announcements` table (admin-managed, authenticated-read via RLS).
8. **Audience age policy:** **Adults only** in the initial release; no guardian consent system required initially.
9. **Supabase hosting region:** Prefer **Mumbai (`ap-south-1`)** if available and suitable; verify regional availability and latency before cloud project creation (Phase 6).
10. **Prayer self-reporting boundary:** PostgreSQL `upsert_my_prayer` strictly rejects future local dates using the user's explicit IANA timezone (`(now() AT TIME ZONE v_tz)::date`). Current-day pre-start-time completion gating is enforced in the UI using Adhan JS; because PostgreSQL does not run astronomical calculations natively, this self-report boundary is explicitly documented rather than overclaimed.
11. **Private avatar storage:** Avatars stored in a **private** Supabase Storage bucket (`avatars`), restricted to `image/jpeg`, `image/png`, `image/webp` (no SVG, max 2 MB), served via short-lived signed URLs to authorized users only.
12. **Circle ownership on account deletion:** Users owning circles with other members must explicitly transfer ownership or confirm circle deletion before `delete_my_account` executes.
13. **Responsive verification matrix:** Unified on 8 viewport widths: `320px, 375px, 390px, 768px, 1024px, 1280px, 1440px, 1920px`.
14. **Workspace layout:** Development kit promoted to workspace root with Git initialized; original ZIP retained locally as an untracked backup.

## Remaining Items Before Production Launch (Phase 6)

- Owner to create GitHub repo, Supabase cloud project (prefer Mumbai), custom free-tier SMTP (e.g., Resend — required because Supabase Free built-in SMTP is capped at 2 emails/hour), optional Google OAuth credentials, and Vercel Hobby project.
- Owner review of final Privacy Notice and Terms of Use (`P38`).
- Confirm backup/restore drill (`pg_dump`) and data retention window (`P39`).
