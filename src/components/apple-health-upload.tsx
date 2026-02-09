"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Upload, Heart, Loader2, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { toast } from "sonner";

export function AppleHealthUpload() {
  const [uploading, setUploading] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [result, setResult] = useState<{
    recordsParsed: number;
    recordsImported: number;
  } | null>(null);
  const router = useRouter();

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setResult(null);

    try {
      // Upload file
      const formData = new FormData();
      formData.append("file", file);

      const uploadRes = await fetch("/api/documents/upload", {
        method: "POST",
        body: formData,
      });

      if (!uploadRes.ok) {
        const err = await uploadRes.json();
        throw new Error(err.error || "Upload failed");
      }

      const { document } = await uploadRes.json();
      toast.success("File uploaded, starting import...");

      // Trigger parsing
      setUploading(false);
      setProcessing(true);

      const parseRes = await fetch("/api/apple-health/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ documentId: document.id }),
      });

      if (!parseRes.ok) {
        const err = await parseRes.json();
        throw new Error(err.error || "Import failed");
      }

      const parseResult = await parseRes.json();
      setResult({
        recordsParsed: parseResult.recordsParsed,
        recordsImported: parseResult.recordsImported,
      });
      toast.success(`Imported ${parseResult.recordsImported} health records!`);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Something went wrong"
      );
    } finally {
      setUploading(false);
      setProcessing(false);
    }
  }

  const isProcessing = uploading || processing;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Import Apple Health Data</CardTitle>
        <CardDescription>
          Export your data from the iPhone Health app (Settings &gt; Health
          &gt; Export All Health Data) and upload the ZIP file here. Supports
          steps, heart rate, blood pressure, SpO2, body mass, and more.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {result ? (
          <div className="flex flex-col items-center gap-4 rounded-lg border p-8">
            <CheckCircle2 className="size-12 text-optimal" />
            <div className="text-center">
              <p className="text-lg font-semibold">Import Complete</p>
              <p className="text-sm text-muted-foreground">
                Parsed {result.recordsParsed.toLocaleString()} records,
                imported {result.recordsImported.toLocaleString()} supported
                metrics
              </p>
            </div>
            <Button variant="outline" onClick={() => router.push("/dashboard")}>
              Go to Dashboard
            </Button>
          </div>
        ) : (
          <div
            className={`flex flex-col items-center justify-center rounded-lg border-2 border-dashed p-12 ${
              isProcessing ? "pointer-events-none opacity-60" : ""
            }`}
          >
            {isProcessing ? (
              <>
                <Loader2 className="mb-4 size-12 animate-spin text-muted-foreground" />
                <p className="text-sm font-medium">
                  {uploading
                    ? "Uploading..."
                    : "Parsing health data... This may take a while for large exports."}
                </p>
              </>
            ) : (
              <>
                <Heart className="mb-4 size-12 text-muted-foreground" />
                <p className="mb-2 text-sm font-medium">
                  Upload your Apple Health export
                </p>
                <p className="mb-4 text-xs text-muted-foreground">
                  ZIP or XML files
                </p>
                <label>
                  <Button variant="outline" asChild>
                    <span>
                      <Upload className="mr-2 size-4" />
                      Choose File
                    </span>
                  </Button>
                  <input
                    type="file"
                    accept=".zip,.xml"
                    className="hidden"
                    onChange={handleFileSelect}
                  />
                </label>
              </>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
