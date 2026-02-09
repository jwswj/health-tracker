import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { extractBiomarkersFromPdf } from "@/lib/claude-extractor";
import { mapBiomarkerName } from "@/lib/biomarker-mapper";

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
    .eq("user_id", user.id)
    .single();

  if (docError || !document) {
    return NextResponse.json(
      { error: "Document not found" },
      { status: 404 }
    );
  }

  // Update status to processing
  await supabase
    .from("documents")
    .update({ processing_status: "processing" })
    .eq("id", documentId);

  try {
    // Download file from storage
    const { data: fileData, error: downloadError } = await supabase.storage
      .from("documents")
      .download(document.storage_path);

    if (downloadError || !fileData) {
      throw new Error(`Download failed: ${downloadError?.message}`);
    }

    // Convert to base64
    const buffer = Buffer.from(await fileData.arrayBuffer());
    const base64 = buffer.toString("base64");

    // Extract biomarkers using Claude
    const extraction = await extractBiomarkersFromPdf(base64);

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
        user_id: user.id,
        raw_response: extraction as unknown as Record<string, unknown>,
        extracted_biomarkers: mappedResults,
        model_used: "claude-sonnet-4-5-20250929",
        status: "pending",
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

    return NextResponse.json({
      extraction: extractionRecord,
      results: mappedResults,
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
