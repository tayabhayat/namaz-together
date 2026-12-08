# Progress Ledger

> **Phase 1 status: NOT complete.** P05 is blocked, live CI/preview is unverified, and the visual direction is awaiting owner approval.

## Status legend

| Label | Meaning |
|---|---|
| **Verified locally** | Implemented, with acceptance checks executed on this machine and actual output recorded |
| **Configured, not externally verified** | Files exist and pass local checks, but the external system (GitHub Actions, Vercel, Google) has never run them |
| **Blocked** | Cannot proceed until a named prerequisite is resolved |
| **Deferred** | Intentionally postponed to a later task/phase, by decision |
| **Not started** | No work done |

## Task ledger

| Task | Status | Evidence / notes |
|---|---|---|
| P00 Planning audit | Verified locally | `docs/RESEARCH.md`, `docs/IMPLEMENTATION_PLAN.md` (2026-12-08) |
| P01 Decisions, doc gaps, skills | Verified locally | Docs updated; 8 third-party + 3 custom skills in `.agents/skills/`. 2026-12-08 follow-up: upstream LICENSE files added for shadcn, supabase, accessibility and performance; NOTICE files added for the 3 Vercel skills (upstream has no LICENSE file at the pinned commit). See `docs/SKILLS_REGISTRY.md` |
| P02 Git + Vite scaffold | Verified locally | Git `main`; root commit `8d65ed6`; ZIP retained and git-ignored |
| P03 Dependencies + scripts | Verified locally | See 2026-12-08 re-verification below |
| P04 Tokens + responsive shell | Verified locally; **visual direction awaiting owner approval** | Playwright 9/9; 6 screenshots in `verification-artifacts/phase-1/`. Automated checks don't replace design review |
| P05 Local Supabase + types | **Blocked** | 2026-12-08 21:38: `/var/run/docker.sock` is `root:docker 0660`. `getent group docker` → `docker:x:966:` (no members); `id -nG sudozen` → `sudozen wheel wireshark ollama`. `docker version` → `permission denied`. The permission fix has not taken effect. `supabase/config.toml` is a draft only and will be regenerated with the current CLI (`supabase@3.5.0` on npm) once Docker works. `src/types/database.ts` is still a placeholder |
| P06 CI + preview config | **Configured, not externally verified** | `.github/workflows/ci.yml` and `vercel.json` exist. No GitHub remote, no Actions run, no Vercel project, no preview deploy. CSP weaknesses found in review (see `docs/PHASE_2_PLAN.md` §6) |
| P07–P12 | Not started | Plan: `docs/PHASE_2_PLAN.md`. Waiting on P05 + visual approval + authorization |
| P13–P42 | Not started | — |

## 2026-12-08 Phase 1 re-verification (actual results)

| Check | Command | Result |
|---|---|---|
| Reproducible install | `npm ci` | added 479 packages, **0 vulnerabilities** |
| Lockfile vs installed | node script comparing `package-lock.json` to `node_modules/*/package.json` | **All 43 direct deps match** |
| Peer/tree integrity | `npm ls --depth=0` | No invalid/missing/unmet entries |
| Typecheck | `npm run typecheck` | exit 0 |
| Lint | `npm run lint` | exit 0, 0 warnings |
| Unit tests | `npm run test` | 5/5 passed |
| Build | `npm run build` | exit 0; JS 133.19 kB gzip, CSS 7.50 kB gzip; dev showcase absent from `dist/` |
| E2E | `npx playwright test` | **9/9 passed** (8 widths + axe light/dark + drawer keyboard + reduced motion); screenshots regenerated 21:41 |
| Audit | `npm audit` | 0 vulnerabilities |
| Git status | `git status --short` | Clean before this ledger update |
| Secret scan | `git ls-files` pattern scan + `git grep` for `sb_secret_`, `service_role`, JWT prefixes, private-key headers, AWS keys | Only `.env.example` (empty values) is tracked; **no secrets found** |
| Ignored artifacts | `git check-ignore` | ZIP and `verification-artifacts/` ignored |

## Known limitations

- Screenshots and E2E cover Chromium only. Firefox/WebKit are planned per `TESTING_GUIDE.md` but not yet run.
- `vercel.json` CSP still contains `script-src 'unsafe-inline'` and `img-src https:`. A fix is planned in Phase 2 (§6 of the plan).
- `/` currently shows a Phase 1 overview page, not the final landing page.
