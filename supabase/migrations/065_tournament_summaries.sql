-- Read-only catalog. Keep the caller's visibility and the existing public roster rules.
create or replace function public.tournament_summaries()
returns jsonb language sql stable security invoker set search_path = '' as $$
  with scores as (
    select m.tournament_id,
      count(*) as total,
      count(*) filter (where m.status = 'live') as live,
      count(*) filter (where m.status <> 'finished') as pending
    from public.matches m
    where m.status <> 'finished' or (m.reg_a is not null and m.reg_b is not null)
    group by m.tournament_id
  )
  select coalesce(jsonb_object_agg(t.id, jsonb_build_object(
    'total', coalesce(s.total, 0), 'live', coalesce(s.live, 0), 'pending', coalesce(s.pending, 0),
    'teams', (select count(*) from public.public_entries(t.id) r
              where r.status not in ('cancelled', 'rejected'))
  )), '{}'::jsonb)
  from public.tournaments t left join scores s on s.tournament_id = t.id
  where t.status <> 'draft';
$$;
revoke all on function public.tournament_summaries() from public;
grant execute on function public.tournament_summaries() to anon, authenticated;
