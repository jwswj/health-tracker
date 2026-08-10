# Migrating from Supabase to Cloudflare (D1 + R2)

This app previously ran on Supabase (Postgres, Auth, Storage). It now runs
entirely on Cloudflare: **D1** (SQLite) for the database, **R2** for document
storage, and a **D1-backed session auth** layer (email/password + Google
OAuth) instead of Supabase Auth.

This is the one-time runbook for moving an existing Supabase project's data
across.

## 0. Prerequisites

- `terraform` and `wrangler` installed, `wrangler` logged in to the right account
- A Cloudflare API token with **D1:Edit** and **Workers R2 Storage:Edit**
- Your Supabase project's:
  - direct Postgres connection string (Dashboard > Project Settings > Database)
  - project URL and **service role** key (for the storage export)

## 1. Create the Cloudflare resources

```bash
cd infra
cp terraform.tfvars.example terraform.tfvars   # fill in your account ID
export CLOUDFLARE_API_TOKEN=...
terraform init
terraform apply
```

Copy the `d1_database_id` output into `wrangler.jsonc` under
`d1_databases[0].database_id`.

## 2. Apply the schema

```bash
pnpm db:schema:remote
```

This applies `db/schema.sql` — the consolidated translation of the 23
Postgres migrations, plus the new `users` and `sessions` tables that replace
Supabase Auth.

> Fresh install (no data to migrate)? Run `pnpm db:seed:remote` to load the
> biomarker types and reference ranges, set the Worker secrets in step 5, and
> you're done — skip steps 3 and 4.

## Cutover notes (read before starting)

- **Export right before deploying.** Anything written to Supabase after the
  export in step 3 will not be migrated. For a clean cutover, run steps 3, 4,
  and 6 back to back.
- **Sessions do not carry over.** Supabase Auth cookies are ignored by the new
  stack, so every user must log in once after the deploy. Passwords and Google
  sign-in keep working (see the auth notes in step 3).
- **Import is repeatable only into an empty database.** `migration-data.sql`
  is plain INSERTs; re-running it against already-imported data will fail on
  primary keys. To retry from scratch, drop and recreate the database
  (`terraform destroy/apply` or `wrangler d1 delete/create`), re-apply the
  schema, and import again.

## 3. Export data from Supabase

```bash
pnpm install   # pg is a devDependency of the export script
SUPABASE_DB_URL='postgresql://postgres:...@db.<ref>.supabase.co:5432/postgres' \
SUPABASE_URL='https://<ref>.supabase.co' \
SUPABASE_SERVICE_ROLE_KEY='...' \
pnpm migrate:from-supabase
```

This produces:

- `db/migration-data.sql` — every row from `auth.users` (mapped into the new
  `users` table, **including bcrypt password hashes**) and all `public.*`
  tables, converted for SQLite (booleans to 0/1, timestamps to ISO-8601 text,
  jsonb to JSON text).
- `migration-files/` — every object referenced by `documents.storage_path`,
  downloaded from Supabase Storage, plus `upload-to-r2.sh` with the matching
  `wrangler r2 object put` commands.

Notes on auth:

- Existing **password** users keep working: their bcrypt hashes are verified
  with bcryptjs on first login and transparently re-hashed to PBKDF2
  (Workers-native WebCrypto) after a successful login.
- Existing **Google OAuth** users are carried over via their Google account id
  (`auth.identities.provider_id`) and sign straight back in with Google.

## 4. Import into Cloudflare

```bash
wrangler d1 execute health-tracker-db --remote --file db/migration-data.sql
bash migration-files/upload-to-r2.sh
```

The migrated data already contains the biomarker types and reference ranges,
so do **not** run the seed on top of it.

## 5. Configure the Worker

Secrets (Supabase keys are gone; only these remain):

```bash
npx wrangler secret put OPENAI_API_KEY
npx wrangler secret put GOOGLE_CLIENT_ID       # only if using Google sign-in
npx wrangler secret put GOOGLE_CLIENT_SECRET   # only if using Google sign-in
```

For Google sign-in, add the callback URL to the OAuth client in the Google
Cloud console: `https://<your-domain>/api/auth/callback`.

## 6. Deploy and verify

```bash
pnpm deploy
```

Verify:

- password login for a migrated user
- Google sign-in for a migrated OAuth user
- documents render (streamed from R2 via `/api/documents/<id>/file`)
- biomarkers, timeline, and AI summary pages show migrated data

## Local development

```bash
pnpm db:schema:local   # local D1 (miniflare)
pnpm db:seed:local
pnpm preview           # runs the app in the Workers runtime with local bindings
```

`next dev` still works for pure UI work, but D1/R2 bindings are only available
through the OpenNext/wrangler dev path (`pnpm preview`).
