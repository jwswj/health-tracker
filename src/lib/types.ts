export type Profile = {
  id: string;
  full_name: string | null;
  date_of_birth: string | null;
  sex: "male" | "female" | "other" | null;
  created_at: string;
  updated_at: string;
};

export type BiomarkerType = {
  id: string;
  name: string;
  slug: string;
  category: string;
  default_unit: string;
  loinc_code: string | null;
  description: string | null;
  retest_interval_days: number;
  created_at: string;
};

export type ReferenceRangeRow = {
  id: string;
  biomarker_type_id: string;
  sex: "male" | "female" | "all" | null;
  age_min: number | null;
  age_max: number | null;
  conventional_low: number | null;
  conventional_high: number | null;
  optimal_low: number | null;
  optimal_high: number | null;
  unit: string;
  source: string | null;
  created_at: string;
};

export type BiomarkerReading = {
  id: string;
  user_id: string;
  biomarker_type_id: string;
  value: number;
  unit: string;
  recorded_at: string;
  source: "pdf_extraction" | "manual" | "apple_health" | "fhir" | null;
  document_id: string | null;
  notes: string | null;
  created_at: string;
};

export type Document = {
  id: string;
  user_id: string;
  file_name: string;
  file_type: "pdf" | "dicom" | "apple_health" | "image" | "other";
  storage_path: string;
  file_size_bytes: number | null;
  processing_status: "pending" | "processing" | "completed" | "failed";
  processing_error: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
};

export type DocumentExtraction = {
  id: string;
  document_id: string;
  user_id: string;
  raw_response: Record<string, unknown>;
  extracted_biomarkers: ExtractedBiomarker[];
  model_used: string | null;
  confidence_score: number | null;
  status: "pending" | "confirmed" | "rejected" | "partial";
  created_at: string;
};

export type ExtractedBiomarker = {
  name: string;
  value: number;
  unit: string;
  reference_range_text?: string;
  date?: string;
  matched_slug?: string;
  confidence?: number;
};

export type LatestReading = {
  reading_id: string;
  biomarker_type_id: string;
  biomarker_name: string;
  biomarker_slug: string;
  category: string;
  value: number;
  unit: string;
  recorded_at: string;
  source: string | null;
  conventional_low: number | null;
  conventional_high: number | null;
  optimal_low: number | null;
  optimal_high: number | null;
};

export type AppleHealthImport = {
  id: string;
  user_id: string;
  document_id: string | null;
  records_imported: number;
  date_range_start: string | null;
  date_range_end: string | null;
  import_status: "pending" | "processing" | "completed" | "failed";
  error_message: string | null;
  created_at: string;
};

export type AppleHealthMetric = {
  id: string;
  user_id: string;
  import_id: string;
  metric_type: string;
  value: number;
  unit: string;
  source_name: string | null;
  recorded_at: string;
  created_at: string;
};
