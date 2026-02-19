create table public.timeline_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  event_type text not null,
  title text not null,
  provider_name text,
  provider_specialty text,
  facility text,
  event_date date not null,
  end_date date,
  description text,
  outcome text,
  document_id uuid references public.documents(id) on delete set null,
  source text not null default 'manual',
  metadata jsonb default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.timeline_events
  add constraint timeline_event_type_check
  check (event_type in (
    'doctor_visit', 'specialist_visit', 'er_visit',
    'hospital_admission', 'imaging', 'procedure',
    'vaccination', 'other'
  ));

alter table public.timeline_events
  add constraint timeline_end_date_check
  check (end_date is null or end_date >= event_date);

create index idx_timeline_events_user_date
  on public.timeline_events(user_id, event_date desc);

create index idx_timeline_events_user_type
  on public.timeline_events(user_id, event_type);

drop trigger if exists timeline_events_updated_at on public.timeline_events;
create trigger timeline_events_updated_at
  before update on public.timeline_events
  for each row execute function public.update_updated_at();

alter table public.timeline_events enable row level security;

drop policy if exists "Users can view own timeline events" on public.timeline_events;
create policy "Users can view own timeline events"
  on public.timeline_events for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own timeline events" on public.timeline_events;
create policy "Users can insert own timeline events"
  on public.timeline_events for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own timeline events" on public.timeline_events;
create policy "Users can update own timeline events"
  on public.timeline_events for update
  using (auth.uid() = user_id);

drop policy if exists "Users can delete own timeline events" on public.timeline_events;
create policy "Users can delete own timeline events"
  on public.timeline_events for delete
  using (auth.uid() = user_id);
