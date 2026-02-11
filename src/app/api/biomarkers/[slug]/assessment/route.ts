import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  getBiomarkerBySlug,
  getBiomarkerAssessmentForReading,
  getReadingsForBiomarker,
  getReferenceRanges,
  getUserProfile,
} from "@/lib/queries";
import { classifyBiomarker } from "@/lib/classification";
import { generateBiomarkerAssessment } from "@/lib/openai-assessment";
import type { BiomarkerAssessmentContent } from "@/lib/types";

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

function computeTrend(latestValue: number, previousValue: number | null) {
  if (previousValue == null) {
    return {
      direction: "insufficient_data" as const,
      delta: null,
      deltaPercent: null,
    };
  }

  const delta = Number((latestValue - previousValue).toFixed(4));
  const deltaPercent =
    previousValue !== 0
      ? Number((((latestValue - previousValue) / previousValue) * 100).toFixed(2))
      : null;

  if (Math.abs(delta) < 0.0001) {
    return { direction: "flat" as const, delta, deltaPercent };
  }

  return {
    direction: delta > 0 ? ("up" as const) : ("down" as const),
    delta,
    deltaPercent,
  };
}

function isUndefinedTableError(error: unknown): boolean {
  if (typeof error !== "object" || error === null || !("code" in error)) {
    return false;
  }

  const code = (error as { code?: string }).code;
  return (
    code === "42P01" || // postgres undefined_table
    code === "PGRST205" // postgrest relation not found
  );
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const biomarker = await getBiomarkerBySlug(supabase, slug);
  if (!biomarker) {
    return NextResponse.json({ error: "Biomarker not found" }, { status: 404 });
  }

  const [readings, profile] = await Promise.all([
    getReadingsForBiomarker(supabase, user.id, biomarker.id),
    getUserProfile(supabase, user.id),
  ]);

  const [{ data: surgeriesData, error: surgeriesError }, { data: medicationsData, error: medicationsError }] =
    await Promise.all([
      supabase
        .from("profile_surgeries")
        .select(
          "procedure_name, body_part, actions_taken, surgery_date, surgeon_name, facility_name, notes"
        )
        .eq("user_id", user.id)
        .order("surgery_date", { ascending: false }),
      supabase
        .from("profile_medications")
        .select(
          "medication_name, start_date, end_date, is_current, dose, frequency, recommended_by, recommendation_source, recommendation_location, notes"
        )
        .eq("user_id", user.id)
        .order("start_date", { ascending: false }),
    ]);

  const surgeries =
    surgeriesError && surgeriesError.code === "42P01"
      ? []
      : (surgeriesData ?? []).map((surgery) => ({
          procedure: surgery.procedure_name,
          bodyPart: surgery.body_part,
          actionsTaken: surgery.actions_taken,
          date: surgery.surgery_date,
          surgeon: surgery.surgeon_name,
          location: surgery.facility_name,
          notes: surgery.notes,
        }));

  const medications =
    medicationsError && medicationsError.code === "42P01"
      ? []
      : (medicationsData ?? []).map((medication) => ({
          name: medication.medication_name,
          startDate: medication.start_date,
          endDate: medication.end_date,
          isCurrent: medication.is_current,
          dose: medication.dose,
          frequency: medication.frequency,
          recommendedBy: medication.recommended_by,
          recommendationSource: medication.recommendation_source ?? "unknown",
          recommendationLocation: medication.recommendation_location,
          notes: medication.notes,
        }));

  if (readings.length === 0) {
    return NextResponse.json({
      assessment: null,
      context: { reason: "No readings available yet for this biomarker." },
    });
  }

  const ranges = await getReferenceRanges(supabase, biomarker.id, profile?.sex);
  const range = ranges[0] ?? null;

  const latestReading = readings[readings.length - 1];
  const previousReading = readings.length > 1 ? readings[readings.length - 2] : null;

  const statusFor = (value: number) => {
    if (!range) return null;
    return classifyBiomarker(value, {
      conventional_low: range.conventional_low,
      conventional_high: range.conventional_high,
      optimal_low: range.optimal_low,
      optimal_high: range.optimal_high,
    });
  };

  const trend = computeTrend(latestReading.value, previousReading?.value ?? null);

  try {
    let assessment: BiomarkerAssessmentContent | null = null;
    let cached = false;

    try {
      const existing = await getBiomarkerAssessmentForReading(
        supabase,
        user.id,
        biomarker.id,
        latestReading.id
      );
      if (existing) {
        assessment = existing.assessment_content as BiomarkerAssessmentContent;
        cached = true;
      }
    } catch (cacheReadError) {
      if (!isUndefinedTableError(cacheReadError)) {
        throw cacheReadError;
      }
    }

    if (!assessment) {
      assessment = await generateBiomarkerAssessment({
        biomarker: {
          name: biomarker.name,
          slug: biomarker.slug,
          category: biomarker.category,
          defaultUnit: biomarker.default_unit,
          description: biomarker.description,
          retestIntervalDays: biomarker.retest_interval_days,
        },
        member: {
          ageYears: calculateAge(profile?.date_of_birth),
          sex: profile?.sex ?? null,
          previousSurgeries: profile?.previous_surgeries ?? null,
          currentMedications: profile?.current_medications ?? null,
          chronicConditions: profile?.chronic_conditions ?? null,
          allergies: profile?.allergies ?? null,
          surgeries,
          medications,
        },
        latest: {
          value: latestReading.value,
          unit: latestReading.unit,
          recordedAt: latestReading.recorded_at,
          status: statusFor(latestReading.value),
        },
        previous: previousReading
          ? {
              value: previousReading.value,
              unit: previousReading.unit,
              recordedAt: previousReading.recorded_at,
              status: statusFor(previousReading.value),
            }
          : null,
        trend,
        ranges: range
          ? {
              conventionalLow: range.conventional_low,
              conventionalHigh: range.conventional_high,
              optimalLow: range.optimal_low,
              optimalHigh: range.optimal_high,
            }
          : null,
        history: readings.slice(-12).map((reading) => ({
          recordedAt: reading.recorded_at,
          value: reading.value,
          unit: reading.unit,
          status: statusFor(reading.value),
        })),
      });

      const { error: cacheWriteError } = await supabase
        .from("biomarker_assessments")
        .upsert(
          {
            user_id: user.id,
            biomarker_type_id: biomarker.id,
            latest_reading_id: latestReading.id,
            assessment_content: assessment,
            model_used: assessment.model,
          },
          { onConflict: "user_id,biomarker_type_id,latest_reading_id" }
        );

      if (cacheWriteError && !isUndefinedTableError(cacheWriteError)) {
        console.error("Failed to cache biomarker assessment:", cacheWriteError);
      }
    }

    return NextResponse.json({
      assessment,
      cached,
      context: {
        latestValue: latestReading.value,
        latestUnit: latestReading.unit,
        latestRecordedAt: latestReading.recorded_at,
        latestStatus: statusFor(latestReading.value),
        trend,
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Failed to generate assessment",
      },
      { status: 500 }
    );
  }
}
