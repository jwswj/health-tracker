import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getDb, newId } from "@/lib/db";
import { getUserMedications, getUserProfile } from "@/lib/queries";
import type { MedicationRecommendationSource } from "@/lib/types";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = await getDb();
  const [profile, medications] = await Promise.all([
    getUserProfile(db, user.id),
    getUserMedications(db, user.id),
  ]);

  return NextResponse.json({
    profile: {
      full_name: profile?.full_name ?? null,
      date_of_birth: profile?.date_of_birth ?? null,
      sex: profile?.sex ?? null,
    },
    medications,
  });
}

type ProfilePatchPayload = {
  fullName?: string | null;
  dateOfBirth?: string | null;
  sex?: "male" | "female" | "other" | null;
};

export async function PATCH(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const payload = (await request.json()) as ProfilePatchPayload;
  const db = await getDb();

  try {
    await db
      .prepare(
        "UPDATE profiles SET full_name = ?2, date_of_birth = ?3, sex = ?4 WHERE id = ?1"
      )
      .bind(
        user.id,
        payload.fullName?.trim() || null,
        payload.dateOfBirth || null,
        payload.sex || null
      )
      .run();
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to save profile" },
      { status: 500 }
    );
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

function normalizeSource(
  value: string | null | undefined
): MedicationRecommendationSource {
  return value === "clinician" || value === "self" ? value : "unknown";
}

/** Replaces the user's medication list wholesale (same semantics the UI had with Supabase). */
export async function PUT(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const payload = (await request.json()) as { medications?: MedicationPayload[] };
  const rows = (payload.medications ?? [])
    .map((row) => ({
      medication_name: row.medication_name?.trim() ?? "",
      dose: row.dose?.trim() || null,
      frequency: row.frequency?.trim() || null,
      recommended_by: row.recommended_by?.trim() || null,
      recommendation_source: normalizeSource(row.recommendation_source),
      recommendation_location: row.recommendation_location?.trim() || null,
      start_date: row.start_date ?? "",
      end_date: row.is_current ? null : row.end_date || null,
      is_current: Boolean(row.is_current),
      notes: row.notes?.trim() || null,
    }))
    .filter((row) => row.medication_name.length > 0 && row.start_date.length > 0);

  const db = await getDb();

  try {
    await db
      .prepare("DELETE FROM profile_medications WHERE user_id = ?1")
      .bind(user.id)
      .run();

    if (rows.length > 0) {
      await db.batch(
        rows.map((row) =>
          db
            .prepare(
              `INSERT INTO profile_medications (
                 id, user_id, medication_name, dose, frequency,
                 recommended_by, recommendation_source, recommendation_location,
                 start_date, end_date, is_current, notes, source
               ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, 'manual_edit')`
            )
            .bind(
              newId(),
              user.id,
              row.medication_name,
              row.dose,
              row.frequency,
              row.recommended_by,
              row.recommendation_source,
              row.recommendation_location,
              row.start_date,
              row.end_date,
              row.is_current ? 1 : 0,
              row.notes
            )
        )
      );
    }
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to save medications" },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true, saved: rows.length });
}
