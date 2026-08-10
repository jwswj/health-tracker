import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getDb, newId, nowIso } from "@/lib/db";
import { getDocumentById } from "@/lib/queries";
import { downloadDocumentFile } from "@/lib/storage";
import { extractBiomarkersFromPdf, extractBiomarkersFromText } from "@/lib/openai-extractor";
import { mapBiomarkerName } from "@/lib/biomarker-mapper";
import { canManageMember } from "@/lib/member-access";

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { documentId } = await request.json();

  if (!documentId) {
    return NextResponse.json(
      { error: "documentId is required" },
      { status: 400 }
    );
  }

  const db = await getDb();

  // Get document
  const document = await getDocumentById(db, documentId);

  if (!document) {
    return NextResponse.json(
      { error: "Document not found" },
      { status: 404 }
    );
  }

  const canManage = await canManageMember(db, user.id, document.user_id);
  if (!canManage) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // Update status to processing
  await db
    .prepare("UPDATE documents SET processing_status = 'processing' WHERE id = ?1")
    .bind(documentId)
    .run();

  try {
    let extraction;

    if (document.content) {
      // Text-based document: extract directly from content
      extraction = await extractBiomarkersFromText(document.content);
    } else if (document.storage_path) {
      // File-based document: download from R2 and extract from PDF
      const file = await downloadDocumentFile(document.storage_path);

      if (!file) {
        throw new Error("Download failed: file not found in storage");
      }

      const base64 = Buffer.from(file.data).toString("base64");
      extraction = await extractBiomarkersFromPdf(base64);
    } else {
      throw new Error("Document has neither content nor storage_path");
    }

    // Map extracted names to slugs
    const mappedResults = extraction.results.map((r) => ({
      ...r,
      matched_slug: mapBiomarkerName(r.name),
    }));

    // Save extraction record
    const extractionId = newId();
    const now = nowIso();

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
        document.user_id,
        JSON.stringify(extraction.rawEvidence),
        JSON.stringify(mappedResults),
        process.env.OPENAI_EXTRACTION_MODEL ?? "gpt-4.1-mini",
        extraction.confidence,
        extraction.requiresReview ? "partial" : "pending",
        now
      )
      .run();

    // Update document status + record the completed ingestion job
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
          document.user_id,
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
      extraction: extractionRecord
        ? {
            ...extractionRecord,
            raw_response: extraction.rawEvidence,
            extracted_biomarkers: mappedResults,
          }
        : null,
      results: mappedResults,
      requiresReview: extraction.requiresReview,
      confidence: extraction.confidence,
    });
  } catch (error) {
    // Update document status to failed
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
