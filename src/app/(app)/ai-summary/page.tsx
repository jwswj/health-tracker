import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import {
  getLatestHealthSummary,
  getLatestReadings,
  getUserProfile,
} from "@/lib/queries";
import { computeHealthSummaryFingerprint } from "@/lib/health-summary-fingerprint";
import { HealthSummaryCard } from "@/components/health-summary-card";
import type { HealthSummaryContent } from "@/lib/types";

export default async function AiSummaryPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let readings: Awaited<ReturnType<typeof getLatestReadings>> = [];
  let cachedSummary: HealthSummaryContent | null = null;
  let needsGeneration = false;

  if (user) {
    try {
      readings = await getLatestReadings(supabase, user.id);

      if (readings.length > 0) {
        const [latestSummary, profile] = await Promise.all([
          getLatestHealthSummary(supabase, user.id).catch(() => null),
          getUserProfile(supabase, user.id).catch(() => null),
        ]);

        const fingerprint = computeHealthSummaryFingerprint(
          readings,
          profile?.updated_at ?? null
        );

        if (latestSummary && latestSummary.input_fingerprint === fingerprint) {
          cachedSummary = latestSummary.summary_content;
        } else {
          needsGeneration = true;
        }
      }
    } catch {
      // Function may not exist yet
    }
  }

  return (
    <div className="space-y-10">
      <div className="border-b border-black/75 pb-4">
        <h1 className="text-3xl font-semibold uppercase tracking-[0.03em]">
          AI Summary
        </h1>
        <p className="mt-1 text-muted-foreground">
          Holistic AI-generated overview of your latest biomarker profile
        </p>
      </div>

      {readings.length === 0 ? (
        <div className="border border-black/65 bg-background/70 p-8 text-center">
          <p className="text-sm uppercase tracking-[0.08em] text-muted-foreground">
            No biomarker readings yet. Upload a lab report to generate your AI
            summary.
          </p>
          <Link
            href="/upload"
            className="mt-4 inline-flex items-center border border-black/65 px-3 py-2 text-[0.72rem] font-medium uppercase tracking-[0.1em] transition-colors hover:bg-black hover:text-white"
          >
            Upload a report
          </Link>
        </div>
      ) : (
        <HealthSummaryCard
          cachedSummary={cachedSummary}
          needsGeneration={needsGeneration}
          hasReadings={readings.length > 0}
        />
      )}
    </div>
  );
}
