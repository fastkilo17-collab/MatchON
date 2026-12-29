-- Fixture for an empty, disposable PostgreSQL database only.
-- Run setup, migration 066, then the assertions below in the same session.
begin;
create role anon;
create role authenticated;
create schema storage;
create table storage.objects(bucket_id text, name text, metadata jsonb, created_at timestamptz, updated_at timestamptz);
create function public.my_role() returns text language sql as $$ select current_setting('test.role', true) $$;
create table public.registrations(p1_photo text, p2_photo text, slip_path text);
create table public.players(photo text);
create table public.profiles(avatar_url text);
create table public.tournaments(poster text, posters jsonb, rules jsonb);
create table public.tournament_posters(path text);
create table public.athlete_models(photo text);
create table public.sponsors(image text);
create table public.poster_board(poster_url text, posters text[]);
insert into public.registrations select 'shared.jpg', null, null from generate_series(1,1001);
insert into public.tournaments values (null, '["a","https://example.org/storage/v1/object/public/posters/b.jpg?v=1"]', '{}');
insert into storage.objects
select bucket, path, '{"size":10,"eTag":"same"}', now()-interval '20 days', now()-age
from (values ('photos','shared.jpg',interval '8 days'),('photos','old.jpg',interval '10 days'),
  ('photos','new.jpg', interval '1 day'),('posters','b.jpg',interval '8 days')) f(bucket,path,age);
\ir ../supabase/migrations/066_admin_storage_audit.sql
set local role authenticated;
do $$
begin
  perform public.admin_storage_audit();
  raise exception 'unexpected access';
exception when raise_exception then
  if sqlerrm <> 'เฉพาะผู้ดูแลระบบ' then raise; end if;
end;
$$;
set local test.role = 'super_admin';
do $$
declare report jsonb := public.admin_storage_audit();
begin
  assert report @> '[{"bucket_id":"photos","files":3,"bytes":30,"review_files":1,"review_bytes":10,"deferred":1,"extra_files":2},{"bucket_id":"posters","review_files":0,"extra_files":0}]';
  assert not has_function_privilege('anon', 'public.admin_storage_audit()', 'execute');
end;
$$;
rollback;
