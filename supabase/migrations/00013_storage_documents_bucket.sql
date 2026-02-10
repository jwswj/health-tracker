-- Storage bucket and RLS policies for uploaded medical documents.

insert into storage.buckets (id, name, public)
values ('documents', 'documents', false)
on conflict (id) do nothing;

create or replace function public.storage_owner_from_object_name(p_object_name text)
returns uuid
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  first_segment text;
begin
  first_segment := split_part(p_object_name, '/', 1);

  if first_segment ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' then
    return first_segment::uuid;
  end if;

  return null;
end;
$$;

drop policy if exists "Documents bucket read by household" on storage.objects;
create policy "Documents bucket read by household"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'documents'
    and public.storage_owner_from_object_name(name) is not null
    and public.can_access_member_profile(public.storage_owner_from_object_name(name))
  );

drop policy if exists "Documents bucket write by admin or owner" on storage.objects;
create policy "Documents bucket write by admin or owner"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'documents'
    and public.storage_owner_from_object_name(name) is not null
    and public.can_manage_member_profile(public.storage_owner_from_object_name(name))
  );

drop policy if exists "Documents bucket update by admin or owner" on storage.objects;
create policy "Documents bucket update by admin or owner"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'documents'
    and public.storage_owner_from_object_name(name) is not null
    and public.can_manage_member_profile(public.storage_owner_from_object_name(name))
  )
  with check (
    bucket_id = 'documents'
    and public.storage_owner_from_object_name(name) is not null
    and public.can_manage_member_profile(public.storage_owner_from_object_name(name))
  );

drop policy if exists "Documents bucket delete by admin or owner" on storage.objects;
create policy "Documents bucket delete by admin or owner"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'documents'
    and public.storage_owner_from_object_name(name) is not null
    and public.can_manage_member_profile(public.storage_owner_from_object_name(name))
  );
