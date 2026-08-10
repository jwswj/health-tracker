import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getDb } from "@/lib/db";
import { getDocumentById } from "@/lib/queries";
import { downloadDocumentFile } from "@/lib/storage";
import { canAccessMember } from "@/lib/member-access";

/**
 * Streams a document file from R2 after an access check. Replaces the former
 * Supabase Storage signed URLs — links to this route are safe to embed since
 * authorization happens per request via the session cookie.
 */
export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = await getDb();
  const document = await getDocumentById(db, id);

  if (!document || !document.storage_path) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const canAccess = await canAccessMember(db, user.id, document.user_id);
  if (!canAccess) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const file = await downloadDocumentFile(document.storage_path);
  if (!file) {
    return NextResponse.json({ error: "File not found in storage" }, { status: 404 });
  }

  return new NextResponse(file.data, {
    headers: {
      "Content-Type": file.contentType ?? "application/octet-stream",
      "Content-Disposition": `inline; filename="${encodeURIComponent(document.file_name)}"`,
      "Cache-Control": "private, max-age=0, no-store",
    },
  });
}
