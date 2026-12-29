-- Disposable, empty PostgreSQL only. From repo root:
-- psql -v ON_ERROR_STOP=1 -f tests/tournament-backup.sql
begin;
set local plpgsql.check_asserts = on;
create role anon;
create role authenticated;
create schema auth;
create function auth.uid() returns uuid language sql as $$select current_setting('test.uid', true)::uuid$$;
create function public.my_role() returns text language sql as $$select current_setting('test.role', true)$$;
create table public.tournaments (
  id uuid primary key, organizer_id uuid not null, name text, status text,
  featured boolean, live_id text, short_link text
);
create function public.can_manage(tid uuid) returns boolean language sql stable as $$
  select public.my_role() = 'super_admin' or exists (
    select 1 from public.tournaments where id=tid and (organizer_id=auth.uid() or public.my_role()='staff')
  )
$$;
create function public.has_perm(perm text, tid uuid) returns boolean language sql stable as $$
  select public.can_manage(tid) and perm is distinct from current_setting('test.denied',true)
$$;
create table public.tournament_rules (id uuid primary key, tournament_id uuid references public.tournaments on delete cascade, points int);
create table public.categories (id uuid primary key, tournament_id uuid references public.tournaments on delete cascade, name text);
create table public.registrations (
  id uuid primary key, tournament_id uuid references public.tournaments on delete cascade,
  category_id uuid references public.categories, status text, edit_token uuid not null default gen_random_uuid(),
  reg_no int not null, user_id uuid, unique(tournament_id,reg_no)
);
create table public.brackets (id uuid primary key, tournament_id uuid references public.tournaments on delete cascade, stage text);
create table public.matches (id uuid primary key, tournament_id uuid references public.tournaments on delete cascade, status text, reg_a uuid references public.registrations);
create table public.courts (id uuid primary key, tournament_id uuid references public.tournaments on delete cascade, no int);
create table public.referees (id uuid primary key, tournament_id uuid references public.tournaments on delete cascade, name text);
\ir ../supabase/migrations/072_tournament_backup.sql

-- Run denials as the caller. Unexpected SQL failures must not count as a successful denial.
create function public.expect_restore_denied(tid uuid, body text, expected text, reason text) returns void
language plpgsql as $$
begin
  perform public.restore_tournament_backup(tid,body,expected);
  raise exception 'unexpected restore';
exception when raise_exception then
  if position(reason in sqlerrm)=0 then raise; end if;
end;
$$;
do $$
declare
  tid uuid:=gen_random_uuid(); other uuid:=gen_random_uuid(); owner_id uuid:=gen_random_uuid(); outsider uuid:=gen_random_uuid();
  cat uuid:=gen_random_uuid(); a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); extra uuid:=gen_random_uuid();
  token_a uuid:=gen_random_uuid(); token_b uuid:=gen_random_uuid(); new_token uuid:=gen_random_uuid();
  backup jsonb; live jsonb; current_copy jsonb; result jsonb; body text;
begin
  insert into public.tournaments values (tid,owner_id,'ทดสอบ','closed',true,'private-live-key','first'),(other,outsider,'อื่น','open',false,null,null);
  insert into public.tournament_rules values(gen_random_uuid(),tid,21);
  insert into public.categories values(cat,tid,'คู่');
  insert into public.registrations values(a,tid,cat,'confirmed',token_a,1,owner_id),(b,tid,cat,'confirmed',token_b,2,outsider);
  insert into public.brackets values(gen_random_uuid(),tid,'group');
  insert into public.matches values(gen_random_uuid(),tid,'finished',a);
  insert into public.courts values(gen_random_uuid(),tid,1);
  insert into public.referees values(gen_random_uuid(),tid,'กรรมการ');
  set local role anon;
  begin
    perform public.export_tournament_backup(tid);
    raise exception 'anonymous export';
  exception when insufficient_privilege then null; end;
  begin
    perform public.restore_tournament_backup(tid,'{}',null);
    raise exception 'anonymous restore';
  exception when insufficient_privilege then null; end;
  reset role;
  set local role authenticated;
  assert not has_function_privilege('authenticated','public.tournament_backup_payload(uuid)','execute');
  assert not has_table_privilege('authenticated','public.tournament_backup_receipts','insert');
  perform set_config('test.uid',owner_id::text,true);
  perform set_config('test.role','organizer',true);
  backup := public.export_tournament_backup(tid);
  body := backup->>'payload';
  assert body is not null and body not like '%edit_token%' and body not like '%private-live-key%';
  assert body not like '%'||token_a::text||'%' and body not like '%'||token_b::text||'%';
  assert public.export_tournament_backup(tid)=backup;
  perform public.expect_restore_denied(tid,replace(body,'ทดสอบ','เปลี่ยน'),backup->>'digest','ไฟล์ไม่ตรง');
  perform public.expect_restore_denied(other,body,null,'ไฟล์ไม่ตรง');
  perform set_config('test.denied','score',true);
  perform public.expect_restore_denied(tid,body,backup->>'digest','เฉพาะเจ้าของ');
  perform set_config('test.denied','',true);
  perform set_config('test.uid',outsider::text,true);
  perform set_config('test.role','player',true);
  begin
    perform public.export_tournament_backup(tid);
    raise exception 'player export';
  exception when raise_exception then if position('ไม่มีสิทธิ์' in sqlerrm)=0 then raise; end if; end;
  perform public.expect_restore_denied(tid,body,backup->>'digest','เฉพาะเจ้าของ');
  perform set_config('test.role','staff',true);
  assert public.export_tournament_backup(tid)=backup;
  perform public.expect_restore_denied(tid,body,backup->>'digest','เฉพาะเจ้าของ');
  reset role;
  assert (select count(*) from public.tournament_backup_receipts)=1;
  perform set_config('test.uid',owner_id::text,true);
  perform set_config('test.role','organizer',true);
  update public.matches set status='live' where tournament_id=tid;
  live := public.export_tournament_backup(tid);
  perform public.expect_restore_denied(tid,body,live->>'digest','แมตช์สด');
  update public.matches set status='finished' where tournament_id=tid;
  perform public.expect_restore_denied(tid,live->>'payload',backup->>'digest','แมตช์สด');
  update public.tournaments set organizer_id=outsider where id=tid;
  perform set_config('test.uid',outsider::text,true);
  perform public.expect_restore_denied(tid,body,backup->>'digest','เจ้าของรายการเปลี่ยน');
  perform set_config('test.uid',owner_id::text,true);
  update public.tournaments set organizer_id=owner_id, name='ใหม่',featured=false,live_id='current',short_link='current' where id=tid;
  update public.registrations set status='pending',edit_token=new_token,reg_no=7,user_id=outsider where id=a;
  delete from public.registrations where id=b;
  insert into public.registrations(id,tournament_id,category_id,status,reg_no) values(extra,tid,cat,'pending',8);
  update public.referees set tournament_id=other where tournament_id=tid;
  current_copy := public.export_tournament_backup(tid);
  perform public.expect_restore_denied(tid,body,backup->>'digest','ข้อมูลเปลี่ยน');
  -- Last-table ID collision must roll back even the missing registration inserted earlier.
  perform public.expect_restore_denied(tid,body,current_copy->>'digest','รหัสข้อมูลชน');
  assert public.export_tournament_backup(tid)=current_copy;
  assert not exists(select 1 from public.registrations where id=b);
  assert exists(select 1 from public.referees where tournament_id=other);
  delete from public.referees where tournament_id=other;
  set local role authenticated;
  result := public.restore_tournament_backup(tid,body,current_copy->>'digest');
  reset role;
  assert (result->>'registrations')::int=2;
  assert exists(select 1 from public.tournaments where id=tid and name='ทดสอบ' and not featured and live_id='current' and short_link='current');
  assert exists(select 1 from public.registrations where id=a and status='confirmed' and edit_token=new_token and reg_no=7 and user_id=outsider);
  assert exists(select 1 from public.registrations where id=b and edit_token<>token_b and reg_no=2);
  assert exists(select 1 from public.registrations where id=extra);
  delete from public.tournaments where id=tid;
  set local role authenticated;
  perform public.expect_restore_denied(tid,body,null,'เฉพาะเจ้าของ');
  perform set_config('test.role','super_admin',true);
  result := public.restore_tournament_backup(tid,body,null);
  reset role;
  assert (select count(*) from jsonb_object_keys(result))=8;
  assert exists(select 1 from public.tournaments where id=tid and status='draft' and not featured and live_id is null);
  assert exists(select 1 from public.matches where tournament_id=tid and reg_a=a);
  assert exists(select 1 from public.registrations where id=a and edit_token<>token_a and reg_no=1);
  assert exists(select 1 from public.tournaments where id=other and name='อื่น');
end;
$$;
rollback;
