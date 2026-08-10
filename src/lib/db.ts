import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { D1Database } from "@cloudflare/workers-types";

/**
 * Returns the Cloudflare D1 database binding.
 *
 * Works in production (Workers runtime) and in `next dev`, where
 * initOpenNextCloudflareForDev() in next.config.ts provides bindings
 * backed by a local miniflare instance (see `pnpm db:migrate:local`).
 */
export async function getDb(): Promise<D1Database> {
  const { env } = await getCloudflareContext({ async: true });

  if (!env.DB) {
    throw new Error(
      "D1 binding `DB` is not configured. Check the d1_databases section of wrangler.jsonc."
    );
  }

  return env.DB;
}

/** Parses a JSON TEXT column (former Postgres jsonb), tolerating nulls. */
export function parseJsonColumn<T>(value: unknown, fallback: T): T {
  if (value == null) return fallback;
  if (typeof value !== "string") return value as T;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

/** Converts a SQLite 0/1 integer column to a boolean. */
export function toBool(value: unknown): boolean {
  return value === 1 || value === true || value === "1";
}

export function newId(): string {
  return crypto.randomUUID();
}

export function nowIso(): string {
  return new Date().toISOString();
}
