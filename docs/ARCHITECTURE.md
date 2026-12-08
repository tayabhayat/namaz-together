# Architecture
Browser -> Vercel static React SPA -> Supabase Auth/Postgres/RLS/RPC. Optional Edge Functions handle account deletion and scheduled notifications. Prayer times calculated locally via Adhan JS. No dedicated backend server. React Router routes; TanStack Query owns server state; component state for UI; no global store initially.

## Source structure
```
src/app/          # router, providers, error boundary
src/components/   # shared accessible primitives
src/features/     # auth, prayers, community, circles, analytics, settings, admin
src/lib/          # supabase client, date helpers, query client
src/types/        # generated database types
src/styles/       # tokens and global CSS
supabase/migrations/
supabase/functions/
tests/unit/
tests/e2e/
```
## Boundaries
Client calls authenticated database operations using public key and session. RLS is authorization, not route guards. Shared progress exposed via narrowly scoped RPC, never direct raw-log access. Privileged operations validate JWT and role server-side. Realtime optional: do not subscribe to private logs of others; refresh authorized summaries on focus or bounded polling initially. Clear query cache on sign-out/account switch and privacy changes. No persistent cache of other members' progress.
## Failure handling
Show loading, empty, retry and error states. Optimistic own-log updates roll back on failure; disable duplicate writes while pending. Database uniqueness makes retries idempotent. Offline logging not in initial release; explicitly show unsaved state rather than pretend success.
## ADRs
001 SPA over SSR: authenticated dashboard needs no SEO rendering. 002 Postgres over document store: constraints and RLS. 003 no dedicated server: low maintenance. 004 polling before realtime: simpler privacy boundary. 005 no service worker initially: browser website only.
