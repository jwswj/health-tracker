import type { D1Database } from "@cloudflare/workers-types";
import { parseJsonColumn, toBool } from "@/lib/db";
import type {
  BiomarkerType,
  BiomarkerReading,
  BiomarkerAssessmentCache,
  BiomarkerAssessmentContent,
  Document,
  HealthSummary,
  HealthSummaryContent,
  LatestReading,
  Profile,
  ProfileMedication,
  ProfileSmokingHistory,
  ProfileSubstanceUse,
  ProfileSurgery,
  ReferenceRangeRow,
  ScreeningRecord,
  TimelineEvent,
} from "./types";

function mapDocument(row: Record<string, unknown>): Document {
  return {
    ...(row as unknown as Document),
    metadata: parseJsonColumn<Record<string, unknown>>(row.metadata, {}),
  };
}

function mapMedication(row: Record<string, unknown>): ProfileMedication {
  return {
    ...(row as unknown as ProfileMedication),
    is_current: toBool(row.is_current),
  };
}

function mapProfile(row: Record<string, unknown>): Profile {
  return {
    ...(row as unknown as Profile),
    has_cervix:
      row.has_cervix == null ? null : toBool(row.has_cervix),
    sexually_active:
      row.sexually_active == null ? null : toBool(row.sexually_active),
    ongoing_sti_risk: toBool(row.ongoing_sti_risk),
    postmenopausal: toBool(row.postmenopausal),
    diabetes_diagnosed: toBool(row.diabetes_diagnosed),
    kidney_risk_factors: toBool(row.kidney_risk_factors),
    high_risk_lung_cancer: toBool(row.high_risk_lung_cancer),
    skin_cancer_high_risk: toBool(row.skin_cancer_high_risk),
  };
}

function mapSmokingHistory(
  row: Record<string, unknown>
): ProfileSmokingHistory {
  return {
    ...(row as unknown as ProfileSmokingHistory),
    is_current: toBool(row.is_current),
  };
}

function mapSubstanceUse(row: Record<string, unknown>): ProfileSubstanceUse {
  return {
    ...(row as unknown as ProfileSubstanceUse),
    is_current: toBool(row.is_current),
  };
}

function mapScreeningRecord(row: Record<string, unknown>): ScreeningRecord {
  return {
    ...(row as unknown as ScreeningRecord),
    metadata: parseJsonColumn<Record<string, unknown>>(row.metadata, {}),
  };
}

function mapTimelineEvent(row: Record<string, unknown>): TimelineEvent {
  return {
    ...(row as unknown as TimelineEvent),
    metadata: parseJsonColumn<Record<string, unknown>>(row.metadata, {}),
  };
}

function mapHealthSummary(row: Record<string, unknown>): HealthSummary {
  return {
    ...(row as unknown as HealthSummary),
    summary_content: parseJsonColumn<HealthSummaryContent>(
      row.summary_content,
      {} as HealthSummaryContent
    ),
  };
}

/**
 * Latest reading per biomarker type for a user, with the matching reference
 * range. Replaces the former `get_latest_readings_by_user` Postgres function
 * (household access checks are done by callers via member-access.ts).
 */
export async function getLatestReadings(
  db: D1Database,
  userId: string
): Promise<LatestReading[]> {
  const { results } = await db
    .prepare(
      `WITH latest AS (
         SELECT br.*,
                ROW_NUMBER() OVER (
                  PARTITION BY br.biomarker_type_id
                  ORDER BY br.recorded_at DESC, br.created_at DESC
                ) AS rn
         FROM biomarker_readings br
         WHERE br.user_id = ?1
       )
       SELECT l.id AS reading_id,
              l.biomarker_type_id,
              bt.name AS biomarker_name,
              bt.slug AS biomarker_slug,
              bt.category,
              l.value,
              l.unit,
              l.recorded_at,
              l.source,
              rr.conventional_low,
              rr.conventional_high,
              rr.optimal_low,
              rr.optimal_high,
              bt.retest_interval_days
       FROM latest l
       JOIN biomarker_types bt ON bt.id = l.biomarker_type_id
       LEFT JOIN reference_ranges rr ON rr.id = (
         SELECT r2.id FROM reference_ranges r2
         WHERE r2.biomarker_type_id = bt.id
           AND (r2.sex = 'all' OR r2.sex = (SELECT sex FROM profiles WHERE id = ?1))
         LIMIT 1
       )
       WHERE l.rn = 1
       ORDER BY bt.category, bt.name`
    )
    .bind(userId)
    .all<LatestReading>();

  return results ?? [];
}

export async function getBiomarkerTypes(
  db: D1Database
): Promise<BiomarkerType[]> {
  const { results } = await db
    .prepare("SELECT * FROM biomarker_types ORDER BY category, name")
    .all<BiomarkerType>();
  return results ?? [];
}

export async function getBiomarkerBySlug(
  db: D1Database,
  slug: string
): Promise<BiomarkerType | null> {
  return db
    .prepare("SELECT * FROM biomarker_types WHERE slug = ?1")
    .bind(slug)
    .first<BiomarkerType>();
}

export async function getReadingsForBiomarker(
  db: D1Database,
  userId: string,
  biomarkerTypeId: string
): Promise<BiomarkerReading[]> {
  const { results } = await db
    .prepare(
      `SELECT * FROM biomarker_readings
       WHERE user_id = ?1 AND biomarker_type_id = ?2
       ORDER BY recorded_at ASC`
    )
    .bind(userId, biomarkerTypeId)
    .all<BiomarkerReading>();
  return results ?? [];
}

export async function getReferenceRanges(
  db: D1Database,
  biomarkerTypeId: string,
  sex?: string | null
): Promise<ReferenceRangeRow[]> {
  const statement = sex
    ? db
        .prepare(
          `SELECT * FROM reference_ranges
           WHERE biomarker_type_id = ?1 AND (sex = ?2 OR sex = 'all')`
        )
        .bind(biomarkerTypeId, sex)
    : db
        .prepare("SELECT * FROM reference_ranges WHERE biomarker_type_id = ?1")
        .bind(biomarkerTypeId);

  const { results } = await statement.all<ReferenceRangeRow>();
  return results ?? [];
}

export async function getAllReadingsForUser(
  db: D1Database,
  userId: string
): Promise<BiomarkerReading[]> {
  const { results } = await db
    .prepare(
      "SELECT * FROM biomarker_readings WHERE user_id = ?1 ORDER BY recorded_at ASC"
    )
    .bind(userId)
    .all<BiomarkerReading>();
  return results ?? [];
}

export async function getUserProfile(
  db: D1Database,
  userId: string
): Promise<Profile | null> {
  const row = await db
    .prepare("SELECT * FROM profiles WHERE id = ?1")
    .bind(userId)
    .first<Record<string, unknown>>();
  return row ? mapProfile(row) : null;
}

export async function getTimelineEvents(
  db: D1Database,
  userId: string
): Promise<TimelineEvent[]> {
  const { results } = await db
    .prepare(
      "SELECT * FROM timeline_events WHERE user_id = ?1 ORDER BY event_date DESC"
    )
    .bind(userId)
    .all<Record<string, unknown>>();
  return (results ?? []).map(mapTimelineEvent);
}

export async function getUserSurgeries(
  db: D1Database,
  userId: string
): Promise<ProfileSurgery[]> {
  const { results } = await db
    .prepare(
      "SELECT * FROM profile_surgeries WHERE user_id = ?1 ORDER BY surgery_date DESC"
    )
    .bind(userId)
    .all<ProfileSurgery>();
  return results ?? [];
}

export async function getUserMedications(
  db: D1Database,
  userId: string
): Promise<ProfileMedication[]> {
  const { results } = await db
    .prepare(
      "SELECT * FROM profile_medications WHERE user_id = ?1 ORDER BY start_date DESC"
    )
    .bind(userId)
    .all<Record<string, unknown>>();
  return (results ?? []).map(mapMedication);
}

export async function getUserSmokingHistory(
  db: D1Database,
  userId: string
): Promise<ProfileSmokingHistory[]> {
  const { results } = await db
    .prepare(
      "SELECT * FROM profile_smoking_history WHERE user_id = ?1 ORDER BY started_on DESC"
    )
    .bind(userId)
    .all<Record<string, unknown>>();
  return (results ?? []).map(mapSmokingHistory);
}

export async function getUserSubstanceUse(
  db: D1Database,
  userId: string
): Promise<ProfileSubstanceUse[]> {
  const { results } = await db
    .prepare(
      `SELECT * FROM profile_substance_use
       WHERE user_id = ?1
       ORDER BY started_on IS NULL, started_on DESC`
    )
    .bind(userId)
    .all<Record<string, unknown>>();
  return (results ?? []).map(mapSubstanceUse);
}

export async function getScreeningRecords(
  db: D1Database,
  userId: string
): Promise<ScreeningRecord[]> {
  const { results } = await db
    .prepare(
      "SELECT * FROM screening_records WHERE user_id = ?1 ORDER BY completed_at DESC"
    )
    .bind(userId)
    .all<Record<string, unknown>>();
  return (results ?? []).map(mapScreeningRecord);
}

export async function getUserDocuments(
  db: D1Database,
  userId: string
): Promise<Document[]> {
  const { results } = await db
    .prepare(
      "SELECT * FROM documents WHERE user_id = ?1 ORDER BY created_at DESC"
    )
    .bind(userId)
    .all<Record<string, unknown>>();
  return (results ?? []).map(mapDocument);
}

export async function getDocumentById(
  db: D1Database,
  documentId: string
): Promise<Document | null> {
  const row = await db
    .prepare("SELECT * FROM documents WHERE id = ?1")
    .bind(documentId)
    .first<Record<string, unknown>>();
  return row ? mapDocument(row) : null;
}

export async function getLatestHealthSummary(
  db: D1Database,
  userId: string
): Promise<HealthSummary | null> {
  const row = await db
    .prepare(
      `SELECT * FROM health_summaries
       WHERE user_id = ?1
       ORDER BY generated_at DESC
       LIMIT 1`
    )
    .bind(userId)
    .first<Record<string, unknown>>();
  return row ? mapHealthSummary(row) : null;
}

export async function getHealthSummaries(
  db: D1Database,
  userId: string
): Promise<HealthSummary[]> {
  const { results } = await db
    .prepare(
      "SELECT * FROM health_summaries WHERE user_id = ?1 ORDER BY generated_at DESC"
    )
    .bind(userId)
    .all<Record<string, unknown>>();
  return (results ?? []).map(mapHealthSummary);
}

export async function getBiomarkerAssessmentForReading(
  db: D1Database,
  userId: string,
  biomarkerTypeId: string,
  latestReadingId: string
): Promise<BiomarkerAssessmentCache | null> {
  const row = await db
    .prepare(
      `SELECT * FROM biomarker_assessments
       WHERE user_id = ?1 AND biomarker_type_id = ?2 AND latest_reading_id = ?3`
    )
    .bind(userId, biomarkerTypeId, latestReadingId)
    .first<Record<string, unknown>>();

  if (!row) return null;
  return {
    ...(row as unknown as BiomarkerAssessmentCache),
    assessment_content: parseJsonColumn<BiomarkerAssessmentContent>(
      row.assessment_content,
      {} as BiomarkerAssessmentContent
    ),
  };
}

/** Returns a map of document_id → earliest biomarker recorded_at date (YYYY-MM-DD). */
export async function getDocumentReportDates(
  db: D1Database,
  userId: string
): Promise<Record<string, string>> {
  const { results } = await db
    .prepare(
      `SELECT document_id, MIN(recorded_at) AS earliest
       FROM biomarker_readings
       WHERE user_id = ?1 AND document_id IS NOT NULL
       GROUP BY document_id`
    )
    .bind(userId)
    .all<{ document_id: string; earliest: string }>();

  const dates: Record<string, string> = {};
  for (const row of results ?? []) {
    dates[row.document_id] = row.earliest.slice(0, 10);
  }
  return dates;
}
