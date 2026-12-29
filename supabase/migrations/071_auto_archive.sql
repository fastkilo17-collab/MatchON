-- Logical archive: cache counts only. All registrations, scores, photos and links stay in place.
create table public.tournament_archive (
  tournament_id uuid primary key references public.tournaments(id) on delete cascade,
  archived_at timestamptz,
  total bigint,
  teams bigint,
  check ((archived_at is null and total is null and teams is null)
      or (archived_at is not null and total is not null and total > 0 and teams is not null and teams >= 0))
);
alter table public.tournament_archive enable row level security;
revoke all on public.tournament_archive from public, anon, authenticated;
grant select on public.tournament_archive to anon, authenticated;
create policy archive_visible on public.tournament_archive for select to anon, authenticated
  using ((archived_at is not null and public.tournament_visible(tournament_id)) or public.my_role() = 'super_admin');

-- A null timestamp is an explicit administrator hold. Edits invalidate only cached rows.
create function public.invalidate_tournament_archive() returns trigger
language plpgsql security definer set search_path = '' as $$
declare ids uuid[]; tid uuid;
begin
  if tg_table_name = 'registrations' and tg_op = 'UPDATE' then
    if old.tournament_id is not distinct from new.tournament_id and old.status is not distinct from new.status then return null; end if;
  end if;
  if tg_table_name = 'tournaments' then ids := array[new.id];
  elsif tg_op = 'INSERT' then ids := array[new.tournament_id];
  elsif tg_op = 'DELETE' then ids := array[old.tournament_id];
  else ids := array[old.tournament_id,new.tournament_id];
  end if;
  for tid in select distinct x from unnest(ids) x order by x loop
    perform pg_advisory_xact_lock_shared(hashtextextended(tid::text, 704));
    delete from public.tournament_archive where tournament_id = tid and archived_at is not null;
  end loop;
  return null;
end;
$$;
revoke all on function public.invalidate_tournament_archive() from public, anon, authenticated;
create trigger archive_matches after insert or update or delete on public.matches
  for each row execute function public.invalidate_tournament_archive();
create trigger archive_entries after insert or update of tournament_id,status or delete on public.registrations
  for each row execute function public.invalidate_tournament_archive();
create trigger archive_tournament after update of status,start_date,end_date,is_test on public.tournaments
  for each row when ((old.status,old.start_date,old.end_date,old.is_test) is distinct from
                     (new.status,new.start_date,new.end_date,new.is_test))
  execute function public.invalidate_tournament_archive();

create function public.archive_finished_tournaments() returns int
language plpgsql security definer set search_path = '' as $$
declare tid uuid; n int := 0;
begin
  for tid in
    select t.id from public.tournaments t
    where t.status in ('closed','finished') and not coalesce(t.is_test,false)
      and coalesce(t.end_date,t.start_date) < (now() at time zone 'Asia/Bangkok')::date - 7
      and not exists(select 1 from public.tournament_archive a where a.tournament_id=t.id)
    order by t.id
  loop
    -- Skip active writers. The next statement rechecks eligibility with a fresh snapshot.
    if not pg_try_advisory_xact_lock(hashtextextended(tid::text,704)) then continue; end if;
    insert into public.tournament_archive(tournament_id, archived_at, total, teams)
    select t.id, now(), count(*) filter(where m.reg_a is not null and m.reg_b is not null),
      (select count(*) from public.registrations r where r.tournament_id=t.id and r.status not in ('cancelled','rejected'))
    from public.tournaments t join public.matches m on m.tournament_id=t.id
    where t.id=tid and t.status in ('closed','finished') and not coalesce(t.is_test,false)
      and coalesce(t.end_date,t.start_date) < (now() at time zone 'Asia/Bangkok')::date - 7
    group by t.id
    having bool_and(m.status is not distinct from 'finished')
      and count(*) filter(where m.reg_a is not null and m.reg_b is not null) > 0
      and count(m.updated_at) = count(*) and max(m.updated_at) <= now() - interval '7 days'
    on conflict do nothing;
    if found then n := n+1; end if;
  end loop;
  return n;
end;
$$;
revoke all on function public.archive_finished_tournaments() from public, anon, authenticated;

create function public.admin_archive_hold(p_tournament uuid, p_hold boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if public.my_role() is distinct from 'super_admin' then raise exception 'เฉพาะผู้ดูแลระบบ'; end if;
  if p_hold is null then raise exception 'กรุณาระบุสถานะ'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_tournament::text,704));
  if p_hold then
    insert into public.tournament_archive(tournament_id) values(p_tournament)
    on conflict(tournament_id) do update set archived_at=null,total=null,teams=null;
  else
    delete from public.tournament_archive where tournament_id=p_tournament and archived_at is null;
  end if;
end;
$$;
revoke all on function public.admin_archive_hold(uuid,boolean) from public, anon, authenticated;
grant execute on function public.admin_archive_hold(uuid,boolean) to authenticated;

-- Keep the contract from 065, including the caller's visibility rules and BYE handling.
create or replace function public.tournament_summaries()
returns jsonb language sql stable security invoker set search_path = '' as $$
  with archived as materialized (
    select * from public.tournament_archive where archived_at is not null
  ), scores as (
    select m.tournament_id, count(*) as total,
      count(*) filter(where m.status='live') as live,
      count(*) filter(where m.status<>'finished') as pending
    from public.matches m
    where (m.status<>'finished' or (m.reg_a is not null and m.reg_b is not null))
      and not exists(select 1 from archived a where a.tournament_id=m.tournament_id)
    group by m.tournament_id
  )
  select coalesce(jsonb_object_agg(t.id,jsonb_build_object(
    'total',coalesce(a.total,s.total,0),'live',coalesce(s.live,0),'pending',coalesce(s.pending,0),
    'teams',coalesce(a.teams,(select count(*) from public.public_entries(t.id) r where r.status not in ('cancelled','rejected'))),
    'archived_at',a.archived_at
  )), '{}'::jsonb)
  from public.tournaments t left join scores s on s.tournament_id=t.id
  left join archived a on a.tournament_id=t.id where t.status<>'draft';
$$;
revoke all on function public.tournament_summaries() from public;
grant execute on function public.tournament_summaries() to anon, authenticated;

-- Supabase pg_cron uses UTC. Run daily at 03:15 Bangkok, then populate once at installation.
select cron.schedule('matchon-auto-archive','15 20 * * *','select public.archive_finished_tournaments()');
select public.archive_finished_tournaments();
