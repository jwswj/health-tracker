-- Reference ranges per biomarker (conventional + optimal)
create table public.reference_ranges (
  id uuid primary key default gen_random_uuid(),
  biomarker_type_id uuid not null references public.biomarker_types(id) on delete cascade,
  sex text check (sex in ('male', 'female', 'all')),
  age_min integer,
  age_max integer,
  conventional_low numeric,
  conventional_high numeric,
  optimal_low numeric,
  optimal_high numeric,
  unit text not null,
  source text,
  created_at timestamptz not null default now()
);

create index idx_reference_ranges_biomarker on public.reference_ranges(biomarker_type_id);

-- RLS: readable by all authenticated users
alter table public.reference_ranges enable row level security;

create policy "Reference ranges are viewable by authenticated users"
  on public.reference_ranges for select
  to authenticated
  using (true);
