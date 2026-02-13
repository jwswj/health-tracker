import { NextRequest, NextResponse } from "next/server";
import { createClient as createSupabaseAdminClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { canManageMember } from "@/lib/member-access";
import { mapBiomarkerName } from "@/lib/biomarker-mapper";
import { getSupabaseSecretKey, getSupabaseUrl } from "@/lib/supabase/env";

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

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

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

  // Get extraction record with linked document file_type
  const { data: extraction, error: extError } = await supabase
    .from("document_extractions")
    .select("*, documents(id, file_type)")
    .eq("id", extractionId)
    .single();

  if (extError || !extraction) {
    return NextResponse.json(
      { error: "Extraction not found" },
      { status: 404 }
    );
  }

  const canManage = await canManageMember(supabase, user.id, extraction.user_id);
  if (!canManage) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // Look up biomarker type IDs by slug
  const slugs = Array.from(new Set(normalizedBiomarkers.map((b) => b.slug)));
  const { data: types, error: typesError } = await supabase
    .from("biomarker_types")
    .select("id, slug")
    .in("slug", slugs);

  if (typesError) {
    return NextResponse.json(
      { error: `Failed to look up biomarker types: ${typesError.message}` },
      { status: 500 }
    );
  }

  let slugToId = new Map(types?.map((t) => [t.slug, t.id]) ?? []);
  const missingSlugs = slugs.filter((slug) => !slugToId.has(slug));

  if (missingSlugs.length > 0) {
    const supabaseUrl = getSupabaseUrl();
    const supabaseSecretKey = getSupabaseSecretKey();

    if (!supabaseUrl || !supabaseSecretKey) {
      return NextResponse.json(
        { error: "Server auth is not configured for creating new biomarker types." },
        { status: 500 }
      );
    }

    const adminClient = createSupabaseAdminClient(supabaseUrl, supabaseSecretKey, {
      auth: { persistSession: false },
    });

    const rows = missingSlugs.map((slug) => {
      const sample = normalizedBiomarkers.find((biomarker) => biomarker.slug === slug);
      const fallbackName = titleFromSlug(slug);
      const name = sample?.test_name?.trim() || fallbackName;
      const unit = sample?.unit?.trim() || "";

      return {
        name,
        slug,
        category: "custom",
        default_unit: unit,
        description: "User-added biomarker type from report review",
        retest_interval_days: 180,
      };
    });

    const { error: createTypesError } = await adminClient
      .from("biomarker_types")
      .upsert(rows, { onConflict: "slug" });

    if (createTypesError) {
      return NextResponse.json(
        { error: `Failed to create biomarker types: ${createTypesError.message}` },
        { status: 500 }
      );
    }

    const { data: refreshedTypes, error: refreshTypesError } = await supabase
      .from("biomarker_types")
      .select("id, slug")
      .in("slug", slugs);

    if (refreshTypesError) {
      return NextResponse.json(
        { error: `Failed to refresh biomarker types: ${refreshTypesError.message}` },
        { status: 500 }
      );
    }

    slugToId = new Map(refreshedTypes?.map((t) => [t.slug, t.id]) ?? []);
  }

  // Determine source based on document file_type
  const docFileType = (extraction.documents as { file_type?: string } | null)?.file_type;
  const readingSource = docFileType === "text" ? "text_extraction" as const : "pdf_extraction" as const;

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

  // Insert readings
  const { error: insertError } = await supabase
    .from("biomarker_readings")
    .insert(readings);

  if (insertError) {
    return NextResponse.json(
      { error: `Failed to save readings: ${insertError.message}` },
      { status: 500 }
    );
  }

  // Mark extraction as confirmed
  await supabase
    .from("document_extractions")
    .update({ status: "confirmed" })
    .eq("id", extractionId);

  return NextResponse.json({
    saved: readings.length,
    skipped: normalizedBiomarkers.length - readings.length,
    createdTypes: missingSlugs.length,
  });
}
