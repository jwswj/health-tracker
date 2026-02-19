import { createClient } from "@/lib/supabase/server";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import Link from "next/link";
import { FileText, Image, File, AlignLeft } from "lucide-react";
import type { Document } from "@/lib/types";

const fileTypeIcons: Record<string, typeof FileText> = {
  pdf: FileText,
  text: AlignLeft,
  dicom: Image,
  image: Image,
  other: File,
};

const categoryLabels: Record<string, string> = {
  lab_report: "Lab Report",
  medical_report: "Medical Report",
};

const statusColors: Record<string, string> = {
  pending: "bg-muted text-muted-foreground",
  processing: "bg-suboptimal/20 text-suboptimal-foreground",
  completed: "bg-optimal/20 text-optimal-foreground",
  failed: "bg-destructive/20 text-destructive",
};

export default async function DocumentsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let documents: Document[] = [];
  if (user) {
    const { data } = await supabase
      .from("documents")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    documents = (data ?? []) as Document[];
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Documents</h1>
        <p className="text-muted-foreground">
          Your uploaded medical documents and reports
        </p>
      </div>

      {documents.length === 0 ? (
        <div className="rounded-lg border border-dashed p-8 text-center">
          <p className="text-muted-foreground">No documents uploaded yet.</p>
          <Link
            href="/upload"
            className="mt-4 inline-block text-sm font-medium text-primary underline"
          >
            Upload a document
          </Link>
        </div>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>File</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Date</TableHead>
              <TableHead className="text-right">Size</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {documents.map((doc) => {
              const Icon = fileTypeIcons[doc.file_type] ?? File;
              return (
                <TableRow key={doc.id}>
                  <TableCell>
                    <Link
                      href={`/documents/${doc.id}`}
                      className="flex items-center gap-2 font-medium hover:underline"
                    >
                      <Icon className="size-4 text-muted-foreground" />
                      {doc.file_name}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary" className="text-xs">
                      {categoryLabels[doc.document_category] ?? doc.document_category}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="text-xs">
                      {doc.file_type.toUpperCase()}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge className={statusColors[doc.processing_status]}>
                      {doc.processing_status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {format(new Date(doc.created_at), "d MMM yyyy")}
                  </TableCell>
                  <TableCell className="text-right text-muted-foreground">
                    {doc.file_size_bytes
                      ? `${(doc.file_size_bytes / 1024).toFixed(0)} KB`
                      : "—"}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
