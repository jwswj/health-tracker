import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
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
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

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

  const canManage = await canManageMember(supabase, user.id, memberId);
  if (!canManage) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const fileType = detectFileType(file);
  const storagePath = `${memberId}/${Date.now()}-${sanitizeFilename(file.name)}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  const { error: uploadError } = await supabase.storage
    .from("documents")
    .upload(storagePath, buffer, {
      contentType: file.type,
      upsert: false,
    });

  if (uploadError) {
    return NextResponse.json({ error: `Upload failed: ${uploadError.message}` }, { status: 500 });
  }

  const { data: document, error: dbError } = await supabase
    .from("documents")
    .insert({
      user_id: memberId,
      file_name: file.name,
      file_type: fileType,
      storage_path: storagePath,
      file_size_bytes: file.size,
      document_category: category === "medical_report" ? "medical_report" : "lab_report",
      processing_status: "pending",
      metadata: {
        uploaded_by: user.id,
      },
    })
    .select()
    .single();

  if (dbError) {
    return NextResponse.json({ error: `Database error: ${dbError.message}` }, { status: 500 });
  }

  return NextResponse.json({
    uploadId: document.id,
    document,
  });
}
