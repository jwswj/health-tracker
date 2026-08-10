export type Profile = {
  id: string;
  full_name: string | null;
  date_of_birth: string | null;
  sex: "male" | "female" | "other" | null;
  has_cervix: boolean | null;
  sexually_active: boolean | null;
  ongoing_sti_risk: boolean;
  postmenopausal: boolean;
  prostate_cancer_risk: "average" | "moderate" | "high";
  diabetes_diagnosed: boolean;
  kidney_risk_factors: boolean;
  high_risk_lung_cancer: boolean;
  skin_cancer_high_risk: boolean;
  background_free_text: string | null;
  background_ai_summary: string | null;
  background_last_parsed_at: string | null;
  previous_surgeries: string | null;
  current_medications: string | null;
  chronic_conditions: string | null;
  allergies: string | null;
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
  source: "pdf_extraction" | "text_extraction" | "manual" | "fhir" | null;
  document_id: string | null;
  notes: string | null;
  created_at: string;
};

export type Document = {
  id: string;
  user_id: string;
  file_name: string;
  file_type: "pdf" | "dicom" | "image" | "other" | "text";
  storage_path: string | null;
  document_category: "lab_report" | "medical_report";
  content: string | null;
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
  retest_interval_days: number;
};

export type Household = {
  id: string;
  name: string;
  created_by: string;
  created_at: string;
  updated_at: string;
};

export type HouseholdMember = {
  household_id: string;
  user_id: string;
  role: "admin" | "member";
  invited_by: string | null;
  created_at: string;
};

export type SourceConnection = {
  id: string;
  user_id: string;
  provider: "human_api" | "particle";
  external_account_id: string | null;
  status: "active" | "paused" | "error" | "revoked";
  cursor: string | null;
  metadata: Record<string, unknown>;
  last_synced_at: string | null;
  created_at: string;
  updated_at: string;
};

export type IngestionJob = {
  id: string;
  user_id: string;
  document_id: string | null;
  job_type: "document_extract" | "document_normalize" | "dicom_metadata" | "connector_sync";
  status: "queued" | "processing" | "completed" | "failed";
  priority: number;
  attempts: number;
  max_attempts: number;
  payload: Record<string, unknown>;
  result: Record<string, unknown> | null;
  error_message: string | null;
  available_at: string;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
};

export type ProfileSurgery = {
  id: string;
  user_id: string;
  procedure_name: string;
  body_part: string | null;
  actions_taken: string | null;
  surgery_date: string;
  surgeon_name: string | null;
  facility_name: string | null;
  notes: string | null;
  source: string;
  created_at: string;
  updated_at: string;
};

export type MedicationRecommendationSource = "clinician" | "self" | "unknown";

export type SmokingProductType =
  | "cigarettes"
  | "nicotine_pouches"
  | "marijuana";

export type ProfileSmokingHistory = {
  id: string;
  user_id: string;
  product_type: SmokingProductType;
  started_on: string;
  ended_on: string | null;
  is_current: boolean;
  units_per_day: number | null;
  unit_label: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type SubstanceType =
  | "alcohol"
  | "cocaine"
  | "mdma"
  | "ketamine"
  | "psychedelics"
  | "peptides";

export type SubstanceUsageStatus =
  | "never"
  | "former"
  | "current"
  | "occasional";

export type ProfileSubstanceUse = {
  id: string;
  user_id: string;
  substance: SubstanceType;
  usage_status: SubstanceUsageStatus;
  frequency: string | null;
  started_on: string | null;
  ended_on: string | null;
  is_current: boolean;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type ScreeningRecord = {
  id: string;
  user_id: string;
  screening_slug: string;
  screening_name: string;
  completed_at: string;
  outcome: string | null;
  notes: string | null;
  result_value: number | null;
  result_unit: string | null;
  source: string;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
};

export type ProfileMedication = {
  id: string;
  user_id: string;
  medication_name: string;
  dose: string | null;
  frequency: string | null;
  recommended_by: string | null;
  recommendation_source: MedicationRecommendationSource;
  recommendation_location: string | null;
  start_date: string;
  end_date: string | null;
  is_current: boolean;
  indication: string | null;
  notes: string | null;
  source: string;
  created_at: string;
  updated_at: string;
};

export type TimelineEventType =
  | "doctor_visit"
  | "specialist_visit"
  | "er_visit"
  | "hospital_admission"
  | "imaging"
  | "procedure"
  | "vaccination"
  | "other";

export type TimelineEvent = {
  id: string;
  user_id: string;
  event_type: TimelineEventType;
  title: string;
  provider_name: string | null;
  provider_specialty: string | null;
  facility: string | null;
  event_date: string;
  end_date: string | null;
  description: string | null;
  outcome: string | null;
  document_id: string | null;
  source: string;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
};

export type HealthSummaryContent = {
  overview: string;
  keyFindings: string[];
  areasOfConcern: string[];
  positiveNotes: string[];
  recommendations: string[];
  confidence: number;
};

export type HealthSummary = {
  id: string;
  user_id: string;
  input_fingerprint: string;
  summary_content: HealthSummaryContent;
  model_used: string | null;
  generated_at: string;
  created_at: string;
};

export type BiomarkerAssessmentContent = {
  summary: string;
  usefulness: string;
  rangePosition: string;
  trendAssessment: string;
  longevityFocus: string;
  actions: string[];
  followUpQuestions: string[];
  confidence: number;
  generatedAt: string;
  model: string;
};

export type BiomarkerAssessmentCache = {
  id: string;
  user_id: string;
  biomarker_type_id: string;
  latest_reading_id: string;
  assessment_content: BiomarkerAssessmentContent;
  model_used: string | null;
  generated_at: string;
  created_at: string;
};

export type TimelineEntryKind =
  | "timeline_event"
  | "surgery"
  | "medication_start"
  | "medication_end"
  | "lab_report"
  | "medical_report"
  | "health_summary";

export type TimelineEntry = {
  id: string;
  date: string;
  endDate: string | null;
  source: TimelineEntryKind;
  eventType: string;
  title: string;
  subtitle: string | null;
  description: string | null;
  outcome: string | null;
  documentId: string | null;
  sourceRecordId: string;
  metadata: Record<string, unknown>;
};
