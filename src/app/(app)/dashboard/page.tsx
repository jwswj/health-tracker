import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { categories } from "@/lib/categories";
import { createClient } from "@/lib/supabase/server";
import { getLatestReadings } from "@/lib/queries";
import { classifyBiomarker } from "@/lib/classification";
import { calculateRetestInfo, getUrgencyLabel, getUrgencyColor } from "@/lib/retest-schedule";
import Link from "next/link";
import { Upload, FileText, Activity, ArrowRight } from "lucide-react";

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

      {totalReadings === 0 ? (
        /* Empty state - Getting started */
        <div className="space-y-6">
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center py-12 text-center">
              <Activity className="mb-4 size-12 text-muted-foreground" />
              <h2 className="mb-2 text-xl font-semibold">Welcome to Health Tracker</h2>
              <p className="mb-6 max-w-md text-sm text-muted-foreground">
                Upload your lab reports or health data to start tracking
                your biomarkers over time.
              </p>
              <div className="flex flex-wrap justify-center gap-3">
                <Button asChild>
                  <Link href="/upload">
                    <Upload className="mr-2 size-4" />
                    Upload Lab Report
                  </Link>
                </Button>
                <Button variant="outline" asChild>
                  <Link href="/upload">
                    <FileText className="mr-2 size-4" />
                    Import Apple Health
                  </Link>
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Category grid (always shown as preview) */}
          <div>
            <h2 className="mb-4 text-xl font-semibold">Categories</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {categories.map((category) => (
                <Link key={category.slug} href={`/categories/${category.slug}`}>
                  <Card className="transition-colors hover:bg-accent">
                    <CardHeader className="flex flex-row items-center gap-3 pb-2">
                      <category.icon className={`size-5 ${category.color}`} />
                      <CardTitle className="text-sm font-medium">
                        {category.name}
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p className="text-xs text-muted-foreground line-clamp-2">
                        {category.description}
                      </p>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          </div>
        </div>
      ) : (
        /* Full dashboard with data */
        <>
          {/* Stats summary */}
          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Optimal</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-optimal">
                  {statusCounts.optimal}
                </div>
                <p className="text-xs text-muted-foreground">
                  of {totalReadings} biomarkers
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Suboptimal</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-suboptimal">
                  {statusCounts.suboptimal}
                </div>
                <p className="text-xs text-muted-foreground">
                  of {totalReadings} biomarkers
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Out of Range</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-out-of-range">
                  {statusCounts["out-of-range"]}
                </div>
                <p className="text-xs text-muted-foreground">
                  of {totalReadings} biomarkers
                </p>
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
                    <Badge variant="outline" className={alert.urgencyColor}>
                      {alert.label}
                    </Badge>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Quick actions */}
          <div className="flex gap-3">
            <Button variant="outline" size="sm" asChild>
              <Link href="/upload">
                <Upload className="mr-2 size-4" />
                Upload New Report
              </Link>
            </Button>
            <Button variant="outline" size="sm" asChild>
              <Link href="/biomarkers">
                View All Biomarkers
                <ArrowRight className="ml-2 size-4" />
              </Link>
            </Button>
          </div>

          {/* Category grid */}
          <div>
            <h2 className="mb-4 text-xl font-semibold">Categories</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {categories.map((category) => {
                const catReadings = readingsByCategory[category.slug] ?? [];
                return (
                  <Link key={category.slug} href={`/categories/${category.slug}`}>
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
        </>
      )}
    </div>
  );
}
