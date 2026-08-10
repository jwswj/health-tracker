import { NextRequest, NextResponse } from "next/server";
import type { D1Database } from "@cloudflare/workers-types";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getDb, newId, nowIso } from "@/lib/db";
import { parseBackgroundIntake } from "@/lib/openai-background-intake";
import { isIsoDate, normalizeDateWithFallback } from "@/lib/date-utils";
import type { MedicationRecommendationSource } from "@/lib/types";

type IntakePayload = {
  backgroundText?: string;
  fullName?: string | null;
  dateOfBirth?: string | null;
  sex?: "male" | "female" | "other" | null;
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
  db: D1Database,
  userId: string,
  surgeries: SurgeryRowForTimeline[]
) {
  try {
    await db
      .prepare(
        "DELETE FROM timeline_events WHERE user_id = ?1 AND source = 'profile_surgery'"
      )
      .bind(userId)
      .run();

    if (surgeries.length === 0) {
      return;
    }

    const now = nowIso();
    await db.batch(
      surgeries.map((surgery) =>
        db
          .prepare(
            `INSERT INTO timeline_events (
               id, user_id, event_type, title, provider_name, facility,
               event_date, description, source, metadata, created_at, updated_at
             ) VALUES (?1, ?2, 'procedure', ?3, ?4, ?5, ?6, ?7, 'profile_surgery', ?8, ?9, ?9)`
          )
          .bind(
            newId(),
            userId,
            surgery.procedure_name,
            surgery.surgeon_name,
            surgery.facility_name,
            surgery.surgery_date,
            surgery.notes,
            JSON.stringify({
              surgeryId: surgery.id,
              bodyPart: surgery.body_part,
              actionsTaken: surgery.actions_taken,
            }),
            now
          )
      )
    );
  } catch (error) {
    throw new Error(
      `Failed to sync surgery timeline events: ${error instanceof Error ? error.message : "unknown error"}`
    );
  }
}

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = await getDb();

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

    try {
      await db
        .prepare(
          `UPDATE profiles SET
             full_name = ?2,
             date_of_birth = ?3,
             sex = ?4,
             background_free_text = ?5,
             background_ai_summary = ?6,
             background_last_parsed_at = ?7,
             previous_surgeries = ?8,
             current_medications = ?9,
             chronic_conditions = ?10,
             allergies = ?11
           WHERE id = ?1`
        )
        .bind(
          user.id,
          profileUpdate.full_name,
          profileUpdate.date_of_birth,
          profileUpdate.sex,
          profileUpdate.background_free_text,
          profileUpdate.background_ai_summary,
          profileUpdate.background_last_parsed_at,
          profileUpdate.previous_surgeries,
          profileUpdate.current_medications,
          profileUpdate.chronic_conditions,
          profileUpdate.allergies
        )
        .run();
    } catch (error) {
      throw new Error(
        `Failed to update profile: ${error instanceof Error ? error.message : "unknown error"}`
      );
    }

    try {
      await db
        .prepare("DELETE FROM profile_surgeries WHERE user_id = ?1")
        .bind(user.id)
        .run();
    } catch (error) {
      throw new Error(
        `Failed to replace surgeries: ${error instanceof Error ? error.message : "unknown error"}`
      );
    }

    let insertedSurgeries: SurgeryRowForTimeline[] = [];

    if (normalizedSurgeries.length > 0) {
      try {
        const rows = await db.batch<SurgeryRowForTimeline>(
          normalizedSurgeries.map((surgery) =>
            db
              .prepare(
                `INSERT INTO profile_surgeries (
                   id, user_id, procedure_name, body_part, actions_taken,
                   surgery_date, surgeon_name, facility_name, notes
                 ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)
                 RETURNING id, procedure_name, body_part, actions_taken,
                           surgery_date, surgeon_name, facility_name, notes`
              )
              .bind(
                newId(),
                user.id,
                surgery.procedure,
                surgery.bodyPart,
                surgery.actionsTaken,
                surgery.date,
                surgery.surgeon,
                surgery.location,
                surgery.notes
              )
          )
        );
        insertedSurgeries = rows.flatMap((result) => result.results ?? []);
      } catch (error) {
        throw new Error(
          `Failed to save surgeries: ${error instanceof Error ? error.message : "unknown error"}`
        );
      }
    }

    await syncSurgeryTimelineEvents(db, user.id, insertedSurgeries);

    try {
      await db
        .prepare("DELETE FROM profile_medications WHERE user_id = ?1")
        .bind(user.id)
        .run();
    } catch (error) {
      throw new Error(
        `Failed to replace medications: ${error instanceof Error ? error.message : "unknown error"}`
      );
    }

    if (normalizedMedications.length > 0) {
      try {
        await db.batch(
          normalizedMedications.map((medication) =>
            db
              .prepare(
                `INSERT INTO profile_medications (
                   id, user_id, medication_name, dose, frequency,
                   recommended_by, recommendation_source, recommendation_location,
                   start_date, end_date, is_current, notes
                 ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)`
              )
              .bind(
                newId(),
                user.id,
                medication.name,
                medication.dose,
                medication.frequency,
                medication.recommendedBy,
                medication.recommendationSource,
                medication.recommendationLocation,
                medication.startDate,
                medication.endDate,
                medication.isCurrent ? 1 : 0,
                medication.notes
              )
          )
        );
      } catch (error) {
        throw new Error(
          `Failed to save medications: ${error instanceof Error ? error.message : "unknown error"}`
        );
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
