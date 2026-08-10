import type { D1Database, D1PreparedStatement } from "@cloudflare/workers-types";
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getDb, newId } from "@/lib/db";
import {
  getUserMedications,
  getUserProfile,
  getUserSmokingHistory,
  getUserSubstanceUse,
} from "@/lib/queries";
import type {
  MedicationRecommendationSource,
  SmokingProductType,
  SubstanceType,
  SubstanceUsageStatus,
} from "@/lib/types";

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const MAX_HISTORY_ROWS = 200;

function isValidDate(value: string | null | undefined): value is string {
  if (!value || !DATE_PATTERN.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function isDateOrNull(value: string | null | undefined): boolean {
  return value == null || value === "" || isValidDate(value);
}

function trimNullable(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function isNullableString(value: unknown): value is string | null | undefined {
  return value == null || typeof value === "string";
}

function isNullableBoolean(value: unknown): value is boolean | null | undefined {
  return value == null || typeof value === "boolean";
}

async function runReplacement(
  db: D1Database,
  deleteStatement: D1PreparedStatement,
  inserts: D1PreparedStatement[]
) {
  await db.batch([deleteStatement, ...inserts]);
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = await getDb();
  const [profile, medications, smokingHistory, substanceUse] = await Promise.all([
    getUserProfile(db, user.id),
    getUserMedications(db, user.id),
    getUserSmokingHistory(db, user.id),
    getUserSubstanceUse(db, user.id),
  ]);

  if (!profile) {
    return NextResponse.json({ error: "Profile not found" }, { status: 404 });
  }

  return NextResponse.json({ profile, medications, smokingHistory, substanceUse });
}

type ProfilePatchPayload = {
  fullName?: string | null;
  dateOfBirth?: string | null;
  sex?: "male" | "female" | "other" | null;
  hasCervix?: boolean | null;
  sexuallyActive?: boolean | null;
  ongoingStiRisk?: boolean;
  postmenopausal?: boolean;
  prostateCancerRisk?: "average" | "moderate" | "high";
  diabetesDiagnosed?: boolean;
  kidneyRiskFactors?: boolean;
  highRiskLungCancer?: boolean;
  skinCancerHighRisk?: boolean;
};

export async function PATCH(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rawPayload: unknown = await request.json().catch(() => ({}));
  const payload =
    rawPayload && typeof rawPayload === "object"
      ? (rawPayload as ProfilePatchPayload)
      : {};
  if ("fullName" in payload && !isNullableString(payload.fullName)) {
    return NextResponse.json({ error: "fullName must be a string or null" }, { status: 400 });
  }
  if ("dateOfBirth" in payload && !isNullableString(payload.dateOfBirth)) {
    return NextResponse.json({ error: "dateOfBirth must be a string or null" }, { status: 400 });
  }
  if (
    "sex" in payload &&
    payload.sex != null &&
    !["male", "female", "other"].includes(payload.sex)
  ) {
    return NextResponse.json({ error: "Invalid sex" }, { status: 400 });
  }
  const booleanFields: Array<[keyof ProfilePatchPayload, unknown]> = [
    ["hasCervix", payload.hasCervix],
    ["sexuallyActive", payload.sexuallyActive],
    ["ongoingStiRisk", payload.ongoingStiRisk],
    ["postmenopausal", payload.postmenopausal],
    ["diabetesDiagnosed", payload.diabetesDiagnosed],
    ["kidneyRiskFactors", payload.kidneyRiskFactors],
    ["highRiskLungCancer", payload.highRiskLungCancer],
    ["skinCancerHighRisk", payload.skinCancerHighRisk],
  ];
  for (const [key, value] of booleanFields) {
    if (key in payload && !isNullableBoolean(value)) {
      return NextResponse.json({ error: `${key} must be a boolean or null` }, { status: 400 });
    }
  }
  if (payload.dateOfBirth && !isValidDate(payload.dateOfBirth)) {
    return NextResponse.json({ error: "dateOfBirth must be a valid YYYY-MM-DD date" }, { status: 400 });
  }
  if (
    "prostateCancerRisk" in payload &&
    payload.prostateCancerRisk != null &&
    !["average", "moderate", "high"].includes(payload.prostateCancerRisk)
  ) {
    return NextResponse.json({ error: "Invalid prostate cancer risk" }, { status: 400 });
  }

  const updates: Array<[string, string | number | null]> = [];
  if ("fullName" in payload) updates.push(["full_name", trimNullable(payload.fullName)]);
  if ("dateOfBirth" in payload) updates.push(["date_of_birth", payload.dateOfBirth || null]);
  if ("sex" in payload) updates.push(["sex", payload.sex || null]);
  if ("hasCervix" in payload) updates.push(["has_cervix", payload.hasCervix == null ? null : payload.hasCervix ? 1 : 0]);
  if ("sexuallyActive" in payload) updates.push(["sexually_active", payload.sexuallyActive == null ? null : payload.sexuallyActive ? 1 : 0]);
  if ("ongoingStiRisk" in payload) updates.push(["ongoing_sti_risk", payload.ongoingStiRisk ? 1 : 0]);
  if ("postmenopausal" in payload) updates.push(["postmenopausal", payload.postmenopausal ? 1 : 0]);
  if ("prostateCancerRisk" in payload) updates.push(["prostate_cancer_risk", payload.prostateCancerRisk ?? "average"]);
  if ("diabetesDiagnosed" in payload) updates.push(["diabetes_diagnosed", payload.diabetesDiagnosed ? 1 : 0]);
  if ("kidneyRiskFactors" in payload) updates.push(["kidney_risk_factors", payload.kidneyRiskFactors ? 1 : 0]);
  if ("highRiskLungCancer" in payload) updates.push(["high_risk_lung_cancer", payload.highRiskLungCancer ? 1 : 0]);
  if ("skinCancerHighRisk" in payload) updates.push(["skin_cancer_high_risk", payload.skinCancerHighRisk ? 1 : 0]);

  if (updates.length === 0) {
    return NextResponse.json({ error: "No recognized profile fields" }, { status: 400 });
  }

  const db = await getDb();
  try {
    const setClause = updates.map(([column], index) => `${column} = ?${index + 1}`).join(", ");
    await db
      .prepare(`UPDATE profiles SET ${setClause} WHERE id = ?${updates.length + 1}`)
      .bind(...updates.map(([, value]) => value), user.id)
      .run();
  } catch (error) {
    console.error("Failed to save profile", error);
    return NextResponse.json({ error: "Failed to save profile" }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}

type MedicationPayload = {
  medication_name?: string;
  dose?: string | null;
  frequency?: string | null;
  recommended_by?: string | null;
  recommendation_source?: MedicationRecommendationSource;
  recommendation_location?: string | null;
  start_date?: string;
  end_date?: string | null;
  is_current?: boolean;
  notes?: string | null;
};

type SmokingPayload = {
  product_type?: SmokingProductType;
  started_on?: string;
  ended_on?: string | null;
  is_current?: boolean;
  units_per_day?: number | null;
  unit_label?: string | null;
  notes?: string | null;
};

type SubstancePayload = {
  substance?: SubstanceType;
  usage_status?: SubstanceUsageStatus;
  frequency?: string | null;
  started_on?: string | null;
  ended_on?: string | null;
  is_current?: boolean;
  notes?: string | null;
};

type DetailsPutPayload = {
  medications?: MedicationPayload[];
  smokingHistory?: SmokingPayload[];
  substanceUse?: SubstancePayload[];
};

function normalizeMedicationSource(value: unknown): MedicationRecommendationSource {
  return value === "clinician" || value === "self" ? value : "unknown";
}

export async function PUT(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rawPayload: unknown = await request.json().catch(() => ({}));
  const payload =
    rawPayload && typeof rawPayload === "object"
      ? (rawPayload as DetailsPutPayload)
      : {};
  const resources = ["medications", "smokingHistory", "substanceUse"].filter(
    (key) => Object.prototype.hasOwnProperty.call(payload, key)
  );
  if (resources.length !== 1) {
    return NextResponse.json(
      { error: "Provide exactly one history resource" },
      { status: 400 }
    );
  }

  const db = await getDb();

  try {
    if (resources[0] === "medications") {
      if (!Array.isArray(payload.medications)) {
        return NextResponse.json({ error: "medications must be an array" }, { status: 400 });
      }
      const input = payload.medications;
      if (input.length > MAX_HISTORY_ROWS) throw new Error("Too many medication rows");
      const rows = input
        .map((row) => ({
          medication_name: trimNullable(row.medication_name) ?? "",
          dose: trimNullable(row.dose),
          frequency: trimNullable(row.frequency),
          recommended_by: trimNullable(row.recommended_by),
          recommendation_source: normalizeMedicationSource(row.recommendation_source),
          recommendation_location: trimNullable(row.recommendation_location),
          start_date: row.start_date ?? "",
          end_date: row.is_current ? null : row.end_date || null,
          is_current: Boolean(row.is_current),
          notes: trimNullable(row.notes),
        }))
        .filter((row) => row.medication_name && row.start_date);

      if (rows.some((row) => !isValidDate(row.start_date) || !isDateOrNull(row.end_date))) {
        return NextResponse.json({ error: "Medication dates must use YYYY-MM-DD" }, { status: 400 });
      }

      await runReplacement(
        db,
        db.prepare("DELETE FROM profile_medications WHERE user_id = ?1").bind(user.id),
        rows.map((row) =>
          db.prepare(
            `INSERT INTO profile_medications (
               id, user_id, medication_name, dose, frequency, recommended_by,
               recommendation_source, recommendation_location, start_date,
               end_date, is_current, notes, source
             ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, 'manual_edit')`
          ).bind(newId(), user.id, row.medication_name, row.dose, row.frequency,
            row.recommended_by, row.recommendation_source, row.recommendation_location,
            row.start_date, row.end_date, row.is_current ? 1 : 0, row.notes)
        )
      );
      return NextResponse.json({ ok: true, saved: rows.length });
    }

    if (resources[0] === "smokingHistory") {
      if (!Array.isArray(payload.smokingHistory)) {
        return NextResponse.json({ error: "smokingHistory must be an array" }, { status: 400 });
      }
      const rows = payload.smokingHistory;
      if (rows.length > MAX_HISTORY_ROWS) throw new Error("Too many smoking history rows");
      const validProducts = new Set<SmokingProductType>(["cigarettes", "nicotine_pouches", "marijuana"]);
      if (rows.some((row) => !row.product_type || !validProducts.has(row.product_type) || !isValidDate(row.started_on ?? "") || !isDateOrNull(row.ended_on) || (row.units_per_day != null && (!Number.isFinite(row.units_per_day) || row.units_per_day < 0)))) {
        return NextResponse.json({ error: "Invalid smoking history row" }, { status: 400 });
      }
      await runReplacement(
        db,
        db.prepare("DELETE FROM profile_smoking_history WHERE user_id = ?1").bind(user.id),
        rows.map((row) =>
          db.prepare(
            `INSERT INTO profile_smoking_history (
               id, user_id, product_type, started_on, ended_on, is_current,
               units_per_day, unit_label, notes
             ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)`
          ).bind(newId(), user.id, row.product_type, row.started_on,
            row.is_current ? null : row.ended_on || null, row.is_current ? 1 : 0,
            row.units_per_day ?? null, trimNullable(row.unit_label), trimNullable(row.notes))
        )
      );
      return NextResponse.json({ ok: true, saved: rows.length });
    }

    if (!Array.isArray(payload.substanceUse)) {
      return NextResponse.json({ error: "substanceUse must be an array" }, { status: 400 });
    }
    const rows = payload.substanceUse;
    if (rows.length > MAX_HISTORY_ROWS) throw new Error("Too many substance use rows");
    const validSubstances = new Set<SubstanceType>(["alcohol", "cocaine", "mdma", "ketamine", "psychedelics", "peptides"]);
    const validStatuses = new Set<SubstanceUsageStatus>(["never", "former", "current", "occasional"]);
    if (rows.some((row) => !row.substance || !validSubstances.has(row.substance) || !row.usage_status || !validStatuses.has(row.usage_status) || !isDateOrNull(row.started_on) || !isDateOrNull(row.ended_on))) {
      return NextResponse.json({ error: "Invalid substance use row" }, { status: 400 });
    }
    await runReplacement(
      db,
      db.prepare("DELETE FROM profile_substance_use WHERE user_id = ?1").bind(user.id),
      rows.map((row) =>
        db.prepare(
          `INSERT INTO profile_substance_use (
             id, user_id, substance, usage_status, frequency, started_on,
             ended_on, is_current, notes
           ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)`
        ).bind(newId(), user.id, row.substance, row.usage_status,
          trimNullable(row.frequency), row.started_on || null,
          row.is_current ? null : row.ended_on || null, row.is_current ? 1 : 0,
          trimNullable(row.notes))
      )
    );
    return NextResponse.json({ ok: true, saved: rows.length });
  } catch (error) {
    console.error("Failed to save profile details", error);
    return NextResponse.json({ error: "Failed to save details" }, { status: 500 });
  }
}
