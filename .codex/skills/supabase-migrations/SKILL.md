---
name: supabase-migrations
description: Apply and verify Supabase migrations for this repository. Use when creating files in supabase/migrations, running migrations against the linked remote project, confirming migration state, and validating post-migration data fixes.
---

# Supabase Migrations

Apply migrations from the repository root and verify both schema state and data outcome.

## Runbook

### 1) Apply pending migrations to linked remote project

```bash
pnpm dlx supabase migration up --linked
```

Use when you have added new files in `supabase/migrations/`.

### 2) Verify migration history is synchronized

```bash
pnpm dlx supabase migration list --linked
```

Confirm the newest migration appears in both `Local` and `Remote`.

### 3) Verify a specific migration was applied

```bash
pnpm dlx supabase migration list --linked | rg 00022
```

Replace `00022` with the migration number being validated.

### 4) Run project health check (optional but recommended)

```bash
pnpm run supabase:doctor
```

Use to verify API keys, core tables, and storage bucket access are healthy.

## Local Database Workflow (optional)

Start local stack:

```bash
pnpm run supabase:start
```

Apply local migrations:

```bash
pnpm dlx supabase migration up
```

List local migration state:

```bash
pnpm dlx supabase migration list
```

Stop local stack:

```bash
pnpm run supabase:stop
```

## Post-Migration Verification Checklist

1. Confirm migration file exists in `supabase/migrations/` and naming is sequential.
2. Confirm `migration list --linked` shows matching `Local` and `Remote` entries.
3. Confirm any intended data backfill/remap produced expected rows (via SQL or app checks).
4. Confirm no new errors in app flows that depend on changed tables/functions.
