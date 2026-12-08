# Security Rules & Threat Model

## Authorization Matrix (Deny by Default)
- **Anonymous:** Zero access to any member data, directory, or avatars. Can only view landing/auth/legal pages and validate registration mode.
- **Authenticated Un-onboarded User:** May only redeem a valid registration invite (if invite-only) and complete own onboarding.
- **Authenticated Member:** Direct table access restricted via RLS to own `profiles`, `user_settings`, `privacy_settings`, `prayer_logs`, `qaza_records`, and `notifications` only.
- **Community & Circle Sharing:** Strictly via narrowly scoped `SECURITY DEFINER` RPCs enforcing `auth.uid()`, granular consent flags, bilateral `blocks` checks, and (for circles) dual membership + `circle_members.share_progress = true`.
- **Admin:** Role-checked via server-managed `admin_roles` for moderation reports, announcements, registration mode toggle, and aggregate operational counts. **Zero** access to raw `prayer_logs` or `qaza_records`.

## Hardening Rules
1. **RLS & Grants:** Enable RLS on every exposed table. Never disable RLS to fix errors. Complement RLS with explicit `REVOKE`/`GRANT` statements.
2. **Secure RPCs:** Every `SECURITY DEFINER` function must set `SET search_path = ''`, fully qualify all objects (`public.table`), revoke execute from `PUBLIC` and `anon`, grant only to `authenticated`, check `auth.uid()`, and return minimal fields. Prefer `SECURITY INVOKER` where possible.
3. **Invitation Security:** Both registration invites and circle invites use cryptographically random tokens stored only as SHA-256 hashes, single-use, expiring, and consumed atomically with row locking (`FOR UPDATE`).
4. **Storage Security:** `avatars` bucket is **private**. Enforce path prefix `<user_id>/`, MIME allowlist (`image/jpeg`, `image/png`, `image/webp` — no SVG), max 2 MB, and short-lived signed URLs.
5. **Client Cache & Telemetry Hygiene:**
   - Never persist other members' progress to `localStorage`/`IndexedDB`.
   - Clear TanStack Query caches on logout, account switch, block, and privacy changes.
   - Never log private prayer records, tokens, emails, or secrets in console logs, telemetry, or error trackers.
6. **Abuse Prevention & Rate Limiting:** Server-enforced validation and rate limits on registration invites, circle invites, supportive reactions, reports, and account deletion.
7. **HTTP & XSS Defenses:** Configure `Content-Security-Policy`, `frame-ancestors 'none'`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Content-Type-Options: nosniff`, and HTTPS in `vercel.json`. Render all user content as plain text (never `dangerouslySetInnerHTML`).
8. **Mandatory Verification:** Test direct REST/RPC calls bypassing the frontend using anonymous sessions, User A, User B, blocked accounts, revoked consent, expired/reused invite tokens, non-members, and admin escalation attempts.
