import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getDb, nowIso, parseJsonColumn } from "@/lib/db";
import type { TimelineEvent, TimelineEventType } from "@/lib/types";

const VALID_EVENT_TYPES: TimelineEventType[] = [
  "doctor_visit",
  "specialist_visit",
  "er_visit",
  "hospital_admission",
  "imaging",
  "procedure",
  "vaccination",
  "other",
];

type PatchPayload = {
  eventType?: string;
  title?: string;
  eventDate?: string;
  endDate?: string | null;
  providerName?: string | null;
  providerSpecialty?: string | null;
  facility?: string | null;
  description?: string | null;
  outcome?: string | null;
  documentId?: string | null;
};

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const user = await getCurrentUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const payload = (await request.json()) as PatchPayload;

  if (
    payload.eventType &&
    !VALID_EVENT_TYPES.includes(payload.eventType as TimelineEventType)
  ) {
    return NextResponse.json(
      { error: `Invalid eventType. Must be one of: ${VALID_EVENT_TYPES.join(", ")}` },
      { status: 400 }
    );
  }

  const update: Record<string, unknown> = {};
  if (payload.eventType !== undefined) update.event_type = payload.eventType;
  if (payload.title !== undefined) update.title = payload.title.trim();
  if (payload.eventDate !== undefined) update.event_date = payload.eventDate;
  if (payload.endDate !== undefined) update.end_date = payload.endDate || null;
  if (payload.providerName !== undefined) update.provider_name = payload.providerName?.trim() || null;
  if (payload.providerSpecialty !== undefined) update.provider_specialty = payload.providerSpecialty?.trim() || null;
  if (payload.facility !== undefined) update.facility = payload.facility?.trim() || null;
  if (payload.description !== undefined) update.description = payload.description?.trim() || null;
  if (payload.outcome !== undefined) update.outcome = payload.outcome?.trim() || null;
  if (payload.documentId !== undefined) update.document_id = payload.documentId || null;

  const db = await getDb();

  const columns = Object.keys(update);
  if (columns.length > 0) {
    const setClause = columns
      .map((column, index) => `${column} = ?${index + 1}`)
      .join(", ");
    const values = columns.map((column) => update[column]);

    try {
      const result = await db
        .prepare(
          `UPDATE timeline_events SET ${setClause}, updated_at = ?${columns.length + 1}
           WHERE id = ?${columns.length + 2} AND user_id = ?${columns.length + 3}`
        )
        .bind(...values, nowIso(), id, user.id)
        .run();

      if (result.meta.changes === 0) {
        return NextResponse.json({ error: "Not found" }, { status: 404 });
      }
    } catch (error) {
      return NextResponse.json(
        { error: error instanceof Error ? error.message : "Failed to update event" },
        { status: 500 }
      );
    }
  }

  const row = await db
    .prepare("SELECT * FROM timeline_events WHERE id = ?1 AND user_id = ?2")
    .bind(id, user.id)
    .first<Record<string, unknown>>();

  if (!row) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json({
    ...row,
    metadata: parseJsonColumn<Record<string, unknown>>(row.metadata, {}),
  } as TimelineEvent);
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const user = await getCurrentUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = await getDb();

  try {
    await db
      .prepare("DELETE FROM timeline_events WHERE id = ?1 AND user_id = ?2")
      .bind(id, user.id)
      .run();
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to delete event" },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true });
}
