import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { R2Bucket } from "@cloudflare/workers-types";

/** Returns the R2 bucket that stores uploaded medical documents. */
export async function getDocumentsBucket(): Promise<R2Bucket> {
  const { env } = await getCloudflareContext({ async: true });

  if (!env.DOCUMENTS) {
    throw new Error(
      "R2 binding `DOCUMENTS` is not configured. Check the r2_buckets section of wrangler.jsonc."
    );
  }

  return env.DOCUMENTS;
}

export async function uploadDocumentFile(
  storagePath: string,
  data: ArrayBuffer,
  contentType: string | undefined
): Promise<void> {
  const bucket = await getDocumentsBucket();
  await bucket.put(storagePath, data, {
    httpMetadata: contentType ? { contentType } : undefined,
  });
}

export async function downloadDocumentFile(
  storagePath: string
): Promise<{ data: ArrayBuffer; contentType: string | null } | null> {
  const bucket = await getDocumentsBucket();
  const object = await bucket.get(storagePath);
  if (!object) return null;

  return {
    data: await object.arrayBuffer(),
    contentType: object.httpMetadata?.contentType ?? null,
  };
}

export async function deleteDocumentFile(storagePath: string): Promise<void> {
  const bucket = await getDocumentsBucket();
  await bucket.delete(storagePath);
}
