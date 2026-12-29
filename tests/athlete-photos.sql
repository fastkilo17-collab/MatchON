-- Empty disposable database only. psql -v ON_ERROR_STOP=1 -f tests/athlete-photos.sql
begin;
create role anon;
create role authenticated;
create schema storage;
create schema auth;
create function auth.uid() returns uuid language sql as $$ select current_setting('test.uid')::uuid $$;
create function public.my_role() returns text language sql as $$ select current_setting('test.role') $$;
create table storage.objects(bucket_id text,name text,owner_id text,metadata jsonb,created_at timestamptz,updated_at timestamptz);
create table public.profiles(id uuid primary key,display_name text,avatar_url text);
create table public.players(id uuid primary key,name text,photo text);
create table public.tournaments(id uuid primary key,name text,status text,start_date date,end_date date,is_test boolean,poster text,posters jsonb,rules jsonb);
create table public.matches(tournament_id uuid,status text,reg_a uuid,reg_b uuid);
create table public.registrations(id uuid primary key,tournament_id uuid,status text,created_at timestamptz,p1_player uuid,p2_player uuid,p1_photo text,p2_photo text,slip_path text);
create table public.tournament_posters(path text);
create table public.athlete_models(photo text);
create table public.sponsors(image text);
create table public.poster_board(poster_url text,posters text[]);
\ir ../supabase/migrations/068_athlete_photos.sql
\ir ../supabase/migrations/069_photo_preview_read_only.sql

do $$
declare
  u uuid := gen_random_uuid(); a uuid := gen_random_uuid(); b uuid := gen_random_uuid();
  old uuid := gen_random_uuid(); recent uuid := gen_random_uuid(); active uuid := gen_random_uuid();
  paused uuid := gen_random_uuid(); sample uuid := gen_random_uuid(); x uuid;
  own text := 'avatars/' || gen_random_uuid() || '.jpg'; other text := 'avatars/' || gen_random_uuid() || '.jpg';
  j jsonb;
begin
  perform set_config('test.uid',u::text,true);
  perform set_config('test.role','player',true);
  insert into profiles values(u,'Account','https://example.org/line');
  insert into players values(a,'Same',null),(b,'Same',null);
  insert into storage.objects(bucket_id,name,owner_id) values('photos',own,u::text),('photos',other,b::text);
  foreach x in array array[old,recent,active,paused,sample] loop
    insert into tournaments(id,status,end_date,is_test) values(x,'closed',case x when old then '2020-01-01'::date when recent then '2021-01-01'::date else '2022-01-01'::date end,x=sample);
    insert into matches values(x,'finished',a,b);
    insert into storage.objects(bucket_id,name) values('photos',x||'/a.jpg'),('photos',x||'/b.jpg');
    insert into registrations values(x,x,'confirmed',now(),a,b,x||'/a.jpg',x||'/b.jpg',null);
  end loop;
  update registrations set p1_player=b,p2_player=a,p1_photo=recent||'/b.jpg',p2_photo=recent||'/a.jpg' where id=recent;
  insert into matches values(active,'live',a,b),(paused,'scheduled',a,b);
  assert not has_function_privilege('anon','public.set_my_avatar(text)','execute');
  assert not has_table_privilege('authenticated','public.athlete_photo_links','select');
  begin
    perform public.set_my_avatar(other);
    raise exception 'wrong owner allowed';
  exception when raise_exception then if sqlerrm <> 'ไม่พบรูปที่คุณอัปโหลด' then raise; end if; end;
  perform public.request_photo_link(recent,2);
  assert public.my_athlete_photos()->>'link' = 'pending';
  assert public.my_athlete_photos()->>'secondary_photo' is null;
  begin
    perform public.review_photo_link(u,a,true);
    raise exception 'self approval allowed';
  exception when raise_exception then if sqlerrm <> 'เฉพาะผู้ดูแลระบบ' then raise; end if; end;
  perform set_config('test.role','super_admin',true);
  assert jsonb_array_length(public.admin_photo_links()) = 1;
  perform public.review_photo_link(u,a,true);
  assert public.my_athlete_photos()->>'secondary_photo' = recent||'/a.jpg';
  perform public.set_my_avatar(own);
  j := public.athlete_display_photos(array[old,recent,active,paused,sample],true);
  assert j->>(old||':1') = own and j->>(recent||':2') = own;
  assert j->>(old||':2') = recent||'/b.jpg';
  assert not (j ? (active||':1') or j ? (paused||':1') or j ? (sample||':1'));
  assert public.athlete_display_photos(array[active],false)->>(active||':1') = own;
  assert public.compact_athlete_photos(false) = 2;
  assert public.compact_athlete_photos(null) = 2;
  assert (select p1_photo from registrations where id=old) = old||'/a.jpg';
  assert public.compact_athlete_photos(true) = 2;
  assert public.compact_athlete_photos(true) = 0;
  assert (select p1_photo from registrations where id=old) = recent||'/a.jpg';
  assert (select p1_photo from registrations where id=active) = active||'/a.jpg';
  assert public.my_athlete_photos()->>'primary_photo' = own;
  perform public.set_my_avatar(null);
  assert public.athlete_display_photos(array[old],true)->>(old||':1') = recent||'/a.jpg';
  assert (select avatar_url from profiles where id=u) = 'https://example.org/line';
  assert (select count(*) from storage.objects) = 12;
  perform public.admin_storage_audit();
end;
$$;
rollback;
