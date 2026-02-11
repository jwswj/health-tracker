import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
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
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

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

  const { data, error } = await supabase
    .from("timeline_events")
    .update(update)
    .eq("id", id)
    .eq("user_id", user.id)
    .select()
    .single();

  if (error) {
    if (error.code === "PGRST116") {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data as TimelineEvent);
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { error } = await supabase
    .from("timeline_events")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
