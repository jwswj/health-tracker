import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getAppCalendarDate } from "@/lib/calendar-date";
import { getDb, newId, nowIso } from "@/lib/db";
import { canAccessMember, canManageMember } from "@/lib/member-access";
import {
  getScreeningRecords,
  getUserProfile,
  getUserSmokingHistory,
  getUserSubstanceUse,
} from "@/lib/queries";
import {
  buildGlobalScreeningSchedule,
  getGlobalScreeningName,
  isGlobalScreeningSlug,
} from "@/lib/screening";

type SaveScreeningPayload = {
  slug?: string;
  completedAt?: string;
  outcome?: string;
  notes?: string;
  resultValue?: number | null;
  resultUnit?: string | null;
};

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function isValidDate(value: string): boolean {
  if (!DATE_PATTERN.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id: memberId } = await context.params;
  const user = await getCurrentUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = await getDb();
  if (!(await canAccessMember(db, user.id, memberId))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const [profile, smokingHistory, substanceUse, records] = await Promise.all([
    getUserProfile(db, memberId),
    getUserSmokingHistory(db, memberId),
    getUserSubstanceUse(db, memberId),
    getScreeningRecords(db, memberId),
  ]);

  if (!profile) {
    return NextResponse.json({ error: "Profile not found" }, { status: 404 });
  }

  return NextResponse.json({
    memberId,
    schedule: buildGlobalScreeningSchedule({
      profile,
      smokingHistory,
      substanceUse,
      records,
    }),
    records,
  });
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id: memberId } = await context.params;
  const user = await getCurrentUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = await getDb();
  if (!(await canManageMember(db, user.id, memberId))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const rawPayload: unknown = await request.json().catch(() => ({}));
  const payload =
    rawPayload && typeof rawPayload === "object"
      ? (rawPayload as SaveScreeningPayload)
      : {};
  const slug = payload.slug?.trim() ?? "";
  if (!slug || !isGlobalScreeningSlug(slug)) {
    return NextResponse.json({ error: "A valid screening slug is required" }, { status: 400 });
  }

  const today = getAppCalendarDate();
  const completedAt = payload.completedAt ?? today;
  if (!isValidDate(completedAt)) {
    return NextResponse.json({ error: "completedAt must be a valid YYYY-MM-DD date" }, { status: 400 });
  }
  if (completedAt > today) {
    return NextResponse.json({ error: "completedAt cannot be in the future" }, { status: 400 });
  }

  const resultValue =
    typeof payload.resultValue === "number" && Number.isFinite(payload.resultValue)
      ? payload.resultValue
      : null;
  const screeningName = getGlobalScreeningName(slug);
  const screeningRecordId = newId();
  const timelineEventId = newId();
  const now = nowIso();

  try {
    await db.batch([
      db
        .prepare(
          `INSERT INTO screening_records (
             id, user_id, screening_slug, screening_name, completed_at,
             outcome, notes, result_value, result_unit, source, metadata,
             created_at, updated_at
           ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, 'manual', ?10, ?11, ?11)`
        )
        .bind(
          screeningRecordId,
          memberId,
          slug,
          screeningName,
          completedAt,
          payload.outcome?.trim() || null,
          payload.notes?.trim() || null,
          resultValue,
          payload.resultUnit?.trim() || null,
          JSON.stringify({ completedBy: user.id }),
          now
        ),
      db
        .prepare(
          `INSERT INTO timeline_events (
             id, user_id, event_type, title, event_date, description,
             outcome, source, metadata, created_at, updated_at
           ) VALUES (?1, ?2, 'other', ?3, ?4, ?5, ?6, 'screening', ?7, ?8, ?8)`
        )
        .bind(
          timelineEventId,
          memberId,
          `${screeningName} completed`,
          completedAt,
          payload.notes?.trim() || payload.outcome?.trim() || null,
          payload.outcome?.trim() || null,
          JSON.stringify({ screeningSlug: slug, screeningRecordId }),
          now
        ),
    ]);
  } catch (error) {
    console.error("Failed to save screening completion", error);
    return NextResponse.json({ error: "Failed to save screening" }, { status: 500 });
  }

  const record = await getScreeningRecords(db, memberId).then((records) =>
    records.find((candidate) => candidate.id === screeningRecordId)
  );

  return NextResponse.json({ record: record ?? null }, { status: 201 });
}
