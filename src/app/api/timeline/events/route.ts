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

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data, error } = await supabase
    .from("timeline_events")
    .select("*")
    .eq("user_id", user.id)
    .order("event_date", { ascending: false });

  if (error) {
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    );
  }

  return NextResponse.json(data as TimelineEvent[]);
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
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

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

  const { data, error } = await supabase
    .from("timeline_events")
    .insert({
      user_id: user.id,
      event_type: payload.eventType,
      title: payload.title.trim(),
      event_date: payload.eventDate,
      end_date: payload.endDate || null,
      provider_name: payload.providerName?.trim() || null,
      provider_specialty: payload.providerSpecialty?.trim() || null,
      facility: payload.facility?.trim() || null,
      description: payload.description?.trim() || null,
      outcome: payload.outcome?.trim() || null,
      document_id: payload.documentId || null,
      source: "manual",
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    );
  }

  return NextResponse.json(data as TimelineEvent, { status: 201 });
}
