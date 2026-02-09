-- Uploaded documents (PDFs, DICOM, etc.)
create table public.documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  file_name text not null,
  file_type text not null check (file_type in ('pdf', 'dicom', 'apple_health', 'image', 'other')),
  storage_path text not null,
  file_size_bytes bigint,
  processing_status text not null default 'pending' check (processing_status in ('pending', 'processing', 'completed', 'failed')),
  processing_error text,
  metadata jsonb default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_documents_user on public.documents(user_id);
create index idx_documents_status on public.documents(processing_status);

create trigger documents_updated_at
  before update on public.documents
  for each row execute function public.update_updated_at();

-- Add FK from biomarker_readings to documents
alter table public.biomarker_readings
  add constraint fk_biomarker_readings_document
  foreign key (document_id) references public.documents(id) on delete set null;

-- RLS
alter table public.documents enable row level security;

create policy "Users can view own documents"
  on public.documents for select
  using (auth.uid() = user_id);

create policy "Users can insert own documents"
  on public.documents for insert
  with check (auth.uid() = user_id);

create policy "Users can update own documents"
  on public.documents for update
  using (auth.uid() = user_id);

create policy "Users can delete own documents"
  on public.documents for delete
  using (auth.uid() = user_id);
