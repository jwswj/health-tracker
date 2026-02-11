import type {
  Document,
  HealthSummary,
  ProfileMedication,
  TimelineEntry,
  TimelineEvent,
} from "./types";

export function aggregateTimeline(sources: {
  events: TimelineEvent[];
  medications: ProfileMedication[];
  documents: Document[];
  /** Map of document_id → actual report/test date (YYYY-MM-DD) from biomarker readings. */
  documentDates?: Record<string, string>;
  healthSummaries?: HealthSummary[];
}): TimelineEntry[] {
  const entries: TimelineEntry[] = [];

  for (const event of sources.events) {
    if (event.source === "profile_surgery") {
      const meta = (event.metadata ?? {}) as Record<string, unknown>;
      const bodyPart =
        typeof meta.bodyPart === "string" ? meta.bodyPart : null;
      const actionsTaken =
        typeof meta.actionsTaken === "string" ? meta.actionsTaken : null;
      const surgeryId =
        typeof meta.surgeryId === "string" ? meta.surgeryId : event.id;
      const surgerySubtitle = [bodyPart, event.provider_name, event.facility]
        .filter(Boolean)
        .join(" — ");
      const surgeryDescription = [actionsTaken, event.description]
        .filter(Boolean)
        .join("\n");

      entries.push({
        id: `surgery:${surgeryId}`,
        date: event.event_date,
        endDate: null,
        source: "surgery",
        eventType: "surgery",
        title: event.title,
        subtitle: surgerySubtitle || null,
        description: surgeryDescription || null,
        outcome: event.outcome,
        documentId: event.document_id,
        sourceRecordId: surgeryId,
        metadata: event.metadata ?? {},
      });
      continue;
    }

    entries.push({
      id: `event:${event.id}`,
      date: event.event_date,
      endDate: event.end_date,
      source: "timeline_event",
      eventType: event.event_type,
      title: event.title,
      subtitle: [event.provider_name, event.facility]
        .filter(Boolean)
        .join(" — ") || null,
      description: event.description,
      outcome: event.outcome,
      documentId: event.document_id,
      sourceRecordId: event.id,
      metadata: event.metadata ?? {},
    });
  }

  for (const med of sources.medications) {
    const doseInfo = [med.dose, med.frequency].filter(Boolean).join(" ");
    const recommendationLabel =
      med.recommendation_source === "self"
        ? "Self-managed"
        : med.recommended_by
          ? `Recommended by ${med.recommended_by}`
          : null;
    const medSubtitle = [med.indication, recommendationLabel, med.recommendation_location]
      .filter(Boolean)
      .join(" — ");

    entries.push({
      id: `med_start:${med.id}`,
      date: med.start_date,
      endDate: null,
      source: "medication_start",
      eventType: "medication_start",
      title: `Started ${med.medication_name}${doseInfo ? ` ${doseInfo}` : ""}`,
      subtitle: medSubtitle || null,
      description: med.notes,
      outcome: null,
      documentId: null,
      sourceRecordId: med.id,
      metadata: { isCurrent: med.is_current },
    });

    if (!med.is_current && med.end_date) {
      entries.push({
        id: `med_end:${med.id}`,
        date: med.end_date,
        endDate: null,
        source: "medication_end",
        eventType: "medication_end",
        title: `Stopped ${med.medication_name}`,
        subtitle: medSubtitle || null,
        description: med.notes,
        outcome: null,
        documentId: null,
        sourceRecordId: med.id,
        metadata: {},
      });
    }
  }

  const docDates = sources.documentDates ?? {};
  for (const doc of sources.documents) {
    const kind =
      doc.document_category === "lab_report" ? "lab_report" : "medical_report";
    const realDate = docDates[doc.id] ?? doc.created_at.slice(0, 10);
    entries.push({
      id: `doc:${doc.id}`,
      date: realDate,
      endDate: null,
      source: kind,
      eventType: kind,
      title: doc.file_name,
      subtitle: doc.document_category === "lab_report" ? "Lab Report" : "Medical Report",
      description: null,
      outcome: null,
      documentId: doc.id,
      sourceRecordId: doc.id,
      metadata: {},
    });
  }

  for (const summary of sources.healthSummaries ?? []) {
    entries.push({
      id: `summary:${summary.id}`,
      date: summary.generated_at.slice(0, 10),
      endDate: null,
      source: "health_summary",
      eventType: "health_summary",
      title: "AI Health Summary",
      subtitle: null,
      description: summary.summary_content.overview,
      outcome: null,
      documentId: null,
      sourceRecordId: summary.id,
      metadata: {},
    });
  }

  entries.sort((a, b) => b.date.localeCompare(a.date));

  return entries;
}
