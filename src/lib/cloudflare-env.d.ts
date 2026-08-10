import type { D1Database, R2Bucket } from "@cloudflare/workers-types";

declare global {
  // Augments the CloudflareEnv interface declared by @opennextjs/cloudflare
  // with the bindings defined in wrangler.jsonc.
  interface CloudflareEnv {
    DB: D1Database;
    DOCUMENTS: R2Bucket;
  }
}

export {};
