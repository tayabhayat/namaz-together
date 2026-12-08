# Feature Acceptance Matrix

| Feature | Done when |
|---|---|
| Accounts & Invites | invite-only signup enforced for both Email/Password & Google OAuth (plus admin toggle for open registration), verified login/reset, unique profile, protected routes, sign-out clears cache |
| Daily tracker | five rows, explicit statuses (`prayed`, `missed`, `excused`, unlogged), edit/undo, persisted local dates, optimistic rollback & retry |
| History | date navigation, month grid, accessible day details |
| Community | registered-only granular consent summaries (daily count, completed indicators, weekly/monthly totals, streak — all opt-in, no missed/excused/denominators), pagination, block, instant revocation |
| Analytics | accurate weekly/monthly/yearly totals, logging coverage, streak, heatmap, and accessible text/table equivalents |
| Circles | create/invite/accept/leave/remove, explicit owner transfer or deletion on account removal, separate per-circle sharing |
| Reactions | allowlisted encouragement, server rate limit, no negative reactions |
| Prayer times | city/method/Asr settings (defaults: Lahore, `Asia/Karachi`, Karachi, Hanafi), next prayer countdown, timezone display, estimate disclaimer |
| Challenges | personal participation, date range, no public rankings |
| Qaza | private add/complete/edit/delete, independent from daily logs |
| Reminders | in-site reminders and optional browser permission; clear disclosure that reminders are not guaranteed when tab is closed |
| Announcements | admin-published community announcements visible to authenticated members |
| Admin | report queue, moderation, registration mode toggle, announcements, audit log, and aggregate counts only; role checked server-side |
| Themes | WCAG 2.2 AA verified light/dark/system themes, responsive across all 8 viewports, keyboard & screen-reader accessible |
| Account controls | CSV/JSON export, verified account deletion (with owned-circle handling), consent withdrawal, and bilateral blocking |

Offline sync, background web push, and shareable cards are optional later enhancements, not launch blockers. No native app/PWA.
