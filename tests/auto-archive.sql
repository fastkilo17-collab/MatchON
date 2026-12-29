-- Disposable PostgreSQL only. Stub cron registers the statement without scheduling anything.
begin;
create role anon;
create role authenticated;
create schema cron;
create table cron.job(name text, schedule text, command text);
create function cron.schedule(text,text,text) returns void language sql as $$insert into cron.job values ($1,$2,$3)$$;
create table public.tournaments(id uuid primary key,status text,start_date date,end_date date,is_test boolean default false);
create table public.matches(tournament_id uuid,status text,reg_a uuid,reg_b uuid,updated_at timestamptz);
create table public.registrations(tournament_id uuid,status text);
create function public.my_role() returns text language sql as $$select current_setting('test.role',true)$$;
create function public.tournament_visible(uuid) returns boolean language sql as $$select exists(select 1 from public.tournaments where id=$1 and status<>'draft')$$;
create function public.public_entries(uuid) returns table(status text) language sql as $$select status from public.registrations where tournament_id=$1 and status<>'cancelled'$$;
grant select on public.tournaments, public.matches, public.registrations to anon, authenticated;
\ir ../supabase/migrations/071_auto_archive.sql
do $$
declare ok uuid:=gen_random_uuid(); x uuid; reason text; j jsonb;
begin
  assert (select count(*) from cron.job where schedule='15 20 * * *')=1;
  assert not has_function_privilege('authenticated','public.archive_finished_tournaments()','execute');
  assert not has_function_privilege('anon','public.admin_archive_hold(uuid,boolean)','execute');
  assert not has_table_privilege('authenticated','public.tournament_archive','update');
  foreach reason in array array['valid','test','draft','open','live','pending','empty','bye','recent','recent_edit','no_date'] loop
    x := case when reason='valid' then ok else gen_random_uuid() end;
    insert into public.tournaments values(x,case when reason in ('draft','open') then reason else 'closed' end,
      null,case when reason='recent' then current_date-3 when reason='no_date' then null else current_date-30 end, reason='test');
    if reason='empty' then continue; end if;
    insert into public.matches values(x,'finished',gen_random_uuid(),null,now()-interval '20 days');
    if reason='bye' then continue; end if;
    insert into public.matches values(x,'finished',gen_random_uuid(),gen_random_uuid(),case when reason='recent_edit' then now() else now()-interval '10 days' end);
    if reason in ('live','pending') then
      insert into public.matches values(x,case when reason='live' then 'live' else 'scheduled' end,null,null,now()-interval '9 days');
    end if;
  end loop;
  insert into public.registrations values(ok,'confirmed'),(ok,'cancelled'),(ok,'rejected'),(ok,'pending');
  assert public.archive_finished_tournaments()=1;
  assert public.archive_finished_tournaments()=0;
  set local role anon;
  j := public.tournament_summaries()->(ok::text);
  assert (j->>'teams')::int=2 and (j->>'total')::int=1 and j->>'archived_at' is not null;
  reset role;
  perform set_config('test.role','player',true);
  begin
    perform public.admin_archive_hold(ok,true);
    raise exception 'access allowed';
  exception when raise_exception then if sqlerrm <> 'เฉพาะผู้ดูแลระบบ' then raise; end if; end;
  perform set_config('test.role','super_admin',true);
  perform public.admin_archive_hold(ok,true);
  assert public.archive_finished_tournaments()=0;
  assert (public.tournament_summaries()->(ok::text)->>'archived_at') is null;
  perform public.admin_archive_hold(ok,false);
  assert public.archive_finished_tournaments()=1;
  update public.registrations set status='cancelled' where tournament_id=ok and status='pending';
  assert not exists(select 1 from public.tournament_archive);
  assert public.archive_finished_tournaments()=1;
  assert (public.tournament_summaries()->(ok::text)->>'teams')::int=1;
  update public.tournaments set status='open' where id=ok;
  assert not exists(select 1 from public.tournament_archive);
  assert public.archive_finished_tournaments()=0;
  update public.tournaments set status='closed' where id=ok;
  assert public.archive_finished_tournaments()=1;
  update public.matches set status='live' where tournament_id=ok and reg_b is not null;
  assert not exists(select 1 from public.tournament_archive);
  assert public.archive_finished_tournaments()=0;
  assert (select count(*) from public.matches where tournament_id=ok)=2;
  assert (select count(*) from public.registrations where tournament_id=ok)=4;
end;
$$;
rollback;
