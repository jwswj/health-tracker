"use client";

import dynamic from "next/dynamic";
import Image from "next/image";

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
    return (
      <Image
        src={signedUrl}
        alt={fileName}
        width={1600}
        height={1200}
        unoptimized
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
