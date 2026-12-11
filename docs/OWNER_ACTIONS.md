# Owner Actions & Post-Launch Checklist

Production deployment on **GitHub + Supabase Free + Vercel Hobby** is live at **https://namaz-together.vercel.app**.

## Completed

- [x] Legal contact email replaced with `tayabhayat36@gmail.com` on `/privacy` and `/terms` (`P38`)
- [x] Private GitHub repository created (`https://github.com/tayabhayat/namaz-together`) and CI verified green
- [x] Hosted Supabase Free project created (`pidmgbtpexijdwrqxiuv`, Mumbai `ap-south-1`), Migrations `001–010` applied, `delete-account` Edge Function deployed, confirmation-free Auth and Site URL configured
- [x] Vercel Hobby project `namaz-together` deployed at `https://namaz-together.vercel.app` with public `VITE_SUPABASE_*` variables and strict security headers
- [x] Live production smoke tests verified (22/22 PASS) and temporary test accounts cleanly removed
- [x] Production owner account registered (`@tayyab_hayyat`) and granted `super_admin`

## Remaining Optional / Ongoing Owner Actions

1. **Link GitHub Repository in Vercel Dashboard (1-Click Auto-Deploy Setup):**
   - Because `vercel git connect` via CLI reported a missing GitHub Login Connection on CLI account `tayabhayat36-5821`, open **https://vercel.com/idiot2/namaz-together/settings/git**, click **Connect Git Repository**, and select `tayabhayat/namaz-together` (Production Branch: `main`). After that, every push to `main` deploys automatically.
2. **Verify `/admin` in Your Signed-In Session:**
   - Reload **https://namaz-together.vercel.app** — the **Administration -> Admin Dashboard** sidebar link (`/admin`) is now enabled for your account.
3. **Revoke Temporary Supabase CLI PAT (Optional Good Hygiene):**
   - If you created a deployment-only personal access token at https://supabase.com/dashboard/account/tokens, you can revoke it once finished.
4. **Periodic Offline Database Backups (`P39`):**
   - Supabase Free does not include automated PITR and pauses after 7 days of inactivity. Run `pg_dump` periodically per `docs/DEPLOYMENT.md`.
