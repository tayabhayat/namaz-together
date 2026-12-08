# Mini-step implementation roadmap
Execute sequentially; each task is a separate reviewable change. All tasks start NOT STARTED. For each: implement, test relevant acceptance, update PROGRESS.md, commit. Do not skip gates.

## Foundation
- [x] P01 — Confirm open decisions and release scope. Acceptance: relevant specification met, automated checks pass, evidence recorded.
- [x] P02 — Initialize Git repository and Vite TypeScript scaffold. Acceptance: relevant specification met, automated checks pass, evidence recorded.
- [x] P03 — Pin dependencies and configure lint/typecheck/test scripts. Acceptance: relevant specification met, automated checks pass, evidence recorded.
- [x] P04 — Create design tokens and responsive shell. Acceptance: relevant specification met, automated checks pass, evidence recorded. *(Local Inter bundled, neutral grey disabled buttons, aligned showcase, strict CSP)*
- [x] P05 — Set up local Supabase and generated types. Acceptance: relevant specification met, automated checks pass, evidence recorded. *(Docker verified without sudo, `supabase@3.5.0`, Postgres/Auth/Storage/API/Mailpit verified, no remote link, real `src/types/database.ts` generated)*
- [ ] P06 — Configure CI and preview deployment. Acceptance: relevant specification met, automated checks pass, evidence recorded. *(Configured locally; live CI run and preview deployment deferred)*

Gate: review phase behavior, security boundaries and unresolved blockers before continuing.

## Accounts
- [x] P07 — Create profile/settings migrations and RLS tests. Acceptance: relevant specification met, automated checks pass, evidence recorded.
- [x] P08 — Implement signup and email verification. Acceptance: relevant specification met, automated checks pass, evidence recorded.
- [x] P09 — Implement login/logout and password reset. Acceptance: relevant specification met, automated checks pass, evidence recorded.
- [x] P10 — Implement onboarding and username validation. Acceptance: relevant specification met, automated checks pass, evidence recorded.
- [x] P11 — Implement privacy settings and auth guards. Acceptance: relevant specification met, automated checks pass, evidence recorded.
- [x] P12 — Test cross-account isolation. Acceptance: relevant specification met, automated checks pass, evidence recorded.

Gate: review phase behavior, security boundaries and unresolved blockers before continuing.

## Prayer tracking
- [ ] P13 — Create prayer log schema and own-write RPCs. Acceptance: relevant specification met, automated checks pass, evidence recorded.
- [ ] P14 — Implement local date/timezone helpers and tests. Acceptance: relevant specification met, automated checks pass, evidence recorded.
- [ ] P15 — Implement daily tracker and optimistic rollback. Acceptance: relevant specification met, automated checks pass, evidence recorded.
- [ ] P16 — Implement date navigation and history calendar. Acceptance: relevant specification met, automated checks pass, evidence recorded.
- [ ] P17 — Implement streak/consistency functions and tests. Acceptance: relevant specification met, automated checks pass, evidence recorded.
- [ ] P18 — Implement analytics charts and accessible summaries. Acceptance: relevant specification met, automated checks pass, evidence recorded.

Gate: review phase behavior, security boundaries and unresolved blockers before continuing.

## Community
- [ ] P19 — Create blocks and consent summary RPCs. Acceptance: relevant specification met, automated checks pass, evidence recorded.
- [ ] P20 — Test anonymous/other-user/revocation access. Acceptance: relevant specification met, automated checks pass, evidence recorded.
- [ ] P21 — Build paginated directory and member profiles. Acceptance: relevant specification met, automated checks pass, evidence recorded.
- [ ] P22 — Implement follow/block and supportive reactions. Acceptance: relevant specification met, automated checks pass, evidence recorded.
- [ ] P23 — Create circle membership and invite migrations. Acceptance: relevant specification met, automated checks pass, evidence recorded.
- [ ] P24 — Implement invite acceptance and circle sharing UI. Acceptance: relevant specification met, automated checks pass, evidence recorded.
- [ ] P25 — Test membership races and permission boundaries. Acceptance: relevant specification met, automated checks pass, evidence recorded.

Gate: review phase behavior, security boundaries and unresolved blockers before continuing.

## Extended features
- [ ] P26 — Implement prayer time settings and calculation tests. Acceptance: relevant specification met, automated checks pass, evidence recorded.
- [ ] P27 — Implement next-prayer display and in-site reminders. Acceptance: relevant specification met, automated checks pass, evidence recorded.
- [ ] P28 — Implement challenges and participation. Acceptance: relevant specification met, automated checks pass, evidence recorded.
- [ ] P29 — Implement private Qaza tracker. Acceptance: relevant specification met, automated checks pass, evidence recorded.
- [ ] P30 — Implement notifications and preferences. Acceptance: relevant specification met, automated checks pass, evidence recorded.
- [ ] P31 — Implement light/dark theme and responsive polish. Acceptance: relevant specification met, automated checks pass, evidence recorded.

Gate: review phase behavior, security boundaries and unresolved blockers before continuing.

## Operations
- [ ] P32 — Create report/admin/audit migrations and policies. Acceptance: relevant specification met, automated checks pass, evidence recorded.
- [ ] P33 — Build moderation and aggregate admin dashboard. Acceptance: relevant specification met, automated checks pass, evidence recorded.
- [ ] P34 — Implement account export. Acceptance: relevant specification met, automated checks pass, evidence recorded.
- [ ] P35 — Implement verified account deletion. Acceptance: relevant specification met, automated checks pass, evidence recorded.
- [ ] P36 — Run full RLS and security regression suite. Acceptance: relevant specification met, automated checks pass, evidence recorded.
- [ ] P37 — Run accessibility/browser/performance tests. Acceptance: relevant specification met, automated checks pass, evidence recorded.
- [ ] P38 — Review privacy notice and terms with owner. Acceptance: relevant specification met, automated checks pass, evidence recorded.
- [ ] P39 — Verify free plan and backup/restore procedures. Acceptance: relevant specification met, automated checks pass, evidence recorded.
- [ ] P40 — Deploy preview and run smoke tests. Acceptance: relevant specification met, automated checks pass, evidence recorded.
- [ ] P41 — Obtain owner approval and deploy production. Acceptance: relevant specification met, automated checks pass, evidence recorded.
- [ ] P42 — Record launch checks and rollback instructions. Acceptance: relevant specification met, automated checks pass, evidence recorded.

Gate: review phase behavior, security boundaries and unresolved blockers before continuing.
