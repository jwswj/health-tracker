import { notFound } from "next/navigation";
import { getCategoryBySlug } from "@/lib/categories";
import { createClient } from "@/lib/supabase/server";
import { getLatestReadings, getAllReadingsForUser } from "@/lib/queries";
import { classifyBiomarker } from "@/lib/classification";
import { BiomarkerStatusBadge } from "@/components/biomarker-status-badge";
import { BiomarkerSparkline } from "@/components/biomarker-sparkline";
import { format } from "date-fns";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ category: string }>;
}) {
  const { category: slug } = await params;
  const category = getCategoryBySlug(slug);

  if (!category) {
    notFound();
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let readings: Awaited<ReturnType<typeof getLatestReadings>> = [];
  let allReadings: Awaited<ReturnType<typeof getAllReadingsForUser>> = [];
  if (user) {
    try {
      const [all, allR] = await Promise.all([
        getLatestReadings(supabase, user.id),
        getAllReadingsForUser(supabase, user.id),
      ]);
      readings = all.filter((r) => r.category === slug);
      allReadings = allR;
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

  return (
    <div className="space-y-8">
      <div>
        <Link
          href="/biomarkers"
          className="mb-4 flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          Back to biomarkers
        </Link>
        <div className="flex items-center gap-3">
          <category.icon className={`size-8 ${category.color}`} />
          <div>
            <h1 className="text-3xl font-bold tracking-tight">
              {category.name}
            </h1>
            <p className="text-muted-foreground">{category.description}</p>
          </div>
        </div>
      </div>

      {readings.length === 0 ? (
        <div className="rounded-lg border border-dashed p-8 text-center">
          <p className="text-muted-foreground">
            No readings yet for this category.
          </p>
        </div>
      ) : (
        <div className="space-y-1">
          {readings.map((r) => {
            const status = classifyBiomarker(r.value, {
              conventional_low: r.conventional_low,
              conventional_high: r.conventional_high,
              optimal_low: r.optimal_low,
              optimal_high: r.optimal_high,
            });
            const history =
              readingsByBiomarker[r.biomarker_type_id] ?? [];

            return (
              <Link
                key={r.reading_id}
                href={`/biomarkers/${r.biomarker_slug}`}
                className="flex items-center gap-4 rounded-lg border p-3 transition-colors hover:bg-accent"
              >
                <div className="w-[140px] shrink-0">
                  <div className="truncate text-sm font-medium">{r.biomarker_name}</div>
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
                  <BiomarkerStatusBadge status={status} />
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
