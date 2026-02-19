import { createClient } from "@/lib/supabase/server";
import {
  getTimelineEvents,
  getUserMedications,
  getUserDocuments,
  getDocumentReportDates,
  getHealthSummaries,
} from "@/lib/queries";
import { aggregateTimeline } from "@/lib/timeline-aggregator";
import { TimelineEntryCard } from "@/components/timeline/timeline-entry-card";
import { TimelineBackgroundIntake } from "@/components/timeline/timeline-background-intake";
import { cn } from "@/lib/utils";
import Link from "next/link";
import type { TimelineEntryKind } from "@/lib/types";

type FilterValue =
  | "all"
  | "surgery"
  | "doctor_visit"
  | "specialist_visit"
  | "er_hospital"
  | "imaging"
  | "lab_report"
  | "medical_report"
  | "medication"
  | "health_summary";

const filterOptions: { value: FilterValue; label: string }[] = [
  { value: "all", label: "All" },
  { value: "surgery", label: "Surgeries" },
  { value: "doctor_visit", label: "Doctor Visits" },
  { value: "specialist_visit", label: "Specialist" },
  { value: "er_hospital", label: "ER / Hospital" },
  { value: "imaging", label: "Imaging" },
  { value: "lab_report", label: "Lab Reports" },
  { value: "medical_report", label: "Medical Reports" },
  { value: "medication", label: "Medications" },
  { value: "health_summary", label: "Summaries" },
];

function matchesFilter(
  source: TimelineEntryKind,
  eventType: string,
  filter: FilterValue
): boolean {
  switch (filter) {
    case "all":
      return source !== "health_summary";
    case "health_summary":
      return source === "health_summary";
    case "surgery":
      return source === "surgery" || eventType === "procedure";
    case "doctor_visit":
      return eventType === "doctor_visit";
    case "specialist_visit":
      return eventType === "specialist_visit";
    case "er_hospital":
      return eventType === "er_visit" || eventType === "hospital_admission";
    case "imaging":
      return eventType === "imaging";
    case "lab_report":
      return source === "lab_report";
    case "medical_report":
      return source === "medical_report";
    case "medication":
      return source === "medication_start" || source === "medication_end";
    default:
      return true;
  }
}

export default async function TimelinePage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string }>;
}) {
  const { filter: rawFilter } = await searchParams;
  const filter: FilterValue = filterOptions.some((o) => o.value === rawFilter)
    ? (rawFilter as FilterValue)
    : "all";

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return (
      <div className="rounded-lg border border-dashed p-8 text-center">
        <p className="text-muted-foreground">Sign in to view your timeline.</p>
      </div>
    );
  }

  let allEntries: Awaited<ReturnType<typeof aggregateTimeline>> = [];
  try {
    const [events, medications, documents, documentDates, healthSummaries] = await Promise.all([
      getTimelineEvents(supabase, user.id),
      getUserMedications(supabase, user.id),
      getUserDocuments(supabase, user.id),
      getDocumentReportDates(supabase, user.id),
      getHealthSummaries(supabase, user.id).catch(() => []),
    ]);
    allEntries = aggregateTimeline({ events, medications, documents, documentDates, healthSummaries });
  } catch {
    // Tables may not exist yet
  }

  const filtered = allEntries.filter((entry) =>
    matchesFilter(entry.source, entry.eventType, filter)
  );

  // Group by year
  const byYear: Record<string, typeof filtered> = {};
  for (const entry of filtered) {
    const year = entry.date.slice(0, 4);
    if (!byYear[year]) byYear[year] = [];
    byYear[year].push(entry);
  }

  const years = Object.keys(byYear).sort((a, b) => b.localeCompare(a));

  // Counts per filter
  const counts: Record<FilterValue, number> = {
    all: allEntries.filter((e) => e.source !== "health_summary").length,
    surgery: allEntries.filter((e) => matchesFilter(e.source, e.eventType, "surgery")).length,
    doctor_visit: allEntries.filter((e) => matchesFilter(e.source, e.eventType, "doctor_visit")).length,
    specialist_visit: allEntries.filter((e) => matchesFilter(e.source, e.eventType, "specialist_visit")).length,
    er_hospital: allEntries.filter((e) => matchesFilter(e.source, e.eventType, "er_hospital")).length,
    imaging: allEntries.filter((e) => matchesFilter(e.source, e.eventType, "imaging")).length,
    lab_report: allEntries.filter((e) => matchesFilter(e.source, e.eventType, "lab_report")).length,
    medical_report: allEntries.filter((e) => matchesFilter(e.source, e.eventType, "medical_report")).length,
    medication: allEntries.filter((e) => matchesFilter(e.source, e.eventType, "medication")).length,
    health_summary: allEntries.filter((e) => matchesFilter(e.source, e.eventType, "health_summary")).length,
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Timeline</h1>
        <p className="text-muted-foreground">
          Your complete medical history in reverse chronological order
        </p>
      </div>

      <TimelineBackgroundIntake />

      {allEntries.length > 0 && (
        <div className="flex gap-2 flex-wrap">
          {filterOptions.map((opt) => {
            const count = counts[opt.value];
            if (count === 0 && opt.value !== "all") return null;
            return (
              <Link
                key={opt.value}
                href={
                  opt.value === "all"
                    ? "/timeline"
                    : `/timeline?filter=${opt.value}`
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
                  {count}
                </span>
              </Link>
            );
          })}
        </div>
      )}

      {allEntries.length === 0 ? (
        <div className="rounded-lg border border-dashed p-8 text-center space-y-3">
          <p className="text-muted-foreground">
            No events on your timeline yet.
          </p>
          <p className="text-sm text-muted-foreground">
            Use <strong>Add to Timeline (AI Intake)</strong> above to capture surgeries,
            medications, visits, and imaging in one flow, and uploaded{" "}
            <Link href="/documents" className="text-primary underline">
              Documents
            </Link>{" "}
            will also appear here.
          </p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-lg border border-dashed p-8 text-center">
          <p className="text-muted-foreground">
            No events match this filter.
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          {years.map((year) => (
            <div key={year}>
              <h2 className="mb-4 text-lg font-semibold text-muted-foreground">
                {year}
              </h2>
              <div className="relative border-l-2 border-muted pl-0 ml-4">
                {byYear[year].map((entry) => (
                  <div key={entry.id} className="relative -ml-4">
                    <TimelineEntryCard entry={entry} />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
