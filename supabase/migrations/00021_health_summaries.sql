-- Health summaries: AI-generated holistic health overviews
create table if not exists public.health_summaries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  input_fingerprint text not null,
  summary_content jsonb not null,
  model_used text,
  generated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- Fast lookup of latest summary per user
create index if not exists idx_health_summaries_user_generated
  on public.health_summaries (user_id, generated_at desc);

-- Fast fingerprint comparison
create index if not exists idx_health_summaries_user_fingerprint
  on public.health_summaries (user_id, input_fingerprint);

-- RLS: append-only (select + insert, no update/delete — old summaries are historical)
alter table public.health_summaries enable row level security;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'health_summaries'
      and policyname = 'Users can view own health summaries'
  ) then
    create policy "Users can view own health summaries"
      on public.health_summaries for select
      using (auth.uid() = user_id);
  end if;

  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'health_summaries'
      and policyname = 'Users can insert own health summaries'
  ) then
    create policy "Users can insert own health summaries"
      on public.health_summaries for insert
      with check (auth.uid() = user_id);
  end if;
end $$;
