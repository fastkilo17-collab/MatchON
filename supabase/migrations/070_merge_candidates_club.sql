-- merge_candidates(): ต่อท้ายแต่ละรายการด้วย " · ทีม <ชื่อทีม/สโมสรจากใบสมัคร>" (ต้องรันหลัง 066 ซึ่งเพิ่ม " · คู่")
do $do$
declare def text; new text;
begin
  select pg_get_functiondef(oid) into def from pg_proc where oid = 'public.merge_candidates(text)'::regprocedure;
  new := replace(def, 'partner, t.name tname,', 'partner, nullif(trim(g.club), '''') club, t.name tname,');
  new := replace(new, 'coalesce('' · คู่ '' || partner, '''')) entries', 'coalesce('' · คู่ '' || partner, '''') || coalesce('' · ทีม '' || club, '''')) entries');
  if position('nullif(trim(g.club), '''') club' in new) = 0 or position('· ทีม ' in new) = 0 then raise exception 'replacement failed'; end if;
  execute new;
end $do$;
