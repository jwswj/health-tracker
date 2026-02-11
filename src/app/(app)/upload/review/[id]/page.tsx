"use client";

import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Check, ArrowLeft, Loader2 } from "lucide-react";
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
  reference_range_text?: string | null;
  referenceRangeText?: string | null;
  date?: string | null;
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

type BiomarkerTypeOption = {
  slug: string;
  name: string;
};

function normalizeSlug(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-");
}

function suggestSlug(testName: string) {
  return normalizeSlug(testName);
}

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
  const [slugByIndex, setSlugByIndex] = useState<Record<number, string>>({});
  const [knownTypes, setKnownTypes] = useState<BiomarkerTypeOption[]>([]);
  const [reportDate, setReportDate] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const searchParams = useSearchParams();
  const remainingParam = searchParams.get("remaining") ?? "";
  const remainingIds = remainingParam
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);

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

      const extracted = data.extracted_biomarkers as unknown as ExtractedBiomarker[];
      const initialSelected = new Set<number>();
      const initialSlugs: Record<number, string> = {};

      extracted.forEach((biomarker, index) => {
        const slug = normalizeSlug(
          biomarker.matched_slug ?? suggestSlug(biomarker.name)
        );
        if (!slug) {
          return;
        }

        initialSlugs[index] = slug;
        initialSelected.add(index);
      });

      setSlugByIndex(initialSlugs);
      setSelectedBiomarkers(initialSelected);

      const { data: biomarkerTypes } = await supabase
        .from("biomarker_types")
        .select("slug, name")
        .order("slug", { ascending: true });

      setKnownTypes((biomarkerTypes ?? []) as BiomarkerTypeOption[]);

      if (data.raw_response && typeof data.raw_response === "object") {
        const rawResponse = data.raw_response as Record<string, unknown>;
        const parsedReportDate =
          (typeof rawResponse.reportDate === "string" && rawResponse.reportDate) ||
          (typeof rawResponse.report_date === "string" && rawResponse.report_date);

        if (parsedReportDate) {
          setReportDate(parsedReportDate);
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

  function setSlug(index: number, value: string) {
    setSlugByIndex((prev) => ({
      ...prev,
      [index]: value,
    }));
  }

  async function handleConfirm() {
    if (!extraction) return;
    setConfirming(true);

    const pending = extraction.extracted_biomarkers
      .map((biomarker, index) => ({ biomarker, index }))
      .filter(({ index }) => selectedBiomarkers.has(index))
      .map(({ biomarker, index }) => ({
        slug: normalizeSlug(slugByIndex[index] ?? biomarker.matched_slug ?? ""),
        test_name: biomarker.name,
        value: biomarker.value,
        unit: biomarker.unit,
        recorded_at: biomarker.date || reportDate || new Date().toISOString(),
      }));

    const missingSlug = pending.filter((biomarker) => !biomarker.slug);
    if (missingSlug.length > 0) {
      toast.error("Add a slug for all selected tests before saving");
      setConfirming(false);
      return;
    }

    const biomarkers = pending.filter((biomarker) => biomarker.slug.length > 0);

    if (biomarkers.length === 0) {
      toast.error("No biomarkers selected");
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
      const createdTypes = Number(result.createdTypes ?? 0);
      if (createdTypes > 0) {
        toast.success(
          `Saved ${result.saved} readings and created ${createdTypes} biomarker type${createdTypes === 1 ? "" : "s"}`
        );
      } else {
        toast.success(`Saved ${result.saved} biomarker readings`);
      }

      if (remainingIds.length > 0) {
        const [nextId, ...rest] = remainingIds;
        const nextRemaining = rest.join(",");
        router.push(
          nextRemaining.length > 0
            ? `/upload/review/${nextId}?remaining=${encodeURIComponent(nextRemaining)}`
            : `/upload/review/${nextId}`
        );
      } else {
        router.push("/biomarkers");
      }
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
  const autoMatchedCount = biomarkers.filter((b) => b.matched_slug).length;
  const customSlugCount = biomarkers.filter((b, i) => {
    const current = normalizeSlug(slugByIndex[i] ?? "");
    return current.length > 0 && !b.matched_slug;
  }).length;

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
        {remainingIds.length > 0 && (
          <p className="text-xs text-muted-foreground">
            {remainingIds.length + 1} reports in queue.
          </p>
        )}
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
        <Badge variant="secondary">{autoMatchedCount} auto-matched</Badge>
        {customSlugCount > 0 && (
          <Badge variant="outline">{customSlugCount} custom slugs</Badge>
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
                <TableHead>Slug</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {biomarkers.map((biomarker, index) => {
                const resolvedSlug = normalizeSlug(
                  slugByIndex[index] ?? biomarker.matched_slug ?? ""
                );
                const selected = selectedBiomarkers.has(index);
                const hasSlug = resolvedSlug.length > 0;

                return (
                  <TableRow
                    key={index}
                    className={
                      !hasSlug
                        ? "bg-destructive/5"
                        : selected
                          ? ""
                          : "opacity-50"
                    }
                  >
                  <TableCell>
                    <button
                      onClick={() => toggleBiomarker(index)}
                      className="flex size-5 items-center justify-center rounded border"
                    >
                      {selected && (
                        <Check className="size-3" />
                      )}
                    </button>
                  </TableCell>
                  <TableCell className="font-medium">{biomarker.name}</TableCell>
                  <TableCell className="font-mono">{biomarker.value}</TableCell>
                  <TableCell>{biomarker.unit}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {biomarker.reference_range_text ?? biomarker.referenceRangeText ?? "—"}
                  </TableCell>
                  <TableCell>
                    <div className="space-y-1">
                      <Input
                        value={slugByIndex[index] ?? ""}
                        onChange={(event) => setSlug(index, event.target.value)}
                        placeholder={suggestSlug(biomarker.name)}
                        list="biomarker-slugs"
                        className="font-mono text-xs"
                      />
                      <div className="text-xs text-muted-foreground">
                        {biomarker.matched_slug ? "Auto-matched" : "Will create if new"}
                      </div>
                    </div>
                  </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          <datalist id="biomarker-slugs">
            {knownTypes.map((type) => (
              <option key={type.slug} value={type.slug}>
                {type.name}
              </option>
            ))}
          </datalist>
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
