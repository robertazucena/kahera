# Accounts, sign-in and store management (Phase 02)

## How it works

| Piece | Where |
|---|---|
| Supabase client, auth calls, error messages, DB-row → app mapping | `src/cloud.js` |
| Screens and actions (sign-in, register, reset, store picker, settings, admin) | `src/app.js`, block "PHASE 02" plus the patched views |
| Permissions (the real security) | `supabase/migrations/*` — RLS + `SECURITY DEFINER` functions |
| Email templates (6-digit codes) | `supabase/templates/*.html` |

The browser only ever has the project URL and the **anon/publishable** key.
Nothing in the frontend is trusted: every store id sent by the app is checked
against `store_members` in the database (RLS policies and `private.require_role`).

### Flows

- **Register:** plan → account (name, email, password) → 6-digit code from email →
  store details → done. A store can only be created by a **verified** email.
  If the new account already has invitations, it goes to the invitations instead
  of creating a store.
- **Sign in:** email + password. One store → opens it. Several stores or pending
  invitations → "Your stores" picker. An unconfirmed email gets a fresh code and
  continues registration.
- **Forgot password:** email → 6-digit code → new password (signs in).
- **Sign out:** ends this device's session (refresh token revoked). Settings →
  "Sign out of all devices" revokes every session for the account.
- **Session persistence:** Supabase stores the session in `localStorage`
  (`kahera:auth`) and refreshes it automatically.
- **Session expiration:** if the session is revoked or can't be refreshed, the app
  returns to sign-in with "Your session has expired". It checks at startup, when
  the tab becomes visible again, and on any API call that fails for that reason.
  Offline at startup, it keeps working with the cached stores.
- **Demo:** "Try the demo" is a local sandbox with no account (unchanged).

### Roles

| | Owner | Manager | Cashier |
|---|---|---|---|
| Sell, see products | ✔ | ✔ | ✔ |
| Restock, dashboard tabs | ✔ | ✔ | — |
| Products, expenses, refunds (DB) | ✔ | ✔ (no voids) | — |
| Store details, receipts, product defaults | ✔ | read-only | read-only |
| See members | ✔ | ✔ | — |
| Invite, change role, remove | ✔ | — | — |
| Billing, audit log | ✔ | — | — |
| Leave the store | — | ✔ | ✔ |

Invitations are by email, valid 7 days, and can only be accepted by an account whose
**verified** email matches. Kahera does not send an invitation email yet: the owner
tells the person, who registers or signs in with that email and sees the invitation.

### Store settings

`stores`: name, owner, mobile, email, street address, barangay, city, province,
ZIP, registered business name, TIN. Currency is always PHP and the time zone is
always Asia/Manila (database constraint). `store_settings`: logo style, receipt
header/footer/paper and what to show, default unit, low-stock level, stock tracking.
Logos are uploaded to the private `store-photos` bucket under `<store_id>/`.

### Platform admin

Admins are rows in `platform_admins` (no PIN). Add one with SQL as the service role:

```sql
insert into public.platform_admins (user_id) select id from auth.users where email = 'you@example.com';
```

## Hosted projects (staging, production)

`supabase db push` applies the migrations. Auth settings are **not** pushed;
set them in the dashboard to match `supabase/config.toml`:

1. Authentication → Sign In / Providers → Email: enable, **Confirm email on**,
   **Secure password change on**, OTP length 6 (new projects default to 8), OTP expiry 3600.
2. Authentication → Policies: minimum length 8, require letters and digits.
3. Authentication → Email Templates: paste `supabase/templates/confirmation.html`
   (Confirm signup), `recovery.html` (Reset password), `email-change.html`
   (Change email). They use `{{ .Token }}`, not links.
4. Authentication → URL Configuration: Site URL = the app URL.
5. Authentication → SMTP: a real sender (the built-in one is limited to a few
   emails per hour and is for testing only). Set this before step 3: new projects
   don't allow template edits until custom SMTP is saved.
6. Keep the email rate limit low in hosted projects (the local 200/hour is for tests).

## Tests

| Command | What | Needs |
|---|---|---|
| `npm run test:db` | 70 database tests (RLS, roles, invitations, settings, privileges audit) | nothing (PGlite) |
| `npm run test:auth` | 10 integration tests on real Supabase Auth: registration, login, logout, recovery, session revocation, store creation, membership, role permissions, unauthorized access | `supabase start` |
| `npm run test:e2e` | the full journey in Chrome, 30 checks, screenshots in `tests/e2e/.out/` | `supabase start`, `npm run dev`, Google Chrome |

The auth and e2e tests skip (not fail) when local Supabase isn't running.
