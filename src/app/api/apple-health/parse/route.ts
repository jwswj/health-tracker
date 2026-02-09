import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { parseAppleHealthExport, type ParsedRecord } from "@/lib/apple-health/parser";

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

  // Update status
  await supabase
    .from("documents")
    .update({ processing_status: "processing" })
    .eq("id", documentId);

  try {
    // Download file
    const { data: fileData, error: downloadError } = await supabase.storage
      .from("documents")
      .download(document.storage_path);

    if (downloadError || !fileData) {
      throw new Error(`Download failed: ${downloadError?.message}`);
    }

    const buffer = Buffer.from(await fileData.arrayBuffer());

    // Create import record
    const { data: importRecord, error: importError } = await supabase
      .from("apple_health_imports")
      .insert({
        user_id: user.id,
        document_id: documentId,
        import_status: "processing",
      })
      .select()
      .single();

    if (importError || !importRecord) {
      throw new Error(`Failed to create import record: ${importError?.message}`);
    }

    let totalInserted = 0;
    let earliestDate: string | null = null;
    let latestDate: string | null = null;

    // Parse and batch insert
    const progress = await parseAppleHealthExport(
      buffer,
      document.file_name,
      async (records: ParsedRecord[]) => {
        const rows = records.map((r) => ({
          user_id: user.id,
          import_id: importRecord.id,
          metric_type: r.metricType,
          value: r.value,
          unit: r.unit,
          source_name: r.sourceName,
          recorded_at: r.recordedAt,
        }));

        const { error: insertError } = await supabase
          .from("apple_health_metrics")
          .insert(rows);

        if (!insertError) {
          totalInserted += rows.length;

          // Track date range
          for (const r of records) {
            if (!earliestDate || r.recordedAt < earliestDate) {
              earliestDate = r.recordedAt;
            }
            if (!latestDate || r.recordedAt > latestDate) {
              latestDate = r.recordedAt;
            }
          }
        }
      }
    );

    // Update import record
    await supabase
      .from("apple_health_imports")
      .update({
        import_status: "completed",
        records_imported: totalInserted,
        date_range_start: earliestDate,
        date_range_end: latestDate,
      })
      .eq("id", importRecord.id);

    // Update document status
    await supabase
      .from("documents")
      .update({ processing_status: "completed" })
      .eq("id", documentId);

    return NextResponse.json({
      importId: importRecord.id,
      recordsParsed: progress.recordsParsed,
      recordsImported: totalInserted,
      dateRange: { start: earliestDate, end: latestDate },
    });
  } catch (error) {
    await supabase
      .from("documents")
      .update({
        processing_status: "failed",
        processing_error:
          error instanceof Error ? error.message : "Unknown error",
      })
      .eq("id", documentId);

    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Import failed" },
      { status: 500 }
    );
  }
}
