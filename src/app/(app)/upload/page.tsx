"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Upload, FileText, Image, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { AppleHealthUpload } from "@/components/apple-health-upload";

export default function UploadPage() {
  const [uploading, setUploading] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [dicomUploading, setDicomUploading] = useState(false);
  const [dicomDragOver, setDicomDragOver] = useState(false);
  const router = useRouter();

  const handleUpload = useCallback(
    async (file: File) => {
      setUploading(true);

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
        toast.success("File uploaded successfully");

        // If PDF, trigger extraction
        if (document.file_type === "pdf") {
          setUploading(false);
          setExtracting(true);

          const extractRes = await fetch("/api/extract-pdf", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ documentId: document.id }),
          });

          if (!extractRes.ok) {
            const err = await extractRes.json();
            throw new Error(err.error || "Extraction failed");
          }

          const { extraction } = await extractRes.json();
          toast.success("Biomarkers extracted! Review the results.");
          router.push(`/upload/review/${extraction.id}`);
        } else {
          toast.info("File uploaded. Processing not yet available for this file type.");
          router.push("/documents");
        }
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : "Something went wrong"
        );
      } finally {
        setUploading(false);
        setExtracting(false);
      }
    },
    [router]
  );

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) handleUpload(file);
  }

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) handleUpload(file);
  }

  const handleDicomUpload = useCallback(
    async (file: File) => {
      setDicomUploading(true);
      try {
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
        toast.success("DICOM file uploaded successfully");
        router.push(`/documents/${document.id}`);
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : "Something went wrong"
        );
      } finally {
        setDicomUploading(false);
      }
    },
    [router]
  );

  function handleDicomDrop(e: React.DragEvent) {
    e.preventDefault();
    setDicomDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) handleDicomUpload(file);
  }

  function handleDicomFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) handleDicomUpload(file);
  }

  const isProcessing = uploading || extracting;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Upload</h1>
        <p className="text-muted-foreground">
          Upload lab reports, DICOM files, or Apple Health exports
        </p>
      </div>

      <Tabs defaultValue="pdf" className="w-full">
        <TabsList>
          <TabsTrigger value="pdf">Lab Reports (PDF)</TabsTrigger>
          <TabsTrigger value="dicom">Medical Imaging</TabsTrigger>
          <TabsTrigger value="apple-health">Apple Health</TabsTrigger>
        </TabsList>

        <TabsContent value="pdf" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>Upload Lab Report</CardTitle>
              <CardDescription>
                Upload a PDF lab report and we&apos;ll extract the biomarker
                results using AI. Supports reports from Melbourne Pathology,
                Dorevitch, QML, and other Australian pathology providers.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={handleDrop}
                className={`flex flex-col items-center justify-center rounded-lg border-2 border-dashed p-12 transition-colors ${
                  dragOver
                    ? "border-primary bg-primary/5"
                    : "border-muted-foreground/25"
                } ${isProcessing ? "pointer-events-none opacity-60" : ""}`}
              >
                {isProcessing ? (
                  <>
                    <Loader2 className="mb-4 size-12 animate-spin text-muted-foreground" />
                    <p className="text-sm font-medium">
                      {uploading
                        ? "Uploading..."
                        : "Extracting biomarkers with AI..."}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      This may take a moment
                    </p>
                  </>
                ) : (
                  <>
                    <FileText className="mb-4 size-12 text-muted-foreground" />
                    <p className="mb-2 text-sm font-medium">
                      Drag & drop a PDF here, or click to browse
                    </p>
                    <p className="mb-4 text-xs text-muted-foreground">
                      PDF files up to 10MB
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
                        accept=".pdf"
                        className="hidden"
                        onChange={handleFileSelect}
                      />
                    </label>
                  </>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="dicom" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>Upload Medical Imaging</CardTitle>
              <CardDescription>
                Upload DICOM files from MRI, CT, or X-ray scans for viewing in
                the browser. Supports standard .dcm files.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDicomDragOver(true);
                }}
                onDragLeave={() => setDicomDragOver(false)}
                onDrop={handleDicomDrop}
                className={`flex flex-col items-center justify-center rounded-lg border-2 border-dashed p-12 transition-colors ${
                  dicomDragOver
                    ? "border-primary bg-primary/5"
                    : "border-muted-foreground/25"
                } ${dicomUploading ? "pointer-events-none opacity-60" : ""}`}
              >
                {dicomUploading ? (
                  <>
                    <Loader2 className="mb-4 size-12 animate-spin text-muted-foreground" />
                    <p className="text-sm font-medium">Uploading...</p>
                  </>
                ) : (
                  <>
                    <Image className="mb-4 size-12 text-muted-foreground" />
                    <p className="mb-2 text-sm font-medium">
                      Drag & drop a DICOM file here, or click to browse
                    </p>
                    <p className="mb-4 text-xs text-muted-foreground">
                      .dcm files up to 50MB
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
                        accept=".dcm,.dicom"
                        className="hidden"
                        onChange={handleDicomFileSelect}
                      />
                    </label>
                  </>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="apple-health" className="mt-4">
          <AppleHealthUpload />
        </TabsContent>
      </Tabs>
    </div>
  );
}
