# Logical Schema (Migration Specification)

Use UUID PKs unless a composite key is specified; `timestamptz` for audit timestamps; `date` for local calendar days. Foreign keys reference `auth.users` or parent tables with deliberate cascades. **All exposed tables have RLS enabled.** Generate TypeScript types after every migration.

| Table | Fields and Constraints |
|---|---|
| `app_settings` | `key` PK (`registration_mode`), `value` jsonb (`'invite_only'` default or `'open'`), `updated_at`, `updated_by`; admin-writable only |
| `registration_invites` | `id`, `token_hash` unique (SHA-256), `expires_at`, `used_at` nullable, `used_by` nullable FK, `created_by` FK, `created_at`; single-use atomic consumption |
| `profiles` | `user_id` PK FK `auth.users`, `username` unique case-insensitive (`3–30` safe chars `^[a-z0-9_]+$`), `display_name`, `avatar_path` nullable, `onboarding_completed_at` nullable, `created_at`, `updated_at` |
| `user_settings` | `user_id` PK FK, `timezone` (default `'Asia/Karachi'`), `city` (default `'Lahore, Pakistan'`), `city_lat` numeric nullable (default `31.5204`), `city_lng` numeric nullable (default `74.3587`), `calculation_method` (default `'Karachi'`), `madhab` (default `'Hanafi'`), `theme` enum (`light\|dark\|system`, default `'system'`), `reminder_preferences` jsonb, `updated_at` |
| `privacy_settings` | `user_id` PK FK, `directory_visible` boolean default `false`, `share_daily_count` boolean default `false`, `share_prayer_indicators` boolean default `false`, `share_weekly_summary` boolean default `false`, `share_monthly_summary` boolean default `false`, `share_current_streak` boolean default `false`, `updated_at` |
| `prayer_logs` | `user_id`, `local_date`, `prayer` enum (`fajr\|dhuhr\|asr\|maghrib\|isha`), `status` enum (`prayed\|missed\|excused`), `timezone_at_entry`, `created_at`, `updated_at`; `PK(user_id, local_date, prayer)`; absence = unlogged |
| `circles` | `id`, `owner_id`, `name`, `created_at` |
| `circle_members` | `circle_id`, `user_id` PK, `role` (`owner\|member`), `share_progress` boolean default `false`, `joined_at` |
| `circle_invites` | `id`, `circle_id`, `token_hash` unique, `expires_at`, `used_at`, `created_by`, `created_at` |
| `follows` | `follower_id`, `followed_id` PK, `created_at`; check `follower_id <> followed_id` |
| `blocks` | `blocker_id`, `blocked_id` PK, `created_at`; check `blocker_id <> blocked_id` |
| `reactions` | `id`, `sender_id`, `recipient_id`, `local_date`, `kind` allowlisted enum, `created_at`; unique `(sender_id, recipient_id, local_date, kind)` |
| `challenges` | `id`, `title`, `description` nullable, `circle_id` nullable FK, `start_date`, `end_date`, `created_by`, `created_at`; check `end_date >= start_date` |
| `challenge_members` | `challenge_id`, `user_id` PK, `joined_at` |
| `qaza_records` | `id`, `user_id`, `prayer` enum, `original_date` nullable, `completed_at` nullable, `created_at`; strictly private owner-only RLS |
| `notifications` | `id`, `user_id`, `kind`, `payload` jsonb (no private worship details of others), `read_at` nullable, `created_at` |
| `announcements` | `id`, `title`, `body`, `published_at`, `expires_at` nullable, `created_by`, `created_at`; authenticated read, admin write |
| `reports` | `id`, `reporter_id`, `target_id`, `reason`, `status` enum, `created_at` |
| `admin_roles` | `user_id` PK, `role`, `created_at`; server-managed |
| `audit_logs` | `id`, `actor_id`, `action`, `target_id`, `metadata` jsonb (no raw prayer data), `created_at` |

## Storage
- Private bucket `avatars`: path `<user_id>/avatar.<ext>`, MIME allowlist `image/jpeg`, `image/png`, `image/webp` (no SVG), max 2 MB, accessed via short-lived signed URLs.

## Indexes & Deletion Semantics
- Indexes: `prayer_logs(user_id, local_date desc)`, `circle_members(user_id)`, `notifications(user_id, created_at desc)`, `reports(status, created_at)`, `blocks(blocked_id, blocker_id)`, `reactions(sender_id, created_at desc)`, `announcements(published_at desc)`.
- Use keyset pagination for directory and community feeds. Store no duplicated authoritative progress counters initially.
- Account deletion removes owned logs, Qaza, memberships, follows, blocks, reactions, notifications, and avatar objects. **Owned circles** with other members must be explicitly transferred or confirmed for deletion before account purge.

## Migration Order
- `001` enums, `app_settings`, `registration_invites`, `profiles`, `user_settings`, `privacy_settings`, private `avatars` storage policies
- `002` `prayer_logs`
- `003` RLS and own-log / privacy / invite-redemption RPCs
- `004` `follows`, `blocks`, directory & granular consent summary RPCs
- `005` `circles`, `circle_members`, `circle_invites` & atomic invite/ownership RPCs
- `006` `reactions` (with rate-limit) & `challenges` / `challenge_members`
- `007` `qaza_records` & `notifications`
- `008` `reports`, `announcements`, `admin_roles`, `audit_logs`, admin RPCs & `export_my_data`
