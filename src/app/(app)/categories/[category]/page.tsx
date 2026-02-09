import { notFound } from "next/navigation";
import { getCategoryBySlug } from "@/lib/categories";
import { createClient } from "@/lib/supabase/server";
import { getLatestReadings } from "@/lib/queries";
import { classifyBiomarker } from "@/lib/classification";
import { BiomarkerStatusBadge } from "@/components/biomarker-status-badge";
import { RangeIndicatorBar } from "@/components/range-indicator-bar";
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
  if (user) {
    try {
      const all = await getLatestReadings(supabase, user.id);
      readings = all.filter((r) => r.category === slug);
    } catch {
      // Function may not exist yet
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <Link
          href="/dashboard"
          className="mb-4 flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          Back to dashboard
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

            return (
              <Link
                key={r.reading_id}
                href={`/biomarkers/${r.biomarker_slug}`}
                className="flex items-center gap-4 rounded-lg border p-3 transition-colors hover:bg-accent"
              >
                <div className="min-w-[180px]">
                  <div className="text-sm font-medium">{r.biomarker_name}</div>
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
      )}
    </div>
  );
}
