alter table public.profiles
  add column if not exists background_free_text text,
  add column if not exists background_ai_summary text,
  add column if not exists background_last_parsed_at timestamptz,
  add column if not exists gender_identity text,
  add column if not exists previous_surgeries text,
  add column if not exists current_medications text,
  add column if not exists chronic_conditions text,
  add column if not exists allergies text;

create table if not exists public.profile_surgeries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  procedure_name text not null,
  surgery_date date not null,
  notes text,
  source text not null default 'ai_background_parse',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.profile_medications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  medication_name text not null,
  dose text,
  frequency text,
  start_date date not null,
  end_date date,
  is_current boolean not null default false,
  indication text,
  notes text,
  source text not null default 'ai_background_parse',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint medication_date_order check (end_date is null or end_date >= start_date)
);

create index if not exists idx_profile_surgeries_user_date
  on public.profile_surgeries(user_id, surgery_date desc);

create index if not exists idx_profile_medications_user_dates
  on public.profile_medications(user_id, start_date desc, end_date desc);

drop trigger if exists profile_surgeries_updated_at on public.profile_surgeries;
create trigger profile_surgeries_updated_at
  before update on public.profile_surgeries
  for each row execute function public.update_updated_at();

drop trigger if exists profile_medications_updated_at on public.profile_medications;
create trigger profile_medications_updated_at
  before update on public.profile_medications
  for each row execute function public.update_updated_at();

alter table public.profile_surgeries enable row level security;
alter table public.profile_medications enable row level security;

drop policy if exists "Users can view own surgeries" on public.profile_surgeries;
create policy "Users can view own surgeries"
  on public.profile_surgeries for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own surgeries" on public.profile_surgeries;
create policy "Users can insert own surgeries"
  on public.profile_surgeries for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own surgeries" on public.profile_surgeries;
create policy "Users can update own surgeries"
  on public.profile_surgeries for update
  using (auth.uid() = user_id);

drop policy if exists "Users can delete own surgeries" on public.profile_surgeries;
create policy "Users can delete own surgeries"
  on public.profile_surgeries for delete
  using (auth.uid() = user_id);

drop policy if exists "Users can view own medications" on public.profile_medications;
create policy "Users can view own medications"
  on public.profile_medications for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own medications" on public.profile_medications;
create policy "Users can insert own medications"
  on public.profile_medications for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own medications" on public.profile_medications;
create policy "Users can update own medications"
  on public.profile_medications for update
  using (auth.uid() = user_id);

drop policy if exists "Users can delete own medications" on public.profile_medications;
create policy "Users can delete own medications"
  on public.profile_medications for delete
  using (auth.uid() = user_id);
