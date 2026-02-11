import { NextRequest, NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { parseBackgroundIntake } from "@/lib/openai-background-intake";
import { isIsoDate, normalizeDateWithFallback } from "@/lib/date-utils";
import type { MedicationRecommendationSource } from "@/lib/types";

type IntakePayload = {
  backgroundText?: string;
  fullName?: string | null;
  dateOfBirth?: string | null;
  sex?: "male" | "female" | "other" | null;
  genderIdentity?: string | null;
  previewOnly?: boolean;
  autoSaveIfConfident?: boolean;
  forceSave?: boolean;
};

function compactList(values: Array<string | null | undefined>) {
  return values
    .map((value) => value?.trim())
    .filter((value): value is string => Boolean(value && value.length > 0));
}

function normalizeDateOfBirth(
  explicitDateOfBirth: string | null | undefined,
  parsedDateOfBirth: string | null | undefined
) {
  if (isIsoDate(explicitDateOfBirth)) return explicitDateOfBirth;
  if (isIsoDate(parsedDateOfBirth)) return parsedDateOfBirth;
  return null;
}

function cleanText(value: string | null | undefined) {
  const cleaned = value?.trim();
  return cleaned && cleaned.length > 0 ? cleaned : null;
}

function normalizeRecommendationSource(
  value: string | null | undefined
): MedicationRecommendationSource {
  if (value === "clinician" || value === "self" || value === "unknown") {
    return value;
  }
  return "unknown";
}

function hasKneeWithoutSide(values: Array<string | null | undefined>) {
  const combined = values.filter(Boolean).join(" ").toLowerCase();
  const kneeSignals = [
    "knee",
    "acl",
    "pcl",
    "meniscus",
    "meniscal",
    "lm root",
    "mosaicplasty",
  ];
  const hasKneeContext = kneeSignals.some((signal) => combined.includes(signal));
  if (!hasKneeContext) return false;
  return !/\b(left|right|bilateral|both)\b/.test(combined);
}

type NormalizedSurgery = {
  procedure: string;
  bodyPart: string | null;
  actionsTaken: string | null;
  surgeon: string | null;
  location: string | null;
  notes: string | null;
  date: string;
  dateSource: string;
};

type NormalizedMedication = {
  name: string;
  dose: string | null;
  frequency: string | null;
  recommendedBy: string | null;
  recommendationSource: MedicationRecommendationSource;
  recommendationLocation: string | null;
  startDate: string;
  startDateSource: string;
  endDate: string | null;
  endDateSource: string | null;
  isCurrent: boolean;
  notes: string | null;
};

type SurgeryRowForTimeline = {
  id: string;
  procedure_name: string;
  body_part: string | null;
  actions_taken: string | null;
  surgery_date: string;
  surgeon_name: string | null;
  facility_name: string | null;
  notes: string | null;
};

function buildFollowUpQuestions(
  surgeries: NormalizedSurgery[],
  medications: NormalizedMedication[]
) {
  const questions: string[] = [];
  const pushUnique = (question: string) => {
    if (!questions.includes(question)) {
      questions.push(question);
    }
  };

  for (const surgery of surgeries) {
    const label = surgery.procedure || "this surgery";
    const kneeNoSide = hasKneeWithoutSide([
      surgery.bodyPart,
      surgery.procedure,
      surgery.actionsTaken,
      surgery.notes,
    ]);

    if (kneeNoSide) {
      pushUnique(
        `For "${label}", was it your right knee, left knee, or both knees?`
      );
    } else if (!surgery.bodyPart) {
      pushUnique(`For "${label}", what body part was this surgery on?`);
    }

    if (!surgery.surgeon) {
      pushUnique(
        `For "${label}", who was the surgeon or treating doctor?`
      );
    }

    if (!surgery.location) {
      pushUnique(
        `For "${label}", where was it performed (hospital or clinic)?`
      );
    }
  }

  for (const medication of medications) {
    if (medication.recommendationSource === "unknown") {
      pushUnique(
        `For "${medication.name}", was it clinician-recommended or self-managed?`
      );
    }
    if (
      medication.recommendationSource === "clinician" &&
      !medication.recommendedBy
    ) {
      pushUnique(
        `For "${medication.name}", which doctor or clinician recommended it?`
      );
    }
  }

  return questions.slice(0, 8);
}

async function syncSurgeryTimelineEvents(
  supabase: SupabaseClient,
  userId: string,
  surgeries: SurgeryRowForTimeline[]
) {
  const { error: deleteError } = await supabase
    .from("timeline_events")
    .delete()
    .eq("user_id", userId)
    .eq("source", "profile_surgery");

  if (deleteError) {
    if (deleteError.code === "42P01") {
      return;
    }
    throw new Error(
      `Failed to sync surgery timeline events: ${deleteError.message}`
    );
  }

  if (surgeries.length === 0) {
    return;
  }

  const surgeryEvents = surgeries.map((surgery) => ({
    user_id: userId,
    event_type: "procedure",
    title: surgery.procedure_name,
    provider_name: surgery.surgeon_name,
    facility: surgery.facility_name,
    event_date: surgery.surgery_date,
    description: surgery.notes,
    source: "profile_surgery",
    metadata: {
      surgeryId: surgery.id,
      bodyPart: surgery.body_part,
      actionsTaken: surgery.actions_taken,
    },
  }));

  const { error: insertError } = await supabase
    .from("timeline_events")
    .insert(surgeryEvents);

  if (insertError) {
    if (insertError.code === "42P01") {
      return;
    }
    throw new Error(
      `Failed to sync surgery timeline events: ${insertError.message}`
    );
  }
}

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const payload = (await request.json()) as IntakePayload;
  const backgroundText = payload.backgroundText?.trim() ?? "";
  const previewOnly = payload.previewOnly ?? false;
  const autoSaveIfConfident = payload.autoSaveIfConfident ?? true;
  const forceSave = payload.forceSave ?? false;

  if (!backgroundText) {
    return NextResponse.json(
      { error: "backgroundText is required" },
      { status: 400 }
    );
  }

  try {
    const parsed = await parseBackgroundIntake(backgroundText);
    const warnings = [...parsed.unknowns];

    const normalizedSurgeries: NormalizedSurgery[] = parsed.surgeries
      .map((surgery) => {
        const normalized = normalizeDateWithFallback(
          surgery.date,
          `Surgery "${surgery.procedure || "Unnamed"}"`,
          warnings
        );
        const procedure = surgery.procedure.trim();
        const bodyPart = cleanText(surgery.bodyPart);
        const actionsTaken = cleanText(surgery.actionsTaken);

        if (procedure && !bodyPart) {
          warnings.push(`Surgery "${procedure}": body part missing.`);
        }
        if (procedure && !actionsTaken) {
          warnings.push(`Surgery "${procedure}": actions taken missing.`);
        }
        if (procedure && !cleanText(surgery.surgeon)) {
          warnings.push(`Surgery "${procedure}": surgeon/doctor missing.`);
        }
        if (procedure && !cleanText(surgery.location)) {
          warnings.push(`Surgery "${procedure}": hospital/clinic location missing.`);
        }
        if (
          procedure &&
          hasKneeWithoutSide([bodyPart, procedure, actionsTaken, surgery.notes])
        ) {
          warnings.push(`Surgery "${procedure}": specify right/left side for knee.`);
        }

        return {
          procedure,
          bodyPart,
          actionsTaken,
          surgeon: cleanText(surgery.surgeon),
          location: cleanText(surgery.location),
          notes: cleanText(surgery.notes),
          date: normalized.value,
          dateSource: normalized.source,
        };
      })
      .filter((surgery) => surgery.procedure.length > 0);

    const normalizedMedications: NormalizedMedication[] = parsed.medications
      .map((medication) => {
        const name = medication.name.trim();
        const recommendationSource = normalizeRecommendationSource(
          medication.recommendationSource
        );
        const normalizedStartDate = normalizeDateWithFallback(
          medication.startDate,
          `Medication "${name || "Unnamed"}" start date`,
          warnings
        );
        const normalizedEndDate = medication.isCurrent
          ? null
          : normalizeDateWithFallback(
              medication.endDate,
              `Medication "${name || "Unnamed"}" end date`,
              warnings
            );

        return {
          name,
          dose: cleanText(medication.dose),
          frequency: cleanText(medication.frequency),
          recommendedBy: cleanText(medication.recommendedBy),
          recommendationSource,
          recommendationLocation: cleanText(medication.recommendationLocation),
          startDate: normalizedStartDate.value,
          startDateSource: normalizedStartDate.source,
          endDate: normalizedEndDate?.value ?? null,
          endDateSource: normalizedEndDate?.source ?? null,
          isCurrent: medication.isCurrent,
          notes: cleanText(medication.notes),
        };
      })
      .map((medication) => {
        if (medication.name.length > 0 && medication.recommendationSource === "unknown") {
          warnings.push(
            `Medication "${medication.name}": recommendation source unknown (clinician vs self-managed).`
          );
        }
        return medication;
      })
      .filter((medication) => medication.name.length > 0);

    const confidence =
      warnings.length === 0 ? 1 : Math.max(0, 1 - warnings.length * 0.15);
    const followUpQuestions =
      confidence < 0.8
        ? buildFollowUpQuestions(normalizedSurgeries, normalizedMedications)
        : [];

    const chronicConditionsText =
      compactList(parsed.conditions.map((condition) => condition.name)).join("\n") || null;
    const allergiesText =
      compactList(
        parsed.allergies.map((allergy) =>
          allergy.reaction
            ? `${allergy.allergen} (${allergy.reaction})`
            : allergy.allergen
        )
      ).join("\n") || null;

    const suggested = {
      profile: {
        fullName: payload.fullName?.trim() || null,
        dateOfBirth: normalizeDateOfBirth(payload.dateOfBirth, parsed.dateOfBirth),
        sex: payload.sex ?? parsed.sex,
        genderIdentity: payload.genderIdentity ?? parsed.genderIdentity,
        summary: parsed.summary,
        chronicConditions: chronicConditionsText,
        allergies: allergiesText,
      },
      surgeries: normalizedSurgeries,
      medications: normalizedMedications,
    };

    if (previewOnly) {
      return NextResponse.json({
        ok: true,
        parsed,
        suggested,
        autoSaved: false,
        requiresReview: warnings.length > 0,
        confidence,
        followUpQuestions,
        warnings,
      });
    }

    const requiresClarification = confidence < 0.8;
    const shouldAutoSave =
      forceSave || (autoSaveIfConfident && !requiresClarification);

    if (!shouldAutoSave) {
      return NextResponse.json({
        ok: true,
        parsed,
        suggested,
        autoSaved: false,
        requiresReview: true,
        confidence,
        followUpQuestions,
        warnings,
      });
    }

    const profileUpdate = {
      full_name: suggested.profile.fullName,
      date_of_birth: suggested.profile.dateOfBirth,
      sex: suggested.profile.sex,
      gender_identity: suggested.profile.genderIdentity,
      background_free_text: backgroundText,
      background_ai_summary: suggested.profile.summary,
      background_last_parsed_at: new Date().toISOString(),
      previous_surgeries:
        compactList(
          normalizedSurgeries.map((surgery) =>
            [
              `${surgery.date}: ${surgery.procedure}`,
              surgery.bodyPart ? `(${surgery.bodyPart})` : null,
              surgery.surgeon ? `by ${surgery.surgeon}` : null,
              surgery.location ? `at ${surgery.location}` : null,
            ]
              .filter(Boolean)
              .join(" ")
          )
        ).join("\n") || null,
      current_medications:
        compactList(
          normalizedMedications
            .filter((medication) => medication.isCurrent)
            .map((medication) =>
              [
                `${medication.name}${medication.dose ? ` (${medication.dose})` : ""}`,
                medication.recommendationSource === "self"
                  ? "(self-managed)"
                  : medication.recommendedBy
                    ? `(recommended by ${medication.recommendedBy})`
                    : null,
              ]
                .filter(Boolean)
                .join(" ")
            )
        ).join("\n") || null,
      chronic_conditions: chronicConditionsText,
      allergies: allergiesText,
    };

    const { error: profileError } = await supabase
      .from("profiles")
      .update(profileUpdate)
      .eq("id", user.id);

    if (profileError) {
      throw new Error(`Failed to update profile: ${profileError.message}`);
    }

    const { error: deleteSurgeriesError } = await supabase
      .from("profile_surgeries")
      .delete()
      .eq("user_id", user.id);

    if (deleteSurgeriesError) {
      throw new Error(`Failed to replace surgeries: ${deleteSurgeriesError.message}`);
    }

    let insertedSurgeries: SurgeryRowForTimeline[] = [];

    if (normalizedSurgeries.length > 0) {
      const { data: insertedRows, error: surgeriesError } = await supabase
        .from("profile_surgeries")
        .insert(
          normalizedSurgeries.map((surgery) => ({
            user_id: user.id,
            procedure_name: surgery.procedure,
            body_part: surgery.bodyPart,
            actions_taken: surgery.actionsTaken,
            surgery_date: surgery.date,
            surgeon_name: surgery.surgeon,
            facility_name: surgery.location,
            notes: surgery.notes,
          }))
        )
        .select(
          "id, procedure_name, body_part, actions_taken, surgery_date, surgeon_name, facility_name, notes"
        );

      if (surgeriesError) {
        throw new Error(`Failed to save surgeries: ${surgeriesError.message}`);
      }

      insertedSurgeries = (insertedRows ?? []) as SurgeryRowForTimeline[];
    }

    await syncSurgeryTimelineEvents(supabase, user.id, insertedSurgeries);

    const { error: deleteMedsError } = await supabase
      .from("profile_medications")
      .delete()
      .eq("user_id", user.id);

    if (deleteMedsError) {
      throw new Error(`Failed to replace medications: ${deleteMedsError.message}`);
    }

    if (normalizedMedications.length > 0) {
      const { error: medicationsError } = await supabase
        .from("profile_medications")
        .insert(
          normalizedMedications.map((medication) => ({
            user_id: user.id,
            medication_name: medication.name,
            dose: medication.dose,
            frequency: medication.frequency,
            recommended_by: medication.recommendedBy,
            recommendation_source: medication.recommendationSource,
            recommendation_location: medication.recommendationLocation,
            start_date: medication.startDate,
            end_date: medication.endDate,
            is_current: medication.isCurrent,
            notes: medication.notes,
          }))
        );

      if (medicationsError) {
        throw new Error(`Failed to save medications: ${medicationsError.message}`);
      }
    }

    return NextResponse.json({
      ok: true,
      parsed,
      suggested,
      autoSaved: true,
      requiresReview: false,
      confidence,
      followUpQuestions,
      saved: {
        surgeries: normalizedSurgeries.length,
        medications: normalizedMedications.length,
      },
      warnings,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to parse background" },
      { status: 500 }
    );
  }
}
