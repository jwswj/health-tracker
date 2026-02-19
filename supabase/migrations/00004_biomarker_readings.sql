-- Individual biomarker readings
create table public.biomarker_readings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  biomarker_type_id uuid not null references public.biomarker_types(id) on delete cascade,
  value numeric not null,
  unit text not null,
  recorded_at timestamptz not null,
  source text check (source in ('pdf_extraction', 'manual', 'apple_health', 'fhir')),
  document_id uuid, -- FK added in migration 00005
  notes text,
  created_at timestamptz not null default now()
);

create index idx_biomarker_readings_user on public.biomarker_readings(user_id);
create index idx_biomarker_readings_type on public.biomarker_readings(biomarker_type_id);
create index idx_biomarker_readings_recorded on public.biomarker_readings(recorded_at desc);
create index idx_biomarker_readings_user_type on public.biomarker_readings(user_id, biomarker_type_id);

-- RLS
alter table public.biomarker_readings enable row level security;

create policy "Users can view own readings"
  on public.biomarker_readings for select
  using (auth.uid() = user_id);

create policy "Users can insert own readings"
  on public.biomarker_readings for insert
  with check (auth.uid() = user_id);

create policy "Users can update own readings"
  on public.biomarker_readings for update
  using (auth.uid() = user_id);

create policy "Users can delete own readings"
  on public.biomarker_readings for delete
  using (auth.uid() = user_id);
