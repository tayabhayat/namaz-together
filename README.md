# Namaz Together
Responsive English web application for friends and family. Free, non-commercial, consent-based sharing.

**Status:** Phase 1 foundation (design system, responsive shell, tooling). No accounts or prayer tracking yet. See `docs/PROGRESS.md`.

## Start here
Read `AGENTS.md`, `docs/PRD.md`, `docs/ARCHITECTURE.md`, `docs/DATABASE_SCHEMA.md` and `docs/SECURITY_RULES.md` before coding. Execute `docs/TASKS.md` in order, and update `docs/PROGRESS.md` after each verified task.

## Prerequisites
- Node.js 22 LTS (verified with v22.22.2) and npm 10
- Git
- Docker Engine usable **without sudo** (your user must be in the `docker` group). Required only for local Supabase.

## Local development (verified)
```bash
npm ci                 # reproducible install from package-lock.json
npm run dev            # http://localhost:5173  (dev-only UI showcase: /dev/showcase)
npm run typecheck
npm run lint
npm run test           # Vitest unit tests
npm run build          # production build into dist/
npx playwright install chromium   # first time only
npm run test:e2e       # Playwright, 8 viewports + axe; screenshots -> verification-artifacts/phase-1/
npm audit
```

## Local Supabase (NOT yet verified: P05 is blocked on Docker access)
The commands below are planned, not yet verified. They will be confirmed and updated when P05 runs.
```bash
docker version                     # must show a Server version without sudo
npx supabase@3.5.0 --version       # pinned as a devDependency during P05
npx supabase start                 # local Postgres/Auth/Storage/API (127.0.0.1:54321-54324)
npx supabase status                # prints the local URL and publishable key
npx supabase db reset              # re-apply migrations + synthetic seed from scratch
npx supabase test db               # pgTAP RLS tests
npx supabase gen types typescript --local > src/types/database.ts
npx supabase stop
```
Local `.env.local` must point at `http://127.0.0.1:54321` with the **local** publishable key. Never link this repo to a production project for development, and never put a service-role/secret key in a `VITE_` variable.

## Deployment
Not deployed. See `docs/DEPLOYMENT.md`. Production deploys require explicit owner approval.
