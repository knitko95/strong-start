-- Return only counts from the signed-in coach's own saved check-ins.
-- Keep the helper outside the API schema and retain the existing membership guard.
create function private.coach_saved_counts()
returns table(member_id uuid, saved_count integer)
language sql stable security definer set search_path = ''
as $$
  select m.member_id, count(*)::integer
  from private.coach_member_notes m
  cross join lateral jsonb_each(case when jsonb_typeof(m.checkin->'marks')='object'
    then m.checkin->'marks' else '{}'::jsonb end) mark
  where m.coach_id=(select auth.uid()) and (select public.is_approved())
    and private.coach_member_allowed(m.member_id)
    and mark.value->>'s'='saved'
  group by m.member_id
$$;
revoke all on function private.coach_saved_counts() from public, anon, authenticated;
grant execute on function private.coach_saved_counts() to authenticated;

-- Roster and state reads use the caller's existing RLS. No plan, notes or log payload.
create function public.coach_attention()
returns table(member_id uuid, saved_count integer, workout_open boolean, setup_pending boolean)
language sql stable security invoker set search_path = ''
as $$
  select p.id, coalesce(c.saved_count,0),
    coalesce(jsonb_typeof(a.state->'draft')='object',false),
    jsonb_typeof(a.state->'block') is distinct from 'object'
  from public.profiles p
  left join public.app_state a on a.user_id=p.id
  left join private.coach_saved_counts() c on c.member_id=p.id
  where (select auth.uid()) is not null and (select public.is_approved())
    and p.disabled_at is null and p.coach_removed_at is null
    and private.coach_member_allowed(p.id)
$$;
revoke all on function public.coach_attention() from public, anon, authenticated;
grant execute on function public.coach_attention() to authenticated;
