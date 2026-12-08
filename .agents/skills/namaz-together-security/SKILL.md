---
name: namaz-together-security
description: >-
  Enforce Namaz Together's deny-by-default authorization, PostgreSQL RLS, private worship data
  protection, granular consent-based sharing, invite-only access control, and multi-account
  security testing. Activate before writing any migration, RPC, auth flow, storage policy, or data query.
---

# Namaz Together — Security & Privacy Engineering Skill

All rules here are subordinate to `AGENTS.md`, `docs/SECURITY_RULES.md`, `docs/PRIVACY_RULES.md`, and `docs/AUTHENTICATION.md`.

## Non-Negotiable Data Protection Rules
- **Deny by default:** Enable RLS on every exposed table (`ALTER TABLE ... ENABLE ROW LEVEL SECURITY`). Never disable RLS to fix an error.
- **Zero exposure of private worship data:** Never expose missed statuses, excused statuses or reasons, Qaza records, private notes, email addresses, exact locations, or private denominators (`3/4`) that could indirectly reveal excused prayers.
- **Granular consent (all `false` by default):** Shared progress must be delivered strictly through narrowly scoped `SECURITY DEFINER` RPCs that:
  1. Set `SET search_path = ''` and fully qualify all table references (`public.*`).
  2. Revoke `EXECUTE` from `PUBLIC` and `anon`; grant only to `authenticated`.
  3. Verify `auth.uid() IS NOT NULL`.
  4. Enforce bilateral `blocks` checks (`NOT EXISTS` in either direction).
  5. Return **only** the specific categories the subject opted into (`share_daily_count`, `share_prayer_indicators`, `share_weekly_summary`, `share_monthly_summary`, `share_current_streak`).
- **Admin isolation:** `admin_roles` is server-managed. Admin RPCs must never read raw `prayer_logs` or `qaza_records`.

## Auth, Invites, Storage & Client Hygiene
- **Invite-only enforcement:** Both Email/Password and Google OAuth must enforce the same server-side invitation check when `app_settings.registration_mode = 'invite_only'`. Invite tokens are cryptographically random, SHA-256 hashed, expiring, single-use, and consumed atomically (`FOR UPDATE`).
- **Private avatars:** Store in private `avatars` bucket (`<user_id>/avatar.<ext>`), allow only `image/jpeg`, `image/png`, `image/webp` (no SVG, max 2 MB), and serve via short-lived signed URLs.
- **Client cache & logging:** Never persist other members' progress to `localStorage`/`IndexedDB`. Clear TanStack Query caches on sign-out, account switch, block, and privacy changes. Never log private prayer records, tokens, or emails.
- **No secrets in client:** Only `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` may be exposed to Vite.

## Mandatory Verification Before Marking Security/DB Work Done
- Test direct API/RPC calls bypassing the UI across: `anon`, `Member A`, `Member B`, blocked pairs, revoked consent, expired/reused invite tokens, non-members, and `Admin`.
- Document actual test commands and results in `docs/PROGRESS.md`.

