-- Preview must work inside a read-only transaction.
create or replace function public.compact_athlete_photos(p_apply boolean default false) returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if public.my_role() is distinct from 'super_admin' then raise exception 'เฉพาะผู้ดูแลระบบ'; end if;
  if p_apply is not true then
    select count(*) into n from public.finished_athlete_photos
    where secondary_photo is not null and photo is not null and photo <> secondary_photo;
    return n;
  end if;
  lock table public.tournaments, public.matches, public.registrations in share row exclusive mode nowait;
  with changes as materialized (
    select reg, slot, secondary_photo from public.finished_athlete_photos
    where secondary_photo is not null and photo is not null and photo <> secondary_photo
  ), pairs as (
    select reg, max(secondary_photo) filter(where slot = 1) a,
      max(secondary_photo) filter(where slot = 2) b from changes group by reg
  ), applied as (
    update public.registrations r set p1_photo = coalesce(p.a,r.p1_photo), p2_photo = coalesce(p.b,r.p2_photo)
    from pairs p where p_apply and r.id = p.reg returning r.id
  )
  select count(*) into n from changes;
  return n;
end;
$$;
revoke all on function public.compact_athlete_photos(boolean) from public, anon, authenticated;
grant execute on function public.compact_athlete_photos(boolean) to authenticated;
