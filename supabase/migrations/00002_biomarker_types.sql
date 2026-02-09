-- Biomarker type definitions
create table public.biomarker_types (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  category text not null,
  default_unit text not null,
  loinc_code text,
  description text,
  retest_interval_days integer not null default 365,
  created_at timestamptz not null default now()
);

-- Index for category lookups
create index idx_biomarker_types_category on public.biomarker_types(category);
create index idx_biomarker_types_slug on public.biomarker_types(slug);

-- RLS: readable by all authenticated users
alter table public.biomarker_types enable row level security;

create policy "Biomarker types are viewable by authenticated users"
  on public.biomarker_types for select
  to authenticated
  using (true);
