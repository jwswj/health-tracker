import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getDb } from "@/lib/db";
import { getDocumentById } from "@/lib/queries";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { format } from "date-fns";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type { Document } from "@/lib/types";
import { DocumentViewer } from "@/components/document-viewer";

export default async function DocumentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await getCurrentUser();

  if (!user) notFound();

  const db = await getDb();
  const document = await getDocumentById(db, id);

  if (!document || document.user_id !== user.id) notFound();

  const doc = document as Document;

  // Stream the file from R2 through the authenticated API route
  // (replaces Supabase Storage signed URLs).
  const fileUrl = doc.storage_path ? `/api/documents/${doc.id}/file` : null;

  return (
    <div className="space-y-8">
      <div>
        <Link
          href="/documents"
          className="mb-4 flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          Back to documents
        </Link>
        <div className="flex items-center gap-3">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">
              {doc.file_name}
            </h1>
            <div className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
              <Badge variant="secondary">
                {doc.document_category === "medical_report" ? "Medical Report" : "Lab Report"}
              </Badge>
              <Badge variant="outline">{doc.file_type.toUpperCase()}</Badge>
              <span>{format(new Date(doc.created_at), "d MMM yyyy, h:mm a")}</span>
              {doc.file_size_bytes && (
                <span>{(doc.file_size_bytes / 1024).toFixed(0)} KB</span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Document viewer */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-medium">
            {doc.content ? "Report Content" : "Document Viewer"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {doc.content ? (
            <div className="whitespace-pre-wrap rounded-md bg-muted/50 p-4 text-sm">
              {doc.content}
            </div>
          ) : fileUrl ? (
            <DocumentViewer
              fileType={doc.file_type}
              fileName={doc.file_name}
              signedUrl={fileUrl}
            />
          ) : (
            <p className="text-sm text-muted-foreground">
              Unable to generate viewing URL.
            </p>
          )}
        </CardContent>
      </Card>

      {/* Processing status */}
      {doc.processing_error && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium text-destructive">
              Processing Error
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              {doc.processing_error}
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
