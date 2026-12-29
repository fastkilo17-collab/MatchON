-- Aggregate only. Missing references and matching ETags are review signals.
create or replace function public.admin_storage_audit()
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  if public.my_role() is distinct from 'super_admin' then
    raise exception 'เฉพาะผู้ดูแลระบบ';
  end if;
  return (
  with raw_refs(bucket, path) as (
    select 'photos', p1_photo from public.registrations
    union all select 'photos', p2_photo from public.registrations
    union all select 'photos', photo from public.players
    union all select 'photos', avatar_url from public.profiles
    union all select 'slips', slip_path from public.registrations
    union all select 'posters', poster from public.tournaments
    union all select 'posters', path from public.tournament_posters
    union all select 'posters', photo from public.athlete_models
    union all select 'posters', image from public.sponsors
    union all select 'posters', poster_url from public.poster_board
    union all select 'posters', unnest(posters) from public.poster_board
    union all select 'posters', v #>> '{}' from public.tournaments t
      cross join lateral jsonb_path_query(jsonb_build_array(t.posters, t.rules), 'strict $.** ? (@.type() == "string")') v
  ), refs as (
    select distinct case
      when path ~ '^https?://' then regexp_replace(split_part(split_part(path, '?', 1), '#', 1),
        '^https?://[^/]+/storage/v1/(object|render/image)/(public|sign|authenticated)/', '')
      when path like bucket || '/%' then path
      else bucket || '/' || path end as key
    from raw_refs where path is not null and path <> ''
  ), files as (
    select o.bucket_id, coalesce((o.metadata->>'size')::bigint, 0) as bytes,
      nullif(o.metadata->>'eTag', '') as etag,
      r.key is null as unmatched,
      coalesce(greatest(o.created_at, o.updated_at) < now() - interval '7 days', false)
        and o.name ~ '^[A-Za-z0-9_./-]+$' as eligible
    from storage.objects o
    left join refs r on r.key = o.bucket_id || '/' || o.name
    where o.bucket_id in ('photos', 'posters', 'slips')
      and split_part(o.name, '/', -1) <> '.emptyFolderPlaceholder'
  ), ranked as (
    select *, etag is not null and row_number() over (partition by bucket_id, bytes, etag) > 1 as extra
    from files
  ), totals as (
    select bucket_id, count(*) as files, sum(bytes) as bytes,
      count(*) filter (where unmatched and eligible) as review_files,
      coalesce(sum(bytes) filter (where unmatched and eligible), 0) as review_bytes,
      count(*) filter (where unmatched and not eligible) as deferred,
      count(*) filter (where extra) as extra_files,
      coalesce(sum(bytes) filter (where extra), 0) as extra_bytes
    from ranked group by bucket_id
  )
  select coalesce(jsonb_agg(totals order by bucket_id), '[]'::jsonb) from totals
  );
end;
$$;
revoke all on function public.admin_storage_audit() from public, anon, authenticated;
grant execute on function public.admin_storage_audit() to authenticated;
