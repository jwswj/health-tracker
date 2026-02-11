import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  getBiomarkerBySlug,
  getReadingsForBiomarker,
  getReferenceRanges,
  getUserProfile,
} from "@/lib/queries";
import { classifyBiomarker } from "@/lib/classification";
import { getCategoryBySlug } from "@/lib/categories";
import { BiomarkerStatusBadge } from "@/components/biomarker-status-badge";
import { RangeIndicatorBar } from "@/components/range-indicator-bar";
import { TrendLineChart } from "@/components/trend-line-chart";
import { BiomarkerAiAssessment } from "@/components/biomarker-ai-assessment";
import {
  Card,
  CardContent,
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
import { calculateRetestInfo, getUrgencyLabel, getUrgencyColor } from "@/lib/retest-schedule";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default async function BiomarkerDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) notFound();

  const biomarker = await getBiomarkerBySlug(supabase, slug);
  if (!biomarker) notFound();

  const [readings, profile] = await Promise.all([
    getReadingsForBiomarker(supabase, user.id, biomarker.id),
    getUserProfile(supabase, user.id),
  ]);

  const ranges = await getReferenceRanges(
    supabase,
    biomarker.id,
    profile?.sex
  );

  const range = ranges[0];
  const category = getCategoryBySlug(biomarker.category);
  const latestReading = readings.length > 0 ? readings[readings.length - 1] : null;

  const latestStatus = latestReading && range
    ? classifyBiomarker(latestReading.value, {
        conventional_low: range.conventional_low,
        conventional_high: range.conventional_high,
        optimal_low: range.optimal_low,
        optimal_high: range.optimal_high,
      })
    : null;

  const retestInfo = latestReading
    ? calculateRetestInfo(latestReading.recorded_at, biomarker.retest_interval_days)
    : null;

  const chartData = readings.map((r) => ({
    date: new Date(r.recorded_at),
    value: r.value,
  }));

  return (
    <div className="space-y-8">
      {/* Back link + Header */}
      <div>
        <Link
          href="/biomarkers"
          className="mb-4 flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          Back to biomarkers
        </Link>
        <div className="flex items-center gap-3">
          {category && (
            <category.icon className={`size-8 ${category.color}`} />
          )}
          <div>
            <h1 className="text-3xl font-bold tracking-tight">
              {biomarker.name}
            </h1>
            <p className="text-muted-foreground">
              {biomarker.description ?? category?.description}
            </p>
          </div>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Latest Value</CardTitle>
          </CardHeader>
          <CardContent>
            {latestReading ? (
              <div className="flex items-center gap-3">
                <span className="text-2xl font-bold">
                  {latestReading.value} {biomarker.default_unit}
                </span>
                {latestStatus && <BiomarkerStatusBadge status={latestStatus} />}
              </div>
            ) : (
              <span className="text-2xl font-bold text-muted-foreground">--</span>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Reference Range</CardTitle>
          </CardHeader>
          <CardContent>
            {range ? (
              <div className="space-y-1 text-sm">
                {range.optimal_low != null && range.optimal_high != null && (
                  <div>
                    Optimal:{" "}
                    <span className="font-medium">
                      {range.optimal_low}–{range.optimal_high} {biomarker.default_unit}
                    </span>
                  </div>
                )}
                {range.conventional_low != null && range.conventional_high != null && (
                  <div className="text-muted-foreground">
                    Conventional:{" "}
                    {range.conventional_low}–{range.conventional_high} {biomarker.default_unit}
                  </div>
                )}
              </div>
            ) : (
              <span className="text-sm text-muted-foreground">No ranges available</span>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Re-test Schedule</CardTitle>
          </CardHeader>
          <CardContent>
            {retestInfo ? (
              <div>
                <Badge variant="outline" className={getUrgencyColor(retestInfo.urgency)}>
                  {getUrgencyLabel(retestInfo.urgency)}
                </Badge>
                <p className="mt-1 text-xs text-muted-foreground">
                  {retestInfo.daysUntilDue > 0
                    ? `Due in ${retestInfo.daysUntilDue} days`
                    : `${Math.abs(retestInfo.daysUntilDue)} days overdue`}
                </p>
              </div>
            ) : (
              <span className="text-sm text-muted-foreground">No readings yet</span>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Range indicator bar */}
      {latestReading && range && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Current Position</CardTitle>
          </CardHeader>
          <CardContent>
            <RangeIndicatorBar
              value={latestReading.value}
              unit={biomarker.default_unit}
              conventionalLow={range.conventional_low}
              conventionalHigh={range.conventional_high}
              optimalLow={range.optimal_low}
              optimalHigh={range.optimal_high}
            />
          </CardContent>
        </Card>
      )}

      <BiomarkerAiAssessment slug={slug} />

      {/* Trend chart */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-medium">Trend Over Time</CardTitle>
        </CardHeader>
        <CardContent>
          <TrendLineChart
            data={chartData}
            unit={biomarker.default_unit}
            optimalLow={range?.optimal_low}
            optimalHigh={range?.optimal_high}
            conventionalLow={range?.conventional_low}
            conventionalHigh={range?.conventional_high}
          />
        </CardContent>
      </Card>

      {/* History table */}
      {readings.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium">Reading History</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Value</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Source</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {[...readings].reverse().map((r) => {
                  const status = range
                    ? classifyBiomarker(r.value, {
                        conventional_low: range.conventional_low,
                        conventional_high: range.conventional_high,
                        optimal_low: range.optimal_low,
                        optimal_high: range.optimal_high,
                      })
                    : null;

                  return (
                    <TableRow key={r.id}>
                      <TableCell>
                        {format(new Date(r.recorded_at), "d MMM yyyy")}
                      </TableCell>
                      <TableCell className="font-mono">
                        {r.value} {r.unit}
                      </TableCell>
                      <TableCell>
                        {status && <BiomarkerStatusBadge status={status} />}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {r.source?.replace("_", " ") ?? "—"}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
