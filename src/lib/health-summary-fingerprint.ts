import type { LatestReading } from "./types";

/**
 * Compute a deterministic fingerprint of the current health data.
 * Used to check whether a cached health summary is still valid.
 */
export function computeHealthSummaryFingerprint(
  readings: LatestReading[],
  profileUpdatedAt: string | null
): string {
  const sorted = [...readings].sort((a, b) =>
    a.biomarker_type_id.localeCompare(b.biomarker_type_id)
  );

  const parts = sorted.map(
    (r) => `${r.biomarker_type_id}:${r.value}:${r.recorded_at}`
  );
  parts.push(`profile:${profileUpdatedAt ?? "null"}`);

  const input = parts.join("|");
  return djb2Hex(input);
}

/** djb2 hash → 8-char hex string */
function djb2Hex(str: string): string {
  let hash = 5381;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) + hash + str.charCodeAt(i)) | 0;
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}
