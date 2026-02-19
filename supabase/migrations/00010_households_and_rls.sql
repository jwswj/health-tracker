-- Household model for family sharing with admin-managed access.

create table if not exists public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.household_members (
  household_id uuid not null references public.households(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null check (role in ('admin', 'member')),
  invited_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (household_id, user_id)
);

create index if not exists idx_household_members_user on public.household_members(user_id);
create index if not exists idx_household_members_household on public.household_members(household_id);

create trigger households_updated_at
  before update on public.households
  for each row execute function public.update_updated_at();

-- Backfill: each user gets a default household if not already linked.
with missing_users as (
  select p.id as user_id, coalesce(nullif(trim(p.full_name), ''), 'My Household') as household_name
  from public.profiles p
  where not exists (
    select 1 from public.household_members hm where hm.user_id = p.id
  )
),
created_households as (
  insert into public.households (name, created_by)
  select household_name, user_id
  from missing_users
  returning id, created_by
)
insert into public.household_members (household_id, user_id, role, invited_by)
select id, created_by, 'admin', created_by
from created_households;

-- Auth helpers.
create or replace function public.can_access_member_profile(p_target_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    auth.uid() = p_target_user_id
    or exists (
      select 1
      from public.household_members me
      join public.household_members target
        on me.household_id = target.household_id
      where me.user_id = auth.uid()
        and target.user_id = p_target_user_id
    );
$$;

create or replace function public.can_manage_member_profile(p_target_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    auth.uid() = p_target_user_id
    or exists (
      select 1
      from public.household_members me
      join public.household_members target
        on me.household_id = target.household_id
      where me.user_id = auth.uid()
        and me.role = 'admin'
        and target.user_id = p_target_user_id
    );
$$;

-- RLS for new household tables.
alter table public.households enable row level security;
alter table public.household_members enable row level security;

drop policy if exists "Households are viewable by members" on public.households;
create policy "Households are viewable by members"
  on public.households for select
  using (
    exists (
      select 1
      from public.household_members hm
      where hm.household_id = households.id
        and hm.user_id = auth.uid()
    )
  );

drop policy if exists "Users can create household" on public.households;
create policy "Users can create household"
  on public.households for insert
  with check (auth.uid() = created_by);

drop policy if exists "Admins can update household" on public.households;
create policy "Admins can update household"
  on public.households for update
  using (
    exists (
      select 1
      from public.household_members hm
      where hm.household_id = households.id
        and hm.user_id = auth.uid()
        and hm.role = 'admin'
    )
  );

drop policy if exists "Members are viewable to same household" on public.household_members;
create policy "Members are viewable to same household"
  on public.household_members for select
  using (
    exists (
      select 1
      from public.household_members hm
      where hm.household_id = household_members.household_id
        and hm.user_id = auth.uid()
    )
  );

drop policy if exists "Admins can manage household members" on public.household_members;
create policy "Admins can manage household members"
  on public.household_members for all
  using (
    exists (
      select 1
      from public.household_members hm
      where hm.household_id = household_members.household_id
        and hm.user_id = auth.uid()
        and hm.role = 'admin'
    )
  )
  with check (
    exists (
      select 1
      from public.household_members hm
      where hm.household_id = household_members.household_id
        and hm.user_id = auth.uid()
        and hm.role = 'admin'
    )
  );

-- Upgrade profile and data table policies from self-only to household-aware.
drop policy if exists "Users can view own profile" on public.profiles;
drop policy if exists "Users can update own profile" on public.profiles;

create policy "Profiles are viewable by household"
  on public.profiles for select
  using (public.can_access_member_profile(id));

create policy "Profiles are manageable by admin or owner"
  on public.profiles for update
  using (public.can_manage_member_profile(id));

drop policy if exists "Users can view own readings" on public.biomarker_readings;
drop policy if exists "Users can insert own readings" on public.biomarker_readings;
drop policy if exists "Users can update own readings" on public.biomarker_readings;
drop policy if exists "Users can delete own readings" on public.biomarker_readings;

create policy "Readings are viewable by household"
  on public.biomarker_readings for select
  using (public.can_access_member_profile(user_id));

create policy "Readings are insertable by admin or owner"
  on public.biomarker_readings for insert
  with check (public.can_manage_member_profile(user_id));

create policy "Readings are updatable by admin or owner"
  on public.biomarker_readings for update
  using (public.can_manage_member_profile(user_id));

create policy "Readings are deletable by admin or owner"
  on public.biomarker_readings for delete
  using (public.can_manage_member_profile(user_id));

drop policy if exists "Users can view own documents" on public.documents;
drop policy if exists "Users can insert own documents" on public.documents;
drop policy if exists "Users can update own documents" on public.documents;
drop policy if exists "Users can delete own documents" on public.documents;

create policy "Documents are viewable by household"
  on public.documents for select
  using (public.can_access_member_profile(user_id));

create policy "Documents are insertable by admin or owner"
  on public.documents for insert
  with check (public.can_manage_member_profile(user_id));

create policy "Documents are updatable by admin or owner"
  on public.documents for update
  using (public.can_manage_member_profile(user_id));

create policy "Documents are deletable by admin or owner"
  on public.documents for delete
  using (public.can_manage_member_profile(user_id));

drop policy if exists "Users can view own extractions" on public.document_extractions;
drop policy if exists "Users can insert own extractions" on public.document_extractions;
drop policy if exists "Users can update own extractions" on public.document_extractions;

create policy "Extractions are viewable by household"
  on public.document_extractions for select
  using (public.can_access_member_profile(user_id));

create policy "Extractions are insertable by admin or owner"
  on public.document_extractions for insert
  with check (public.can_manage_member_profile(user_id));

create policy "Extractions are updatable by admin or owner"
  on public.document_extractions for update
  using (public.can_manage_member_profile(user_id));
