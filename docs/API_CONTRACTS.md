# Typed Database & RPC Contracts

Use Supabase generated TypeScript types. All RPCs validate enums, dates, ranges, and lengths server-side, derive `auth.uid()` from the verified session (never accept a client-supplied `user_id` for own writes), and normalize errors to safe UI messages.

| Operation | Input | Output / Authorization |
|---|---|---|
| `get_registration_mode` | none | `'invite_only' \| 'open'` (safe public/auth check) |
| `issue_registration_invite` | `expires_in_hours` | single-use expiring token; admin only (rate-limited) |
| `redeem_registration_invite` | `token` | atomic consumption (`FOR UPDATE`); unlocks onboarding for `auth.uid()` |
| `complete_onboarding` | `username, display_name, timezone, city, city_lat, city_lng, calculation_method, madhab` | own profile + default settings + all-off privacy settings |
| `upsert_my_prayer` | `local_date, prayer, status` | own saved row; rejects `local_date > today(user_tz)` server-side |
| `clear_my_prayer` | `local_date, prayer` | own deletion confirmation |
| `list_my_prayers` | `start_date, end_date` (<= 366 days) | own rows |
| `set_my_privacy` | `directory_visible, share_daily_count, share_prayer_indicators, share_weekly_summary, share_monthly_summary, share_current_streak` | own updated `privacy_settings` |
| `list_community_progress` | `local_date, cursor, limit <= 50, search?` | authorized member summaries containing **only** fields the subject opted into; bilateral block filtered; no missed/excused/denominators |
| `get_member_summary` | `username, local_date` | authorized granular summary or generic not found |
| `follow_member` / `unfollow_member` | `target_username` | own follow edge; blocked users rejected |
| `block_member` / `unblock_member` | `target_username` | own block edge; removes follows bilaterally |
| `create_circle` | `name` | circle ID + owner membership |
| `issue_circle_invite` | `circle_id, expires_in_hours` | expiring single-use token; owner only (rate-limited) |
| `accept_circle_invite` | `token` | atomic membership (`share_progress = false` default) |
| `transfer_circle_ownership` | `circle_id, new_owner_user_id` | owner only; updates roles atomically |
| `list_circle_progress` | `circle_id, local_date, cursor` | authorized summaries requiring dual membership + `share_progress = true` |
| `send_reaction` | `recipient_username, local_date, kind` | success; consent, bilateral block & hourly rate-limit checks |
| `create_challenge` / `join_challenge` | challenge fields / `challenge_id` | validated date range (`end >= start`); personal participation only |
| `list_my_qaza` / `upsert_my_qaza` / `delete_my_qaza` | qaza fields | strictly owner-only private Qaza CRUD |
| `submit_report` | `target_username, reason` | rate-limited report creation |
| `list_announcements` / `publish_announcement` | pagination / `title, body, expires_at?` | authenticated read; admin-only write + audit log |
| `admin_set_registration_mode` | `'invite_only' \| 'open'` | admin only + audit log |
| `admin_get_aggregate_metrics` | none | aggregate counts only (zero raw prayer access) |
| `export_my_data` | none | own profile, settings, logs, Qaza, circles only |
| `delete_my_account` (Edge Function) | recent auth proof + owned-circle disposition | verifies recent auth, purges storage + DB + auth user |
