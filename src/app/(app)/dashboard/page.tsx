import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { categories } from "@/lib/categories";
import { createClient } from "@/lib/supabase/server";
import { getLatestReadings } from "@/lib/queries";
import { classifyBiomarker, type BiomarkerStatus } from "@/lib/classification";
import { calculateRetestInfo, getUrgencyLabel, getUrgencyColor } from "@/lib/retest-schedule";
import { BiomarkerStatusBadge } from "@/components/biomarker-status-badge";
import Link from "next/link";

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let readings: Awaited<ReturnType<typeof getLatestReadings>> = [];
  if (user) {
    try {
      readings = await getLatestReadings(supabase, user.id);
    } catch {
      // Function may not exist yet (seed not run)
    }
  }

  // Count statuses
  const statusCounts = { optimal: 0, suboptimal: 0, "out-of-range": 0 };
  const readingsByCategory: Record<string, typeof readings> = {};
  const alerts: { name: string; slug: string; urgency: string; urgencyColor: string; label: string }[] = [];

  for (const r of readings) {
    const status = classifyBiomarker(r.value, {
      conventional_low: r.conventional_low,
      conventional_high: r.conventional_high,
      optimal_low: r.optimal_low,
      optimal_high: r.optimal_high,
    });
    statusCounts[status]++;

    if (!readingsByCategory[r.category]) {
      readingsByCategory[r.category] = [];
    }
    readingsByCategory[r.category].push(r);

    // Check retest schedule (use biomarker_types retest_interval_days default of 365 for now)
    const retest = calculateRetestInfo(r.recorded_at, 365);
    if (retest.urgency === "overdue" || retest.urgency === "due-soon") {
      alerts.push({
        name: r.biomarker_name,
        slug: r.biomarker_slug,
        urgency: retest.urgency,
        urgencyColor: getUrgencyColor(retest.urgency),
        label: getUrgencyLabel(retest.urgency),
      });
    }
  }

  const totalReadings = readings.length;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-muted-foreground">
          Overview of your health biomarkers
        </p>
      </div>

      {/* Stats summary */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Optimal</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-optimal">
              {totalReadings > 0 ? statusCounts.optimal : "--"}
            </div>
            <p className="text-xs text-muted-foreground">biomarkers</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Suboptimal</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-suboptimal">
              {totalReadings > 0 ? statusCounts.suboptimal : "--"}
            </div>
            <p className="text-xs text-muted-foreground">biomarkers</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Out of Range</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-out-of-range">
              {totalReadings > 0 ? statusCounts["out-of-range"] : "--"}
            </div>
            <p className="text-xs text-muted-foreground">biomarkers</p>
          </CardContent>
        </Card>
      </div>

      {/* Retest alerts */}
      {alerts.length > 0 && (
        <div>
          <h2 className="mb-4 text-xl font-semibold">Re-testing Alerts</h2>
          <div className="space-y-2">
            {alerts.map((alert) => (
              <Link
                key={alert.slug}
                href={`/biomarkers/${alert.slug}`}
                className="flex items-center justify-between rounded-lg border p-3 transition-colors hover:bg-accent"
              >
                <span className="font-medium">{alert.name}</span>
                <Badge
                  variant="outline"
                  className={alert.urgencyColor}
                >
                  {alert.label}
                </Badge>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Category grid */}
      <div>
        <h2 className="mb-4 text-xl font-semibold">Categories</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {categories.map((category) => {
            const catReadings = readingsByCategory[category.slug] ?? [];
            return (
              <Link
                key={category.slug}
                href={`/categories/${category.slug}`}
              >
                <Card className="transition-colors hover:bg-accent">
                  <CardHeader className="flex flex-row items-center gap-3 pb-2">
                    <category.icon className={`size-5 ${category.color}`} />
                    <CardTitle className="text-sm font-medium">
                      {category.name}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {catReadings.length > 0 ? (
                      <p className="text-xs text-muted-foreground">
                        {catReadings.length} biomarker{catReadings.length !== 1 ? "s" : ""} tracked
                      </p>
                    ) : (
                      <p className="text-xs text-muted-foreground line-clamp-2">
                        {category.description}
                      </p>
                    )}
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
