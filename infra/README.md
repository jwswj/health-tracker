# Cloudflare infrastructure

Terraform for the Cloudflare resources the app depends on:

- **D1 database** (`health-tracker-db`) — application database (SQLite)
- **R2 bucket** (`health-tracker-documents`) — uploaded medical documents

The Worker itself is *not* managed here; it is deployed with
`pnpm deploy` (OpenNext + wrangler), which reads `wrangler.jsonc`.

## Usage

```bash
cd infra
cp terraform.tfvars.example terraform.tfvars   # fill in your account ID
export CLOUDFLARE_API_TOKEN=...                # token with D1:Edit + R2:Edit
terraform init
terraform apply
```

Then copy the `d1_database_id` output into `wrangler.jsonc`:

```jsonc
"d1_databases": [
  {
    "binding": "DB",
    "database_name": "health-tracker-db",
    "database_id": "<d1_database_id output>"
  }
]
```

After the resources exist, apply the schema and seed data:

```bash
pnpm db:schema:remote    # applies db/schema.sql to the remote D1 database
pnpm db:seed:remote      # seeds biomarker types + reference ranges
```

For migrating existing data out of Supabase, see `scripts/migrate-from-supabase.mjs`
and the "Migrating from Supabase" section of the main README.
