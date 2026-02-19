import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  BiomarkerType,
  BiomarkerReading,
  BiomarkerAssessmentCache,
  Document,
  HealthSummary,
  LatestReading,
  ProfileMedication,
  ProfileSurgery,
  ReferenceRangeRow,
  TimelineEvent,
} from "./types";

export async function getLatestReadings(
  supabase: SupabaseClient,
  userId: string
): Promise<LatestReading[]> {
  const { data, error } = await supabase.rpc("get_latest_readings_by_user", {
    p_user_id: userId,
  });

  if (error) throw error;
  return (data ?? []) as LatestReading[];
}

export async function getBiomarkerTypes(
  supabase: SupabaseClient
): Promise<BiomarkerType[]> {
  const { data, error } = await supabase
    .from("biomarker_types")
    .select("*")
    .order("category")
    .order("name");

  if (error) throw error;
  return (data ?? []) as BiomarkerType[];
}

export async function getBiomarkerBySlug(
  supabase: SupabaseClient,
  slug: string
): Promise<BiomarkerType | null> {
  const { data, error } = await supabase
    .from("biomarker_types")
    .select("*")
    .eq("slug", slug)
    .single();

  if (error && error.code !== "PGRST116") throw error;
  return data as BiomarkerType | null;
}

export async function getReadingsForBiomarker(
  supabase: SupabaseClient,
  userId: string,
  biomarkerTypeId: string
): Promise<BiomarkerReading[]> {
  const { data, error } = await supabase
    .from("biomarker_readings")
    .select("*")
    .eq("user_id", userId)
    .eq("biomarker_type_id", biomarkerTypeId)
    .order("recorded_at", { ascending: true });

  if (error) throw error;
  return (data ?? []) as BiomarkerReading[];
}

export async function getReferenceRanges(
  supabase: SupabaseClient,
  biomarkerTypeId: string,
  sex?: string | null
): Promise<ReferenceRangeRow[]> {
  let query = supabase
    .from("reference_ranges")
    .select("*")
    .eq("biomarker_type_id", biomarkerTypeId);

  if (sex) {
    query = query.or(`sex.eq.${sex},sex.eq.all`);
  }

  const { data, error } = await query;

  if (error) throw error;
  return (data ?? []) as ReferenceRangeRow[];
}

export async function getAllReadingsForUser(
  supabase: SupabaseClient,
  userId: string
): Promise<BiomarkerReading[]> {
  const { data, error } = await supabase
    .from("biomarker_readings")
    .select("*")
    .eq("user_id", userId)
    .order("recorded_at", { ascending: true });

  if (error) throw error;
  return (data ?? []) as BiomarkerReading[];
}

export async function getUserProfile(supabase: SupabaseClient, userId: string) {
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .single();

  if (error && error.code !== "PGRST116") throw error;
  return data;
}

export async function getTimelineEvents(
  supabase: SupabaseClient,
  userId: string
): Promise<TimelineEvent[]> {
  const { data, error } = await supabase
    .from("timeline_events")
    .select("*")
    .eq("user_id", userId)
    .order("event_date", { ascending: false });

  if (error) throw error;
  return (data ?? []) as TimelineEvent[];
}

export async function getUserSurgeries(
  supabase: SupabaseClient,
  userId: string
): Promise<ProfileSurgery[]> {
  const { data, error } = await supabase
    .from("profile_surgeries")
    .select("*")
    .eq("user_id", userId)
    .order("surgery_date", { ascending: false });

  if (error) throw error;
  return (data ?? []) as ProfileSurgery[];
}

export async function getUserMedications(
  supabase: SupabaseClient,
  userId: string
): Promise<ProfileMedication[]> {
  const { data, error } = await supabase
    .from("profile_medications")
    .select("*")
    .eq("user_id", userId)
    .order("start_date", { ascending: false });

  if (error) throw error;
  return (data ?? []) as ProfileMedication[];
}

export async function getUserDocuments(
  supabase: SupabaseClient,
  userId: string
): Promise<Document[]> {
  const { data, error } = await supabase
    .from("documents")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return (data ?? []) as Document[];
}

export async function getLatestHealthSummary(
  supabase: SupabaseClient,
  userId: string
): Promise<HealthSummary | null> {
  const { data, error } = await supabase
    .from("health_summaries")
    .select("*")
    .eq("user_id", userId)
    .order("generated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  return data as HealthSummary | null;
}

export async function getHealthSummaries(
  supabase: SupabaseClient,
  userId: string
): Promise<HealthSummary[]> {
  const { data, error } = await supabase
    .from("health_summaries")
    .select("*")
    .eq("user_id", userId)
    .order("generated_at", { ascending: false });

  if (error) throw error;
  return (data ?? []) as HealthSummary[];
}

export async function getBiomarkerAssessmentForReading(
  supabase: SupabaseClient,
  userId: string,
  biomarkerTypeId: string,
  latestReadingId: string
): Promise<BiomarkerAssessmentCache | null> {
  const { data, error } = await supabase
    .from("biomarker_assessments")
    .select("*")
    .eq("user_id", userId)
    .eq("biomarker_type_id", biomarkerTypeId)
    .eq("latest_reading_id", latestReadingId)
    .maybeSingle();

  if (error) throw error;
  return data as BiomarkerAssessmentCache | null;
}

/** Returns a map of document_id → earliest biomarker recorded_at date (YYYY-MM-DD). */
export async function getDocumentReportDates(
  supabase: SupabaseClient,
  userId: string
): Promise<Record<string, string>> {
  const { data, error } = await supabase
    .from("biomarker_readings")
    .select("document_id, recorded_at")
    .eq("user_id", userId)
    .not("document_id", "is", null)
    .order("recorded_at", { ascending: true });

  if (error) throw error;

  const dates: Record<string, string> = {};
  for (const row of data ?? []) {
    const docId = row.document_id as string;
    if (!dates[docId]) {
      dates[docId] = (row.recorded_at as string).slice(0, 10);
    }
  }
  return dates;
}
