-- Make latest readings function household-aware and return retest cadence.

drop function if exists public.get_latest_readings_by_user(uuid);

create or replace function public.get_latest_readings_by_user(p_user_id uuid)
returns table (
  reading_id uuid,
  biomarker_type_id uuid,
  biomarker_name text,
  biomarker_slug text,
  category text,
  value numeric,
  unit text,
  recorded_at timestamptz,
  source text,
  conventional_low numeric,
  conventional_high numeric,
  optimal_low numeric,
  optimal_high numeric,
  retest_interval_days integer
)
language sql
stable
security definer
set search_path = public
as $$
  select distinct on (br.biomarker_type_id)
    br.id as reading_id,
    br.biomarker_type_id,
    bt.name as biomarker_name,
    bt.slug as biomarker_slug,
    bt.category,
    br.value,
    br.unit,
    br.recorded_at,
    br.source,
    rr.conventional_low,
    rr.conventional_high,
    rr.optimal_low,
    rr.optimal_high,
    bt.retest_interval_days
  from public.biomarker_readings br
  join public.biomarker_types bt on bt.id = br.biomarker_type_id
  left join public.reference_ranges rr on rr.biomarker_type_id = bt.id
    and (rr.sex = 'all' or rr.sex = (select sex from public.profiles where id = p_user_id))
  where br.user_id = p_user_id
    and public.can_access_member_profile(p_user_id)
  order by br.biomarker_type_id, br.recorded_at desc;
$$;
