-- Raw extraction results from Claude/Mistral API
create table public.document_extractions (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.documents(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  raw_response jsonb not null,
  extracted_biomarkers jsonb not null default '[]',
  model_used text,
  confidence_score numeric,
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'rejected', 'partial')),
  created_at timestamptz not null default now()
);

create index idx_document_extractions_document on public.document_extractions(document_id);

-- RLS
alter table public.document_extractions enable row level security;

create policy "Users can view own extractions"
  on public.document_extractions for select
  using (auth.uid() = user_id);

create policy "Users can insert own extractions"
  on public.document_extractions for insert
  with check (auth.uid() = user_id);

create policy "Users can update own extractions"
  on public.document_extractions for update
  using (auth.uid() = user_id);
