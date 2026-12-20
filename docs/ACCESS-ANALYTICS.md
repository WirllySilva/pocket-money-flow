# Optional access statistics and private administration

Access statistics are independent of the encrypted financial vault. The feature is disabled unless both public Supabase configuration values are present and the browser user explicitly opts in. No dependency on Supabase is introduced into login, storage, backups, calculations, or offline usage.

## Set up the dedicated Supabase project

1. Create a separate project at <https://supabase.com/dashboard> (select an appropriate region and keep the database password private). Do not reuse a database containing financial or unrelated data.
2. In **SQL Editor**, run `supabase/access-analytics.sql` as the project owner. It installs private tables, least-privilege RPC functions, and a daily retention job using Supabase Cron. Verify that the query succeeds and that `pmf-access-retention` is scheduled under **Integrations → Cron**. The setup is transactional.
3. In **Authentication → Users**, create one confirmed email/password user for yourself. Disable public signups in Authentication settings; the public app does not use Supabase Auth. Copy only the administrator's user UUID (not their password) and execute the following in SQL Editor, replacing the placeholder:

   ```sql
   insert into pmf_private.admins (user_id)
   values ('YOUR_ADMIN_USER_UUID'::uuid) on conflict do nothing;
   ```

4. Under the project's API settings, copy the Project URL (`https://<project-ref>.supabase.co`) and the **publishable** key (`sb_publishable_...`). These are public configuration values. Never use the `sb_secret_...` key, service-role key, database password, or admin credentials in any Vite environment variable, Pages settings, Git commit, or chat.
5. Copy `.env.example` to `.env.local` for local PWA testing and fill `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. Run `npm run dev`. Without configuration, the privacy guide is still available but consent cannot enable access statistics.
6. Test consent, rejection, opt-out, and the administrator authorization boundary before enabling production. For GitHub Pages, set the two corresponding repository Actions **variables** and run the deployment workflow. All app assets remain static and the service worker does not cache third-party telemetry requests.

## Run the administrator dashboard on your computer

Copy `.env.example` to `.env.admin` (ignored by Git) and enter the same two public values. Then:

```sh
npm run admin
```

Open <http://127.0.0.1:4310>. Sign in using the administrator account created in step 3. The dashboard is not part of the PWA or the Pages build. Its local HTTP server binds only to loopback, rejects alternate Host headers and cross-origin POSTs, authenticates with Supabase Auth, verifies the private server-side admin allowlist on all reads, and uses an HttpOnly, SameSite=Strict local session cookie. Supabase JWTs are held only in local server memory and never sent to the dashboard. No elevated API key is required. Stop the process when finished. Sessions expire within one hour and are lost on process restart; use a trusted Windows account and a strong, unique password. Supabase account MFA is not integrated into this local password-only flow.

## Data minimization and retention

- One 256-bit random consent token is generated per browser storage partition **after** opt-in. The server stores a SHA-256 hash of the token and generates a separate UUID for the dashboard. Data is pseudonymous, not guaranteed anonymous. Only the coarse OS category and server-generated first/last seen dates accompany the ID; no financial data, local profile ID, precise device model, full user agent, or IP is explicitly requested by the access-statistics RPC. Hosting infrastructure can retain technical connection logs separately.
- Heartbeats are attempted approximately once per minute while a consenting app is visible, connected, and running. The admin dashboard refreshes every 15 seconds; `online` means last seen within two minutes. Tabs, WebViews, OS suspension, offline access, blocked network requests, and clearing storage affect counts. Multiple profiles in one storage partition count once. No collection occurs on refusal, and access to finance features does not depend on consent or network availability.
- Opt-out stops activity and requests deletion using the installation token. Pending deletion is retried while connected. A 90-day hash-only tombstone prevents an in-flight heartbeat from recreating the deleted record. Clearing browser storage before the deletion completes can leave the old record until automatic expiry. A daily job deletes inactive records and tombstones after 90 days; the dashboard always filters out records older than 90 days.
- The anonymous RPC is write-only and validates the token and OS category; a client must know the random token to update or remove its installation. Repeated writes for the same token are throttled at the database. As with any public unauthenticated measurement endpoint, fabricated installations or request abuse are possible; this is a low-volume MVP, not fraud-resistant licensing or device surveillance. Review project quotas, logs and retention-job status and add gateway rate limiting if usage grows. Do not interpret counts as verified people or unique hardware.
- Only the authenticated administrator UUID in `pmf_private.admins` can invoke the metrics endpoint; no direct table permissions are granted to API roles. Dashboard shows totals over the retention window and up to 500 most recent installations, with date boundaries in America/Fortaleza. It uses no service-role key.

## Validation before enabling production

Run `npm test`, `npm run build`, and `npm run test:e2e`. Use a test profile and a dedicated Supabase project to verify a consenting installation appears, a declined installation does not appear, revocation removes the record, a second installation counts independently, the unauthenticated and non-admin read attempts fail, and the offline app remains operational. Check that the retention job runs successfully. Review the Portuguese terms and privacy page, including the listed contact, before sharing publicly. These documents are an initial transparency notice, not legal certification; reassess applicable privacy obligations before increasing distribution or changing collection scope.
