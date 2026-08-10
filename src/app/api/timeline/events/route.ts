import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getDb, newId, nowIso, parseJsonColumn } from "@/lib/db";
import { getTimelineEvents } from "@/lib/queries";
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

export async function GET() {
  const user = await getCurrentUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = await getDb();

  try {
    const events = await getTimelineEvents(db, user.id);
    return NextResponse.json(events);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to load events" },
      { status: 500 }
    );
  }
}

type CreatePayload = {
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

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const payload = (await request.json()) as CreatePayload;

  if (!payload.eventType || !payload.title || !payload.eventDate) {
    return NextResponse.json(
      { error: "eventType, title, and eventDate are required" },
      { status: 400 }
    );
  }

  if (!VALID_EVENT_TYPES.includes(payload.eventType as TimelineEventType)) {
    return NextResponse.json(
      { error: `Invalid eventType. Must be one of: ${VALID_EVENT_TYPES.join(", ")}` },
      { status: 400 }
    );
  }

  const db = await getDb();
  const eventId = newId();

  try {
    await db
      .prepare(
        `INSERT INTO timeline_events (
           id, user_id, event_type, title, event_date, end_date,
           provider_name, provider_specialty, facility, description,
           outcome, document_id, source, created_at, updated_at
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, 'manual', ?13, ?13)`
      )
      .bind(
        eventId,
        user.id,
        payload.eventType,
        payload.title.trim(),
        payload.eventDate,
        payload.endDate || null,
        payload.providerName?.trim() || null,
        payload.providerSpecialty?.trim() || null,
        payload.facility?.trim() || null,
        payload.description?.trim() || null,
        payload.outcome?.trim() || null,
        payload.documentId || null,
        nowIso()
      )
      .run();
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to create event" },
      { status: 500 }
    );
  }

  const row = await db
    .prepare("SELECT * FROM timeline_events WHERE id = ?1")
    .bind(eventId)
    .first<Record<string, unknown>>();

  const event = row
    ? ({
        ...row,
        metadata: parseJsonColumn<Record<string, unknown>>(row.metadata, {}),
      } as TimelineEvent)
    : null;

  return NextResponse.json(event, { status: 201 });
}
