import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { extractBiomarkersFromPdf, extractBiomarkersFromText } from "@/lib/openai-extractor";
import { mapBiomarkerName } from "@/lib/biomarker-mapper";
import { canManageMember } from "@/lib/member-access";

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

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

  // Get document
  const { data: document, error: docError } = await supabase
    .from("documents")
    .select("*")
    .eq("id", documentId)
    .single();

  if (docError || !document) {
    return NextResponse.json(
      { error: "Document not found" },
      { status: 404 }
    );
  }

  const canManage = await canManageMember(supabase, user.id, document.user_id);
  if (!canManage) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // Update status to processing
  await supabase
    .from("documents")
    .update({ processing_status: "processing" })
    .eq("id", documentId);

  try {
    let extraction;

    if (document.content) {
      // Text-based document: extract directly from content
      extraction = await extractBiomarkersFromText(document.content);
    } else if (document.storage_path) {
      // File-based document: download and extract from PDF
      const { data: fileData, error: downloadError } = await supabase.storage
        .from("documents")
        .download(document.storage_path);

      if (downloadError || !fileData) {
        throw new Error(`Download failed: ${downloadError?.message}`);
      }

      const buffer = Buffer.from(await fileData.arrayBuffer());
      const base64 = buffer.toString("base64");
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
    const { data: extractionRecord, error: extractionError } = await supabase
      .from("document_extractions")
      .insert({
        document_id: documentId,
        user_id: document.user_id,
        raw_response: extraction.rawEvidence,
        extracted_biomarkers: mappedResults,
        model_used: process.env.OPENAI_EXTRACTION_MODEL ?? "gpt-4.1-mini",
        confidence_score: extraction.confidence,
        status: extraction.requiresReview ? "partial" : "pending",
      })
      .select()
      .single();

    if (extractionError) {
      throw new Error(`Save extraction failed: ${extractionError.message}`);
    }

    // Update document status
    await supabase
      .from("documents")
      .update({ processing_status: "completed" })
      .eq("id", documentId);

    await supabase.from("ingestion_jobs").insert({
      user_id: document.user_id,
      document_id: documentId,
      job_type: "document_extract",
      status: "completed",
      payload: { documentId },
      result: {
        extractionId: extractionRecord.id,
        requiresReview: extraction.requiresReview,
        confidence: extraction.confidence,
      },
      completed_at: new Date().toISOString(),
    });

    return NextResponse.json({
      extraction: extractionRecord,
      results: mappedResults,
      requiresReview: extraction.requiresReview,
      confidence: extraction.confidence,
    });
  } catch (error) {
    // Update document status to failed
    await supabase
      .from("documents")
      .update({
        processing_status: "failed",
        processing_error: error instanceof Error ? error.message : "Unknown error",
      })
      .eq("id", documentId);

    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Extraction failed" },
      { status: 500 }
    );
  }
}
