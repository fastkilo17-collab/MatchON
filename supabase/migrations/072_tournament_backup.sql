-- File payloads stay on the operator's device. Store only a receipt for each distinct export.
create table public.tournament_backup_receipts (
  digest text primary key,
  tournament_id uuid not null,
  created_at timestamptz not null default now()
);
alter table public.tournament_backup_receipts enable row level security;
revoke all on public.tournament_backup_receipts from public, anon, authenticated;

-- Stable ordering and timezone allow a second comparison immediately before restore.
create function public.tournament_backup_payload(p_tid uuid) returns text
language sql stable security definer set search_path = '' set timezone = 'UTC' as $$
  select jsonb_build_object(
    'tournaments',jsonb_build_array(to_jsonb(t) - 'live_id'),
    'tournament_rules',coalesce((select jsonb_agg(r order by r.id) from public.tournament_rules r where r.tournament_id=t.id),'[]'),
    'categories',coalesce((select jsonb_agg(c order by c.id) from public.categories c where c.tournament_id=t.id),'[]'),
    'registrations',coalesce((select jsonb_agg(to_jsonb(r)-'edit_token' order by r.id) from public.registrations r where r.tournament_id=t.id),'[]'),
    'brackets',coalesce((select jsonb_agg(b order by b.id) from public.brackets b where b.tournament_id=t.id),'[]'),
    'matches',coalesce((select jsonb_agg(m order by m.id) from public.matches m where m.tournament_id=t.id),'[]'),
    'courts',coalesce((select jsonb_agg(c order by c.id) from public.courts c where c.tournament_id=t.id),'[]'),
    'referees',coalesce((select jsonb_agg(r order by r.id) from public.referees r where r.tournament_id=t.id),'[]')
  )::text from public.tournaments t where t.id=p_tid
$$;
revoke all on function public.tournament_backup_payload(uuid) from public, anon, authenticated;

create function public.export_tournament_backup(p_tid uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare body text; fingerprint text;
begin
  if auth.uid() is null or public.can_manage(p_tid) is not true then raise exception 'ไม่มีสิทธิ์สำรองรายการนี้'; end if;
  body := public.tournament_backup_payload(p_tid);
  if body is null then raise exception 'ไม่พบรายการ'; end if;
  fingerprint := encode(sha256(convert_to(body,'UTF8')),'hex');
  insert into public.tournament_backup_receipts(digest,tournament_id) values(fingerprint,p_tid) on conflict do nothing;
  return jsonb_build_object('payload',body,'digest',fingerprint);
end;
$$;

-- Restore one verified event per transaction. No DELETE; preserve newer unrelated records and access credentials.
create function public.restore_tournament_backup(p_tid uuid, p_payload text, p_expected text) returns jsonb
language plpgsql security definer set search_path = '' set lock_timeout = '3s' as $$
declare
  doc jsonb; tbl text; cols text; updates text; existing text; n int; owner_id uuid;
  admin boolean := public.my_role() is not distinct from 'super_admin';
  result jsonb := '{}'::jsonb;
begin
  if auth.uid() is null or p_payload is null or not exists (
    select 1 from public.tournament_backup_receipts
    where tournament_id=p_tid and digest=encode(sha256(convert_to(p_payload,'UTF8')),'hex')
  ) then raise exception 'ไฟล์ไม่ตรงกับข้อมูลที่สำรองจากระบบนี้'; end if;
  doc := p_payload::jsonb;
  if (doc#>>'{tournaments,0,id}')::uuid is distinct from p_tid then raise exception 'รหัสรายการไม่ตรง'; end if;
  select organizer_id into owner_id from public.tournaments where id=p_tid for update;
  if not admin and (owner_id is distinct from auth.uid() or exists (
    select 1 from unnest(array['tour_edit','cat_manage','reg_manage','bracket','score','court','rules_manage','payment','poster','cat_rules']) perm
    where public.has_perm(perm,p_tid) is not true
  )) then raise exception 'เฉพาะเจ้าของที่มีสิทธิ์จัดการครบหรือผู้ดูแลระบบ'; end if;
  if owner_id is not null and owner_id is distinct from (doc#>>'{tournaments,0,organizer_id}')::uuid then
    raise exception 'เจ้าของรายการเปลี่ยนไปแล้ว';
  end if;
  foreach tbl in array array['tournament_rules','categories','registrations','brackets','matches','courts','referees'] loop
    execute format('select id from public.%I where tournament_id=$1 order by id for update nowait',tbl) using p_tid;
  end loop;
  existing := public.tournament_backup_payload(p_tid);
  if encode(sha256(convert_to(existing,'UTF8')),'hex') is distinct from p_expected then
    raise exception 'ข้อมูลเปลี่ยนไป กรุณาสำรองสถานะปัจจุบันอีกครั้ง';
  end if;
  if exists(select 1 from public.matches where tournament_id=p_tid and status='live')
    or exists(select 1 from jsonb_array_elements(doc->'matches') m where m->>'status'='live') then
    raise exception 'ไม่สามารถกู้คืนระหว่างแข่งสดหรือจากไฟล์ที่มีแมตช์สด';
  end if;
  -- A deleted event can only be recovered by an admin, initially as a private draft.
  if existing is null then
    doc := jsonb_set(doc,'{tournaments,0,status}','"draft"');
    doc := jsonb_set(doc,'{tournaments,0,featured}','false');
  end if;
  foreach tbl in array array['tournaments','tournament_rules','categories','registrations','brackets','matches','courts','referees'] loop
    if jsonb_array_length(doc->tbl)=0 then continue; end if;
    -- Names come from a fixed table list and server catalog. Values use bound parameters.
    select string_agg(format('%I',attname),',' order by attnum),
      string_agg(format('%1$I=excluded.%1$I',attname),',' order by attnum)
        filter(where attname not in ('id','tournament_id','created_at','organizer_id','short_link','slug','featured','is_test','user_id','reg_no','p1_player','p2_player'))
    into cols, updates from pg_catalog.pg_attribute
    where attrelid=format('public.%I',tbl)::regclass and attnum>0 and not attisdropped
      and attgenerated='' and attidentity<>'a' and attname not in ('edit_token','live_id') and (doc->tbl->0) ? attname::text;
    execute format('insert into public.%1$I as target (%2$s)
      select %2$s from jsonb_populate_recordset(null::public.%1$I,$1)
      on conflict (id) do update set %3$s where %4$s',
      tbl,cols,updates,case when tbl='tournaments' then 'target.id=$2' else 'target.tournament_id=$2 and excluded.tournament_id=$2' end)
      using doc->tbl,p_tid;
    get diagnostics n = row_count;
    if n <> jsonb_array_length(doc->tbl) then raise exception 'รหัสข้อมูลชนกับรายการอื่น'; end if;
    result := result || jsonb_build_object(tbl,n);
  end loop;
  return result;
end;
$$;
revoke all on function public.export_tournament_backup(uuid), public.restore_tournament_backup(uuid,text,text) from public, anon, authenticated;
grant execute on function public.export_tournament_backup(uuid), public.restore_tournament_backup(uuid,text,text) to authenticated;
