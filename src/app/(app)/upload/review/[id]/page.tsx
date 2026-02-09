"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Check, X, ArrowLeft, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import Link from "next/link";
import { use } from "react";

type ExtractedBiomarker = {
  name: string;
  value: number;
  unit: string;
  reference_range_text?: string;
  date?: string;
  matched_slug?: string | null;
};

type ExtractionData = {
  id: string;
  extracted_biomarkers: ExtractedBiomarker[];
  raw_response: {
    laboratory?: string;
    report_date?: string;
    patient_name?: string;
  };
  status: string;
};

export default function ReviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [extraction, setExtraction] = useState<ExtractionData | null>(null);
  const [selectedBiomarkers, setSelectedBiomarkers] = useState<Set<number>>(
    new Set()
  );
  const [reportDate, setReportDate] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    async function loadExtraction() {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("document_extractions")
        .select("*")
        .eq("id", id)
        .single();

      if (error || !data) {
        toast.error("Extraction not found");
        router.push("/upload");
        return;
      }

      setExtraction(data as unknown as ExtractionData);

      // Pre-select all biomarkers that have a matched slug
      const initialSelected = new Set<number>();
      (data.extracted_biomarkers as unknown as ExtractedBiomarker[]).forEach(
        (b, i) => {
          if (b.matched_slug) initialSelected.add(i);
        }
      );
      setSelectedBiomarkers(initialSelected);

      // Use report date from extraction
      if (data.raw_response && typeof data.raw_response === "object") {
        const rawResponse = data.raw_response as Record<string, unknown>;
        if (rawResponse.report_date) {
          setReportDate(rawResponse.report_date as string);
        }
      }
      setLoading(false);
    }

    loadExtraction();
  }, [id, router]);

  function toggleBiomarker(index: number) {
    setSelectedBiomarkers((prev) => {
      const next = new Set(prev);
      if (next.has(index)) {
        next.delete(index);
      } else {
        next.add(index);
      }
      return next;
    });
  }

  async function handleConfirm() {
    if (!extraction) return;
    setConfirming(true);

    const biomarkers = extraction.extracted_biomarkers
      .filter((_, i) => selectedBiomarkers.has(i))
      .filter((b) => b.matched_slug)
      .map((b) => ({
        slug: b.matched_slug!,
        value: b.value,
        unit: b.unit,
        recorded_at: b.date || reportDate || new Date().toISOString(),
      }));

    if (biomarkers.length === 0) {
      toast.error("No matched biomarkers selected");
      setConfirming(false);
      return;
    }

    try {
      const res = await fetch("/api/biomarkers/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          extractionId: extraction.id,
          biomarkers,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Confirmation failed");
      }

      const result = await res.json();
      toast.success(`Saved ${result.saved} biomarker readings`);
      router.push("/biomarkers");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to save"
      );
    } finally {
      setConfirming(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center p-12">
        <Loader2 className="size-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!extraction) return null;

  const biomarkers = extraction.extracted_biomarkers;
  const matchedCount = biomarkers.filter((b) => b.matched_slug).length;
  const unmatchedCount = biomarkers.length - matchedCount;

  return (
    <div className="space-y-8">
      <div>
        <Link
          href="/upload"
          className="mb-4 flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          Back to upload
        </Link>
        <h1 className="text-3xl font-bold tracking-tight">
          Review Extracted Results
        </h1>
        <p className="text-muted-foreground">
          Review the biomarkers extracted from your lab report. Select the ones
          to save.
        </p>
      </div>

      {/* Summary */}
      <div className="flex items-center gap-4">
        {extraction.raw_response?.laboratory && (
          <Badge variant="outline">
            {extraction.raw_response.laboratory}
          </Badge>
        )}
        {extraction.raw_response?.report_date && (
          <Badge variant="outline">
            {extraction.raw_response.report_date}
          </Badge>
        )}
        <Badge variant="secondary">{matchedCount} matched</Badge>
        {unmatchedCount > 0 && (
          <Badge variant="destructive">{unmatchedCount} unmatched</Badge>
        )}
      </div>

      {/* Report date override */}
      {!extraction.raw_response?.report_date && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Report Date</CardTitle>
            <CardDescription>
              No date was detected. Please enter the report date.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Input
              type="date"
              value={reportDate}
              onChange={(e) => setReportDate(e.target.value)}
              className="max-w-xs"
            />
          </CardContent>
        </Card>
      )}

      {/* Biomarker table */}
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-8">Save</TableHead>
                <TableHead>Test Name</TableHead>
                <TableHead>Value</TableHead>
                <TableHead>Unit</TableHead>
                <TableHead>Reference Range</TableHead>
                <TableHead>Matched To</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {biomarkers.map((b, i) => (
                <TableRow
                  key={i}
                  className={
                    !b.matched_slug
                      ? "bg-destructive/5"
                      : selectedBiomarkers.has(i)
                        ? ""
                        : "opacity-50"
                  }
                >
                  <TableCell>
                    {b.matched_slug ? (
                      <button
                        onClick={() => toggleBiomarker(i)}
                        className="flex size-5 items-center justify-center rounded border"
                      >
                        {selectedBiomarkers.has(i) && (
                          <Check className="size-3" />
                        )}
                      </button>
                    ) : (
                      <X className="size-4 text-muted-foreground" />
                    )}
                  </TableCell>
                  <TableCell className="font-medium">{b.name}</TableCell>
                  <TableCell className="font-mono">{b.value}</TableCell>
                  <TableCell>{b.unit}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {b.reference_range_text ?? "—"}
                  </TableCell>
                  <TableCell>
                    {b.matched_slug ? (
                      <Badge variant="outline" className="font-mono text-xs">
                        {b.matched_slug}
                      </Badge>
                    ) : (
                      <span className="text-xs text-destructive">
                        Not recognized
                      </span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Actions */}
      <div className="flex items-center gap-4">
        <Button
          onClick={handleConfirm}
          disabled={confirming || selectedBiomarkers.size === 0}
        >
          {confirming ? (
            <>
              <Loader2 className="mr-2 size-4 animate-spin" />
              Saving...
            </>
          ) : (
            <>
              <Check className="mr-2 size-4" />
              Confirm & Save ({selectedBiomarkers.size} biomarkers)
            </>
          )}
        </Button>
        <Button
          variant="outline"
          onClick={() => router.push("/upload")}
          disabled={confirming}
        >
          Discard
        </Button>
      </div>
    </div>
  );
}
