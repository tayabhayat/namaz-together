# Privacy Rules

## Core Principles
- Religious activity is sensitive personal data. All sharing is **disabled by default** (`false`).
- Separate controls exist in `privacy_settings` (**6 total boolean columns**: 1 discoverability flag + 5 progress-sharing categories), plus per-circle sharing:
  1. **Directory discoverability (1 flag):**
     - `directory_visible` — controls whether the member appears in the registered member directory (does not share any prayer data on its own)
  2. **Granular community progress sharing (5 independent categories):**
     - `share_daily_count` — daily completed prayer count
     - `share_prayer_indicators` — individual completed prayer indicators (Fajr–Isha completed boolean only)
     - `share_weekly_summary` — weekly completed total summary
     - `share_monthly_summary` — monthly completed total summary
     - `share_current_streak` — current personal streak count
  3. **Per-circle sharing** (`circle_members.share_progress`, off by default)
- Only registered, authenticated, non-blocked members may view authorized summaries. No public internet profiles or search-engine indexing.

## Strictly Private Data (Never Exposed to Other Users or Admins)
- Explicit **missed** prayer statuses
- **Excused** prayer statuses or any reasons for excused prayers (never even collected)
- **Private denominators** (e.g., `3/4`) or percentages that could indirectly reveal excused status
- **Qaza** records
- Private prayer notes (if ever added)
- Email addresses
- Exact user locations or device GPS (only user-chosen city for local Adhan calculation)

## Indirect Disclosure Safeguards
- An absent completion indicator on a shared view **must not** imply a prayer was missed (UI labels it neutrally as "Not recorded / Not shared", never "Missed").
- Weekly/monthly shared summaries expose **completed counts only**, never excused-adjusted denominators or exemption counts.
- Revoking consent takes effect immediately on all subsequent server requests and clears client query caches. Documentation and UI clearly state that previously viewed data or screenshots taken by another member cannot be recalled.
- Bilateral block checks apply in both directions across directory, profiles, circles, and reactions.
- Avatars are stored in a **private** storage bucket and delivered via short-lived signed URLs to authorized members only.
- No persistent browser caching (`localStorage`/`IndexedDB`) of other members' progress.
- No third-party analytics or tracking by default.
- Audience policy: **Adults only** initially (no guardian consent flow in initial release).
- Users can export their own data (CSV/JSON) and permanently delete their account via a verified session.
