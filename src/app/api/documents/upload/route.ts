import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getDb, newId, nowIso } from "@/lib/db";
import { getDocumentById } from "@/lib/queries";
import { uploadDocumentFile } from "@/lib/storage";

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const formData = await request.formData();
  const file = formData.get("file") as File | null;

  if (!file) {
    return NextResponse.json({ error: "No file provided" }, { status: 400 });
  }

  // Determine file type
  let fileType: string;
  if (file.type === "application/pdf") {
    fileType = "pdf";
  } else if (file.name.endsWith(".dcm") || file.type === "application/dicom") {
    fileType = "dicom";
  } else if (file.type.startsWith("image/")) {
    fileType = "image";
  } else {
    fileType = "other";
  }

  // Upload to R2
  const storagePath = `${user.id}/${Date.now()}-${file.name}`;

  try {
    await uploadDocumentFile(storagePath, await file.arrayBuffer(), file.type);
  } catch (error) {
    return NextResponse.json(
      { error: `Upload failed: ${error instanceof Error ? error.message : "unknown error"}` },
      { status: 500 }
    );
  }

  // Create document record
  const db = await getDb();
  const documentId = newId();

  try {
    await db
      .prepare(
        `INSERT INTO documents (
           id, user_id, file_name, file_type, storage_path, file_size_bytes,
           processing_status, created_at, updated_at
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, 'pending', ?7, ?7)`
      )
      .bind(documentId, user.id, file.name, fileType, storagePath, file.size, nowIso())
      .run();
  } catch (error) {
    return NextResponse.json(
      { error: `Database error: ${error instanceof Error ? error.message : "unknown error"}` },
      { status: 500 }
    );
  }

  const document = await getDocumentById(db, documentId);

  return NextResponse.json({ document });
}
