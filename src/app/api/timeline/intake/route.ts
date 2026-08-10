import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getDb, newId, nowIso } from "@/lib/db";
import { parseTimelineIntake } from "@/lib/openai-timeline-intake";
import { normalizeDateWithFallback } from "@/lib/date-utils";

function isSurgeryLikeEvent(event: { eventType: string; title: string; description: string | null }) {
  if (event.eventType !== "procedure") {
    return false;
  }

  const text = `${event.title} ${event.description ?? ""}`.toLowerCase();
  const surgerySignals = [
    "surgery",
    "surgical",
    "acl",
    "pcl",
    "meniscus",
    "meniscal",
    "arthroscopy",
    "reconstruction",
    "mosaicplasty",
    "root repair",
    "graft",
  ];

  return surgerySignals.some((signal) => text.includes(signal));
}

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { text, skipSurgeryLikeProcedures } = (await request.json()) as {
    text?: string;
    skipSurgeryLikeProcedures?: boolean;
  };

  if (!text?.trim()) {
    return NextResponse.json(
      { error: "text is required" },
      { status: 400 }
    );
  }

  try {
    const parsed = await parseTimelineIntake(text.trim());
    const warnings = [...parsed.unknowns];

    const filteredEvents = (skipSurgeryLikeProcedures ? parsed.events.filter((event) => !isSurgeryLikeEvent(event)) : parsed.events);

    if (skipSurgeryLikeProcedures) {
      const skipped = parsed.events.length - filteredEvents.length;
      if (skipped > 0) {
        warnings.push(`Skipped ${skipped} surgery-like procedure event(s); surgeries are tracked via background intake.`);
      }
    }

    const normalizedEvents = filteredEvents
      .map((event) => {
        const normalizedDate = normalizeDateWithFallback(
          event.eventDate,
          `Event "${event.title || "Unnamed"}"`,
          warnings
        );
        const normalizedEndDate = event.endDate
          ? normalizeDateWithFallback(
              event.endDate,
              `Event "${event.title || "Unnamed"}" end date`,
              warnings
            )
          : null;

        return {
          user_id: user.id,
          event_type: event.eventType,
          title: event.title.trim(),
          event_date: normalizedDate.value,
          end_date: normalizedEndDate?.value ?? null,
          provider_name: event.providerName?.trim() || null,
          provider_specialty: event.providerSpecialty?.trim() || null,
          facility: event.facility?.trim() || null,
          description: event.description?.trim() || null,
          outcome: event.outcome?.trim() || null,
          source: "ai_intake",
        };
      })
      .filter((event) => event.title.length > 0);

    if (normalizedEvents.length > 0) {
      const db = await getDb();
      const now = nowIso();

      try {
        await db.batch(
          normalizedEvents.map((event) =>
            db
              .prepare(
                `INSERT INTO timeline_events (
                   id, user_id, event_type, title, event_date, end_date,
                   provider_name, provider_specialty, facility, description,
                   outcome, source, created_at, updated_at
                 ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?13)`
              )
              .bind(
                newId(),
                event.user_id,
                event.event_type,
                event.title,
                event.event_date,
                event.end_date,
                event.provider_name,
                event.provider_specialty,
                event.facility,
                event.description,
                event.outcome,
                event.source,
                now
              )
          )
        );
      } catch (insertError) {
        throw new Error(
          `Failed to save events: ${insertError instanceof Error ? insertError.message : "unknown error"}`
        );
      }
    }

    return NextResponse.json({
      ok: true,
      parsed,
      saved: { events: normalizedEvents.length },
      warnings,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to parse timeline events" },
      { status: 500 }
    );
  }
}
