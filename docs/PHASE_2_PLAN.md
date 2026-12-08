# Phase 2 Implementation Plan — Accounts, Membership & Privacy (P07–P12)

> **Status:** Proposed. Not started. Requires (a) P05 local Supabase verified, (b) owner approval of the Phase 1 visual direction, (c) explicit authorization to execute P07–P12.
> **Environment:** Local Supabase only. No cloud project, no remote database changes, no deployment.

---

## 1. Membership authorization model

### Decision: dedicated `memberships` table (not a profile field)

`profiles` is user-editable through RLS (display name, avatar, username). Putting `status` on the same row would mean relying on column-level grants or triggers to stop a user from setting `status = 'active'` on themselves. One missed grant would be a privilege escalation. A separate table is safer:

- `authenticated` gets **SELECT on its own row only**. There are **no INSERT, UPDATE or DELETE grants**.
- Only `SECURITY DEFINER` functions (`redeem_registration_invite`, `complete_onboarding`, admin RPCs) can change membership.

This will be recorded as an ADR in `docs/DECISIONS.md` when P07 starts.

### Lifecycle: minimal stored states

| Lifecycle state | How it is represented | Stored? |
|---|---|---|
| Pending invitation | Auth user exists, **no** `memberships` row | No (absence) |
| Pending verification | `auth.users.email_confirmed_at IS NULL` (Supabase Auth already tracks this) | No, so Auth state isn't duplicated |
| Pending onboarding | `memberships.status = 'pending_onboarding'` | Yes |
| Active | `memberships.status = 'active'` | Yes |
| Suspended | `memberships.status = 'suspended'` (admin-only transition) | Yes |
| Pending deletion | `memberships.status = 'pending_deletion'` (set by deletion workflow, P35) | Yes |

```text
memberships
  user_id        uuid PK  -> auth.users(id) on delete cascade
  status         membership_status not null default 'pending_onboarding'
  invite_id      uuid null -> registration_invites(id)   -- null only when registration_mode = 'open'
  activated_at   timestamptz null
  suspended_at   timestamptz null
  updated_at     timestamptz not null default now()
```

Suspension reasons go in admin-only `audit_logs`, never in a user-readable column.

### Enforcement helper

```sql
-- Lives in a non-exposed schema so PostgREST cannot call it directly.
create function private.is_active_member() returns boolean
  language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.memberships m
    where m.user_id = (select auth.uid()) and m.status = 'active'
  );
$$;
```

Every RLS policy on private member data uses `user_id = (select auth.uid()) and (select private.is_active_member())`. So an authenticated user who is uninvited, unverified, onboarding, suspended or pending deletion gets **zero rows** from direct REST/RPC calls, whatever the frontend does.

---

## 2. Invitation design

| Requirement | Implementation |
|---|---|
| Cryptographically random | `extensions.gen_random_bytes(32)`, base64url-encoded (256 bits), generated **server-side** in `issue_registration_invite` (admin only) |
| Stored as hash | Only `sha256(token)` is stored in `token_hash` (unique). The plaintext is returned to the admin once and never persisted |
| Expiring | `expires_at` required; default 7 days, max 30 (check constraint) |
| Single-use + atomic | One statement: `update … set used_at = now(), used_by = auth.uid() where token_hash = $1 and used_at is null and expires_at > now() returning id`. Two concurrent redeemers can't both match the row, because Postgres row locking serializes the update and the second one sees `used_at` set |
| Idempotent | If the caller already has a membership, return the current state without consuming another invite |
| Rate-limited | `redeem_registration_invite` accepts at most 5 failed attempts per user per hour (`rate_limit_events` table, checked in-function). `issue_registration_invite` is limited to 20 per admin per day |
| Email verified first | Redemption requires `auth.users.email_confirmed_at IS NOT NULL` (Google OAuth users are confirmed by the provider) |
| Generic errors | Invalid, expired and used tokens all return the same `invite_invalid` code |
| Not in logs/referrers | Invite links use a **URL fragment** (`/invite#t=…`). Fragments are never sent to servers or in `Referer`. The app reads the fragment, removes it with `history.replaceState`, and keeps the token in `sessionStorage` only until redemption. There is **no anonymous token-check endpoint**, so there's no enumeration surface |
| OAuth parity | Email/password and Google both land on `/auth/callback`. Whatever the provider, an auth user without a membership is routed to `/invite` and has no data access until redemption. OAuth cannot bypass the invite requirement because authorization lives in `memberships`, not in Auth |
| Open-registration toggle | `app_settings.registration_mode` (`invite_only` default). When `open`, `redeem_registration_invite` is replaced by `join_open_registration()` (still requires a verified email). Only admins can change the mode, and every change is audit-logged |

**Uninvited auth accounts:** Supabase Auth itself will still let anyone create an auth user, because signup is an Auth-level operation. Those users get no data. A scheduled cleanup will purge unredeemed auth users older than 7 days (P12, via `pg_cron` locally; production scheduling to be verified in Phase 6).
*Optional hardening (decision needed):* a Supabase **Before-User-Created Auth Hook** can reject signups outright while in invite-only mode. That would mean passing the invite token at signup, which Supabase stores in plaintext `raw_user_meta_data`. I don't recommend it for that reason, and the membership gate already gives the same security guarantee.

**Bootstrap admin:** the first admin is created by a trusted operator with a documented local seed SQL statement. This needs a minimal `admin_roles` table in Migration 001, moved forward from 008, because invites must be issuable in Phase 2.

---

## 3. Migration 001 contents (`supabase/migrations/<ts>_001_accounts.sql`)

1. Extensions: `pgcrypto` (in the `extensions` schema).
2. Schemas: `private` (not exposed through the API). Revoke all on `private` from `anon` and `authenticated`.
3. Enums: `membership_status`, `theme_preference`, `calculation_method`, `madhab`, `admin_role`, `registration_mode`.
4. Tables, all with **RLS enabled** and `revoke all … from anon, authenticated` first:
   - `app_settings`: no client grants. Read through `get_registration_mode()` (granted to `anon` and `authenticated`; returns one enum value).
   - `admin_roles`: no client grants. Checked through `private.is_admin()`.
   - `registration_invites`: no client grants. Accessed only through RPCs.
   - `rate_limit_events`: no client grants.
   - `memberships`: `select` own row (any status, so the UI can show "suspended").
   - `profiles`: `select` / `update(display_name, avatar_path)` own row and active member only. Username changes go through `set_my_username()` (validated, collision-safe). Reading other members' profiles comes in Phase 4 RPCs.
   - `user_settings`: `select` / `update(timezone, city, city_lat, city_lng, calculation_method, madhab, theme, reminder_preferences)` own row and active member only. Checks: lat ∈ [-90, 90], lng ∈ [-180, 180]. Timezone validated against `pg_timezone_names` by trigger.
   - `privacy_settings`: `select` / `update` own row and active member only. All 5 sharing columns plus `directory_visible` are `not null default false`.
5. Username: stored lowercase, `check (username ~ '^[a-z0-9_]{3,30}$')`, unique index, plus a reserved-name check (`admin`, `support`, `root`, `namaz`, …). Case-insensitive uniqueness is guaranteed because input is normalized with `lower()` inside the RPC **and** the check constraint rejects uppercase.
6. RPCs (`security definer`, `set search_path = ''`, `revoke execute from public, anon`, `grant execute to authenticated`): `redeem_registration_invite(token)`, `complete_onboarding(…)`, `set_my_username(text)`, `get_my_account_state()`, `issue_registration_invite(expires_in_hours)` (admin), `admin_set_membership_status(user_id, status)` (admin, audited), `admin_set_registration_mode(mode)` (admin).
7. Storage: private bucket `avatars` (`public = false`, `file_size_limit = 2 MiB`, `allowed_mime_types = {image/jpeg, image/png, image/webp}`). `storage.objects` policies let an active member insert, update, delete and select **only** under `avatars/<auth.uid()>/…`. Cross-member avatar reads come in Phase 4 under consent and block rules. The client re-encodes uploads to WebP through a canvas, which **strips EXIF/GPS metadata** (exact-location privacy). Signed URL TTL: 300 s.
8. Grants audit: `anon` gets **no** table privileges. `authenticated` gets only the column-scoped grants listed above.
9. After applying: `npx supabase gen types typescript --local > src/types/database.ts`.

---

## 4. Task breakdown

| Task | Scope | Key files | Verification |
|---|---|---|---|
| **P07** Migration 001 + RLS tests | Section 3 above | `supabase/migrations/*_001_accounts.sql`, `supabase/seed.sql` (synthetic only), `supabase/tests/001_*.test.sql` (pgTAP), `src/types/database.ts` | `npx supabase db reset` from clean state; `npx supabase test db`; regenerated types compile |
| **P08** Invite acceptance, registration, email verification | `/invite`, `/register`, `/verify-email`, `/auth/callback` | `src/features/auth/*` (`api/`, `hooks/`, `schemas.ts`, `pages/`), `src/lib/safe-redirect.ts` | Local Mailpit captures the verification email; E2E flow: invite → register → verify → redeem → onboarding |
| **P09** Login/logout, forgot/reset password, Google OAuth (PKCE) | `/login`, `/forgot-password`, `/reset-password`, OAuth button | `src/features/auth/*`, `AuthProvider` (`onAuthStateChange` clears the query cache on sign-out and on user-id change) | E2E login/logout/reset via Mailpit. Google: PKCE redirect construction tested; **the real Google round-trip needs owner OAuth credentials and stays unverified until provided** |
| **P10** Onboarding + username | `/onboarding` (username, display name, Lahore / `Asia/Karachi` / Karachi / Hanafi defaults, all 5 consents shown **off**) | `src/features/onboarding/*` | Unit (Zod), integration (collision, case-insensitivity), E2E |
| **P11** Profile, avatar, privacy settings, route guards, unauthorized & suspended pages | `/settings`, `/settings/privacy` (5 independent switches + live "what members can see" preview), `/unauthorized`, `/suspended` | `src/features/settings/*`, `src/app/guards/*` | E2E + axe on all 8 viewports, light and dark |
| **P12** Multi-account isolation suite | Section 5 below | `tests/integration/*.test.ts` (Vitest against the local API with real accounts) | All scenarios pass; results recorded in `PROGRESS.md` and `docs/SECURITY_AUDIT.md` |

Route guard order (client-side for UX only; the database enforces the real rules): no session → `/login`; no membership → `/invite`; `pending_onboarding` → `/onboarding`; `suspended` → `/suspended`; `pending_deletion` → signed out with a notice; `active` → app.

---

## 5. Mandatory security test matrix (P12; real local accounts, no mocks)

Fixtures are created through the local Auth admin API in test setup. The local service-role key lives only in the test process environment, never in `VITE_*` and never committed.

| # | Scenario | Expected |
|---|---|---|
| 1 | `anon` select/insert/update on every table (direct REST) | Denied / 0 rows |
| 2 | Authenticated, uninvited user reads `profiles`, `user_settings`, `privacy_settings` | 0 rows; writes denied |
| 3 | Redeem expired invite | `invite_invalid`, no membership |
| 4 | Redeem used invite | `invite_invalid` |
| 5 | 10 concurrent redemptions of one token by 10 users | Exactly 1 membership created |
| 6 | Google-identity user (created via admin API with `provider = google`, confirmed) without invite | Same as #2; must redeem |
| 7 | User A selects User B's settings/privacy/profile | 0 rows |
| 8 | User A updates User B's profile | 0 rows affected |
| 9 | User tries to insert/update `memberships`, `admin_roles`, `app_settings`; calls admin RPCs | Permission denied |
| 10 | Suspended user reads/writes own data | 0 rows / denied; can read own membership status only |
| 11 | Username `Ahmad` vs `ahmad`; invalid characters; reserved names | Rejected / collision error |
| 12 | User A requests User B's avatar object / signed URL | Denied |
| 13 | New member's privacy row | All 6 flags `false` |
| 14 | Toggle consent on then off | Persists server-side; next read reflects revocation. *(Cross-member visibility effects get tested again with the Phase 4 summary RPCs.)* |
| 15 | Sign out / switch account in the browser | Query cache empty; no previous-user data rendered (E2E) |
| 16 | Direct RPC calls skipping the UI flow (e.g. `complete_onboarding` without membership) | Denied |
| 17 | Redirect param `//evil.com`, `https://evil.com`, `/\evil` | Normalized to `/dashboard`; Supabase `redirectTo` limited to allowlisted URLs |
| 18 | Unverified email user calls `redeem_registration_invite` | Denied |
| 19 | Invite redemption rate limit (6th failed attempt within 1 h) | `rate_limited` |

---

## 6. CSP / security-header review (findings to fix in Phase 2)

Current `vercel.json` CSP (Phase 1) has these weaknesses:

| Directive | Issue | Planned fix |
|---|---|---|
| `script-src 'unsafe-inline'` | Only present because of the inline theme-init script in `index.html`. It weakens XSS protection | Move the script to `public/theme-init.js` (blocking, same-origin) and remove `'unsafe-inline'` from `script-src` |
| `img-src https:` | Allows images from any HTTPS origin | Restrict to `'self' data: blob: https://<project-ref>.supabase.co` (signed avatar URLs). The local build uses `http://127.0.0.1:54321` |
| `style-src 'unsafe-inline'` | Needed for React `style` attributes (progress width) and Radix/Sonner runtime styles | Keep for now (lower risk than script). Document it and revisit with `'unsafe-hashes'` if feasible |
| `connect-src` | `https://*.supabase.co` wildcard | Pin to the exact production project ref when the project exists |
| OAuth | Google redirect is a top-level navigation (not fetch/form), so CSP is unaffected; `form-action 'self'` is fine | Verify in an E2E run against a local preview with production headers |
| Missing | `Strict-Transport-Security` (Vercel adds HSTS on its domains, but declare it explicitly), `Cross-Origin-Opener-Policy: same-origin` | Add |

**Local verification method:** add `preview.headers` to `vite.config.ts`, generated from `vercel.json` so they can't drift, then run Playwright against `vite preview`, asserting no CSP violation console errors.

---

## 7. Prerequisites and open decisions

1. **Docker socket access** (blocks P05 and therefore P07–P12).
2. **Visual direction approval** (blocks P08–P11 UI).
3. **Google OAuth local testing:** a Google Cloud OAuth client (free) is needed to verify the real round-trip. Without it, Google parity is verified only at the database level (scenario #6).
4. Decision: Before-User-Created Auth Hook (recommended **no**, see §2).
5. Decision: move a minimal `admin_roles` table into Migration 001 (recommended **yes**, see §2).

