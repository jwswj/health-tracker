import { createClient } from "@/lib/supabase/server";
import {
  getLatestReadings,
  getAllReadingsForUser,
} from "@/lib/queries";
import {
  classifyBiomarker,
  type BiomarkerStatus,
} from "@/lib/classification";
import { ATTIA_CRITICAL_BIOMARKERS } from "@/lib/attia-critical-biomarkers";
import { BiomarkerStatusBadge } from "@/components/biomarker-status-badge";
import { BiomarkerSparkline } from "@/components/biomarker-sparkline";
import { getCategoryBySlug } from "@/lib/categories";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import Link from "next/link";

type FilterValue = "all" | "attention" | "optimal";

const filterOptions: { value: FilterValue; label: string }[] = [
  { value: "all", label: "All" },
  { value: "attention", label: "Needs Attention" },
  { value: "optimal", label: "Optimal" },
];

type BiomarkerListRow = {
  key: string;
  reading_id: string | null;
  biomarker_type_id: string;
  biomarker_name: string;
  biomarker_slug: string;
  category: string;
  value: number | null;
  unit: string;
  recorded_at: string | null;
  conventional_low: number | null;
  conventional_high: number | null;
  optimal_low: number | null;
  optimal_high: number | null;
  status: BiomarkerStatus | "not-measured";
  isMeasured: boolean;
};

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
  if (user) {
    try {
      [readings, allReadings] = await Promise.all([
        getLatestReadings(supabase, user.id),
        getAllReadingsForUser(supabase, user.id),
      ]);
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

  // Classify each measured reading and attach status.
  const measuredRows: BiomarkerListRow[] = readings.map((r) => ({
    key: r.reading_id,
    ...r,
    status: classifyBiomarker(r.value, {
      conventional_low: r.conventional_low,
      conventional_high: r.conventional_high,
      optimal_low: r.optimal_low,
      optimal_high: r.optimal_high,
    }),
    isMeasured: true,
  }));

  const measuredSlugs = new Set(readings.map((r) => r.biomarker_slug));

  const missingCriticalRows: BiomarkerListRow[] = ATTIA_CRITICAL_BIOMARKERS
    .filter((biomarker) => !measuredSlugs.has(biomarker.slug))
    .map((biomarker) => ({
      key: `missing:${biomarker.slug}`,
      reading_id: null,
      biomarker_type_id: `missing:${biomarker.slug}`,
      biomarker_name: biomarker.name,
      biomarker_slug: biomarker.slug,
      category: biomarker.category,
      value: null,
      unit: biomarker.defaultUnit,
      recorded_at: null,
      conventional_low: null,
      conventional_high: null,
      optimal_low: null,
      optimal_high: null,
      status: "not-measured",
      isMeasured: false,
    }));

  const rows = [...measuredRows, ...missingCriticalRows];

  // Counts for filter pills.
  const counts = {
    all: rows.length,
    attention: rows.filter((r) => r.status !== "optimal").length,
    optimal: rows.filter((r) => r.status === "optimal").length,
  };

  // Apply filter
  const filtered =
    filter === "attention"
      ? rows.filter((r) => r.status !== "optimal")
      : filter === "optimal"
        ? rows.filter((r) => r.status === "optimal")
        : rows;

  // Group filtered readings by category
  const byCategory: Record<string, typeof filtered> = {};
  for (const r of filtered) {
    if (!byCategory[r.category]) byCategory[r.category] = [];
    byCategory[r.category].push(r);
  }

  return (
    <div className="space-y-10">
      <div className="border-b border-black/75 pb-4">
        <h1 className="text-3xl font-semibold uppercase tracking-[0.03em]">
          Biomarkers
        </h1>
        <p className="mt-1 text-muted-foreground">
          All your tracked biomarkers with trends over time
        </p>
      </div>

      {rows.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {filterOptions.map((opt) => (
            <Link
              key={opt.value}
              href={
                opt.value === "all"
                  ? "/biomarkers"
                  : `/biomarkers?filter=${opt.value}`
              }
              className={cn(
                "inline-flex items-center gap-1.5 border px-3 py-2 text-[0.72rem] font-medium uppercase tracking-[0.1em] transition-colors",
                filter === opt.value
                  ? "border-black bg-black text-white"
                  : "border-black/55 bg-background/70 text-foreground/85 hover:border-black hover:bg-black hover:text-white"
              )}
            >
              {opt.label}
              <span
                className={cn(
                  "inline-flex min-w-[1.25rem] items-center justify-center border px-1.5 text-[0.65rem] font-medium",
                  filter === opt.value
                    ? "border-white/35 bg-white/15 text-white"
                    : "border-black/35 bg-black/8 text-foreground/70"
                )}
              >
                {counts[opt.value]}
              </span>
            </Link>
          ))}
        </div>
      )}

      {rows.length === 0 ? (
        <div className="border border-black/65 bg-background/70 p-8 text-center">
          <p className="text-sm uppercase tracking-[0.08em] text-muted-foreground">
            No biomarker readings yet. Upload a lab report to get started.
          </p>
          <Link
            href="/upload"
            className="mt-4 inline-flex items-center border border-black/65 px-3 py-2 text-[0.72rem] font-medium uppercase tracking-[0.1em] transition-colors hover:bg-black hover:text-white"
          >
            Upload a report
          </Link>
        </div>
      ) : (
        filtered.length === 0 ? (
          <div className="border border-black/65 bg-background/70 p-8 text-center">
            <p className="text-sm uppercase tracking-[0.08em] text-muted-foreground">
              {filter === "attention"
                ? "All biomarkers are in the optimal range."
                : "No optimal biomarkers to show."}
            </p>
          </div>
        ) : (
          Object.entries(byCategory).map(([categorySlug, categoryReadings]) => {
            const category = getCategoryBySlug(categorySlug);
            return (
              <section key={categorySlug} className="space-y-2">
                <div className="mb-3 flex items-center gap-2 border-b border-black/55 pb-2">
                  {category && (
                    <category.icon className="size-5 text-black/70" />
                  )}
                  <h2 className="text-base font-medium uppercase tracking-[0.08em]">
                    {category?.name ?? categorySlug}
                  </h2>
                </div>
                <div className="space-y-1">
                  {categoryReadings.map((r) => {
                    if (!r.isMeasured) {
                      return (
                        <Link
                          key={r.key}
                          href={`/biomarkers/${r.biomarker_slug}`}
                          className="group flex items-center gap-4 border border-dashed border-black/50 bg-background/50 px-4 py-3 transition-colors hover:bg-black hover:text-white"
                        >
                          <div className="w-[140px] shrink-0">
                            <div className="truncate text-sm font-medium uppercase tracking-[0.04em]">
                              {r.biomarker_name}
                            </div>
                            <div className="text-xs text-muted-foreground transition-colors group-hover:text-white/70">
                              Not measured
                            </div>
                          </div>
                          <div className="w-[105px] shrink-0 text-right text-xs font-medium uppercase tracking-[0.08em] text-muted-foreground transition-colors group-hover:text-white/70">
                            not measured
                          </div>
                          <div className="hidden sm:block" />
                          <div className="ml-auto">
                            <BiomarkerStatusBadge status={r.status} tone="protocol" />
                          </div>
                        </Link>
                      );
                    }

                    const history = readingsByBiomarker[r.biomarker_type_id] ?? [];

                    return (
                      <Link
                        key={r.key}
                        href={`/biomarkers/${r.biomarker_slug}`}
                        className="group flex items-center gap-4 border border-black/65 bg-background/65 px-4 py-3 transition-colors hover:bg-black hover:text-white"
                      >
                        <div className="w-[140px] shrink-0">
                          <div className="truncate text-sm font-medium uppercase tracking-[0.04em]">
                            {r.biomarker_name}
                          </div>
                          <div className="text-xs text-muted-foreground transition-colors group-hover:text-white/70">
                            {r.recorded_at
                              ? format(new Date(r.recorded_at), "d MMM yyyy")
                              : "Not measured"}
                          </div>
                        </div>
                        <div className="w-[105px] shrink-0 text-right text-sm font-mono">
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
                          <BiomarkerStatusBadge status={r.status} tone="protocol" />
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </section>
            );
          })
        )
      )}
    </div>
  );
}
