# Supabase Setup

This project expects a linked Supabase project with all migrations applied.

## 1. Environment Variables

Copy and edit local env:

```bash
cp .env.local.example .env.local
```

Required for app runtime:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`

Recommended for setup checks:

- `SUPABASE_SECRET_KEY`

Legacy key names are still accepted as fallback:

- `NEXT_PUBLIC_SUPABASE_ANON_KEY` (fallback for publishable)
- `SUPABASE_SERVICE_ROLE_KEY` (fallback for secret)

Required for PDF extraction API route:

- `OPENAI_API_KEY`
- `OPENAI_EXTRACTION_MODEL` (default `gpt-5-mini`)

## 2. Initialize Supabase CLI Config

If `supabase/config.toml` is missing:

```bash
pnpm dlx supabase init
```

## 3. Authenticate and Link to Remote Project

```bash
pnpm dlx supabase login
pnpm dlx supabase link --project-ref <your-project-ref>
```

Notes:

- Project ref is the short ID from your Supabase project URL.
- You can also provide `SUPABASE_ACCESS_TOKEN` in your shell instead of interactive login.

## 4. Apply Migrations

Push schema migrations to remote:

```bash
pnpm dlx supabase db push
```

This includes:

- household/member sharing schema + RLS
- ingestion/connectors/retest tables
- storage bucket + policies (`documents` bucket)

## 5. Verify Connection and Setup

Run the doctor script:

```bash
pnpm supabase:doctor
```

Expected result:

- auth endpoint reachable
- required tables queryable
- `documents` storage bucket present

## 6. Optional Local Supabase Stack

For local-only Supabase:

```bash
pnpm supabase:start
pnpm supabase:status
pnpm supabase:stop
```

If using local Supabase, update `.env.local` with the local URL and publishable key from `pnpm supabase:status`.

## Common Failure Cases

- Wrong URL or wrong publishable key copied from another project.
- Migrations not pushed yet (`db push` not run).
- Storage bucket missing (fixed by migration `00013_storage_documents_bucket.sql`).
- Service role key missing when running doctor (doctor skips table/storage admin checks).
