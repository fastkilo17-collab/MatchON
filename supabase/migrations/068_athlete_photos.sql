-- Explicit athlete avatars stay separate from the LINE identity and registration originals.
create table public.athlete_avatars (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  path text not null unique
);
alter table public.athlete_avatars enable row level security;
revoke all on public.athlete_avatars from public, anon, authenticated;

create policy athlete_avatar_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and name ~ '^avatars/[0-9a-f-]{36}[.]jpg$'
    and owner_id = (select auth.uid())::text);

create function public.set_my_avatar(p_path text) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'กรุณาเข้าสู่ระบบ'; end if;
  if p_path is null then
    delete from public.athlete_avatars where user_id = uid;
    return;
  end if;
  if p_path !~ '^avatars/[0-9a-f-]{36}[.]jpg$' or not exists (
    select 1 from storage.objects where bucket_id = 'photos' and name = p_path and owner_id = uid::text
  ) then raise exception 'ไม่พบรูปที่คุณอัปโหลด'; end if;
  insert into public.athlete_avatars(user_id, path) values(uid, p_path)
    on conflict(user_id) do update set path = excluded.path;
end;
$$;

-- A photo link never grants edit access to the players table.
create table public.athlete_photo_links (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  player uuid not null references public.players(id) on delete cascade,
  reg uuid references public.registrations(id) on delete set null,
  slot int not null check (slot in (1,2)),
  approved boolean not null default false
);
create unique index athlete_photo_owner on public.athlete_photo_links(player) where approved;
alter table public.athlete_photo_links enable row level security;
revoke all on public.athlete_photo_links from public, anon, authenticated;

create function public.request_photo_link(p_reg uuid, p_slot int) returns void
language plpgsql security definer set search_path = '' as $$
declare pl uuid;
begin
  if auth.uid() is null then raise exception 'กรุณาเข้าสู่ระบบ'; end if;
  select case p_slot when 1 then r.p1_player when 2 then r.p2_player end into pl
  from public.registrations r join public.tournaments t on t.id = r.tournament_id
  where r.id = p_reg and r.status = 'confirmed' and t.status <> 'draft' and not coalesce(t.is_test,false);
  if pl is null then raise exception 'ต้องเลือกนักกีฬาจากใบสมัครจริงที่ยืนยันแล้ว'; end if;
  if exists (select 1 from public.athlete_photo_links where approved and (player = pl or user_id = auth.uid()))
    then raise exception 'มีบัญชีที่ผูกแล้ว กรุณาติดต่อผู้ดูแล'; end if;
  insert into public.athlete_photo_links(user_id, player, reg, slot) values(auth.uid(), pl, p_reg, p_slot)
  on conflict(user_id) do update set player = excluded.player, reg = excluded.reg, slot = excluded.slot
  where not athlete_photo_links.approved;
end;
$$;

create function public.admin_photo_links() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if public.my_role() is distinct from 'super_admin' then raise exception 'เฉพาะผู้ดูแลระบบ'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object(
    'account', l.user_id, 'player', l.player, 'name', p.name, 'display', u.display_name,
    'event', t.name, 'slot', l.slot, 'approved', l.approved) order by l.approved, p.name),'[]'::jsonb)
    from public.athlete_photo_links l join public.profiles u on u.id = l.user_id
    join public.players p on p.id = l.player left join public.registrations r on r.id = l.reg
    left join public.tournaments t on t.id = r.tournament_id);
end;
$$;

create function public.review_photo_link(p_account uuid, p_player uuid, p_approve boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if public.my_role() is distinct from 'super_admin' then raise exception 'เฉพาะผู้ดูแลระบบ'; end if;
  if p_approve then
    update public.athlete_photo_links l set approved = true
    from public.registrations r join public.tournaments t on t.id = r.tournament_id
    where l.user_id = p_account and l.player = p_player and not l.approved
      and r.id = l.reg and r.status = 'confirmed' and t.status <> 'draft' and not coalesce(t.is_test,false)
      and l.player = case l.slot when 1 then r.p1_player else r.p2_player end;
  else
    delete from public.athlete_photo_links where user_id = p_account and player = p_player;
  end if;
  if not found then raise exception 'ข้อมูลเปลี่ยนแล้ว กรุณาโหลดใหม่'; end if;
end;
$$;
revoke all on function public.request_photo_link(uuid,int), public.admin_photo_links(), public.review_photo_link(uuid,uuid,boolean) from public, anon, authenticated;
grant execute on function public.request_photo_link(uuid,int), public.admin_photo_links(), public.review_photo_link(uuid,uuid,boolean) to authenticated;

-- No date-only completion. Ignore BYEs, unfinished draws, tests and withdrawn entries.
create view public.finished_athlete_photos with (security_invoker = true) as
with finished as (
  select t.id, coalesce(t.end_date,t.start_date) as played
  from public.tournaments t
  join public.matches m on m.tournament_id = t.id
  where t.status in ('closed','finished') and not coalesce(t.is_test,false)
  group by t.id
  having bool_and(m.status is not distinct from 'finished')
    and count(*) filter(where m.reg_a is not null and m.reg_b is not null) > 0
), entries as (
  select r.id reg, r.tournament_id, f.played, r.created_at, s.slot, s.player, nullif(s.photo,'') photo
  from finished f join public.registrations r on r.tournament_id = f.id
  cross join lateral (values (1,r.p1_player,r.p1_photo),(2,r.p2_player,r.p2_photo)) s(slot,player,photo)
  where r.status = 'confirmed' and s.player is not null
), latest as (
  select distinct on (e.player) e.player, e.photo
  from entries e join storage.objects o on o.bucket_id = 'photos' and o.name = e.photo
  where e.photo like e.tournament_id::text || '/%'
  order by e.player, e.played desc nulls last, e.created_at desc, e.reg desc, e.slot
)
select e.*, l.photo secondary_photo from entries e left join latest l using(player);
revoke all on public.finished_athlete_photos from public, anon, authenticated;

create function public.my_athlete_photos() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'link', (select case when l.approved then 'approved' else 'pending' end from public.athlete_photo_links l where l.user_id = auth.uid()),
    'primary_photo', (select path from public.athlete_avatars where user_id = auth.uid()),
    'secondary_photo', (select f.secondary_photo from public.finished_athlete_photos f
      join public.athlete_photo_links p on p.player = f.player and p.approved
      where p.user_id = auth.uid() and f.secondary_photo is not null
      order by f.played desc nulls last, f.created_at desc, f.reg desc, f.slot limit 1))
$$;

-- Only resolve public slots. A profile can use its main photo while a live entry keeps its own.
create function public.athlete_display_photos(p_regs uuid[], p_finished_only boolean) returns jsonb
language sql stable security definer set search_path = '' as $$
  with finished as materialized (select * from public.finished_athlete_photos),
  latest as (select distinct player, secondary_photo from finished),
  photos as (
    select r.id, s.slot, coalesce(a.path, l.secondary_photo) as photo
    from public.registrations r join public.tournaments t on t.id = r.tournament_id
    cross join lateral (values (1,r.p1_player),(2,r.p2_player)) s(slot,player)
    left join public.athlete_photo_links p on p.player = s.player and p.approved
    left join public.athlete_avatars a on a.user_id = p.user_id
    left join latest l on l.player = s.player
    left join finished f on f.reg = r.id and f.slot = s.slot
    where r.id = any(p_regs) and r.status = 'confirmed' and t.status <> 'draft'
      and (not p_finished_only or f.reg is not null)
  )
  select coalesce(jsonb_object_agg(id::text || ':' || slot, photo) filter(where photo is not null),'{}'::jsonb) from photos
$$;

revoke all on function public.set_my_avatar(text), public.my_athlete_photos(), public.athlete_display_photos(uuid[],boolean) from public, anon, authenticated;
grant execute on function public.set_my_avatar(text), public.my_athlete_photos() to authenticated;
grant execute on function public.athlete_display_photos(uuid[],boolean) to anon, authenticated;

-- Manual, repeatable compaction. Never write the primary avatar into registrations.
create function public.compact_athlete_photos(p_apply boolean default false) returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if public.my_role() is distinct from 'super_admin' then raise exception 'เฉพาะผู้ดูแลระบบ'; end if;
  if p_apply then
    lock table public.tournaments, public.matches, public.registrations in share row exclusive mode nowait;
  end if;
  with changes as materialized (
    select reg, slot, secondary_photo from public.finished_athlete_photos
    where secondary_photo is not null and photo is not null and photo <> secondary_photo
  ), pairs as (
    select reg, max(secondary_photo) filter(where slot = 1) a,
      max(secondary_photo) filter(where slot = 2) b from changes group by reg
  ), applied as (
    update public.registrations r set p1_photo = coalesce(p.a,r.p1_photo), p2_photo = coalesce(p.b,r.p2_photo)
    from pairs p where p_apply and r.id = p.reg returning r.id
  )
  select count(*) into n from changes;
  return n;
end;
$$;
revoke all on function public.compact_athlete_photos(boolean) from public, anon, authenticated;
grant execute on function public.compact_athlete_photos(boolean) to authenticated;

-- Keep the Phase 2 audit aware of user-selected profile photos.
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
    union all select 'photos', path from public.athlete_avatars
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
