#!/usr/bin/env node
/**
 * One-shot data migration: Supabase (Postgres + Storage) -> Cloudflare (D1 + R2).
 *
 * What it does:
 *   1. Connects directly to the Supabase Postgres database and exports:
 *      - auth.users (incl. bcrypt password hashes, which the new auth layer
 *        verifies and transparently re-hashes to PBKDF2 on first login)
 *      - auth.identities (to carry over Google account links)
 *      - every public.* table used by the app
 *   2. Writes a D1-compatible SQL file to db/migration-data.sql
 *   3. Downloads every file referenced by documents.storage_path from
 *      Supabase Storage into migration-files/, and writes
 *      migration-files/upload-to-r2.sh with the matching
 *      `wrangler r2 object put` commands.
 *
 * Required environment variables:
 *   SUPABASE_DB_URL      Direct Postgres connection string
 *                        (Dashboard > Project Settings > Database > Connection string;
 *                        use the "direct" or "session pooler" URI, not the transaction pooler)
 *   SUPABASE_URL         https://<project-ref>.supabase.co  (only needed for storage export)
 *   SUPABASE_SERVICE_ROLE_KEY  Service role key              (only needed for storage export)
 *
 * Optional:
 *   R2_BUCKET            R2 bucket name for upload-to-r2.sh (default: health-tracker-documents)
 *   SKIP_STORAGE=1       Skip the storage download step
 *
 * Usage:
 *   pnpm install                       # pg is a devDependency
 *   SUPABASE_DB_URL=... SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... \
 *     node scripts/migrate-from-supabase.mjs
 *
 * Then import into D1 (schema first, data second):
 *   wrangler d1 execute health-tracker-db --remote --file db/schema.sql
 *   wrangler d1 execute health-tracker-db --remote --file db/migration-data.sql
 *   bash migration-files/upload-to-r2.sh
 */

import { mkdir, writeFile, chmod } from "node:fs/promises";
import { createWriteStream } from "node:fs";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import path from "node:path";
import pg from "pg";

const { Client, types } = pg;

// Keep `date` columns as plain YYYY-MM-DD strings instead of JS Dates.
types.setTypeParser(1082, (value) => value);

const DB_URL = process.env.SUPABASE_DB_URL;
const SUPABASE_URL = process.env.SUPABASE_URL?.replace(/\/$/, "");
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const R2_BUCKET = process.env.R2_BUCKET || "health-tracker-documents";
const SKIP_STORAGE = process.env.SKIP_STORAGE === "1";

if (!DB_URL) {
  console.error("SUPABASE_DB_URL is required (direct Postgres connection string).");
  process.exit(1);
}
if (!SKIP_STORAGE && (!SUPABASE_URL || !SERVICE_KEY)) {
  console.error(
    "SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required for the storage export. " +
      "Set SKIP_STORAGE=1 to skip it."
  );
  process.exit(1);
}

const OUTPUT_SQL = "db/migration-data.sql";
const FILES_DIR = "migration-files";

/**
 * Insertion order matters: parents before children so foreign keys resolve.
 * Every table listed here must exist in db/schema.sql with matching columns.
 */
const PUBLIC_TABLES = [
  "profiles",
  "households",
  "household_members",
  "biomarker_types",
  "reference_ranges",
  "documents",
  "biomarker_readings",
  "document_extractions",
  "source_connections",
  "sync_runs",
  "ingestion_jobs",
  "observation_evidence",
  "retest_rules",
  "retest_recommendations",
  "profile_surgeries",
  "profile_medications",
  "profile_smoking_history",
  "profile_substance_use",
  "screening_records",
  "timeline_events",
  "biomarker_assessments",
  "health_summaries",
];

function sqlLiteral(value) {
  if (value === null || value === undefined) return "NULL";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "NULL";
  if (typeof value === "bigint") return value.toString();
  if (typeof value === "boolean") return value ? "1" : "0";
  if (value instanceof Date) return `'${value.toISOString()}'`;
  if (typeof value === "object") {
    // jsonb / json / arrays -> JSON text
    return `'${JSON.stringify(value).replaceAll("'", "''")}'`;
  }
  return `'${String(value).replaceAll("'", "''")}'`;
}

function insertStatement(table, row) {
  const columns = Object.keys(row);
  const values = columns.map((column) => sqlLiteral(row[column]));
  return `INSERT INTO ${table} (${columns.join(", ")}) VALUES (${values.join(", ")});`;
}

async function exportAuthUsers(client) {
  const { rows } = await client.query(`
    SELECT
      u.id::text AS id,
      u.email,
      u.encrypted_password AS password_hash,
      COALESCE(
        u.raw_user_meta_data->>'full_name',
        u.raw_user_meta_data->>'name'
      ) AS full_name,
      (
        SELECT COALESCE(i.provider_id, i.identity_data->>'sub')
        FROM auth.identities i
        WHERE i.user_id = u.id AND i.provider = 'google'
        LIMIT 1
      ) AS google_id,
      u.email_confirmed_at,
      u.created_at,
      u.updated_at
    FROM auth.users u
    WHERE u.deleted_at IS NULL
      AND COALESCE(u.is_anonymous, false) = false
      AND u.email IS NOT NULL
    ORDER BY u.created_at
  `);

  return rows.map((row) => ({
    ...row,
    // Empty string hashes (OAuth-only users) become NULL so password login
    // stays disabled for them until they set one.
    password_hash: row.password_hash && row.password_hash.length > 0 ? row.password_hash : null,
  }));
}

async function exportPublicTable(client, table) {
  const { rows } = await client.query(`SELECT * FROM public.${table}`);
  return rows;
}

async function downloadStorageObject(storagePath, destination) {
  const url = `${SUPABASE_URL}/storage/v1/object/documents/${storagePath
    .split("/")
    .map(encodeURIComponent)
    .join("/")}`;
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${SERVICE_KEY}` },
  });
  if (!response.ok || !response.body) {
    throw new Error(`HTTP ${response.status} for ${storagePath}`);
  }
  await mkdir(path.dirname(destination), { recursive: true });
  await pipeline(Readable.fromWeb(response.body), createWriteStream(destination));
  return response.headers.get("content-type") ?? "application/octet-stream";
}

function shellQuote(value) {
  return `'${value.replaceAll("'", `'\\''`)}'`;
}

async function main() {
  const client = new Client({
    connectionString: DB_URL,
    ssl: { rejectUnauthorized: false },
  });
  await client.connect();
  console.log("Connected to Supabase Postgres.");

  const statements = [
    "-- Generated by scripts/migrate-from-supabase.mjs",
    `-- Generated at ${new Date().toISOString()}`,
    "-- Import AFTER db/schema.sql:",
    "--   wrangler d1 execute health-tracker-db --remote --file db/migration-data.sql",
    "PRAGMA defer_foreign_keys = on;",
    "",
  ];

  const users = await exportAuthUsers(client);
  statements.push(`-- users (${users.length} rows, from auth.users)`);
  for (const row of users) {
    statements.push(insertStatement("users", row));
  }
  statements.push("");
  console.log(`Exported users: ${users.length} rows`);

  let documents = [];
  for (const table of PUBLIC_TABLES) {
    let rows;
    try {
      rows = await exportPublicTable(client, table);
    } catch (error) {
      if (error.code === "42P01") {
        console.warn(`Skipping ${table}: table does not exist in the source database.`);
        continue;
      }
      throw error;
    }
    if (table === "documents") documents = rows;
    statements.push(`-- ${table} (${rows.length} rows)`);
    for (const row of rows) {
      statements.push(insertStatement(table, row));
    }
    statements.push("");
    console.log(`Exported ${table}: ${rows.length} rows`);
  }

  await client.end();

  await mkdir(path.dirname(OUTPUT_SQL), { recursive: true });
  await writeFile(OUTPUT_SQL, statements.join("\n"));
  console.log(`\nWrote ${OUTPUT_SQL}`);

  if (SKIP_STORAGE) {
    console.log("SKIP_STORAGE=1 — storage export skipped.");
    return;
  }

  const storagePaths = documents
    .map((doc) => doc.storage_path)
    .filter((storagePath) => typeof storagePath === "string" && storagePath.length > 0);
  const uniquePaths = [...new Set(storagePaths)];

  console.log(`\nDownloading ${uniquePaths.length} storage objects...`);
  const uploadLines = [
    "#!/usr/bin/env bash",
    "# Generated by scripts/migrate-from-supabase.mjs",
    "# Uploads exported Supabase Storage objects into the R2 bucket.",
    "# Add --local to target a local dev bucket instead of production.",
    "set -euo pipefail",
    `cd "$(dirname "$0")"`,
    "",
  ];

  let failures = 0;
  for (const storagePath of uniquePaths) {
    const destination = path.join(FILES_DIR, storagePath);
    try {
      const contentType = await downloadStorageObject(storagePath, destination);
      uploadLines.push(
        `wrangler r2 object put ${shellQuote(`${R2_BUCKET}/${storagePath}`)} ` +
          `--file ${shellQuote(storagePath)} --content-type ${shellQuote(contentType)} --remote`
      );
      console.log(`  ok  ${storagePath}`);
    } catch (error) {
      failures += 1;
      console.warn(`  FAIL ${storagePath}: ${error.message}`);
    }
  }

  const uploadScript = path.join(FILES_DIR, "upload-to-r2.sh");
  await mkdir(FILES_DIR, { recursive: true });
  await writeFile(uploadScript, uploadLines.join("\n") + "\n");
  await chmod(uploadScript, 0o755);
  console.log(`\nWrote ${uploadScript}`);
  if (failures > 0) {
    console.warn(`${failures} object(s) failed to download — re-run or fetch manually.`);
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
