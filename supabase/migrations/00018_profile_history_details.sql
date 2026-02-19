alter table public.profile_surgeries
  add column if not exists body_part text,
  add column if not exists actions_taken text,
  add column if not exists surgeon_name text,
  add column if not exists facility_name text;

alter table public.profile_medications
  add column if not exists recommended_by text,
  add column if not exists recommendation_source text not null default 'unknown',
  add column if not exists recommendation_location text;

do $$
begin
  alter table public.profile_medications
    add constraint profile_medications_recommendation_source_check
      check (recommendation_source in ('clinician', 'self', 'unknown'));
exception
  when duplicate_object then null;
end $$;
