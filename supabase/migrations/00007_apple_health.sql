-- Apple Health import tracking
create table public.apple_health_imports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  document_id uuid references public.documents(id) on delete set null,
  records_imported integer not null default 0,
  date_range_start timestamptz,
  date_range_end timestamptz,
  import_status text not null default 'pending' check (import_status in ('pending', 'processing', 'completed', 'failed')),
  error_message text,
  created_at timestamptz not null default now()
);

-- Apple Health high-frequency metrics
create table public.apple_health_metrics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  import_id uuid not null references public.apple_health_imports(id) on delete cascade,
  metric_type text not null,
  value numeric not null,
  unit text not null,
  source_name text,
  recorded_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index idx_apple_health_metrics_user_type on public.apple_health_metrics(user_id, metric_type);
create index idx_apple_health_metrics_recorded on public.apple_health_metrics(recorded_at desc);

-- RLS
alter table public.apple_health_imports enable row level security;
alter table public.apple_health_metrics enable row level security;

create policy "Users can view own imports"
  on public.apple_health_imports for select
  using (auth.uid() = user_id);

create policy "Users can insert own imports"
  on public.apple_health_imports for insert
  with check (auth.uid() = user_id);

create policy "Users can update own imports"
  on public.apple_health_imports for update
  using (auth.uid() = user_id);

create policy "Users can view own health metrics"
  on public.apple_health_metrics for select
  using (auth.uid() = user_id);

create policy "Users can insert own health metrics"
  on public.apple_health_metrics for insert
  with check (auth.uid() = user_id);
