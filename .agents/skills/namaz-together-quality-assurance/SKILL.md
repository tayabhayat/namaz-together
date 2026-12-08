---
name: namaz-together-quality-assurance
description: >-
  Enforce Namaz Together's prayer domain business logic, sequential task workflow, automated and
  8-viewport browser testing, honest verification evidence, and definition of done. Activate before
  implementing prayer logic or finalizing any task in docs/TASKS.md.
---

# Namaz Together — Quality Assurance & Prayer Domain Skill

All rules here are subordinate to `AGENTS.md`, `docs/PRAYER_LOGIC.md`, `docs/TESTING_GUIDE.md`, and `docs/TASKS.md`.

## Prayer Domain Invariants
1. **Uniqueness:** One record per `(user_id, local_date, prayer)` enforced at the database level. Absence = `unlogged`.
2. **Never auto-miss:** An unlogged prayer is never automatically classified as `missed`.
3. **Timezone fidelity:** Always compute local calendar dates using explicit IANA timezones (never `new Date().toISOString().slice(0, 10)`). Changing timezone never silently rewrites past `local_date` rows.
4. **Future & pre-start boundary:** Server-side `upsert_my_prayer` strictly rejects `local_date > (now() AT TIME ZONE user_tz)::date`. Pre-start current-day gating is enforced in UI via Adhan JS and honestly documented as a UI self-report guard.
5. **Excused & zero-eligible math:** Private today progress = `prayed / (5 - excused)`; if `5 - excused === 0`, display `N/A` (never `NaN`/`Infinity`). Fully excused days neither extend nor break streaks. Unlogged eligible days break streaks. Today incomplete does not break an active streak until the local day closes.
6. **Qaza independence:** Qaza records are strictly private and completing Qaza never silently rewrites historical `prayer_logs`.

## Definition of Done (Every Task in `docs/TASKS.md`)
Never mark a task complete without executing and recording actual output for:
1. `npm run typecheck` (TypeScript strict, 0 errors)
2. `npm run lint` (ESLint, 0 errors)
3. `npm run test` (Vitest unit/integration tests pass)
4. `npm run build` (Clean production build)
5. **For UI tasks:** Browser inspection across the 8 approved widths (`320, 375, 390, 768, 1024, 1280, 1440, 1920px`), light & dark themes, keyboard focus, `prefers-reduced-motion`, 0 console/network errors, and saved screenshots.
6. **For DB tasks:** Clean migration reset + multi-account/anon RLS tests.
7. Update `docs/PROGRESS.md` with date, task ID, modified files, actual commands/results, blockers, and next task. Never fabricate results.

