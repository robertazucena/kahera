# Environments and setup

Three environments, each a separate Supabase project with the same migrations:

| | Development | Staging | Production |
| --- | --- | --- | --- |
| Database | Local Supabase (Docker) or a free cloud project | Supabase project `kahera-staging` | Supabase project `kahera-prod` |
| Frontend | `localhost` | Cloudflare Pages previews (non-`main` branches) | Cloudflare Pages, https://kahera.co (branch `main`; also https://kahera.pages.dev) |
| Payments (Phase 5) | PayMongo test keys | PayMongo test keys | PayMongo live keys |
| Env file | `.env.development.local` | Hosting env vars + `.env.staging.local` | Hosting env vars + `.env.production.local` |

## 1. Run the database tests (no Docker, no account)

```sh
npm install
npm run test:db
```

This runs all migrations in an in-memory Postgres (PGlite) with a stand-in for Supabase's `auth` and `storage` schemas, then the suites in `tests/db/`. Regenerate TypeScript types after any schema change:

```sh
npm run gen:types
```

## 2. Local Supabase (optional, needs Docker Desktop)

```sh
brew install supabase/tap/supabase
supabase start            # applies supabase/migrations, prints the local URL and keys
cp .env.example .env.development.local   # paste the anon key and service_role key
npm run check:env -- development
```

Studio is at http://localhost:54323. Emails (sign-up confirmations) land in Inbucket at http://localhost:54324.

## 3. Create staging and production

For each of `kahera-staging` and `kahera-prod`:

1. Create the project at supabase.com. Region: **Southeast Asia (Singapore)**, closest to the Philippines.
2. Link and push the schema:
   ```sh
   supabase link --project-ref <project-ref>
   supabase db push           # applies every migration in supabase/migrations
   ```
3. **Auth settings** (Dashboard → Authentication), matching `supabase/config.toml`:
   - Email sign-up on, email confirmations on, minimum password length 8 (letters + digits).
   - Phone sign-up **off** until we decide on SMS OTP.
   - Site URL: the production site URL (prod) or the test site URL (staging). Add the Cloudflare Pages URL to the redirect URLs when the site moves.
4. Make yourself a platform admin (SQL editor, once):
   ```sql
   insert into public.platform_admins (user_id)
   select id from auth.users where email = '<your email>';
   ```
5. Fill `.env.<env>.local` from `.env.example` and run `npm run check:env -- staging` (or `production`).

## 4. Hosting

Kahera is a static site (the `dist/` folder from `npm run build`), so any static host works.

**Now:** Cloudflare Pages at https://kahera.co (also https://www.kahera.co and https://kahera.pages.dev; set up 2026-12-12; details under Hosted projects below). Vercel was used before and is deleted.

**Before launch: Cloudflare Pages** (free, commercial use allowed). Headers live in `public/_headers`. Pages already serves `index.html` for unknown paths, so there is no `_redirects` file (a catch-all rule would also hide missing files).

1. Cloudflare dashboard → Workers & Pages → Create → Pages → Connect to Git → `robertazucena/kahera`.
2. Production branch `main`. Build command `npm run build`. Output folder `dist`.
3. Environment variables: `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` . Never a secret key.
4. Supabase → Authentication → URL Configuration: set the Site URL to the new address and add it to the redirect URLs.
5. Run the browser tests against it: `APP_URL=https://<project>.pages.dev/ npm run test:staging`.
6. Done 2026-12-12; the Vercel project is deleted.

Environment variables (same names on either host):

Project settings → Environment Variables:

| Variable | Preview | Production | Browser-visible? |
| --- | --- | --- | --- |
| `KAHERA_ENV` | `staging` | `production` | yes |
| `VITE_SUPABASE_URL` | staging URL | prod URL | yes |
| `VITE_SUPABASE_ANON_KEY` | staging anon key | prod anon key | yes (it's designed to be public) |

**Never** add `SUPABASE_SERVICE_ROLE_KEY`, database URLs or payment secrets to the host. They belong in Supabase Edge Function secrets:

```sh
supabase secrets set --project-ref <ref> PAYMONGO_SECRET_KEY=... PAYMONGO_WEBHOOK_SECRET=...
```

(Edge Functions get `SUPABASE_SERVICE_ROLE_KEY` automatically.) Cloudflare Pages only serves the `dist/` folder.

`npm run check:env` refuses any configuration where a service-role key, a database URL or a secret-named variable has a browser prefix (`VITE_`, `PUBLIC_`, `NEXT_PUBLIC_`). It also refuses a production setup with test payment keys, or a staging setup with live ones.

## 5. Checklist before the first real store

- [ ] `npm run test:db` passes.
- [ ] Migrations pushed to staging; sign up, create a store and record a sale through the API on staging.
- [ ] Run the two-connection sync test against staging (see Known limitations in database.md).
- [ ] Nightly backup running for production (see Backups below). Free. Supabase Pro (about US$25/month; check supabase.com/pricing) adds its own 7 days of daily backups and stops the free plan's pausing after a week without activity. It's an owner decision for when paying stores arrive. Point-in-time recovery is a separate, more expensive add-on that Kahera doesn't need.
- [x] Production auth emails use a custom SMTP sender (Supabase's built-in sender is rate-limited).
  Staging (2026-12-12): Gmail SMTP (smtp.gmail.com:587, a Google app password named "Kahera Supabase",
  sender name Kahera) and the three code templates from `supabase/templates/` pasted into Auth > Emails > Templates.
  Production (2026-12-13): Resend, sending from no-reply@kahera.co (Resend account tobyazucena@gmail.com,
  domain kahera.co verified, region Tokyo; DNS records rsend/send CNAMEs, resend._domainkey and _dmarc TXT in Cloudflare).
  SMTP smtp.resend.com:465, username `resend`, password = a sending-only Resend API key. Same templates.
  Resend's free plan allows 100 emails a day and 3,000 a month; its paid plan starts at about US$20/month if stores outgrow that.

## Backups

The free Supabase plan has no backups you can restore yourself, so `.github/workflows/backup.yml` makes one every night at 02:00 Philippine time (you can also start it by hand from the Actions tab). It runs `scripts/backup-db.sh`, which dumps roles, schema and data (sign-in accounts included), encrypts it into one file and uploads it to a private Cloudflare R2 bucket. Until the secrets below exist, the workflow does nothing and says so.

Not included: files in Supabase Storage (product and store photos, receipts). The backup keeps their records but not the files.

Setup (once):
1. Cloudflare → R2 → create a private bucket, e.g. `kahera-backups`. R2's free tier is 10 GB, and these backups are tens of KB now. Add a lifecycle rule to delete objects after 30 days.
2. R2 → Manage API tokens → create a token with *Object Read & Write* on that bucket only.
3. GitHub → repo Settings → Secrets and variables → Actions → add:
   `SUPABASE_DB_URL` (Supabase → Connect → **Session pooler** URL, with the password; GitHub can't reach the direct IPv6 address),
   `BACKUP_PASSPHRASE` (a long random phrase; also keep it in a password manager, because without it the backups can't be opened),
   `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`.
4. Actions → Nightly database backup → Run workflow, and check that a file appears in the bucket.

GitHub stops scheduled workflows after 60 days without activity in the repo; it emails a warning first.

Restore (into a **new, empty** Supabase project; never over a live one):
```sh
openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -in kahera-<time>.tar.gz.enc | tar -xzf -
cd kahera-<time>
psql "<new project's session pooler URL>" --single-transaction -v ON_ERROR_STOP=1 \
  -f roles.sql -f schema.sql -c 'SET session_replication_role = replica' -f data.sql
```
Tested 2026-12-11: a staging backup restored into a fresh local Supabase with the same row counts as staging. The script leaves out `storage.buckets_vectors` and `storage.vector_indexes` (internal and unused by Kahera), because a restore can't write to them.

## Hosted projects (Supabase organization "Kahera", Free plan, Singapore)

Moved on 2026-12-12 to a separate Supabase account (organization "Kahera"), rebuilt from the migrations. The old `kahera-staging-sg` (ref `pfzilpryiizudcynvqnp`, previous account) only held test data and was deleted on 2026-12-12.

| | Staging | Production |
| --- | --- | --- |
| Project | `kahera-staging` | `kahera-prod` |
| Ref | `fpkcalaxsdzylkyewsnm` | `umnjesjmipbtkxvblmhb` |
| Env file | `.env.staging.local` | `.env.production.local` |
| DB password (Keychain) | "Supabase kahera-staging DB password" | "Supabase kahera-prod DB password" |
| Secret key (Keychain, tests only) | "Supabase kahera-staging secret key" | not stored |
| Session pooler | `aws-1-ap-southeast-1.pooler.supabase.com:5432`, user `postgres.<ref>` | same |

Hosting: Cloudflare Pages project `kahera` (Cloudflare account robertazucena@gmail.com, connected to GitHub robertazucena/kahera, kahera repo only). Production branch `main` → https://kahera.co (custom domains kahera.co + www.kahera.co; https://kahera.pages.dev still works), built with `npm run build` → `dist`, `NODE_VERSION=22`. Production variables point at kahera-prod; Preview variables (other branches) point at kahera-staging. kahera-prod's Site URL is https://kahera.pages.dev. Domain kahera.co is registered at GoDaddy (renews Dec 2027) with DNS on Cloudflare (nameservers edward/pearl.ns.cloudflare.com, free plan). Set up 2026-12-12. kahera.vercel.app was deleted on 2026-12-12.

All 20 migrations pushed to both on 2026-12-12. Auth set by hand to match `docs/auth.md` (new projects default to **8-digit** email codes; Kahera needs 6).

Migrations and SQL can go straight to the session pooler, no CLI login needed:
`supabase db push --db-url "postgresql://postgres.<ref>:<url-encoded password>@aws-1-ap-southeast-1.pooler.supabase.com:5432/postgres"`.
The browser tests accept the same URL as `SUPABASE_DB_URL` (with `SUPABASE_SECRET_KEY` and `SUPABASE_DB_PASSWORD`).
The pooler user isn't a superuser, so test cleanup pauses each table's user triggers instead of `session_replication_role`.

`.env.staging.local` (git-ignored, never committed, never pasted in chat):

```
KAHERA_ENV=staging
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=sb_publishable_...
SUPABASE_PROJECT_REF=<project-ref>
```

Only the publishable key goes here. The secret / service-role key and the
database password are not needed by the app and stay in the dashboard.

| Command | Uses |
|---|---|
| `npm run dev` | `.env.development.local` → local Supabase (unchanged) |
| `npm run dev:staging` / `npm run build:staging` | `.env.staging.local` → staging |
| `npm run verify:staging` | read-only checks: ref, key, region, auth settings, empty database |
| `node scripts/smoke-staging.mjs` | throwaway account + store: sale, idempotency, two-connection sync; deletes itself. Needs `SUPABASE_SECRET_KEY` (`supabase projects api-keys --reveal`) and `SUPABASE_DB_PASSWORD` (Keychain) in the shell. Passed 2026-12-09. |

Do not create `.env` or `.env.local`: Vite loads them in every mode.
Do not run `supabase config push`: `config.toml` holds local-only values
(email rate limit 200/hour, localhost URLs).
