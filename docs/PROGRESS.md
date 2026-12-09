# Progress Ledger

> **Current Checkpoint:** Phase 3 (`P13–P18`) complete and verified locally against real local Supabase. Stopped at the Phase 3 checkpoint awaiting owner review before Phase 4 (`P19–P25`).

## Status legend

| Label | Meaning |
|---|---|
| **Verified locally** | Implemented, with acceptance checks executed on this machine and actual output recorded |
| **Configured, not externally verified** | Files exist and pass local checks, but the external system (GitHub Actions, Vercel, Google OAuth) has not executed them |
| **Blocked** | Cannot proceed until a named prerequisite is resolved |
| **Deferred** | Intentionally postponed to a later task/phase, by decision |
| **Not started** | No work done |

## Task ledger

| Task | Status | Actual Verification Evidence |
|---|---|---|
| P00–P05 | Verified locally | Repo initialized, docs audited, 11 skills with licenses preserved, bundled Inter font, strict CSP, Docker + local Supabase (`supabase@3.5.0`, `NO_REMOTE_LINK_OK`), `npm audit` = 0 vulnerabilities. |
| P06 CI & preview config | Deferred (configured locally) | `.github/workflows/ci.yml` and hardened `vercel.json` prepared; live CI run and Vercel preview deferred per owner decision. |
| P07–P12 Accounts, Invites, Privacy | Verified locally *(Google live round-trip deferred)* | Migration 001 + pgTAP (12/12) + multi-account security integration suite (12/12). Clarified `privacy_settings` UI & `PRIVACY_RULES.md`: 1 discoverability flag (`directory_visible`) + 5 independent progress-sharing categories. |
| **P13** Prayer DB, RLS & RPCs | **Verified locally (2026-12-09)** | Applied forward Migrations `002_prayer_logs.sql` & `003_prayer_rls_and_rpcs.sql` via `npx supabase migration up`. Enforced composite PK `(user_id, local_date, prayer)`, deny-by-default RLS (`SELECT` own active-member only, direct writes revoked), timezone-validated future-date guard trigger + `upsert_my_prayer`, `clear_my_prayer`, `list_my_prayers` (<= 366 days). Regenerated `src/types/database.ts` (346 lines). pgTAP `001` + `002`: **20/20 PASS**. |
| **P14** Local Date & Timezone Engine | **Verified locally (2026-12-09)** | `src/features/prayers/domain/date-utils.ts` — explicit IANA timezone resolution (default `Asia/Karachi`), midnight boundaries, DST spring-forward/fall-back, leap years (2024/2028/2100/2000), calendar grids, rolling/weekly/monthly/yearly ranges, never UTC slicing. `tests/unit/date-utils.test.ts`: **5/5 PASS**. |
| **P15** Daily Prayer Dashboard & Optimistic Rollback | **Verified locally (2026-12-09)** | `DashboardPage.tsx` + shared `PrayerDayEditor.tsx` + `usePrayerLogs.ts` — personalized greeting, local date + timezone badge, Previous/Today/Next navigation, 5 clearly differentiated prayer rows with one-tap Prayed/Missed/Excused/Clear controls, optimistic updates with automatic cache snapshot rollback (`tests/unit/prayer-optimistic.test.tsx`: **PASS**), real personal streak & 7-day consistency summary, 7-day interactive activity strip, loading/empty/error states. No fake prayer timings or community widgets. |
| **P16** Prayer History & Monthly Calendar | **Verified locally (2026-12-09)** | `HistoryCalendarPage.tsx` (lazy-loaded) — monthly calendar with Prev/Today/Next month controls, non-punitive completion/excused/missed/unlogged badges, future-day disablement, and interactive side-by-side historical prayer editor reusing optimistic mutations. |
| **P17** Streaks & Consistency Engine | **Verified locally (2026-12-09)** | `src/features/prayers/domain/prayer-analytics.ts` — current & longest streaks (fully excused days neutral, unlogged breaks, open today never breaks active streak), closed-day historical consistency excluding today, separate logging coverage, zero-denominator safe `N/A`, individual prayer breakdown. `tests/unit/prayer-analytics.test.ts`: **4/4 PASS**. |
| **P18** Personal Analytics & Heatmap | **Verified locally (2026-12-09)** | `AnalyticsPage.tsx` (lazy-loaded Recharts chunk) — Weekly (7d), Monthly (30d), Quarter (90d), Yearly (365d) range selector, hairline summary strip, Recharts completion trend bar chart, individual prayer breakdown chart + accessible `<Table>` equivalent, 16-week calendar activity heatmap, and empty/error states. |
| P19–P42 | Not started | Awaiting Phase 3 checkpoint approval before beginning Phase 4 (Community & Circles). |

## 2026-12-09 Phase 3 Full Regression Results

| Check | Command | Actual Result |
|---|---|---|
| Typecheck | `npm run typecheck` | **PASS** (0 errors against regenerated 346-line `src/types/database.ts`) |
| Lint | `npm run lint` | **PASS** (0 errors, 0 warnings) |
| Unit & domain tests | `npm run test` | **PASS** (20/20 across 5 files: `foundation`, `auth-utils`, `date-utils`, `prayer-analytics`, `prayer-optimistic`) |
| Production build | `npm run build` | **PASS** (`PROD_BUNDLE_CLEAN`, Recharts code-split via `React.lazy`) |
| Database RLS (pgTAP) | `npx supabase test db` | **PASS** (20/20 across `001` & `002`) |
| Real DB security & concurrency | `npm run test:integration` | **PASS** (18/18 across Phase 2 `12/12` & Phase 3 `6/6` — anon/uninvited/suspended denial, cross-account read/write denial, direct-write revocation, 10-way concurrent upserts, invalid enums, future-date rejection, timezone-change preservation, >366-day range rejection) |
| E2E + 8 viewports + WCAG 2.2 AA | `npx playwright test` | **PASS** (12/12 — live logging + hard reload persistence, history calendar, analytics + empty state, 0 overflow across all 8 widths, 0 axe WCAG 2.2 AA violations in light & dark themes, 0 console/network errors) |
| Dependency audit | `npm audit` | **PASS** (0 vulnerabilities) |
