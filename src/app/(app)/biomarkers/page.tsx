import { createClient } from "@/lib/supabase/server";
import { getLatestReadings } from "@/lib/queries";
import { classifyBiomarker } from "@/lib/classification";
import { BiomarkerStatusBadge } from "@/components/biomarker-status-badge";
import { RangeIndicatorBar } from "@/components/range-indicator-bar";
import { getCategoryBySlug } from "@/lib/categories";
import { format } from "date-fns";
import Link from "next/link";

export default async function BiomarkersPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let readings: Awaited<ReturnType<typeof getLatestReadings>> = [];
  if (user) {
    try {
      readings = await getLatestReadings(supabase, user.id);
    } catch {
      // Function may not exist yet
    }
  }

  // Group by category
  const byCategory: Record<string, typeof readings> = {};
  for (const r of readings) {
    if (!byCategory[r.category]) byCategory[r.category] = [];
    byCategory[r.category].push(r);
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Biomarkers</h1>
        <p className="text-muted-foreground">
          All your tracked biomarkers with latest readings
        </p>
      </div>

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
                  const status = classifyBiomarker(r.value, {
                    conventional_low: r.conventional_low,
                    conventional_high: r.conventional_high,
                    optimal_low: r.optimal_low,
                    optimal_high: r.optimal_high,
                  });

                  return (
                    <Link
                      key={r.reading_id}
                      href={`/biomarkers/${r.biomarker_slug}`}
                      className="flex items-center gap-4 rounded-lg border p-3 transition-colors hover:bg-accent"
                    >
                      <div className="min-w-[180px]">
                        <div className="text-sm font-medium">
                          {r.biomarker_name}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {format(new Date(r.recorded_at), "d MMM yyyy")}
                        </div>
                      </div>
                      <div className="min-w-[80px] text-right text-sm font-mono">
                        {r.value} {r.unit}
                      </div>
                      <div className="flex-1">
                        <RangeIndicatorBar
                          value={r.value}
                          unit={r.unit}
                          conventionalLow={r.conventional_low}
                          conventionalHigh={r.conventional_high}
                          optimalLow={r.optimal_low}
                          optimalHigh={r.optimal_high}
                        />
                      </div>
                      <BiomarkerStatusBadge status={status} />
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}
