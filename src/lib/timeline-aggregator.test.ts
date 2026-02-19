import { describe, it, expect } from "vitest";
import { aggregateTimeline } from "./timeline-aggregator";
import type {
  Document,
  HealthSummary,
  ProfileMedication,
  TimelineEvent,
} from "./types";

function makeEvent(overrides: Partial<TimelineEvent> = {}): TimelineEvent {
  return {
    id: "e1",
    user_id: "u1",
    event_type: "doctor_visit",
    title: "GP Check-up",
    provider_name: "Dr Smith",
    provider_specialty: "General Practice",
    facility: "Melbourne Medical Centre",
    event_date: "2025-06-15",
    end_date: null,
    description: "Routine visit",
    outcome: "All clear",
    document_id: null,
    source: "manual",
    metadata: {},
    created_at: "2025-06-15T10:00:00Z",
    updated_at: "2025-06-15T10:00:00Z",
    ...overrides,
  };
}

function makeMedication(overrides: Partial<ProfileMedication> = {}): ProfileMedication {
  return {
    id: "m1",
    user_id: "u1",
    medication_name: "Rosuvastatin",
    dose: "10mg",
    frequency: "nightly",
    recommended_by: "Dr Smith",
    recommendation_source: "clinician",
    recommendation_location: "UCSF",
    start_date: "2024-10-20",
    end_date: null,
    is_current: true,
    indication: "Cholesterol management",
    notes: null,
    source: "ai_background_parse",
    created_at: "2024-10-20T00:00:00Z",
    updated_at: "2024-10-20T00:00:00Z",
    ...overrides,
  };
}

function makeDocument(overrides: Partial<Document> = {}): Document {
  return {
    id: "d1",
    user_id: "u1",
    file_name: "blood-test-jan-2026.pdf",
    file_type: "pdf",
    storage_path: "documents/u1/blood-test.pdf",
    document_category: "lab_report",
    content: null,
    file_size_bytes: 12345,
    processing_status: "completed",
    processing_error: null,
    metadata: {},
    created_at: "2026-01-20T09:00:00Z",
    updated_at: "2026-01-20T09:00:00Z",
    ...overrides,
  };
}

describe("aggregateTimeline", () => {
  it("returns empty array for no data", () => {
    const result = aggregateTimeline({
      events: [],
      medications: [],
      documents: [],
    });
    expect(result).toEqual([]);
  });

  it("maps timeline events correctly", () => {
    const event = makeEvent();
    const result = aggregateTimeline({
      events: [event],
      medications: [],
      documents: [],
    });

    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      id: "event:e1",
      date: "2025-06-15",
      source: "timeline_event",
      eventType: "doctor_visit",
      title: "GP Check-up",
      subtitle: "Dr Smith — Melbourne Medical Centre",
      description: "Routine visit",
      outcome: "All clear",
    });
  });

  it("maps profile surgery timeline events correctly", () => {
    const event = makeEvent({
      id: "e-surgery",
      event_type: "procedure",
      source: "profile_surgery",
      title: "ACL revision surgery",
      event_date: "2025-08-05",
      provider_name: "Dr Johnson",
      facility: "UCSF",
      description: "Bone packed",
      metadata: {
        surgeryId: "s1",
        bodyPart: "Right knee",
        actionsTaken: "ACL revision surgery; mosaicplasty; LM root repair",
      },
    });
    const result = aggregateTimeline({
      events: [event],
      medications: [],
      documents: [],
    });

    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      id: "surgery:s1",
      date: "2025-08-05",
      source: "surgery",
      eventType: "surgery",
      title: "ACL revision surgery",
      subtitle: "Right knee — Dr Johnson — UCSF",
      description: "ACL revision surgery; mosaicplasty; LM root repair\nBone packed",
    });
  });

  it("creates medication_start entry for current medication", () => {
    const med = makeMedication();
    const result = aggregateTimeline({
      events: [],
      medications: [med],
      documents: [],
    });

    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      id: "med_start:m1",
      date: "2024-10-20",
      source: "medication_start",
      title: "Started Rosuvastatin 10mg nightly",
      metadata: { isCurrent: true },
    });
  });

  it("creates both start and end entries for stopped medication", () => {
    const med = makeMedication({
      id: "m2",
      medication_name: "Metformin",
      dose: "500mg",
      frequency: "twice daily",
      start_date: "2021-04-01",
      end_date: "2022-11-30",
      is_current: false,
    });
    const result = aggregateTimeline({
      events: [],
      medications: [med],
      documents: [],
    });

    expect(result).toHaveLength(2);
    // Sorted descending by date: end (2022-11-30) before start (2021-04-01)
    expect(result[0].id).toBe("med_end:m2");
    expect(result[0].date).toBe("2022-11-30");
    expect(result[0].title).toBe("Stopped Metformin");

    expect(result[1].id).toBe("med_start:m2");
    expect(result[1].date).toBe("2021-04-01");
    expect(result[1].title).toBe("Started Metformin 500mg twice daily");
  });

  it("maps documents with correct category", () => {
    const labDoc = makeDocument();
    const medDoc = makeDocument({
      id: "d2",
      file_name: "mri-report.pdf",
      document_category: "medical_report",
      created_at: "2026-02-11T08:00:00Z",
    });

    const result = aggregateTimeline({
      events: [],
      medications: [],
      documents: [labDoc, medDoc],
    });

    expect(result).toHaveLength(2);
    const lab = result.find((e) => e.id === "doc:d1")!;
    const med = result.find((e) => e.id === "doc:d2")!;

    expect(lab.source).toBe("lab_report");
    expect(lab.subtitle).toBe("Lab Report");
    expect(med.source).toBe("medical_report");
    expect(med.subtitle).toBe("Medical Report");
  });

  it("uses documentDates for real report date instead of created_at", () => {
    const doc = makeDocument({
      id: "d1",
      created_at: "2026-01-20T09:00:00Z", // upload date
    });

    const result = aggregateTimeline({
      events: [],
      medications: [],
      documents: [doc],
      documentDates: { d1: "2026-01-15" }, // actual test date
    });

    expect(result).toHaveLength(1);
    expect(result[0].date).toBe("2026-01-15");
  });

  it("falls back to created_at when documentDates has no entry", () => {
    const doc = makeDocument({
      id: "d1",
      created_at: "2026-01-20T09:00:00Z",
    });

    const result = aggregateTimeline({
      events: [],
      medications: [],
      documents: [doc],
      documentDates: {},
    });

    expect(result).toHaveLength(1);
    expect(result[0].date).toBe("2026-01-20");
  });

  it("sorts all entries descending by date", () => {
    const result = aggregateTimeline({
      events: [makeEvent({ id: "e1", event_date: "2025-03-01" })],
      medications: [makeMedication({ id: "m1", start_date: "2024-10-20" })],
      documents: [makeDocument({ id: "d1", created_at: "2026-01-20T09:00:00Z" })],
    });

    const dates = result.map((e) => e.date);
    expect(dates).toEqual([...dates].sort((a, b) => b.localeCompare(a)));
    expect(dates[0]).toBe("2026-01-20");
    expect(dates[dates.length - 1]).toBe("2024-10-20");
  });

  it("handles event subtitle with only provider name", () => {
    const event = makeEvent({ facility: null });
    const result = aggregateTimeline({
      events: [event],
      medications: [],
      documents: [],
    });
    expect(result[0].subtitle).toBe("Dr Smith");
  });

  it("handles event subtitle with no provider or facility", () => {
    const event = makeEvent({ provider_name: null, facility: null });
    const result = aggregateTimeline({
      events: [event],
      medications: [],
      documents: [],
    });
    expect(result[0].subtitle).toBeNull();
  });

  it("maps health summaries to timeline entries", () => {
    const summary: HealthSummary = {
      id: "hs1",
      user_id: "u1",
      input_fingerprint: "abcd1234",
      summary_content: {
        overview: "Overall health looks good.",
        keyFindings: ["Cholesterol improving"],
        areasOfConcern: [],
        positiveNotes: ["All liver markers optimal"],
        recommendations: ["Continue current diet"],
        confidence: 0.85,
      },
      model_used: "gpt-5-mini",
      generated_at: "2026-02-10T14:30:00Z",
      created_at: "2026-02-10T14:30:00Z",
    };

    const result = aggregateTimeline({
      events: [],
      medications: [],
      documents: [],
      healthSummaries: [summary],
    });

    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      id: "summary:hs1",
      date: "2026-02-10",
      source: "health_summary",
      eventType: "health_summary",
      title: "AI Health Summary",
      description: "Overall health looks good.",
    });
  });

  it("excludes health summaries when no healthSummaries provided", () => {
    const result = aggregateTimeline({
      events: [makeEvent()],
      medications: [],
      documents: [],
    });

    expect(result.every((e) => e.source !== "health_summary")).toBe(true);
  });
});
