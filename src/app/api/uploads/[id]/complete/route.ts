import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getDb, newId, nowIso, parseJsonColumn } from "@/lib/db";
import { canManageMember } from "@/lib/member-access";

function getJobType(fileType: string) {
  if (fileType === "dicom") return "dicom_metadata";
  if (fileType === "pdf") return "document_extract";
  return "document_normalize";
}

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  const user = await getCurrentUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = await getDb();

  const document = await db
    .prepare(
      "SELECT id, user_id, file_type, processing_status FROM documents WHERE id = ?1"
    )
    .bind(id)
    .first<{ id: string; user_id: string; file_type: string; processing_status: string }>();

  if (!document) {
    return NextResponse.json({ error: "Document not found" }, { status: 404 });
  }

  const canManage = await canManageMember(db, user.id, document.user_id);
  if (!canManage) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const jobType = getJobType(document.file_type);

  await db
    .prepare("UPDATE documents SET processing_status = 'processing' WHERE id = ?1")
    .bind(document.id)
    .run();

  const jobId = newId();

  try {
    await db
      .prepare(
        `INSERT INTO ingestion_jobs (id, user_id, document_id, job_type, status, payload, created_at, available_at)
         VALUES (?1, ?2, ?3, ?4, 'queued', ?5, ?6, ?6)`
      )
      .bind(
        jobId,
        document.user_id,
        document.id,
        jobType,
        JSON.stringify({ documentId: document.id, completedBy: user.id }),
        nowIso()
      )
      .run();
  } catch (error) {
    return NextResponse.json(
      { error: `Failed to queue job: ${error instanceof Error ? error.message : "unknown error"}` },
      { status: 500 }
    );
  }

  const job = await db
    .prepare("SELECT * FROM ingestion_jobs WHERE id = ?1")
    .bind(jobId)
    .first<Record<string, unknown>>();

  return NextResponse.json({
    status: "queued",
    job: job
      ? {
          ...job,
          payload: parseJsonColumn<Record<string, unknown>>(job.payload, {}),
          result: parseJsonColumn<Record<string, unknown> | null>(job.result, null),
        }
      : null,
  });
}
