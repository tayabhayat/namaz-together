# Owner Actions Required for Deployment

Everything is built, simplified, and verified locally. Only **three free-tier cloud platforms** are needed (**GitHub**, **Supabase**, **Vercel**) — zero SMTP, Brevo, Google Cloud, or paid services required.

1. **Review Legal Text (`P38`):**
   - Review `/privacy` and `/terms` in `src/features/legal/pages/LegalPages.tsx` and replace `[OWNER_CONTACT_EMAIL_PLACEHOLDER]` with your preferred contact address before public launch.
2. **GitHub:**
   - Create a GitHub repository and push `main`.
3. **Supabase Cloud (Free Tier):**
   - Create a project (prefer Mumbai `ap-south-1`).
   - Set **Authentication -> Providers -> Email -> Confirm email: OFF** (keep Google OAuth OFF).
   - Push migrations `001`–`010` via `npx supabase db push` and deploy `npx supabase functions deploy delete-account`.
4. **Vercel Hobby:**
   - Import the GitHub repo and configure ONLY `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.
   - Smoke-test on Preview (`P40`) -> register a disposable account (verify immediate dashboard with no email confirmation/OTP), log a prayer, test logout/login, test password change and deletion.
5. **Owner Admin Bootstrap & Go Live (`P41`):**
   - Register your owner account via `/register`, grant `super_admin` via the one-time SQL snippet in `docs/PRODUCTION_SETUP.md`, and promote Vercel Preview to Production.
6. **Periodic Backup (`P39`):**
   - Take periodic offline `pg_dump` backups using the command in `docs/DEPLOYMENT.md`.
