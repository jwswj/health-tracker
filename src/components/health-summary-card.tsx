"use client";

import { useEffect, useState } from "react";
import {
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  Lightbulb,
  Loader2,
} from "lucide-react";
import type { HealthSummaryContent } from "@/lib/types";

type Props = {
  cachedSummary: HealthSummaryContent | null;
  needsGeneration: boolean;
  hasReadings: boolean;
};

export function HealthSummaryCard({
  cachedSummary,
  needsGeneration,
  hasReadings,
}: Props) {
  const [summary, setSummary] = useState<HealthSummaryContent | null>(
    cachedSummary
  );
  const [loading, setLoading] = useState(
    needsGeneration && hasReadings && !cachedSummary
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!needsGeneration || !hasReadings || summary) return;

    let cancelled = false;

    fetch("/api/health-summary", { method: "POST" })
      .then(async (res) => {
        if (!res.ok) {
          const data = await res.json();
          throw new Error(data.error || "Failed to generate summary");
        }
        return res.json();
      })
      .then((data) => {
        if (!cancelled && data.summary) {
          setSummary(data.summary);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Something went wrong");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [needsGeneration, hasReadings, summary]);

  if (!hasReadings) return null;

  if (loading) {
    return (
      <div className="rounded-lg border bg-card p-6">
        <div className="flex items-center gap-2 text-muted-foreground">
          <Loader2 className="size-5 animate-spin" />
          <span className="text-sm font-medium">
            Generating AI health summary...
          </span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4">
        <p className="text-sm text-destructive">{error}</p>
      </div>
    );
  }

  if (!summary) return null;

  return (
    <div className="rounded-lg border bg-card p-6 space-y-4">
      <div className="flex items-center gap-2">
        <Sparkles className="size-5 text-amber-500" />
        <h2 className="text-lg font-semibold">AI Health Summary</h2>
        <span className="ml-auto text-xs text-muted-foreground">
          {Math.round(summary.confidence * 100)}% confidence
        </span>
      </div>

      <p className="text-sm leading-relaxed">{summary.overview}</p>

      {summary.keyFindings.length > 0 && (
        <div>
          <h3 className="text-sm font-medium mb-1.5">Key Findings</h3>
          <ul className="space-y-1">
            {summary.keyFindings.map((finding, i) => (
              <li key={i} className="flex gap-2 text-sm">
                <span className="mt-0.5 shrink-0 text-muted-foreground">&bull;</span>
                <span>{finding}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {summary.areasOfConcern.length > 0 && (
        <div className="rounded-md bg-amber-500/10 p-3">
          <div className="flex items-center gap-1.5 mb-1.5">
            <AlertTriangle className="size-4 text-amber-600 dark:text-amber-400" />
            <h3 className="text-sm font-medium text-amber-700 dark:text-amber-300">
              Areas of Concern
            </h3>
          </div>
          <ul className="space-y-1">
            {summary.areasOfConcern.map((concern, i) => (
              <li key={i} className="text-sm text-amber-800 dark:text-amber-200">
                {concern}
              </li>
            ))}
          </ul>
        </div>
      )}

      {summary.positiveNotes.length > 0 && (
        <div className="rounded-md bg-emerald-500/10 p-3">
          <div className="flex items-center gap-1.5 mb-1.5">
            <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />
            <h3 className="text-sm font-medium text-emerald-700 dark:text-emerald-300">
              Positive Notes
            </h3>
          </div>
          <ul className="space-y-1">
            {summary.positiveNotes.map((note, i) => (
              <li key={i} className="text-sm text-emerald-800 dark:text-emerald-200">
                {note}
              </li>
            ))}
          </ul>
        </div>
      )}

      {summary.recommendations.length > 0 && (
        <div>
          <div className="flex items-center gap-1.5 mb-1.5">
            <Lightbulb className="size-4 text-blue-500" />
            <h3 className="text-sm font-medium">Recommendations</h3>
          </div>
          <ul className="space-y-1">
            {summary.recommendations.map((rec, i) => (
              <li key={i} className="flex gap-2 text-sm">
                <span className="mt-0.5 shrink-0 text-muted-foreground">{i + 1}.</span>
                <span>{rec}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
