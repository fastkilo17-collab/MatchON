-- Integration check in a transaction. Requires a seeded organizer.
begin;
do $test$
declare tid uuid; u uuid;
begin
 select organizer_id into strict u from public.tournaments where organizer_id is not null limit 1;
 insert into public.tournaments(organizer_id,name,slug,status,reg_preview,reg_opens_at)
 values(u,'Preview test',gen_random_uuid()::text,'closed',true,now()+interval '1 hour') returning id into tid;
 assert not public.tournament_open(tid::text);
 insert into public.opening_watches(user_id,tournament_id) values(u,tid);
 begin
   insert into public.registrations(tournament_id) values(tid);
   raise exception 'premature registration';
 exception when others then if sqlerrm <> 'ยังไม่เปิดรับสมัคร' then raise; end if; end;
 begin
   update public.tournaments set reg_deadline=now() where id=tid;
   raise exception 'invalid opening window accepted';
 exception when check_violation then null; end;
 update public.tournaments set status='open' where id=tid;
 assert exists(select from public.opening_watches where tournament_id=tid and notified_at is not null);
 assert public.tournament_open(tid::text);
 assert exists(select from public.tournaments where id=tid and not reg_preview and reg_opens_at is null);
end $test$;
rollback;
