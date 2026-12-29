-- Disposable empty PostgreSQL only
begin;
create role anon;
create role authenticated;
create schema auth;
create table auth.users(id uuid primary key, email text, email_confirmed_at timestamptz, raw_user_meta_data jsonb);
create function auth.uid() returns uuid language sql as $$ select current_setting('test.uid',true)::uuid $$;
create function public.is_super_admin() returns boolean language sql as $$ select current_setting('test.admin',true)='yes' $$;
create table public.tournaments(id uuid primary key default gen_random_uuid(),organizer_id uuid,name text,venue text,start_date date,end_date date,courts int,status text);
create table public.courts(tournament_id uuid,no int,name text);
create table public.referees(tournament_id uuid,name text);
\ir ../supabase/migrations/073_line_tournament_draft.sql
do $$
declare u uuid:=gen_random_uuid(); other_id uuid:=gen_random_uuid(); tid uuid;
begin
  assert not has_function_privilege('anon','public.create_tournament_draft(text,text,date,int,uuid)','execute');
  perform set_config('test.uid',u::text,true);
  insert into auth.users values(u,'someone@example.org',now(),jsonb_build_object('line_sub','U'||repeat('a',32)));
  begin
    perform public.create_tournament_draft('Demo','Hall',current_date,4);
    raise exception 'email user created';
  exception when raise_exception then if sqlerrm not like '%LINE%' then raise; end if; end;
  update auth.users set email='line_u'||repeat('a',32)||'@line.matchon.app';
  set local role authenticated;
  begin
    perform public.create_tournament_draft('Demo','Hall',current_date,4,other_id);
    raise exception 'wrong owner';
  exception when raise_exception then if sqlerrm not like '%LINE%' then raise; end if; end;
  begin
    perform public.create_tournament_draft('Demo','Hall',current_date,21);
    raise exception 'bad count';
  exception when raise_exception then if sqlerrm not like '%จำนวนสนาม%' then raise; end if; end;
  tid := public.create_tournament_draft('Demo','Hall',current_date,4);
  reset role;
  assert (select count(*) from public.tournaments)=1;
  assert exists(select 1 from public.tournaments where id=tid and organizer_id=u and status='draft');
  assert (select count(*) from public.courts where tournament_id=tid)=4;
  assert (select count(*) from public.referees where tournament_id=tid)=4;
  perform set_config('test.admin','yes',true);
  tid := public.create_tournament_draft('Admin','Hall',current_date,1,other_id);
  assert exists(select 1 from public.tournaments where id=tid and organizer_id=other_id);
end;
$$;
rollback;
