-- Old clients see a closed tournament until the server opens it.
alter table public.tournaments
  add column reg_preview boolean not null default false,
  add column reg_opens_at timestamptz,
  add constraint preview_status check (not reg_preview or status='closed'),
  add constraint opening_window check (reg_opens_at is null or
    (reg_preview and isfinite(reg_opens_at) and (reg_deadline is null or reg_opens_at < reg_deadline)
      and (end_date is null or (reg_opens_at at time zone 'Asia/Bangkok')::date <= end_date)));

create table public.opening_watches (
  tournament_id uuid references public.tournaments(id) on delete cascade,
  user_id uuid default auth.uid() references auth.users(id) on delete cascade,
  notified_at timestamptz,
  primary key(tournament_id,user_id)
);
alter table public.opening_watches enable row level security;
revoke all on public.opening_watches from public, anon, authenticated;
grant select,delete,insert(tournament_id) on public.opening_watches to authenticated;
create policy own_watches on public.opening_watches for select to authenticated using (user_id=(select auth.uid()));
create policy cancel_watch on public.opening_watches for delete to authenticated using (user_id=(select auth.uid()));
create policy follow_preview on public.opening_watches for insert to authenticated with check
  (user_id=(select auth.uid()) and notified_at is null and exists(select from public.tournaments t where t.id=tournament_id and t.reg_preview));
create index opening_watch_inbox on public.opening_watches(user_id,notified_at desc);

create function public.opening_count(p_tid uuid) returns bigint language sql stable security definer set search_path='' as $$
 select count(*) from public.opening_watches where tournament_id=p_tid and public.has_perm('tour_edit', p_tid)
$$;
revoke all on function public.opening_count(uuid) from public,anon;
grant execute on function public.opening_count(uuid) to authenticated;

create function public.guard_preview() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if tg_table_name='tournaments' then
    if new.status <> 'closed' then
      new.reg_preview:=false;
      new.reg_opens_at:=null;
    end if;
    if new.reg_preview and new.reg_opens_at <= now() then raise exception 'กรุณาตั้งเวลาเปิดในอนาคต'; end if;
    if new.status='open' and old.status<>'open' then
      if old.reg_preview and new.reg_deadline<=now() then raise exception 'เลยเวลาปิดรับสมัครแล้ว'; end if;
      update public.opening_watches set notified_at=now() where tournament_id=new.id and notified_at is null;
    end if;
  elsif tg_table_name='opening_watches' then
    perform 1 from public.tournaments where id=new.tournament_id and reg_preview for share;
    if not found then raise exception 'รายการไม่ได้อยู่ในช่วงประชาสัมพันธ์'; end if;
  else
    perform 1 from public.tournaments where id=new.tournament_id and not reg_preview for share;
    if not found then raise exception 'ยังไม่เปิดรับสมัคร'; end if;
  end if;
  return new;
end $$;
revoke all on function public.guard_preview() from public,anon,authenticated;
create trigger preview_state before update of status,reg_preview,reg_opens_at on public.tournaments for each row execute function public.guard_preview();
create trigger watch_preview before insert on public.opening_watches for each row execute function public.guard_preview();
create trigger check_preview before insert or update of tournament_id on public.registrations for each row execute function public.guard_preview();

create function public.create_tournament_publication(p_name text,p_venue text,p_date date,p_courts int,p_owner uuid,p_mode text,p_at timestamptz)
returns uuid language plpgsql security definer set search_path='' as $$
declare tid uuid;
begin
  if p_mode is null or p_mode not in ('open','soon','scheduled') or
     (p_mode='scheduled')<>(p_at is not null) then raise exception 'ตรวจสอบรูปแบบการเปิดรับสมัคร'; end if;
  tid:=public.create_tournament_draft(p_name,p_venue,p_date,p_courts,p_owner);
  update public.tournaments set status=case when p_mode='open' then 'open' else 'closed' end,
    reg_preview=p_mode<>'open', reg_opens_at=p_at where id=tid;
  return tid;
end $$;
revoke all on function public.create_tournament_publication(text,text,date,int,uuid,text,timestamptz) from public,anon;
grant execute on function public.create_tournament_publication(text,text,date,int,uuid,text,timestamptz) to authenticated;
create index tournament_open_times on public.tournaments(reg_opens_at) where reg_preview;
select cron.schedule('matchon-open-registration','* * * * *',$job$
 update public.tournaments set status='open'
 where reg_preview and reg_opens_at<=now() and (reg_deadline is null or reg_deadline>now())
 and (end_date is null or end_date >= (now() at time zone 'Asia/Bangkok')::date)
$job$);
