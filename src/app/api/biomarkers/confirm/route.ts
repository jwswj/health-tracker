import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getDb, newId, nowIso } from "@/lib/db";
import { canManageMember } from "@/lib/member-access";
import { mapBiomarkerName } from "@/lib/biomarker-mapper";

type ConfirmPayload = {
  extractionId: string;
  biomarkers: {
    slug: string;
    test_name?: string;
    value: number;
    unit: string;
    recorded_at: string;
  }[];
};

function normalizeSlug(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-");
}

function titleFromSlug(slug: string) {
  return slug
    .split("-")
    .filter(Boolean)
    .map((segment) => segment.charAt(0).toUpperCase() + segment.slice(1))
    .join(" ");
}

async function lookupTypeIds(
  db: Awaited<ReturnType<typeof getDb>>,
  slugs: string[]
): Promise<Map<string, string>> {
  if (slugs.length === 0) return new Map();
  const placeholders = slugs.map((_, i) => `?${i + 1}`).join(", ");
  const { results } = await db
    .prepare(`SELECT id, slug FROM biomarker_types WHERE slug IN (${placeholders})`)
    .bind(...slugs)
    .all<{ id: string; slug: string }>();
  return new Map((results ?? []).map((t) => [t.slug, t.id]));
}

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { extractionId, biomarkers } =
    (await request.json()) as ConfirmPayload;

  if (!extractionId || !biomarkers?.length) {
    return NextResponse.json(
      { error: "extractionId and biomarkers are required" },
      { status: 400 }
    );
  }

  const normalizedBiomarkers = biomarkers
    .map((biomarker) => {
      const mappedFromSlug = mapBiomarkerName(biomarker.slug);
      const mappedFromName = biomarker.test_name
        ? mapBiomarkerName(biomarker.test_name)
        : null;
      const resolvedSlug = mappedFromSlug ?? mappedFromName ?? biomarker.slug;

      return {
        ...biomarker,
        slug: normalizeSlug(resolvedSlug),
      };
    })
    .filter((biomarker) => biomarker.slug.length > 0);

  if (normalizedBiomarkers.length === 0) {
    return NextResponse.json(
      { error: "No valid biomarkers to save" },
      { status: 400 }
    );
  }

  const db = await getDb();

  // Get extraction record with linked document file_type
  const extraction = await db
    .prepare(
      `SELECT de.*, d.file_type AS document_file_type
       FROM document_extractions de
       LEFT JOIN documents d ON d.id = de.document_id
       WHERE de.id = ?1`
    )
    .bind(extractionId)
    .first<{
      id: string;
      user_id: string;
      document_id: string;
      document_file_type: string | null;
    }>();

  if (!extraction) {
    return NextResponse.json(
      { error: "Extraction not found" },
      { status: 404 }
    );
  }

  const canManage = await canManageMember(db, user.id, extraction.user_id);
  if (!canManage) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // Look up biomarker type IDs by slug
  const slugs = Array.from(new Set(normalizedBiomarkers.map((b) => b.slug)));
  let slugToId = await lookupTypeIds(db, slugs);
  const missingSlugs = slugs.filter((slug) => !slugToId.has(slug));

  if (missingSlugs.length > 0) {
    const now = nowIso();

    try {
      await db.batch(
        missingSlugs.map((slug) => {
          const sample = normalizedBiomarkers.find((biomarker) => biomarker.slug === slug);
          const fallbackName = titleFromSlug(slug);
          const name = sample?.test_name?.trim() || fallbackName;
          const unit = sample?.unit?.trim() || "";

          return db
            .prepare(
              `INSERT INTO biomarker_types (id, name, slug, category, default_unit, description, retest_interval_days, created_at)
               VALUES (?1, ?2, ?3, 'custom', ?4, 'User-added biomarker type from report review', 180, ?5)
               ON CONFLICT (slug) DO UPDATE SET
                 name = excluded.name,
                 default_unit = excluded.default_unit`
            )
            .bind(newId(), name, slug, unit, now);
        })
      );
    } catch (error) {
      return NextResponse.json(
        { error: `Failed to create biomarker types: ${error instanceof Error ? error.message : "unknown error"}` },
        { status: 500 }
      );
    }

    slugToId = await lookupTypeIds(db, slugs);
  }

  // Determine source based on document file_type
  const readingSource =
    extraction.document_file_type === "text" ? "text_extraction" : "pdf_extraction";

  // Build reading inserts
  const readings = normalizedBiomarkers
    .filter((b) => slugToId.has(b.slug))
    .map((b) => ({
      user_id: extraction.user_id,
      biomarker_type_id: slugToId.get(b.slug)!,
      value: b.value,
      unit: b.unit,
      recorded_at: b.recorded_at,
      source: readingSource,
      document_id: extraction.document_id,
    }));

  if (readings.length === 0) {
    return NextResponse.json(
      { error: "No valid biomarkers to save" },
      { status: 400 }
    );
  }

  // Insert readings + mark extraction as confirmed
  try {
    const now = nowIso();
    await db.batch([
      ...readings.map((reading) =>
        db
          .prepare(
            `INSERT INTO biomarker_readings (id, user_id, biomarker_type_id, value, unit, recorded_at, source, document_id, created_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)`
          )
          .bind(
            newId(),
            reading.user_id,
            reading.biomarker_type_id,
            reading.value,
            reading.unit,
            reading.recorded_at,
            reading.source,
            reading.document_id,
            now
          )
      ),
      db
        .prepare("UPDATE document_extractions SET status = 'confirmed' WHERE id = ?1")
        .bind(extractionId),
    ]);
  } catch (error) {
    return NextResponse.json(
      { error: `Failed to save readings: ${error instanceof Error ? error.message : "unknown error"}` },
      { status: 500 }
    );
  }

  return NextResponse.json({
    saved: readings.length,
    skipped: normalizedBiomarkers.length - readings.length,
    createdTypes: missingSlugs.length,
  });
}
