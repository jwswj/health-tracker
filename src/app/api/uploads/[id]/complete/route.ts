import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { canManageMember } from "@/lib/member-access";

function getJobType(fileType: string) {
  if (fileType === "dicom") return "dicom_metadata";
  if (fileType === "pdf") return "document_extract";
  return "document_normalize";
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: document, error: docError } = await supabase
    .from("documents")
    .select("id, user_id, file_type, processing_status")
    .eq("id", id)
    .single();

  if (docError || !document) {
    return NextResponse.json({ error: "Document not found" }, { status: 404 });
  }

  const canManage = await canManageMember(supabase, user.id, document.user_id);
  if (!canManage) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const jobType = getJobType(document.file_type);

  await supabase
    .from("documents")
    .update({ processing_status: "processing" })
    .eq("id", document.id);

  const { data: job, error: jobError } = await supabase
    .from("ingestion_jobs")
    .insert({
      user_id: document.user_id,
      document_id: document.id,
      job_type: jobType,
      status: "queued",
      payload: {
        documentId: document.id,
        completedBy: user.id,
      },
    })
    .select()
    .single();

  if (jobError) {
    return NextResponse.json({ error: `Failed to queue job: ${jobError.message}` }, { status: 500 });
  }

  return NextResponse.json({
    status: "queued",
    job,
  });
}
