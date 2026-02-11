-- Cache AI biomarker assessments so they only regenerate for new readings.
create table if not exists public.biomarker_assessments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  biomarker_type_id uuid not null references public.biomarker_types(id) on delete cascade,
  latest_reading_id uuid not null references public.biomarker_readings(id) on delete cascade,
  assessment_content jsonb not null,
  model_used text,
  generated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (user_id, biomarker_type_id, latest_reading_id)
);

create index if not exists idx_biomarker_assessments_user_biomarker_generated
  on public.biomarker_assessments (user_id, biomarker_type_id, generated_at desc);

create index if not exists idx_biomarker_assessments_latest_reading
  on public.biomarker_assessments (latest_reading_id);

alter table public.biomarker_assessments enable row level security;

create policy "Users can view own biomarker assessments"
  on public.biomarker_assessments for select
  using (auth.uid() = user_id);

create policy "Users can insert own biomarker assessments"
  on public.biomarker_assessments for insert
  with check (auth.uid() = user_id);
