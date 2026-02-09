import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  BiomarkerType,
  BiomarkerReading,
  LatestReading,
  ReferenceRangeRow,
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

export async function getUserProfile(supabase: SupabaseClient, userId: string) {
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .single();

  if (error && error.code !== "PGRST116") throw error;
  return data;
}
