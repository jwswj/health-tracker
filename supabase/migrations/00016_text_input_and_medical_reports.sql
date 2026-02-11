-- Text input and medical reports support.
-- Allows pasting text directly (lab reports or medical reports like MRI/CT)
-- instead of requiring a PDF upload.

-- Add document_category column (lab_report or medical_report).
alter table public.documents
  add column document_category text not null default 'lab_report';

alter table public.documents
  add constraint documents_document_category_check
  check (document_category in ('lab_report', 'medical_report'));

-- Add content column for text-pasted documents.
alter table public.documents
  add column content text;

-- Make storage_path nullable (text-only docs have no file in storage).
alter table public.documents
  alter column storage_path drop not null;

-- Expand file_type check to include 'text'.
alter table public.documents
  drop constraint if exists documents_file_type_check;

alter table public.documents
  add constraint documents_file_type_check
  check (file_type in ('pdf', 'dicom', 'image', 'other', 'text'));

-- Ensure every document has either a file or text content.
alter table public.documents
  add constraint documents_has_content_check
  check (storage_path is not null or content is not null);

-- Index for filtering by category.
create index idx_documents_category on public.documents (document_category);

-- Expand biomarker_readings source check to include 'text_extraction'.
alter table public.biomarker_readings
  drop constraint if exists biomarker_readings_source_check;

alter table public.biomarker_readings
  add constraint biomarker_readings_source_check
  check (source in ('pdf_extraction', 'manual', 'fhir', 'text_extraction'));
