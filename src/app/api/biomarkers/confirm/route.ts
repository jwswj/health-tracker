import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { canManageMember } from "@/lib/member-access";

type ConfirmPayload = {
  extractionId: string;
  biomarkers: {
    slug: string;
    value: number;
    unit: string;
    recorded_at: string;
  }[];
};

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

  // Get extraction record
  const { data: extraction, error: extError } = await supabase
    .from("document_extractions")
    .select("*, documents(id)")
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
  const slugs = biomarkers.map((b) => b.slug);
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

  const slugToId = new Map(types?.map((t) => [t.slug, t.id]) ?? []);

  // Build reading inserts
  const readings = biomarkers
    .filter((b) => slugToId.has(b.slug))
    .map((b) => ({
      user_id: extraction.user_id,
      biomarker_type_id: slugToId.get(b.slug)!,
      value: b.value,
      unit: b.unit,
      recorded_at: b.recorded_at,
      source: "pdf_extraction" as const,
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
    skipped: biomarkers.length - readings.length,
  });
}
