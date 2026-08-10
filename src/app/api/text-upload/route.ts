import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getDb, newId, nowIso } from "@/lib/db";
import { getDocumentById } from "@/lib/queries";
import { extractBiomarkersFromText } from "@/lib/openai-extractor";
import { mapBiomarkerName } from "@/lib/biomarker-mapper";
import { canManageMember } from "@/lib/member-access";
import { generateDocumentSummary } from "@/lib/openai-document-summary";

type TextUploadPayload = {
  content: string;
  category: "lab_report" | "medical_report";
  memberId?: string;
};

function summarizeFallback(
  content: string,
  category: "lab_report" | "medical_report"
) {
  const normalized = content.replace(/\s+/g, " ").trim();
  const short = normalized.slice(0, 200);
  const titlePrefix = category === "lab_report" ? "Lab report" : "Medical report";
  const title = `${titlePrefix} ${new Date().toISOString().slice(0, 10)}`;
  const summary = short.length === 200 ? `${short}...` : short;
  return { title, summary };
}

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json()) as TextUploadPayload;
  const { content, category, memberId } = body;

  if (!content?.trim()) {
    return NextResponse.json(
      { error: "Content is required" },
      { status: 400 }
    );
  }

  if (category !== "lab_report" && category !== "medical_report") {
    return NextResponse.json(
      { error: "Category must be 'lab_report' or 'medical_report'" },
      { status: 400 }
    );
  }

  const db = await getDb();

  const targetUserId = memberId ?? user.id;
  const canManage = await canManageMember(db, user.id, targetUserId);
  if (!canManage) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const isLabReport = category === "lab_report";
  const normalizedContent = content.trim();

  let aiTitle: string;
  let aiSummary: string;
  let summarySource: "ai" | "fallback" = "ai";

  try {
    const generated = await generateDocumentSummary(normalizedContent, category);
    aiTitle = generated.title || summarizeFallback(normalizedContent, category).title;
    aiSummary = generated.summary || summarizeFallback(normalizedContent, category).summary;
  } catch {
    const fallback = summarizeFallback(normalizedContent, category);
    aiTitle = fallback.title;
    aiSummary = fallback.summary;
    summarySource = "fallback";
  }

  // Insert document
  const documentId = newId();

  try {
    await db
      .prepare(
        `INSERT INTO documents (
           id, user_id, file_name, file_type, storage_path, content,
           document_category, file_size_bytes, processing_status, metadata,
           created_at, updated_at
         ) VALUES (?1, ?2, ?3, 'text', NULL, ?4, ?5, ?6, ?7, ?8, ?9, ?9)`
      )
      .bind(
        documentId,
        targetUserId,
        aiTitle,
        normalizedContent,
        category,
        new TextEncoder().encode(content).length,
        isLabReport ? "pending" : "completed",
        JSON.stringify({
          uploaded_by: user.id,
          ai_summary: aiSummary,
          summary_source: summarySource,
        }),
        nowIso()
      )
      .run();
  } catch (error) {
    return NextResponse.json(
      { error: `Database error: ${error instanceof Error ? error.message : "unknown error"}` },
      { status: 500 }
    );
  }

  const document = await getDocumentById(db, documentId);

  // Medical reports don't need extraction — just store them
  if (!isLabReport) {
    return NextResponse.json({ document });
  }

  // Lab reports: run biomarker extraction
  try {
    await db
      .prepare("UPDATE documents SET processing_status = 'processing' WHERE id = ?1")
      .bind(documentId)
      .run();

    const extraction = await extractBiomarkersFromText(normalizedContent);

    const mappedResults = extraction.results.map((r) => ({
      ...r,
      matched_slug: mapBiomarkerName(r.name),
    }));

    const extractionId = newId();

    await db
      .prepare(
        `INSERT INTO document_extractions (
           id, document_id, user_id, raw_response, extracted_biomarkers,
           model_used, confidence_score, status, created_at
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)`
      )
      .bind(
        extractionId,
        documentId,
        targetUserId,
        JSON.stringify(extraction.rawEvidence),
        JSON.stringify(mappedResults),
        process.env.OPENAI_EXTRACTION_MODEL ?? "gpt-4.1-mini",
        extraction.confidence,
        extraction.requiresReview ? "partial" : "pending",
        nowIso()
      )
      .run();

    await db.batch([
      db
        .prepare("UPDATE documents SET processing_status = 'completed' WHERE id = ?1")
        .bind(documentId),
      db
        .prepare(
          `INSERT INTO ingestion_jobs (id, user_id, document_id, job_type, status, payload, result, completed_at, created_at, available_at)
           VALUES (?1, ?2, ?3, 'document_extract', 'completed', ?4, ?5, ?6, ?6, ?6)`
        )
        .bind(
          newId(),
          targetUserId,
          documentId,
          JSON.stringify({ documentId }),
          JSON.stringify({
            extractionId,
            requiresReview: extraction.requiresReview,
            confidence: extraction.confidence,
          }),
          nowIso()
        ),
    ]);

    const extractionRecord = await db
      .prepare("SELECT * FROM document_extractions WHERE id = ?1")
      .bind(extractionId)
      .first<Record<string, unknown>>();

    return NextResponse.json({
      document,
      extraction: extractionRecord
        ? {
            ...extractionRecord,
            raw_response: extraction.rawEvidence,
            extracted_biomarkers: mappedResults,
          }
        : null,
    });
  } catch (error) {
    await db
      .prepare(
        "UPDATE documents SET processing_status = 'failed', processing_error = ?1 WHERE id = ?2"
      )
      .bind(error instanceof Error ? error.message : "Unknown error", documentId)
      .run();

    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Extraction failed" },
      { status: 500 }
    );
  }
}
