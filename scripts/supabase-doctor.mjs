#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";

function loadDotEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) {
    return { loaded: false, envPath };
  }

  const raw = fs.readFileSync(envPath, "utf8");
  for (const line of raw.split(/\r?\n/)) {
    if (!line || line.trim().startsWith("#")) continue;

    const index = line.indexOf("=");
    if (index <= 0) continue;

    const key = line.slice(0, index).trim();
    let value = line.slice(index + 1).trim();

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (!(key in process.env)) {
      process.env[key] = value;
    }
  }

  return { loaded: true, envPath };
}

async function checkEndpoint(url, headers) {
  try {
    const response = await fetch(url, { headers });
    const body = await response.text();
    return {
      ok: response.ok,
      status: response.status,
      body,
    };
  } catch (error) {
    return {
      ok: false,
      status: 0,
      body: error instanceof Error ? error.message : "Unknown network error",
    };
  }
}

function logResult(label, ok, detail) {
  const marker = ok ? "[PASS]" : "[FAIL]";
  console.log(`${marker} ${label}${detail ? ` - ${detail}` : ""}`);
}

function logWarn(label, detail) {
  console.log(`[WARN] ${label}${detail ? ` - ${detail}` : ""}`);
}

async function main() {
  const envInfo = loadDotEnvLocal();
  if (!envInfo.loaded) {
    logWarn("No .env.local found", `expected at ${envInfo.envPath}`);
  }

  const supabaseUrlRaw = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const usingLegacyPublishableFallback =
    !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY &&
    Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  const secretKey =
    process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  const usingLegacySecretFallback =
    !process.env.SUPABASE_SECRET_KEY && Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);

  let failed = 0;

  if (!supabaseUrlRaw) {
    logResult("NEXT_PUBLIC_SUPABASE_URL is configured", false, "missing");
    failed++;
  } else {
    logResult("NEXT_PUBLIC_SUPABASE_URL is configured", true);
  }

  if (!publishableKey) {
    logResult(
      "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY is configured",
      false,
      "missing (fallback: NEXT_PUBLIC_SUPABASE_ANON_KEY)"
    );
    failed++;
  } else {
    logResult("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY is configured", true);
    if (usingLegacyPublishableFallback) {
      logWarn(
        "Using legacy fallback key",
        "set NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY to fully migrate"
      );
    }
  }

  if (failed > 0) {
    process.exit(1);
  }

  const supabaseUrl = supabaseUrlRaw.replace(/\/$/, "");

  const authCheck = await checkEndpoint(`${supabaseUrl}/auth/v1/settings`, {
    apikey: publishableKey,
  });

  logResult(
    "Auth endpoint reachable with publishable key",
    authCheck.ok,
    `HTTP ${authCheck.status}`
  );

  if (!authCheck.ok) {
    failed++;
  }

  if (!secretKey) {
    logWarn(
      "SUPABASE_SECRET_KEY is not set",
      "table/storage setup checks were skipped"
    );
  } else {
    if (usingLegacySecretFallback) {
      logWarn(
        "Using legacy fallback secret",
        "set SUPABASE_SECRET_KEY to fully migrate"
      );
    }

    const adminHeaders = {
      apikey: secretKey,
      Authorization: `Bearer ${secretKey}`,
    };

    const requiredTables = [
      "profiles",
      "households",
      "household_members",
      "biomarker_types",
      "documents",
      "document_extractions",
      "ingestion_jobs",
      "source_connections",
      "retest_rules",
      "retest_recommendations",
    ];

    for (const table of requiredTables) {
      const result = await checkEndpoint(
        `${supabaseUrl}/rest/v1/${table}?select=*&limit=1`,
        adminHeaders
      );

      const ok = result.status === 200;
      logResult(`Table exists and is queryable: ${table}`, ok, `HTTP ${result.status}`);
      if (!ok) failed++;
    }

    const bucketCheck = await checkEndpoint(
      `${supabaseUrl}/storage/v1/bucket/documents`,
      adminHeaders
    );

    const bucketOk = bucketCheck.status === 200;
    logResult("Storage bucket exists: documents", bucketOk, `HTTP ${bucketCheck.status}`);
    if (!bucketOk) failed++;
  }

  if (failed > 0) {
    console.log(`\nSupabase doctor found ${failed} blocking issue(s).`);
    process.exit(1);
  }

  console.log("\nSupabase doctor checks passed.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
