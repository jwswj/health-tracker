import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getDb, newId, nowIso } from "@/lib/db";
import { getDocumentById } from "@/lib/queries";
import { uploadDocumentFile } from "@/lib/storage";
import { canManageMember } from "@/lib/member-access";

function detectFileType(file: File): "pdf" | "dicom" | "image" | "other" {
  if (file.type === "application/pdf") return "pdf";
  if (file.name.endsWith(".dcm") || file.type === "application/dicom") return "dicom";
  if (file.type.startsWith("image/")) return "image";
  return "other";
}

function sanitizeFilename(name: string) {
  return name.replace(/[^a-zA-Z0-9._-]/g, "-");
}

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const formData = await request.formData();
  const file = formData.get("file") as File | null;
  const memberId = String(formData.get("memberId") ?? user.id);
  const category = String(formData.get("category") ?? "lab_report") as "lab_report" | "medical_report";

  if (!file) {
    return NextResponse.json({ error: "No file provided" }, { status: 400 });
  }

  const db = await getDb();
  const canManage = await canManageMember(db, user.id, memberId);
  if (!canManage) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const fileType = detectFileType(file);
  const storagePath = `${memberId}/${Date.now()}-${sanitizeFilename(file.name)}`;

  try {
    await uploadDocumentFile(storagePath, await file.arrayBuffer(), file.type);
  } catch (error) {
    return NextResponse.json(
      { error: `Upload failed: ${error instanceof Error ? error.message : "unknown error"}` },
      { status: 500 }
    );
  }

  const documentId = newId();
  const now = nowIso();

  try {
    await db
      .prepare(
        `INSERT INTO documents (
           id, user_id, file_name, file_type, storage_path, file_size_bytes,
           document_category, processing_status, metadata, created_at, updated_at
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 'pending', ?8, ?9, ?9)`
      )
      .bind(
        documentId,
        memberId,
        file.name,
        fileType,
        storagePath,
        file.size,
        category === "medical_report" ? "medical_report" : "lab_report",
        JSON.stringify({ uploaded_by: user.id }),
        now
      )
      .run();
  } catch (error) {
    return NextResponse.json(
      { error: `Database error: ${error instanceof Error ? error.message : "unknown error"}` },
      { status: 500 }
    );
  }

  const document = await getDocumentById(db, documentId);

  return NextResponse.json({
    uploadId: documentId,
    document,
  });
}
