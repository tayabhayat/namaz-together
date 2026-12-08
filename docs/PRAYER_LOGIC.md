# Prayer Semantics

- Five obligatory prayers: **Fajr, Dhuhr, Asr, Maghrib, Isha**.
- Store `local_date` explicitly with `timezone_at_entry` snapshot (`PK(user_id, local_date, prayer)`).
- **Approved Defaults (user-editable):** City **Lahore, Pakistan** (`31.5204, 74.3587`), timezone **Asia/Karachi**, calculation method **Karachi**, Asr method **Hanafi**.
- Adhan JS calculates prayer times locally from selected city-center coordinates (never device GPS). Always display active method, timezone, and a clear disclaimer that timings are estimates and local mosque timings may differ. Never present calculated times as a religious ruling.
- **Statuses:** absent = `unlogged`; `prayed` = completed; `missed` = explicitly marked; `excused` = not applicable (never collect or store reasons). Never automatically mark an unlogged prayer as missed.
- **Future Date & Pre-Start Boundary:**
  - Server-side (`upsert_my_prayer` RPC) strictly rejects `local_date > (now() AT TIME ZONE user_tz)::date`.
  - Current-day prayers before their calculated start time are gated in the UI using Adhan JS. Because PostgreSQL does not run astronomical calculations natively, this self-report boundary is explicitly documented and never misrepresented as server-enforced astronomical validation.
- Past edits are permitted; changing timezone does not silently rewrite historical `local_date` records.
- **Private Progress:** Today = `prayed / (5 - excused)`; when `5 - excused = 0`, display `N/A` (no division by zero). Weekly/monthly consistency = `prayed / eligible_slots` on elapsed local dates (including unlogged); display logging coverage separately; exclude the current open day from historical percentages until closed.
- **Streaks:** Count consecutive fully completed eligible days. Fully excused days are neutral (neither extend nor break). An unlogged eligible day breaks the streak. Today incomplete does not break an active streak until the local day closes. No public streak rankings.
- **Community Sharing:** Granular opt-in only (`share_daily_count`, `share_prayer_indicators`, `share_weekly_summary`, `share_monthly_summary`, `share_current_streak`). Never expose missed/excused statuses or private denominators that could reveal exemptions.
- **Qaza:** Separate private table (`qaza_records`); completing a Qaza never silently rewrites historical `prayer_logs`.
- Test midnight rollovers, DST transitions, timezone changes, leap days, zero-eligible days, excused days, and unlogged cases.
