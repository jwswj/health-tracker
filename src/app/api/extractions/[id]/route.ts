import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getDb, parseJsonColumn } from "@/lib/db";

type ExtractionRow = {
  id: string;
  document_id: string;
  user_id: string;
  raw_response: string;
  extracted_biomarkers: string;
  model_used: string | null;
  confidence_score: number | null;
  status: string;
  created_at: string;
};

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = await getDb();
  const row = await db
    .prepare("SELECT * FROM document_extractions WHERE id = ?1 AND user_id = ?2")
    .bind(id, user.id)
    .first<ExtractionRow>();

  if (!row) {
    return NextResponse.json({ error: "Extraction not found" }, { status: 404 });
  }

  const { results: biomarkerTypes } = await db
    .prepare("SELECT slug, name FROM biomarker_types ORDER BY slug ASC")
    .all<{ slug: string; name: string }>();

  return NextResponse.json({
    extraction: {
      ...row,
      raw_response: parseJsonColumn<Record<string, unknown>>(row.raw_response, {}),
      extracted_biomarkers: parseJsonColumn<unknown[]>(row.extracted_biomarkers, []),
    },
    biomarkerTypes: biomarkerTypes ?? [],
  });
}
