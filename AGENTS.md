# Mandatory agent rules
- Read relevant docs before changes; one numbered task per change. Do not invent requirements or mark untested work complete.
- TypeScript strict; no unjustified any, no secrets in browser, no hardcoded production data, no placeholder buttons in completed features.
- Feature modules own UI, hooks and validation; database access through typed repositories. Keep components small and accessible. Prefer existing primitives over new dependencies.
- Never bypass RLS or use service-role credentials in client. Every migration reviewed and tested with two distinct accounts and anonymous access. No destructive production changes without approval.
- Validate inputs at UI and database/RPC boundary. Treat all user content as text. Do not trust client IDs, role claims or derived progress.
- No public prayer-level missed/excused data, Qaza records, email or location. Sharing off by default; revocation takes effect on subsequent reads. Do not promise recall of previously viewed data.
- Use local calendar dates and explicit IANA timezones; no UTC slicing for local day. Follow PRAYER_LOGIC.md.
- Before completion run lint, typecheck, unit tests, relevant integration/E2E tests and build. Record commands and results; report blockers honestly.
- Never deploy, change auth settings or expose real user data without owner approval. Use synthetic fixtures. Commit small changes; update PROGRESS.md.
