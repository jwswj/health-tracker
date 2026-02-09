"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";

type DicomViewerProps = {
  fileUrl: string;
};

export function DicomViewer({ fileUrl }: DicomViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let app: unknown;

    async function loadDicom() {
      try {
        // Dynamic import - Turbopack resolveAlias in next.config.ts forces browser build
        const dwv = await import("dwv");

        if (!containerRef.current) return;

        // Create DWV app
        app = new dwv.App();
        (app as { init: (config: unknown) => void }).init({
          dataViewConfigs: {
            "*": [
              {
                divId: "dwv-layer-group",
              },
            ],
          },
        });

        // Load the DICOM file
        (app as { loadURLs: (urls: string[]) => void }).loadURLs([fileUrl]);

        (app as { addEventListener: (event: string, cb: () => void) => void }).addEventListener(
          "loadend",
          () => {
            setLoading(false);
          }
        );

        (app as { addEventListener: (event: string, cb: (e: { error: Error }) => void) => void }).addEventListener(
          "error",
          (e: { error: Error }) => {
            setError(e.error?.message || "Failed to load DICOM file");
            setLoading(false);
          }
        );
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to initialize viewer"
        );
        setLoading(false);
      }
    }

    loadDicom();

    return () => {
      if (app && typeof (app as { reset: () => void }).reset === "function") {
        (app as { reset: () => void }).reset();
      }
    };
  }, [fileUrl]);

  if (error) {
    return (
      <div className="flex items-center justify-center rounded-lg border p-8 text-sm text-destructive">
        {error}
      </div>
    );
  }

  return (
    <div className="relative">
      {loading && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-background/50">
          <Loader2 className="size-8 animate-spin text-muted-foreground" />
        </div>
      )}
      <div ref={containerRef}>
        <div id="dwv-layer-group" className="min-h-[500px] rounded-lg border bg-black" />
      </div>
    </div>
  );
}
