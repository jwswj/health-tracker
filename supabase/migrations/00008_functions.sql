-- Get latest reading for each biomarker type per user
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
  optimal_high numeric
)
language sql
stable
security definer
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
    rr.optimal_high
  from public.biomarker_readings br
  join public.biomarker_types bt on bt.id = br.biomarker_type_id
  left join public.reference_ranges rr on rr.biomarker_type_id = bt.id
    and (rr.sex = 'all' or rr.sex = (select sex from public.profiles where id = p_user_id))
  where br.user_id = p_user_id
  order by br.biomarker_type_id, br.recorded_at desc;
$$;
