# Owner Actions Required Before Production Launch

Everything buildable and verifiable locally is complete. The following actions require owner accounts, credentials, or explicit legal/launch approval and were intentionally NOT performed automatically:

1. **Review Legal & Policy Text (`P38`):**
   - Review `/privacy` and `/terms` in `src/features/legal/pages/LegalPages.tsx` and confirm wording matches your expectations for friends and family.
2. **Create External Free-Tier Accounts & Projects:**
   - GitHub repository (push `main` branch -> activates `.github/workflows/ci.yml`).
   - Supabase Cloud Free project (prefer Mumbai `ap-south-1`; verify current quotas and 7-day inactivity pause behavior).
   - Free-tier SMTP provider (Resend / Brevo) configured in Supabase Auth so email verification and password reset emails are not blocked by Supabase's 2-email/hour default cap.
   - Vercel Hobby project connected to GitHub with `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, and `VITE_ENABLE_GOOGLE_OAUTH=false`.
3. **Optional Google OAuth Activation:**
   - Only if you want `"Continue with Google"` enabled: create Google Cloud OAuth credentials, configure Supabase Google provider, verify round-trip login + invite enforcement on a Preview URL, and flip `VITE_ENABLE_GOOGLE_OAUTH=true` in Vercel.
4. **Apply Migrations, Deploy Edge Function & Bootstrap Admin:**
   - Run `npx supabase db push` (migrations `001`–`009`) and `npx supabase functions deploy delete-account`.
   - Register your owner account via `/register` (open registration is now default) and run the one-time `admin_roles` bootstrap SQL in `docs/PRODUCTION_SETUP.md` Section 5.
5. **Live Preview Smoke Test & Production Approval (`P40–P41`):**
   - Verify single-step open registration, email confirmation link landing directly on `/`, optional invite-only toggle in `/admin`, prayer logging, dark mode, nested route refresh, strict CSP response headers, and disposable test account deletion on the Vercel Preview deployment.
   - Approve promotion to Production.
6. **Schedule Periodic Logical Backups (`P39`):**
   - Run a post-launch `pg_dump` backup and test restore against local Docker (`docs/DEPLOYMENT.md`).

