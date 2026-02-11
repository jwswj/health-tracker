import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  getLatestReadings,
  getLatestHealthSummary,
  getUserProfile,
} from "@/lib/queries";
import { classifyBiomarker } from "@/lib/classification";
import { computeHealthSummaryFingerprint } from "@/lib/health-summary-fingerprint";
import { generateHealthSummary } from "@/lib/openai-health-summary";
import type { HealthSummaryContent } from "@/lib/types";

function calculateAge(dateOfBirth: string | null | undefined) {
  if (!dateOfBirth) return null;
  const birthDate = new Date(dateOfBirth);
  if (Number.isNaN(birthDate.getTime())) return null;

  const now = new Date();
  let age = now.getFullYear() - birthDate.getFullYear();
  const monthDiff = now.getMonth() - birthDate.getMonth();
  const dayDiff = now.getDate() - birthDate.getDate();

  if (monthDiff < 0 || (monthDiff === 0 && dayDiff < 0)) {
    age -= 1;
  }

  return age >= 0 ? age : null;
}

export async function POST() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [readings, profile] = await Promise.all([
    getLatestReadings(supabase, user.id),
    getUserProfile(supabase, user.id),
  ]);

  if (readings.length === 0) {
    return NextResponse.json({ summary: null });
  }

  const fingerprint = computeHealthSummaryFingerprint(
    readings,
    profile?.updated_at ?? null
  );

  // Check if we already have a summary with this fingerprint
  const existing = await getLatestHealthSummary(supabase, user.id);
  if (existing && existing.input_fingerprint === fingerprint) {
    return NextResponse.json({
      summary: existing.summary_content as HealthSummaryContent,
      cached: true,
    });
  }

  // Classify all readings
  const classifiedReadings = readings.map((r) => ({
    name: r.biomarker_name,
    category: r.category,
    value: r.value,
    unit: r.unit,
    recordedAt: r.recorded_at,
    status: classifyBiomarker(r.value, {
      conventional_low: r.conventional_low,
      conventional_high: r.conventional_high,
      optimal_low: r.optimal_low,
      optimal_high: r.optimal_high,
    }),
  }));

  try {
    const result = await generateHealthSummary({
      readings: classifiedReadings,
      member: {
        ageYears: calculateAge(profile?.date_of_birth),
        sex: profile?.sex ?? null,
        genderIdentity: profile?.gender_identity ?? null,
        chronicConditions: profile?.chronic_conditions ?? null,
        allergies: profile?.allergies ?? null,
      },
    });

    // Store in DB
    const { error: insertError } = await supabase
      .from("health_summaries")
      .insert({
        user_id: user.id,
        input_fingerprint: fingerprint,
        summary_content: result.content,
        model_used: result.model,
      });

    if (insertError) {
      console.error("Failed to store health summary:", insertError);
    }

    return NextResponse.json({
      summary: result.content,
      cached: false,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to generate health summary",
      },
      { status: 500 }
    );
  }
}
