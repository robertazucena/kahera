# Environments and setup

Three environments, each a separate Supabase project with the same migrations:

| | Development | Staging | Production |
| --- | --- | --- | --- |
| Database | Local Supabase (Docker) or a free cloud project | Supabase project `kahera-staging` | Supabase project `kahera-prod` |
| Frontend | `localhost` | Vercel **Preview** deployments | Vercel **Production** |
| Payments (Phase 5) | PayMongo test keys | PayMongo test keys | PayMongo live keys |
| Env file | `.env.development.local` | Vercel Preview env + `.env.staging.local` | Vercel Production env + `.env.production.local` |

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
   - Site URL: the Vercel production URL (prod) or preview URL pattern (staging).
4. Make yourself a platform admin (SQL editor, once):
   ```sql
   insert into public.platform_admins (user_id)
   select id from auth.users where email = '<your email>';
   ```
5. Fill `.env.<env>.local` from `.env.example` and run `npm run check:env -- staging` (or `production`).

## 4. Vercel

Project settings → Environment Variables:

| Variable | Preview | Production | Browser-visible? |
| --- | --- | --- | --- |
| `KAHERA_ENV` | `staging` | `production` | yes |
| `VITE_SUPABASE_URL` | staging URL | prod URL | yes |
| `VITE_SUPABASE_ANON_KEY` | staging anon key | prod anon key | yes (it's designed to be public) |

**Never** add `SUPABASE_SERVICE_ROLE_KEY`, database URLs or payment secrets to Vercel. They belong in Supabase Edge Function secrets:

```sh
supabase secrets set --project-ref <ref> PAYMONGO_SECRET_KEY=... PAYMONGO_WEBHOOK_SECRET=...
```

(Edge Functions get `SUPABASE_SERVICE_ROLE_KEY` automatically.) `.vercelignore` keeps `supabase/`, `tests/`, `scripts/` and env files out of every deployment. Only the static app is uploaded.

`npm run check:env` refuses any configuration where a service-role key, a database URL or a secret-named variable has a browser prefix (`VITE_`, `PUBLIC_`, `NEXT_PUBLIC_`). It also refuses a production setup with test payment keys, or a staging setup with live ones.

## 5. Checklist before the first real store

- [ ] `npm run test:db` passes.
- [ ] Migrations pushed to staging; sign up, create a store and record a sale through the API on staging.
- [ ] Run the two-connection sync test against staging (see Known limitations in database.md).
- [ ] Point-in-time recovery / daily backups enabled on the production project (paid plan).
- [ ] Production auth emails use a custom SMTP sender (Supabase's built-in sender is rate-limited).

## Staging (`kahera-staging-sg`, Singapore, ref `pfzilpryiizudcynvqnp`)

DB password: macOS Keychain item "Supabase kahera-staging DB password". Migrations pushed 2026-12-09.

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
