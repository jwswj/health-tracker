-- Ingestion jobs, connector sync tracking, and retest rules/recommendations.

create table if not exists public.source_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  provider text not null check (provider in ('human_api', 'particle')),
  external_account_id text,
  status text not null default 'active' check (status in ('active', 'paused', 'error', 'revoked')),
  encrypted_access_token text,
  encrypted_refresh_token text,
  cursor text,
  metadata jsonb not null default '{}',
  last_synced_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, provider, external_account_id)
);

create index if not exists idx_source_connections_user on public.source_connections(user_id);
create index if not exists idx_source_connections_provider on public.source_connections(provider);

create trigger source_connections_updated_at
  before update on public.source_connections
  for each row execute function public.update_updated_at();

create table if not exists public.sync_runs (
  id uuid primary key default gen_random_uuid(),
  connection_id uuid not null references public.source_connections(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  provider text not null check (provider in ('human_api', 'particle')),
  idempotency_key text not null,
  status text not null default 'running' check (status in ('running', 'completed', 'failed')),
  records_fetched integer not null default 0,
  records_upserted integer not null default 0,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  error_message text,
  metadata jsonb not null default '{}',
  unique (connection_id, idempotency_key)
);

create index if not exists idx_sync_runs_connection on public.sync_runs(connection_id);
create index if not exists idx_sync_runs_user on public.sync_runs(user_id);
create index if not exists idx_sync_runs_started on public.sync_runs(started_at desc);

create table if not exists public.ingestion_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  document_id uuid references public.documents(id) on delete cascade,
  job_type text not null check (job_type in ('document_extract', 'document_normalize', 'dicom_metadata', 'connector_sync')),
  status text not null default 'queued' check (status in ('queued', 'processing', 'completed', 'failed')),
  priority integer not null default 100,
  attempts integer not null default 0,
  max_attempts integer not null default 3,
  payload jsonb not null default '{}',
  result jsonb,
  error_message text,
  available_at timestamptz not null default now(),
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_ingestion_jobs_status_available on public.ingestion_jobs(status, available_at);
create index if not exists idx_ingestion_jobs_user on public.ingestion_jobs(user_id);
create index if not exists idx_ingestion_jobs_document on public.ingestion_jobs(document_id);

create table if not exists public.observation_evidence (
  id uuid primary key default gen_random_uuid(),
  reading_id uuid not null references public.biomarker_readings(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  document_id uuid references public.documents(id) on delete set null,
  source_connection_id uuid references public.source_connections(id) on delete set null,
  source_record_id text,
  evidence jsonb not null default '{}',
  created_at timestamptz not null default now()
);

create index if not exists idx_observation_evidence_reading on public.observation_evidence(reading_id);
create index if not exists idx_observation_evidence_user on public.observation_evidence(user_id);

create table if not exists public.retest_rules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  biomarker_type_id uuid not null references public.biomarker_types(id) on delete cascade,
  interval_days integer not null check (interval_days > 0),
  due_soon_window_days integer not null default 30 check (due_soon_window_days >= 0),
  reason text,
  active boolean not null default true,
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, biomarker_type_id)
);

create trigger retest_rules_updated_at
  before update on public.retest_rules
  for each row execute function public.update_updated_at();

create table if not exists public.retest_recommendations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  biomarker_type_id uuid not null references public.biomarker_types(id) on delete cascade,
  latest_reading_id uuid references public.biomarker_readings(id) on delete set null,
  due_at timestamptz not null,
  status text not null check (status in ('upcoming', 'due-soon', 'overdue', 'completed')),
  days_until_due integer not null,
  reason text,
  last_evaluated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, biomarker_type_id)
);

create index if not exists idx_retest_recommendations_user_status on public.retest_recommendations(user_id, status);
create index if not exists idx_retest_recommendations_due_at on public.retest_recommendations(due_at);

create trigger retest_recommendations_updated_at
  before update on public.retest_recommendations
  for each row execute function public.update_updated_at();

-- RLS
alter table public.source_connections enable row level security;
alter table public.sync_runs enable row level security;
alter table public.ingestion_jobs enable row level security;
alter table public.observation_evidence enable row level security;
alter table public.retest_rules enable row level security;
alter table public.retest_recommendations enable row level security;

create policy "Source connections are viewable by household"
  on public.source_connections for select
  using (public.can_access_member_profile(user_id));

create policy "Source connections are manageable by admin or owner"
  on public.source_connections for all
  using (public.can_manage_member_profile(user_id))
  with check (public.can_manage_member_profile(user_id));

create policy "Sync runs are viewable by household"
  on public.sync_runs for select
  using (public.can_access_member_profile(user_id));

create policy "Sync runs are insertable by admin or owner"
  on public.sync_runs for insert
  with check (public.can_manage_member_profile(user_id));

create policy "Sync runs are updatable by admin or owner"
  on public.sync_runs for update
  using (public.can_manage_member_profile(user_id));

create policy "Ingestion jobs are viewable by household"
  on public.ingestion_jobs for select
  using (public.can_access_member_profile(user_id));

create policy "Ingestion jobs are manageable by admin or owner"
  on public.ingestion_jobs for all
  using (public.can_manage_member_profile(user_id))
  with check (public.can_manage_member_profile(user_id));

create policy "Observation evidence is viewable by household"
  on public.observation_evidence for select
  using (public.can_access_member_profile(user_id));

create policy "Observation evidence is manageable by admin or owner"
  on public.observation_evidence for all
  using (public.can_manage_member_profile(user_id))
  with check (public.can_manage_member_profile(user_id));

create policy "Retest rules are viewable by household"
  on public.retest_rules for select
  using (public.can_access_member_profile(user_id));

create policy "Retest rules are manageable by admin or owner"
  on public.retest_rules for all
  using (public.can_manage_member_profile(user_id))
  with check (public.can_manage_member_profile(user_id));

create policy "Retest recommendations are viewable by household"
  on public.retest_recommendations for select
  using (public.can_access_member_profile(user_id));

create policy "Retest recommendations are manageable by admin or owner"
  on public.retest_recommendations for all
  using (public.can_manage_member_profile(user_id))
  with check (public.can_manage_member_profile(user_id));
