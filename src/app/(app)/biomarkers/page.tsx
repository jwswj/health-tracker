import { createClient } from "@/lib/supabase/server";
import {
  getLatestReadings,
  getAllReadingsForUser,
  getLatestHealthSummary,
  getUserProfile,
} from "@/lib/queries";
import { classifyBiomarker } from "@/lib/classification";
import { computeHealthSummaryFingerprint } from "@/lib/health-summary-fingerprint";
import { BiomarkerStatusBadge } from "@/components/biomarker-status-badge";
import { BiomarkerSparkline } from "@/components/biomarker-sparkline";
import { HealthSummaryCard } from "@/components/health-summary-card";
import { getCategoryBySlug } from "@/lib/categories";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import Link from "next/link";
import type { HealthSummaryContent } from "@/lib/types";

type FilterValue = "all" | "attention" | "optimal";

const filterOptions: { value: FilterValue; label: string }[] = [
  { value: "all", label: "All" },
  { value: "attention", label: "Needs Attention" },
  { value: "optimal", label: "Optimal" },
];

export default async function BiomarkersPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string }>;
}) {
  const { filter: rawFilter } = await searchParams;
  const filter: FilterValue =
    rawFilter === "attention" || rawFilter === "optimal" ? rawFilter : "all";
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let readings: Awaited<ReturnType<typeof getLatestReadings>> = [];
  let allReadings: Awaited<ReturnType<typeof getAllReadingsForUser>> = [];
  let cachedSummary: HealthSummaryContent | null = null;
  let needsGeneration = false;
  if (user) {
    try {
      [readings, allReadings] = await Promise.all([
        getLatestReadings(supabase, user.id),
        getAllReadingsForUser(supabase, user.id),
      ]);

      // Check health summary cache
      if (readings.length > 0) {
        const [latestSummary, profile] = await Promise.all([
          getLatestHealthSummary(supabase, user.id).catch(() => null),
          getUserProfile(supabase, user.id).catch(() => null),
        ]);

        const fingerprint = computeHealthSummaryFingerprint(
          readings,
          profile?.updated_at ?? null
        );

        if (latestSummary && latestSummary.input_fingerprint === fingerprint) {
          cachedSummary = latestSummary.summary_content;
        } else {
          needsGeneration = true;
        }
      }
    } catch {
      // Function may not exist yet
    }
  }

  // Group all readings by biomarker_type_id for sparklines
  const readingsByBiomarker: Record<
    string,
    { value: number; recorded_at: string }[]
  > = {};
  for (const r of allReadings) {
    if (!readingsByBiomarker[r.biomarker_type_id]) {
      readingsByBiomarker[r.biomarker_type_id] = [];
    }
    readingsByBiomarker[r.biomarker_type_id].push({
      value: r.value,
      recorded_at: r.recorded_at,
    });
  }

  // Classify each reading and attach status
  const classified = readings.map((r) => ({
    ...r,
    status: classifyBiomarker(r.value, {
      conventional_low: r.conventional_low,
      conventional_high: r.conventional_high,
      optimal_low: r.optimal_low,
      optimal_high: r.optimal_high,
    }),
  }));

  // Counts for filter pills
  const counts = {
    all: classified.length,
    attention: classified.filter((r) => r.status !== "optimal").length,
    optimal: classified.filter((r) => r.status === "optimal").length,
  };

  // Apply filter
  const filtered =
    filter === "attention"
      ? classified.filter((r) => r.status !== "optimal")
      : filter === "optimal"
        ? classified.filter((r) => r.status === "optimal")
        : classified;

  // Group filtered readings by category
  const byCategory: Record<string, typeof filtered> = {};
  for (const r of filtered) {
    if (!byCategory[r.category]) byCategory[r.category] = [];
    byCategory[r.category].push(r);
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Biomarkers</h1>
        <p className="text-muted-foreground">
          All your tracked biomarkers with trends over time
        </p>
      </div>

      <HealthSummaryCard
        cachedSummary={cachedSummary}
        needsGeneration={needsGeneration}
        hasReadings={readings.length > 0}
      />

      {readings.length > 0 && (
        <div className="flex gap-2">
          {filterOptions.map((opt) => (
            <Link
              key={opt.value}
              href={
                opt.value === "all"
                  ? "/biomarkers"
                  : `/biomarkers?filter=${opt.value}`
              }
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium transition-colors",
                filter === opt.value
                  ? "bg-primary text-primary-foreground"
                  : "bg-secondary text-secondary-foreground hover:bg-accent"
              )}
            >
              {opt.label}
              <span
                className={cn(
                  "inline-flex min-w-[1.25rem] items-center justify-center rounded-full px-1 text-xs",
                  filter === opt.value
                    ? "bg-primary-foreground/20 text-primary-foreground"
                    : "bg-muted text-muted-foreground"
                )}
              >
                {counts[opt.value]}
              </span>
            </Link>
          ))}
        </div>
      )}

      {readings.length === 0 ? (
        <div className="rounded-lg border border-dashed p-8 text-center">
          <p className="text-muted-foreground">
            No biomarker readings yet. Upload a lab report to get started.
          </p>
          <Link
            href="/upload"
            className="mt-4 inline-block text-sm font-medium text-primary underline"
          >
            Upload a report
          </Link>
        </div>
      ) : (
        filtered.length === 0 ? (
          <div className="rounded-lg border border-dashed p-8 text-center">
            <p className="text-muted-foreground">
              {filter === "attention"
                ? "All biomarkers are in the optimal range."
                : "No optimal biomarkers to show."}
            </p>
          </div>
        ) : (
          Object.entries(byCategory).map(([categorySlug, categoryReadings]) => {
            const category = getCategoryBySlug(categorySlug);
            return (
              <div key={categorySlug}>
                <div className="mb-3 flex items-center gap-2">
                  {category && (
                    <category.icon className={`size-5 ${category.color}`} />
                  )}
                  <h2 className="text-lg font-semibold">
                    {category?.name ?? categorySlug}
                  </h2>
                </div>
                <div className="space-y-1">
                  {categoryReadings.map((r) => {
                    const history =
                      readingsByBiomarker[r.biomarker_type_id] ?? [];

                    return (
                      <Link
                        key={r.reading_id}
                        href={`/biomarkers/${r.biomarker_slug}`}
                        className="flex items-center gap-4 rounded-lg border p-3 transition-colors hover:bg-accent"
                      >
                        <div className="w-[140px] shrink-0">
                          <div className="truncate text-sm font-medium">
                            {r.biomarker_name}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {format(new Date(r.recorded_at), "d MMM yyyy")}
                          </div>
                        </div>
                        <div className="w-[90px] shrink-0 text-right text-sm font-mono">
                          {r.value} {r.unit}
                        </div>
                        <div className="hidden sm:block">
                          <BiomarkerSparkline
                            readings={history}
                            conventionalLow={r.conventional_low}
                            conventionalHigh={r.conventional_high}
                            optimalLow={r.optimal_low}
                            optimalHigh={r.optimal_high}
                          />
                        </div>
                        <div className="ml-auto">
                          <BiomarkerStatusBadge status={r.status} />
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          })
        )
      )}
    </div>
  );
}
