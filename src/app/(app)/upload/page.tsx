"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Upload, FileText, ImageIcon, Loader2, ClipboardPaste } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";

export default function UploadPage() {
  const [uploading, setUploading] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [currentFileName, setCurrentFileName] = useState<string | null>(null);
  const [batchCounts, setBatchCounts] = useState<{ current: number; total: number } | null>(null);
  const [dicomUploading, setDicomUploading] = useState(false);
  const [dicomDragOver, setDicomDragOver] = useState(false);

  // Text paste state for lab reports
  const [labTextContent, setLabTextContent] = useState("");
  const [labTextSubmitting, setLabTextSubmitting] = useState(false);

  // Medical reports state
  const [medDragOver, setMedDragOver] = useState(false);
  const [medUploading, setMedUploading] = useState(false);
  const [medTextContent, setMedTextContent] = useState("");
  const [medTextSubmitting, setMedTextSubmitting] = useState(false);

  const router = useRouter();

  const handleUpload = useCallback(
    async (files: File[], category: "lab_report" | "medical_report" = "lab_report") => {
      if (files.length === 0) return;

      setUploading(true);
      const extractionIds: string[] = [];
      const failures: string[] = [];

      try {
        for (let index = 0; index < files.length; index += 1) {
          const file = files[index];
          setBatchCounts({ current: index + 1, total: files.length });
          setCurrentFileName(file.name);
          setUploading(true);
          setExtracting(false);

          try {
            const formData = new FormData();
            formData.append("file", file);
            formData.append("category", category);

            const uploadRes = await fetch("/api/uploads", {
              method: "POST",
              body: formData,
            });

            if (!uploadRes.ok) {
              const err = await uploadRes.json();
              throw new Error(err.error || "Upload failed");
            }

            const { document, uploadId } = await uploadRes.json();

            await fetch(`/api/uploads/${uploadId}/complete`, {
              method: "POST",
            });

            if (document.file_type === "pdf" && category === "lab_report") {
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
              extractionIds.push(extraction.id);
            }
          } catch (error) {
            failures.push(
              `${file.name}: ${error instanceof Error ? error.message : "Failed"}`
            );
          }
        }

        if (files.length === 1 && extractionIds.length === 1 && failures.length === 0) {
          toast.success("Biomarkers extracted! Review the results.");
          router.push(`/upload/review/${extractionIds[0]}`);
          return;
        }

        if (extractionIds.length > 0) {
          const [first, ...rest] = extractionIds;
          const remaining = rest.join(",");
          toast.success(
            `Processed ${files.length} file${files.length === 1 ? "" : "s"}.`
          );
          router.push(
            remaining.length > 0
              ? `/upload/review/${first}?remaining=${encodeURIComponent(remaining)}`
              : `/upload/review/${first}`
          );
          return;
        }

        if (failures.length === 0) {
          toast.success(`Uploaded ${files.length} file${files.length === 1 ? "" : "s"}`);
        } else {
          toast.error(
            `Uploaded with ${failures.length} error${failures.length === 1 ? "" : "s"}`
          );
        }
        router.push("/documents");
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : "Something went wrong"
        );
      } finally {
        if (failures.length > 0) {
          const firstError = failures[0];
          toast.error(firstError);
        }
        setUploading(false);
        setExtracting(false);
        setBatchCounts(null);
        setCurrentFileName(null);
      }
    },
    [router]
  );

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragOver(false);
    const files = Array.from(e.dataTransfer.files).filter(
      (file) => file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")
    );
    if (files.length > 0) handleUpload(files, "lab_report");
  }

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []).filter(
      (file) => file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")
    );
    if (files.length > 0) handleUpload(files, "lab_report");
    e.target.value = "";
  }

  function handleMedDrop(e: React.DragEvent) {
    e.preventDefault();
    setMedDragOver(false);
    const files = Array.from(e.dataTransfer.files).filter(
      (file) => file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")
    );
    if (files.length > 0) handleMedFileUpload(files);
  }

  function handleMedFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []).filter(
      (file) => file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")
    );
    if (files.length > 0) handleMedFileUpload(files);
    e.target.value = "";
  }

  async function handleMedFileUpload(files: File[]) {
    setMedUploading(true);
    try {
      for (const file of files) {
        const formData = new FormData();
        formData.append("file", file);
        formData.append("category", "medical_report");

        const uploadRes = await fetch("/api/uploads", {
          method: "POST",
          body: formData,
        });

        if (!uploadRes.ok) {
          const err = await uploadRes.json();
          throw new Error(err.error || "Upload failed");
        }

        const { uploadId } = await uploadRes.json();
        await fetch(`/api/uploads/${uploadId}/complete`, {
          method: "POST",
        });
      }
      toast.success(`Uploaded ${files.length} medical report${files.length === 1 ? "" : "s"}`);
      router.push("/documents");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Something went wrong");
    } finally {
      setMedUploading(false);
    }
  }

  async function handleTextSubmit(
    category: "lab_report" | "medical_report",
    content: string,
    setSubmitting: (v: boolean) => void,
    clearForm: () => void
  ) {
    if (!content.trim()) {
      toast.error("Content is required");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/text-upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: content.trim(), category }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Upload failed");
      }

      const data = await res.json();
      clearForm();

      if (category === "lab_report" && data.extraction) {
        toast.success("Biomarkers extracted! Review the results.");
        router.push(`/upload/review/${data.extraction.id}`);
      } else {
        toast.success("Report saved successfully");
        router.push(`/documents/${data.document.id}`);
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Something went wrong");
    } finally {
      setSubmitting(false);
    }
  }

  const handleDicomUpload = useCallback(
    async (file: File) => {
      setDicomUploading(true);
      try {
        const formData = new FormData();
        formData.append("file", file);

        const uploadRes = await fetch("/api/uploads", {
          method: "POST",
          body: formData,
        });

        if (!uploadRes.ok) {
          const err = await uploadRes.json();
          throw new Error(err.error || "Upload failed");
        }

        const { document, uploadId } = await uploadRes.json();
        await fetch(`/api/uploads/${uploadId}/complete`, {
          method: "POST",
        });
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
          Upload lab reports, medical reports, and DICOM files
        </p>
      </div>

      <Tabs defaultValue="lab" className="w-full">
        <TabsList>
          <TabsTrigger value="lab">Lab Reports</TabsTrigger>
          <TabsTrigger value="medical">Medical Reports</TabsTrigger>
          <TabsTrigger value="dicom">Medical Imaging</TabsTrigger>
        </TabsList>

        {/* Lab Reports Tab */}
        <TabsContent value="lab" className="mt-4 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Upload Lab Report PDF</CardTitle>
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
                    {batchCounts && (
                      <p className="text-xs text-muted-foreground">
                        File {batchCounts.current} of {batchCounts.total}
                        {currentFileName ? ` - ${currentFileName}` : ""}
                      </p>
                    )}
                    <p className="text-xs text-muted-foreground">
                      This may take a moment
                    </p>
                  </>
                ) : (
                  <>
                    <FileText className="mb-4 size-12 text-muted-foreground" />
                    <p className="mb-2 text-sm font-medium">
                      Drag & drop one or more PDFs, or click to browse
                    </p>
                    <p className="mb-4 text-xs text-muted-foreground">
                      PDF files up to 10MB each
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
                        multiple
                        className="hidden"
                        onChange={handleFileSelect}
                      />
                    </label>
                  </>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ClipboardPaste className="size-5" />
                Or paste lab report text
              </CardTitle>
              <CardDescription>
                Paste the text content of your lab report and we&apos;ll extract
                biomarker results using AI. Title and summary are generated
                automatically.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label htmlFor="lab-text-content" className="mb-1.5 block text-sm font-medium">
                  Report text
                </label>
                <Textarea
                  id="lab-text-content"
                  placeholder="Paste your lab report text here..."
                  rows={10}
                  value={labTextContent}
                  onChange={(e) => setLabTextContent(e.target.value)}
                  disabled={labTextSubmitting}
                />
              </div>
              <Button
                onClick={() =>
                  handleTextSubmit("lab_report", labTextContent, setLabTextSubmitting, () => {
                    setLabTextContent("");
                  })
                }
                disabled={labTextSubmitting || !labTextContent.trim()}
              >
                {labTextSubmitting ? (
                  <>
                    <Loader2 className="mr-2 size-4 animate-spin" />
                    Extracting biomarkers...
                  </>
                ) : (
                  "Submit & Extract"
                )}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Medical Reports Tab */}
        <TabsContent value="medical" className="mt-4 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Upload Medical Report PDF</CardTitle>
              <CardDescription>
                Upload PDF medical reports such as MRI, CT, ultrasound, or
                specialist reports for storage and reference.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setMedDragOver(true);
                }}
                onDragLeave={() => setMedDragOver(false)}
                onDrop={handleMedDrop}
                className={`flex flex-col items-center justify-center rounded-lg border-2 border-dashed p-12 transition-colors ${
                  medDragOver
                    ? "border-primary bg-primary/5"
                    : "border-muted-foreground/25"
                } ${medUploading ? "pointer-events-none opacity-60" : ""}`}
              >
                {medUploading ? (
                  <>
                    <Loader2 className="mb-4 size-12 animate-spin text-muted-foreground" />
                    <p className="text-sm font-medium">Uploading...</p>
                  </>
                ) : (
                  <>
                    <FileText className="mb-4 size-12 text-muted-foreground" />
                    <p className="mb-2 text-sm font-medium">
                      Drag & drop one or more PDFs, or click to browse
                    </p>
                    <p className="mb-4 text-xs text-muted-foreground">
                      PDF files up to 10MB each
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
                        multiple
                        className="hidden"
                        onChange={handleMedFileSelect}
                      />
                    </label>
                  </>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ClipboardPaste className="size-5" />
                Or paste medical report text
              </CardTitle>
              <CardDescription>
                Paste the text content of a medical report (MRI, CT, ultrasound,
                specialist report, etc.) for storage and reference. Title and
                summary are generated automatically.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label htmlFor="med-text-content" className="mb-1.5 block text-sm font-medium">
                  Report text
                </label>
                <Textarea
                  id="med-text-content"
                  placeholder="Paste your medical report text here..."
                  rows={10}
                  value={medTextContent}
                  onChange={(e) => setMedTextContent(e.target.value)}
                  disabled={medTextSubmitting}
                />
              </div>
              <Button
                onClick={() =>
                  handleTextSubmit("medical_report", medTextContent, setMedTextSubmitting, () => {
                    setMedTextContent("");
                  })
                }
                disabled={medTextSubmitting || !medTextContent.trim()}
              >
                {medTextSubmitting ? (
                  <>
                    <Loader2 className="mr-2 size-4 animate-spin" />
                    Saving report...
                  </>
                ) : (
                  "Save Report"
                )}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Medical Imaging Tab */}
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
                    <ImageIcon className="mb-4 size-12 text-muted-foreground" />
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

      </Tabs>
    </div>
  );
}
