"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

type Assessment = {
  summary: string;
  usefulness: string;
  rangePosition: string;
  trendAssessment: string;
  longevityFocus: string;
  actions: string[];
  followUpQuestions: string[];
  confidence: number;
  generatedAt: string;
  model: string;
};

type AssessmentPayload = {
  assessment: Assessment | null;
  context?: {
    reason?: string;
    latestStatus?: "optimal" | "suboptimal" | "out-of-range" | null;
  };
  error?: string;
};

type Props = {
  slug: string;
};

export function BiomarkerAiAssessment({ slug }: Props) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [payload, setPayload] = useState<AssessmentPayload | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadAssessment() {
      try {
        setLoading(true);
        setError(null);

        const response = await fetch(`/api/biomarkers/${encodeURIComponent(slug)}/assessment`, {
          method: "GET",
          cache: "no-store",
        });

        const data = (await response.json()) as AssessmentPayload;

        if (!response.ok) {
          throw new Error(data.error || "Failed to load assessment");
        }

        if (!cancelled) {
          setPayload(data);
        }
      } catch (requestError) {
        if (!cancelled) {
          setError(requestError instanceof Error ? requestError.message : "Failed to load assessment");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadAssessment();

    return () => {
      cancelled = true;
    };
  }, [slug]);

  return (
    <Card className="border-black/70 bg-background/70">
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-sm font-medium">AI GP Longevity Assessment</CardTitle>
          {payload?.assessment?.confidence != null && (
            <Badge variant="outline" className="text-xs">
              Confidence {(payload.assessment.confidence * 100).toFixed(0)}%
            </Badge>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {loading && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" />
            Generating assessment...
          </div>
        )}

        {!loading && error && (
          <p className="text-sm text-destructive">{error}</p>
        )}

        {!loading && !error && payload?.assessment == null && (
          <p className="text-sm text-muted-foreground">
            {payload?.context?.reason ?? "No assessment available."}
          </p>
        )}

        {!loading && !error && payload?.assessment && (
          <div className="space-y-4 text-sm">
            <div>
              <p className="font-medium">Summary</p>
              <p className="text-muted-foreground">{payload.assessment.summary}</p>
            </div>
            <div>
              <p className="font-medium">Why This Biomarker Matters</p>
              <p className="text-muted-foreground">{payload.assessment.usefulness}</p>
            </div>
            <div>
              <p className="font-medium">Current Position in Ranges</p>
              <p className="text-muted-foreground">{payload.assessment.rangePosition}</p>
            </div>
            <div>
              <p className="font-medium">Trend Assessment</p>
              <p className="text-muted-foreground">{payload.assessment.trendAssessment}</p>
            </div>
            <div>
              <p className="font-medium">Longevity Perspective</p>
              <p className="text-muted-foreground">{payload.assessment.longevityFocus}</p>
            </div>
            <div>
              <p className="font-medium">Suggested Actions</p>
              <ul className="list-disc pl-5 text-muted-foreground">
                {payload.assessment.actions.map((action) => (
                  <li key={action}>{action}</li>
                ))}
              </ul>
            </div>
            {payload.assessment.followUpQuestions.length > 0 && (
              <div>
                <p className="font-medium">Follow-up Questions for Your GP</p>
                <ul className="list-disc pl-5 text-muted-foreground">
                  {payload.assessment.followUpQuestions.map((question) => (
                    <li key={question}>{question}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
