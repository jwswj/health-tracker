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
      <div className="border border-black/70 bg-background/70 p-6">
        <div className="flex items-center gap-2 text-muted-foreground">
          <Loader2 className="size-5 animate-spin" />
          <span className="text-sm font-medium uppercase tracking-[0.08em]">
            Generating AI health summary...
          </span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="border border-[#9b7058] bg-[#f1e2d5] p-4">
        <p className="text-sm text-[#513423]">{error}</p>
      </div>
    );
  }

  if (!summary) return null;

  return (
    <div className="space-y-4 border border-black/70 bg-background/70 p-6">
      <div className="flex items-center gap-2">
        <Sparkles className="size-5 text-[#4f6a85]" />
        <h2 className="text-lg font-semibold uppercase tracking-[0.06em]">
          AI Health Summary
        </h2>
        <span className="ml-auto text-xs font-medium uppercase tracking-[0.1em] text-muted-foreground">
          {Math.round(summary.confidence * 100)}% confidence
        </span>
      </div>

      <p className="text-sm leading-relaxed">{summary.overview}</p>

      {summary.keyFindings.length > 0 && (
        <div>
          <h3 className="mb-1.5 text-sm font-medium uppercase tracking-[0.08em]">
            Key Findings
          </h3>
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
        <div className="border border-[#9b7058] bg-[#f1e2d5] p-3">
          <div className="mb-1.5 flex items-center gap-1.5">
            <AlertTriangle className="size-4 text-[#7b503c]" />
            <h3 className="text-sm font-medium uppercase tracking-[0.08em] text-[#513423]">
              Areas of Concern
            </h3>
          </div>
          <ul className="space-y-1">
            {summary.areasOfConcern.map((concern, i) => (
              <li key={i} className="text-sm text-[#5d3f2f]">
                {concern}
              </li>
            ))}
          </ul>
        </div>
      )}

      {summary.positiveNotes.length > 0 && (
        <div className="border border-[#7f8da0] bg-[#dce4ee] p-3">
          <div className="mb-1.5 flex items-center gap-1.5">
            <CheckCircle2 className="size-4 text-[#32475f]" />
            <h3 className="text-sm font-medium uppercase tracking-[0.08em] text-[#32475f]">
              Positive Notes
            </h3>
          </div>
          <ul className="space-y-1">
            {summary.positiveNotes.map((note, i) => (
              <li key={i} className="text-sm text-[#32475f]">
                {note}
              </li>
            ))}
          </ul>
        </div>
      )}

      {summary.recommendations.length > 0 && (
        <div>
          <div className="mb-1.5 flex items-center gap-1.5">
            <Lightbulb className="size-4 text-[#6f5c72]" />
            <h3 className="text-sm font-medium uppercase tracking-[0.08em]">
              Recommendations
            </h3>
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
