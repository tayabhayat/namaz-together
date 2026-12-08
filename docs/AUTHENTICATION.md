# Authentication

- **Providers:** Supabase Auth supporting both **Email/Password** (with email verification and password recovery) and **Google OAuth** (PKCE flow, exact allowlisted local & production redirect URLs).
- **Invite-Only Access (Initial Default):**
  - Registration is **invite-only initially**, enforced server-side via `registration_invites` (cryptographically random, SHA-256 hashed, expiring, single-use tokens consumed atomically in Postgres).
  - An administrator-controlled setting (`app_settings.registration_mode`: `'invite_only' | 'open'`) allows enabling open registration in the future without redeploying.
  - **Both Email/Password and Google OAuth enforce the exact same invitation and community access requirements:** an authenticated user without an active member profile must redeem a valid invitation token (when `registration_mode = 'invite_only'`) before profile provisioning and access to member routes.
- **First Verified Login & Onboarding:**
  - Idempotent onboarding creates `profiles`, `user_settings` (defaults: Lahore, `Asia/Karachi`, Karachi method, Hanafi Asr), and `privacy_settings` (all sharing `false`).
  - Onboarding requires unique case-insensitive username (3–30 safe characters), timezone/city confirmation, and explicit consent choices.
- **Session & Route Safety:**
  - Auth guard waits for session initialization before redirecting; redirect targets restricted strictly to validated internal paths.
  - Sign-out and account switch immediately clear TanStack Query caches and in-memory state.
  - Generic auth error messages prevent account enumeration; auth rate-limiting configured via Supabase provider settings.
- **Admin Role & Account Deletion:**
  - `admin_roles` is server-managed only (assigned by trusted operator).
  - Account deletion Edge Function (`delete-account`) verifies recent authentication, verifies owned-circle transfer/deletion prerequisite, and deletes storage objects, database records, and auth user in a retry-safe workflow.
- **SMTP Note:** Supabase Free built-in SMTP is capped at 2 emails/hour; configure a free custom SMTP provider (e.g., Resend) before inviting friends & family.
