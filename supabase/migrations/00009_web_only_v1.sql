-- Web-only v1: remove Apple Health schema and tighten allowed enum-like checks.

-- If legacy Apple Health rows exist, keep data but normalize unsupported values.
update public.documents
set file_type = 'other'
where file_type = 'apple_health';

update public.biomarker_readings
set source = 'manual'
where source = 'apple_health';

-- Drop Apple Health specific tables.
drop table if exists public.apple_health_metrics;
drop table if exists public.apple_health_imports;

-- Restrict document file types to web-only v1 scope.
alter table public.documents
  drop constraint if exists documents_file_type_check;

alter table public.documents
  add constraint documents_file_type_check
  check (file_type in ('pdf', 'dicom', 'image', 'other'));

-- Restrict reading sources to web-only v1 scope.
alter table public.biomarker_readings
  drop constraint if exists biomarker_readings_source_check;

alter table public.biomarker_readings
  add constraint biomarker_readings_source_check
  check (source in ('pdf_extraction', 'manual', 'fhir'));
