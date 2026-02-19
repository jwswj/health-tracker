import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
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
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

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

  const targetUserId = memberId ?? user.id;
  const canManage = await canManageMember(supabase, user.id, targetUserId);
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
  const { data: document, error: dbError } = await supabase
    .from("documents")
    .insert({
      user_id: targetUserId,
      file_name: aiTitle,
      file_type: "text",
      storage_path: null,
      content: normalizedContent,
      document_category: category,
      file_size_bytes: new TextEncoder().encode(content).length,
      processing_status: isLabReport ? "pending" : "completed",
      metadata: {
        uploaded_by: user.id,
        ai_summary: aiSummary,
        summary_source: summarySource,
      },
    })
    .select()
    .single();

  if (dbError) {
    return NextResponse.json(
      { error: `Database error: ${dbError.message}` },
      { status: 500 }
    );
  }

  // Medical reports don't need extraction — just store them
  if (!isLabReport) {
    return NextResponse.json({ document });
  }

  // Lab reports: run biomarker extraction
  try {
    await supabase
      .from("documents")
      .update({ processing_status: "processing" })
      .eq("id", document.id);

    const extraction = await extractBiomarkersFromText(normalizedContent);

    const mappedResults = extraction.results.map((r) => ({
      ...r,
      matched_slug: mapBiomarkerName(r.name),
    }));

    const { data: extractionRecord, error: extractionError } = await supabase
      .from("document_extractions")
      .insert({
        document_id: document.id,
        user_id: targetUserId,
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

    await supabase
      .from("documents")
      .update({ processing_status: "completed" })
      .eq("id", document.id);

    await supabase.from("ingestion_jobs").insert({
      user_id: targetUserId,
      document_id: document.id,
      job_type: "document_extract",
      status: "completed",
      payload: { documentId: document.id },
      result: {
        extractionId: extractionRecord.id,
        requiresReview: extraction.requiresReview,
        confidence: extraction.confidence,
      },
      completed_at: new Date().toISOString(),
    });

    return NextResponse.json({
      document,
      extraction: extractionRecord,
    });
  } catch (error) {
    await supabase
      .from("documents")
      .update({
        processing_status: "failed",
        processing_error:
          error instanceof Error ? error.message : "Unknown error",
      })
      .eq("id", document.id);

    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Extraction failed" },
      { status: 500 }
    );
  }
}
