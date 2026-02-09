"use client";

import dynamic from "next/dynamic";

const DicomViewer = dynamic(
  () => import("@/components/dicom-viewer").then((m) => m.DicomViewer),
  {
    ssr: false,
    loading: () => (
      <div className="min-h-[500px] animate-pulse rounded-lg bg-muted" />
    ),
  }
);

type DocumentViewerProps = {
  fileType: string;
  fileName: string;
  signedUrl: string;
};

export function DocumentViewer({
  fileType,
  fileName,
  signedUrl,
}: DocumentViewerProps) {
  if (fileType === "pdf") {
    return (
      <embed
        src={signedUrl}
        type="application/pdf"
        className="h-[700px] w-full rounded-lg border"
      />
    );
  }

  if (fileType === "dicom") {
    return <DicomViewer fileUrl={signedUrl} />;
  }

  if (fileType === "image") {
    // eslint-disable-next-line @next/next/no-img-element
    return (
      <img
        src={signedUrl}
        alt={fileName}
        className="max-h-[700px] rounded-lg border object-contain"
      />
    );
  }

  return (
    <p className="text-sm text-muted-foreground">
      Preview not available for this file type.
    </p>
  );
}
