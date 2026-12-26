-- Development only. Use catalog checks so no real member records are read.
begin;
do $$
declare
  signature text;
begin
  assert to_regprocedure('public.coach_attention()') is null, 'Summary still installed';
  assert to_regprocedure('private.coach_saved_counts()') is null, 'Summary helper still installed';
  foreach signature in array array[
    'public.coach_people()', 'public.coach_private(text,uuid,jsonb)',
    'public.shared_notes(text,uuid,jsonb)', 'public.my_coach_code()',
    'public.request_coach(text,jsonb,text)', 'public.queue_coach_plan(uuid,jsonb,uuid,bigint)'
  ] loop
    assert has_function_privilege('authenticated',signature,'execute'), signature;
    assert not has_function_privilege('anon',signature,'execute'), signature;
  end loop;
  assert not has_table_privilege('authenticated','private.coach_member_notes','select'), 'Private notes exposed';
end $$;
-- A synthetic non-member cannot see the roster.
set local role authenticated;
set local request.jwt.claim.sub='10000000-0000-4000-9000-000000002203';
do $$ begin
  assert not exists(select from public.coach_people()), 'Unexpected member roster access';
end $$;
rollback;
