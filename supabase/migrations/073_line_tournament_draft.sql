-- Keep direct tournament INSERT admin-only. LINE accounts can create only their own draft.
create function public.create_tournament_draft(p_name text, p_venue text, p_date date, p_courts int, p_owner uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  tid uuid;
begin
  if uid is null then raise exception 'กรุณาเข้าสู่ระบบ'; end if;
  if public.is_super_admin() is not true then
    if (p_owner is not null and p_owner <> uid) or not exists (
      select 1 from auth.users u where u.id=uid and u.email_confirmed_at is not null
        and u.email ~ '^line_u[0-9a-f]{32}@line[.]matchon[.]app$'
        and u.email = 'line_' || lower(u.raw_user_meta_data->>'line_sub') || '@line.matchon.app'
    ) then raise exception 'กรุณาเข้าสู่ระบบด้วย LINE เพื่อสร้างรายการของตัวเอง'; end if;
  end if;
  if coalesce(char_length(trim(p_name)),0) not between 3 and 120
    or coalesce(char_length(trim(p_venue)),0) not between 1 and 200
    or p_date is null or not isfinite(p_date) or coalesce(p_courts,0) not between 1 and 20
  then raise exception 'ตรวจสอบชื่อรายการ สถานที่ วันแข่ง และจำนวนสนาม'; end if;
  insert into public.tournaments(organizer_id,name,venue,start_date,end_date,courts,status)
    values(coalesce(p_owner,uid),trim(p_name),trim(p_venue),p_date,p_date,p_courts,'draft') returning id into tid;
  insert into public.courts(tournament_id,no,name)
    select tid,n,'สนาม '||n from generate_series(1,p_courts) n;
  insert into public.referees(tournament_id,name)
    select tid,'กรรมการ'||n from generate_series(1,p_courts) n;
  return tid;
end;
$$;
revoke all on function public.create_tournament_draft(text,text,date,int,uuid) from public,anon,authenticated;
grant execute on function public.create_tournament_draft(text,text,date,int,uuid) to authenticated;
