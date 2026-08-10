-- Health Tracker — Cloudflare D1 (SQLite) schema.
--
-- This is the consolidated final state of the former Supabase (Postgres)
-- migrations, translated to SQLite, plus the auth tables (users, sessions)
-- that replace Supabase Auth.
--
-- Conventions:
--   * UUIDs are stored as TEXT. App code generates them with crypto.randomUUID();
--     the DB default below is a fallback used by seed/import SQL.
--   * Timestamps are ISO-8601 TEXT (UTC), matching JS Date#toISOString().
--   * JSON columns (former jsonb) are TEXT containing serialized JSON.
--   * Authorization is enforced in the application data layer
--     (src/lib/member-access.ts + per-user filters); there is no RLS in D1.
--
-- Apply with: pnpm db:migrate:local  /  pnpm db:migrate:remote

-- ============================================================
-- Auth (replaces Supabase auth.users + sessions)
-- ============================================================

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY DEFAULT (
    lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' ||
    substr(lower(hex(randomblob(2))), 2) || '-' ||
    substr('89ab', (abs(random()) % 4) + 1, 1) ||
    substr(lower(hex(randomblob(2))), 2) || '-' || lower(hex(randomblob(6)))
  ),
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  -- Format: "pbkdf2:<iterations>:<salt-b64>:<hash-b64>" for native hashes,
  -- or a "$2a$/$2b$" bcrypt hash carried over from Supabase Auth (verified
  -- with bcryptjs, then transparently re-hashed to PBKDF2 on first login).
  password_hash TEXT,
  full_name TEXT,
  google_id TEXT UNIQUE,
  email_confirmed_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS sessions (
  -- SHA-256 hash of the bearer token stored in the session cookie.
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);

-- ============================================================
-- Profiles
-- ============================================================

CREATE TABLE IF NOT EXISTS profiles (
  id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  full_name TEXT,
  date_of_birth TEXT,
  sex TEXT CHECK (sex IN ('male', 'female', 'other')),
  background_free_text TEXT,
  background_ai_summary TEXT,
  background_last_parsed_at TEXT,
  gender_identity TEXT,
  previous_surgeries TEXT,
  current_medications TEXT,
  chronic_conditions TEXT,
  allergies TEXT,
  has_cervix INTEGER,
  sexually_active INTEGER,
  ongoing_sti_risk INTEGER NOT NULL DEFAULT 0,
  postmenopausal INTEGER NOT NULL DEFAULT 0,
  prostate_cancer_risk TEXT NOT NULL DEFAULT 'average'
    CHECK (prostate_cancer_risk IN ('average', 'moderate', 'high')),
  diabetes_diagnosed INTEGER NOT NULL DEFAULT 0,
  kidney_risk_factors INTEGER NOT NULL DEFAULT 0,
  high_risk_lung_cancer INTEGER NOT NULL DEFAULT 0,
  skin_cancer_high_risk INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TRIGGER IF NOT EXISTS profiles_updated_at
AFTER UPDATE ON profiles
FOR EACH ROW
BEGIN
  UPDATE profiles SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
  WHERE id = NEW.id;
END;

CREATE TABLE IF NOT EXISTS profile_smoking_history (
  id TEXT PRIMARY KEY DEFAULT (
    lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' ||
    substr(lower(hex(randomblob(2))), 2) || '-' ||
    substr('89ab', (abs(random()) % 4) + 1, 1) ||
    substr(lower(hex(randomblob(2))), 2) || '-' || lower(hex(randomblob(6)))
  ),
  user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  product_type TEXT NOT NULL
    CHECK (product_type IN ('cigarettes', 'nicotine_pouches', 'marijuana')),
  started_on TEXT NOT NULL,
  ended_on TEXT,
  is_current INTEGER NOT NULL DEFAULT 0,
  units_per_day REAL,
  unit_label TEXT,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  CHECK (ended_on IS NULL OR ended_on >= started_on)
);

CREATE INDEX IF NOT EXISTS idx_profile_smoking_history_user
  ON profile_smoking_history(user_id);
CREATE INDEX IF NOT EXISTS idx_profile_smoking_history_user_product
  ON profile_smoking_history(user_id, product_type, started_on DESC);

CREATE TRIGGER IF NOT EXISTS profile_smoking_history_updated_at
AFTER UPDATE ON profile_smoking_history
FOR EACH ROW
BEGIN
  UPDATE profile_smoking_history
  SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
  WHERE id = NEW.id;
END;

CREATE TABLE IF NOT EXISTS profile_substance_use (
  id TEXT PRIMARY KEY DEFAULT (
    lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' ||
    substr(lower(hex(randomblob(2))), 2) || '-' ||
    substr('89ab', (abs(random()) % 4) + 1, 1) ||
    substr(lower(hex(randomblob(2))), 2) || '-' || lower(hex(randomblob(6)))
  ),
  user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  substance TEXT NOT NULL
    CHECK (substance IN ('alcohol', 'cocaine', 'mdma', 'ketamine', 'psychedelics', 'peptides')),
  usage_status TEXT NOT NULL DEFAULT 'current'
    CHECK (usage_status IN ('never', 'former', 'current', 'occasional')),
  frequency TEXT,
  started_on TEXT,
  ended_on TEXT,
  is_current INTEGER NOT NULL DEFAULT 0,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  CHECK (ended_on IS NULL OR started_on IS NULL OR ended_on >= started_on)
);

CREATE INDEX IF NOT EXISTS idx_profile_substance_use_user
  ON profile_substance_use(user_id);
CREATE INDEX IF NOT EXISTS idx_profile_substance_use_user_substance
  ON profile_substance_use(user_id, substance, started_on DESC);

CREATE TRIGGER IF NOT EXISTS profile_substance_use_updated_at
AFTER UPDATE ON profile_substance_use
FOR EACH ROW
BEGIN
  UPDATE profile_substance_use
  SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
  WHERE id = NEW.id;
END;

CREATE TABLE IF NOT EXISTS screening_records (
  id TEXT PRIMARY KEY DEFAULT (
    lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' ||
    substr(lower(hex(randomblob(2))), 2) || '-' ||
    substr('89ab', (abs(random()) % 4) + 1, 1) ||
    substr(lower(hex(randomblob(2))), 2) || '-' || lower(hex(randomblob(6)))
  ),
  user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  screening_slug TEXT NOT NULL,
  screening_name TEXT NOT NULL,
  completed_at TEXT NOT NULL,
  outcome TEXT,
  notes TEXT,
  result_value REAL,
  result_unit TEXT,
  source TEXT NOT NULL DEFAULT 'manual',
  metadata TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_screening_records_user
  ON screening_records(user_id);
CREATE INDEX IF NOT EXISTS idx_screening_records_user_slug_date
  ON screening_records(user_id, screening_slug, completed_at DESC);

CREATE TRIGGER IF NOT EXISTS screening_records_updated_at
AFTER UPDATE ON screening_records
FOR EACH ROW
BEGIN
  UPDATE screening_records
  SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
  WHERE id = NEW.id;
END;

-- ============================================================
-- Households (family sharing)
-- ============================================================

CREATE TABLE IF NOT EXISTS households (
  id TEXT PRIMARY KEY DEFAULT (
    lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' ||
    substr(lower(hex(randomblob(2))), 2) || '-' ||
    substr('89ab', (abs(random()) % 4) + 1, 1) ||
    substr(lower(hex(randomblob(2))), 2) || '-' || lower(hex(randomblob(6)))
  ),
  name TEXT NOT NULL,
  created_by TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TRIGGER IF NOT EXISTS households_updated_at
AFTER UPDATE ON households
FOR EACH ROW
BEGIN
  UPDATE households SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
  WHERE id = NEW.id;
END;

CREATE TABLE IF NOT EXISTS household_members (
  household_id TEXT NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('admin', 'member')),
  invited_by TEXT REFERENCES profiles(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (household_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_household_members_user ON household_members(user_id);
CREATE INDEX IF NOT EXISTS idx_household_members_household ON household_members(household_id);

-- ============================================================
-- Biomarker catalog
-- ============================================================

CREATE TABLE IF NOT EXISTS biomarker_types (
  id TEXT PRIMARY KEY DEFAULT (
    lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' ||
    substr(lower(hex(randomblob(2))), 2) || '-' ||
    substr('89ab', (abs(random()) % 4) + 1, 1) ||
    substr(lower(hex(randomblob(2))), 2) || '-' || lower(hex(randomblob(6)))
  ),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL,
  default_unit TEXT NOT NULL,
  loinc_code TEXT,
  description TEXT,
  retest_interval_days INTEGER NOT NULL DEFAULT 365,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_biomarker_types_category ON biomarker_types(category);
CREATE INDEX IF NOT EXISTS idx_biomarker_types_slug ON biomarker_types(slug);

CREATE TABLE IF NOT EXISTS reference_ranges (
  id TEXT PRIMARY KEY DEFAULT (
    lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' ||
    substr(lower(hex(randomblob(2))), 2) || '-' ||
    substr('89ab', (abs(random()) % 4) + 1, 1) ||
    substr(lower(hex(randomblob(2))), 2) || '-' || lower(hex(randomblob(6)))
  ),
  biomarker_type_id TEXT NOT NULL REFERENCES biomarker_types(id) ON DELETE CASCADE,
  sex TEXT CHECK (sex IN ('male', 'female', 'all')),
  age_min INTEGER,
  age_max INTEGER,
  conventional_low REAL,
  conventional_high REAL,
  optimal_low REAL,
  optimal_high REAL,
  unit TEXT NOT NULL,
  source TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_reference_ranges_biomarker ON reference_ranges(biomarker_type_id);

-- ============================================================
-- Documents
-- ============================================================

CREATE TABLE IF NOT EXISTS documents (
  id TEXT PRIMARY KEY DEFAULT (
    lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' ||
    substr(lower(hex(randomblob(2))), 2) || '-' ||
    substr('89ab', (abs(random()) % 4) + 1, 1) ||
    substr(lower(hex(randomblob(2))), 2) || '-' || lower(hex(randomblob(6)))
  ),
  user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  file_type TEXT NOT NULL CHECK (file_type IN ('pdf', 'dicom', 'image', 'other', 'text')),
  storage_path TEXT,
  content TEXT,
  document_category TEXT NOT NULL DEFAULT 'lab_report'
    CHECK (document_category IN ('lab_report', 'medical_report')),
  file_size_bytes INTEGER,
  processing_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (processing_status IN ('pending', 'processing', 'completed', 'failed')),
  processing_error TEXT,
  metadata TEXT DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  CHECK (storage_path IS NOT NULL OR content IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS idx_documents_user ON documents(user_id);
CREATE INDEX IF NOT EXISTS idx_documents_status ON documents(processing_status);
CREATE INDEX IF NOT EXISTS idx_documents_category ON documents(document_category);

CREATE TRIGGER IF NOT EXISTS documents_updated_at
AFTER UPDATE ON documents
FOR EACH ROW
BEGIN
  UPDATE documents SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
  WHERE id = NEW.id;
END;

-- ============================================================
-- Biomarker readings
-- ============================================================

CREATE TABLE IF NOT EXISTS biomarker_readings (
  id TEXT PRIMARY KEY DEFAULT (
    lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' ||
    substr(lower(hex(randomblob(2))), 2) || '-' ||
    substr('89ab', (abs(random()) % 4) + 1, 1) ||
    substr(lower(hex(randomblob(2))), 2) || '-' || lower(hex(randomblob(6)))
  ),
  user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  biomarker_type_id TEXT NOT NULL REFERENCES biomarker_types(id) ON DELETE CASCADE,
  value REAL NOT NULL,
  unit TEXT NOT NULL,
  recorded_at TEXT NOT NULL,
  source TEXT CHECK (source IN ('pdf_extraction', 'manual', 'fhir', 'text_extraction')),
  document_id TEXT REFERENCES documents(id) ON DELETE SET NULL,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_biomarker_readings_user ON biomarker_readings(user_id);
CREATE INDEX IF NOT EXISTS idx_biomarker_readings_type ON biomarker_readings(biomarker_type_id);
CREATE INDEX IF NOT EXISTS idx_biomarker_readings_recorded ON biomarker_readings(recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_biomarker_readings_user_type ON biomarker_readings(user_id, biomarker_type_id);

-- ============================================================
-- Document extractions
-- ============================================================

CREATE TABLE IF NOT EXISTS document_extractions (
  id TEXT PRIMARY KEY DEFAULT (
    lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' ||
    substr(lower(hex(randomblob(2))), 2) || '-' ||
    substr('89ab', (abs(random()) % 4) + 1, 1) ||
    substr(lower(hex(randomblob(2))), 2) || '-' || lower(hex(randomblob(6)))
  ),
  document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  raw_response TEXT NOT NULL,
  extracted_biomarkers TEXT NOT NULL DEFAULT '[]',
  model_used TEXT,
  confidence_score REAL,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'confirmed', 'rejected', 'partial')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_document_extractions_document ON document_extractions(document_id);

-- ============================================================
-- Connectors / ingestion / retest
-- ============================================================

CREATE TABLE IF NOT EXISTS source_connections (
  id TEXT PRIMARY KEY DEFAULT (
    lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' ||
    substr(lower(hex(randomblob(2))), 2) || '-' ||
    substr('89ab', (abs(random()) % 4) + 1, 1) ||
    substr(lower(hex(randomblob(2))), 2) || '-' || lower(hex(randomblob(6)))
  ),
  user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  provider TEXT NOT NULL CHECK (provider IN ('human_api', 'particle')),
  external_account_id TEXT,
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'paused', 'error', 'revoked')),
  encrypted_access_token TEXT,
  encrypted_refresh_token TEXT,
  cursor TEXT,
  metadata TEXT NOT NULL DEFAULT '{}',
  last_synced_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (user_id, provider, external_account_id)
);

CREATE INDEX IF NOT EXISTS idx_source_connections_user ON source_connections(user_id);
CREATE INDEX IF NOT EXISTS idx_source_connections_provider ON source_connections(provider);

CREATE TRIGGER IF NOT EXISTS source_connections_updated_at
AFTER UPDATE ON source_connections
FOR EACH ROW
BEGIN
  UPDATE source_connections SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
  WHERE id = NEW.id;
END;

CREATE TABLE IF NOT EXISTS sync_runs (
  id TEXT PRIMARY KEY DEFAULT (
    lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' ||
    substr(lower(hex(randomblob(2))), 2) || '-' ||
    substr('89ab', (abs(random()) % 4) + 1, 1) ||
    substr(lower(hex(randomblob(2))), 2) || '-' || lower(hex(randomblob(6)))
  ),
  connection_id TEXT NOT NULL REFERENCES source_connections(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  provider TEXT NOT NULL CHECK (provider IN ('human_api', 'particle')),
  idempotency_key TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'running'
    CHECK (status IN ('running', 'completed', 'failed')),
  records_fetched INTEGER NOT NULL DEFAULT 0,
  records_upserted INTEGER NOT NULL DEFAULT 0,
  started_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  finished_at TEXT,
  error_message TEXT,
  metadata TEXT NOT NULL DEFAULT '{}',
  UNIQUE (connection_id, idempotency_key)
);

CREATE INDEX IF NOT EXISTS idx_sync_runs_connection ON sync_runs(connection_id);
CREATE INDEX IF NOT EXISTS idx_sync_runs_user ON sync_runs(user_id);
CREATE INDEX IF NOT EXISTS idx_sync_runs_started ON sync_runs(started_at DESC);

CREATE TABLE IF NOT EXISTS ingestion_jobs (
  id TEXT PRIMARY KEY DEFAULT (
    lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' ||
    substr(lower(hex(randomblob(2))), 2) || '-' ||
    substr('89ab', (abs(random()) % 4) + 1, 1) ||
    substr(lower(hex(randomblob(2))), 2) || '-' || lower(hex(randomblob(6)))
  ),
  user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  document_id TEXT REFERENCES documents(id) ON DELETE CASCADE,
  job_type TEXT NOT NULL CHECK (job_type IN ('document_extract', 'document_normalize', 'dicom_metadata', 'connector_sync')),
  status TEXT NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued', 'processing', 'completed', 'failed')),
  priority INTEGER NOT NULL DEFAULT 100,
  attempts INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 3,
  payload TEXT NOT NULL DEFAULT '{}',
  result TEXT,
  error_message TEXT,
  available_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  started_at TEXT,
  completed_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_ingestion_jobs_status_available ON ingestion_jobs(status, available_at);
CREATE INDEX IF NOT EXISTS idx_ingestion_jobs_user ON ingestion_jobs(user_id);
CREATE INDEX IF NOT EXISTS idx_ingestion_jobs_document ON ingestion_jobs(document_id);

CREATE TABLE IF NOT EXISTS observation_evidence (
  id TEXT PRIMARY KEY DEFAULT (
    lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' ||
    substr(lower(hex(randomblob(2))), 2) || '-' ||
    substr('89ab', (abs(random()) % 4) + 1, 1) ||
    substr(lower(hex(randomblob(2))), 2) || '-' || lower(hex(randomblob(6)))
  ),
  reading_id TEXT NOT NULL REFERENCES biomarker_readings(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  document_id TEXT REFERENCES documents(id) ON DELETE SET NULL,
  source_connection_id TEXT REFERENCES source_connections(id) ON DELETE SET NULL,
  source_record_id TEXT,
  evidence TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_observation_evidence_reading ON observation_evidence(reading_id);
CREATE INDEX IF NOT EXISTS idx_observation_evidence_user ON observation_evidence(user_id);

CREATE TABLE IF NOT EXISTS retest_rules (
  id TEXT PRIMARY KEY DEFAULT (
    lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' ||
    substr(lower(hex(randomblob(2))), 2) || '-' ||
    substr('89ab', (abs(random()) % 4) + 1, 1) ||
    substr(lower(hex(randomblob(2))), 2) || '-' || lower(hex(randomblob(6)))
  ),
  user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  biomarker_type_id TEXT NOT NULL REFERENCES biomarker_types(id) ON DELETE CASCADE,
  interval_days INTEGER NOT NULL CHECK (interval_days > 0),
  due_soon_window_days INTEGER NOT NULL DEFAULT 30 CHECK (due_soon_window_days >= 0),
  reason TEXT,
  active INTEGER NOT NULL DEFAULT 1,
  created_by TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (user_id, biomarker_type_id)
);

CREATE TRIGGER IF NOT EXISTS retest_rules_updated_at
AFTER UPDATE ON retest_rules
FOR EACH ROW
BEGIN
  UPDATE retest_rules SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
  WHERE id = NEW.id;
END;

CREATE TABLE IF NOT EXISTS retest_recommendations (
  id TEXT PRIMARY KEY DEFAULT (
    lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' ||
    substr(lower(hex(randomblob(2))), 2) || '-' ||
    substr('89ab', (abs(random()) % 4) + 1, 1) ||
    substr(lower(hex(randomblob(2))), 2) || '-' || lower(hex(randomblob(6)))
  ),
  user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  biomarker_type_id TEXT NOT NULL REFERENCES biomarker_types(id) ON DELETE CASCADE,
  latest_reading_id TEXT REFERENCES biomarker_readings(id) ON DELETE SET NULL,
  due_at TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('upcoming', 'due-soon', 'overdue', 'completed')),
  days_until_due INTEGER NOT NULL,
  reason TEXT,
  last_evaluated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (user_id, biomarker_type_id)
);

CREATE INDEX IF NOT EXISTS idx_retest_recommendations_user_status ON retest_recommendations(user_id, status);
CREATE INDEX IF NOT EXISTS idx_retest_recommendations_due_at ON retest_recommendations(due_at);

CREATE TRIGGER IF NOT EXISTS retest_recommendations_updated_at
AFTER UPDATE ON retest_recommendations
FOR EACH ROW
BEGIN
  UPDATE retest_recommendations SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
  WHERE id = NEW.id;
END;

-- ============================================================
-- Clinical context (surgeries, medications)
-- ============================================================

CREATE TABLE IF NOT EXISTS profile_surgeries (
  id TEXT PRIMARY KEY DEFAULT (
    lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' ||
    substr(lower(hex(randomblob(2))), 2) || '-' ||
    substr('89ab', (abs(random()) % 4) + 1, 1) ||
    substr(lower(hex(randomblob(2))), 2) || '-' || lower(hex(randomblob(6)))
  ),
  user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  procedure_name TEXT NOT NULL,
  surgery_date TEXT NOT NULL,
  body_part TEXT,
  actions_taken TEXT,
  surgeon_name TEXT,
  facility_name TEXT,
  notes TEXT,
  source TEXT NOT NULL DEFAULT 'ai_background_parse',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_profile_surgeries_user_date
  ON profile_surgeries(user_id, surgery_date DESC);

CREATE TRIGGER IF NOT EXISTS profile_surgeries_updated_at
AFTER UPDATE ON profile_surgeries
FOR EACH ROW
BEGIN
  UPDATE profile_surgeries SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
  WHERE id = NEW.id;
END;

CREATE TABLE IF NOT EXISTS profile_medications (
  id TEXT PRIMARY KEY DEFAULT (
    lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' ||
    substr(lower(hex(randomblob(2))), 2) || '-' ||
    substr('89ab', (abs(random()) % 4) + 1, 1) ||
    substr(lower(hex(randomblob(2))), 2) || '-' || lower(hex(randomblob(6)))
  ),
  user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  medication_name TEXT NOT NULL,
  dose TEXT,
  frequency TEXT,
  recommended_by TEXT,
  recommendation_source TEXT NOT NULL DEFAULT 'unknown'
    CHECK (recommendation_source IN ('clinician', 'self', 'unknown')),
  recommendation_location TEXT,
  start_date TEXT NOT NULL,
  end_date TEXT,
  is_current INTEGER NOT NULL DEFAULT 0,
  indication TEXT,
  notes TEXT,
  source TEXT NOT NULL DEFAULT 'ai_background_parse',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  CHECK (end_date IS NULL OR end_date >= start_date)
);

CREATE INDEX IF NOT EXISTS idx_profile_medications_user_dates
  ON profile_medications(user_id, start_date DESC, end_date DESC);

CREATE TRIGGER IF NOT EXISTS profile_medications_updated_at
AFTER UPDATE ON profile_medications
FOR EACH ROW
BEGIN
  UPDATE profile_medications SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
  WHERE id = NEW.id;
END;

-- ============================================================
-- Timeline events
-- ============================================================

CREATE TABLE IF NOT EXISTS timeline_events (
  id TEXT PRIMARY KEY DEFAULT (
    lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' ||
    substr(lower(hex(randomblob(2))), 2) || '-' ||
    substr('89ab', (abs(random()) % 4) + 1, 1) ||
    substr(lower(hex(randomblob(2))), 2) || '-' || lower(hex(randomblob(6)))
  ),
  user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL CHECK (event_type IN (
    'doctor_visit', 'specialist_visit', 'er_visit',
    'hospital_admission', 'imaging', 'procedure',
    'vaccination', 'other'
  )),
  title TEXT NOT NULL,
  provider_name TEXT,
  provider_specialty TEXT,
  facility TEXT,
  event_date TEXT NOT NULL,
  end_date TEXT,
  description TEXT,
  outcome TEXT,
  document_id TEXT REFERENCES documents(id) ON DELETE SET NULL,
  source TEXT NOT NULL DEFAULT 'manual',
  metadata TEXT DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  CHECK (end_date IS NULL OR end_date >= event_date)
);

CREATE INDEX IF NOT EXISTS idx_timeline_events_user_date
  ON timeline_events(user_id, event_date DESC);
CREATE INDEX IF NOT EXISTS idx_timeline_events_user_type
  ON timeline_events(user_id, event_type);

CREATE TRIGGER IF NOT EXISTS timeline_events_updated_at
AFTER UPDATE ON timeline_events
FOR EACH ROW
BEGIN
  UPDATE timeline_events SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
  WHERE id = NEW.id;
END;

-- ============================================================
-- AI caches
-- ============================================================

CREATE TABLE IF NOT EXISTS biomarker_assessments (
  id TEXT PRIMARY KEY DEFAULT (
    lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' ||
    substr(lower(hex(randomblob(2))), 2) || '-' ||
    substr('89ab', (abs(random()) % 4) + 1, 1) ||
    substr(lower(hex(randomblob(2))), 2) || '-' || lower(hex(randomblob(6)))
  ),
  user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  biomarker_type_id TEXT NOT NULL REFERENCES biomarker_types(id) ON DELETE CASCADE,
  latest_reading_id TEXT NOT NULL REFERENCES biomarker_readings(id) ON DELETE CASCADE,
  assessment_content TEXT NOT NULL,
  model_used TEXT,
  generated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (user_id, biomarker_type_id, latest_reading_id)
);

CREATE INDEX IF NOT EXISTS idx_biomarker_assessments_user_biomarker_generated
  ON biomarker_assessments(user_id, biomarker_type_id, generated_at DESC);
CREATE INDEX IF NOT EXISTS idx_biomarker_assessments_latest_reading
  ON biomarker_assessments(latest_reading_id);

CREATE TABLE IF NOT EXISTS health_summaries (
  id TEXT PRIMARY KEY DEFAULT (
    lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' ||
    substr(lower(hex(randomblob(2))), 2) || '-' ||
    substr('89ab', (abs(random()) % 4) + 1, 1) ||
    substr(lower(hex(randomblob(2))), 2) || '-' || lower(hex(randomblob(6)))
  ),
  user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  input_fingerprint TEXT NOT NULL,
  summary_content TEXT NOT NULL,
  model_used TEXT,
  generated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_health_summaries_user_generated
  ON health_summaries(user_id, generated_at DESC);
CREATE INDEX IF NOT EXISTS idx_health_summaries_user_fingerprint
  ON health_summaries(user_id, input_fingerprint);
