-- Development only. All identities, assignments and saved marks roll back.
begin;
insert into auth.users(id,email,email_confirmed_at)
select ('10000000-0000-4000-9000-00000000'||n)::uuid,'attention-'||n||'@example.invalid',now()
from generate_series(2201,2203)n;
insert into auth.identities(provider_id,user_id,identity_data,provider)
select id::text,id,jsonb_build_object('sub',id::text,'email',email),'google' from auth.users
where id='10000000-0000-4000-9000-000000002201';
update public.profiles set approved_at=now()
where id between '10000000-0000-4000-9000-000000002201' and '10000000-0000-4000-9000-000000002203';
insert into private.coaching_organizations(id,name) values('10000000-0000-4000-9000-000000002200','Attention test');
insert into public.coaches(user_id) values('10000000-0000-4000-9000-000000002201');
insert into private.coaching_staff(user_id,organization_id,role,is_admin)
values('10000000-0000-4000-9000-000000002201','10000000-0000-4000-9000-000000002200','coach',false);
update public.profiles set invited_by='10000000-0000-4000-9000-000000002201'
where id='10000000-0000-4000-9000-000000002202';
insert into public.app_state(user_id,state,revision) values('10000000-0000-4000-9000-000000002202',
  '{"block":{},"draft":{"sets":{}}}',1);
insert into private.coach_member_notes(member_id,coach_id,notes,checkin)
values ('10000000-0000-4000-9000-000000002202','10000000-0000-4000-9000-000000002201',
  'own private text','{"marks":{"a":{"s":"saved"},"b":{"s":"seen"}}}'),
  ('10000000-0000-4000-9000-000000002202','10000000-0000-4000-9000-000000002203',
  'unrelated text','{"marks":{"c":{"s":"saved"}}}');
set local role authenticated;
set local request.jwt.claim.sub='10000000-0000-4000-9000-000000002201';
do $$ declare r record; begin
  assert (select count(*)=1 from public.coach_attention()),'Unexpected member scope';
  select * into strict r from public.coach_attention();
  assert r.member_id='10000000-0000-4000-9000-000000002202' and r.saved_count=1
    and r.workout_open and not r.setup_pending,'Incorrect attention flags';
  assert jsonb_build_object('member_id',r.member_id,'saved_count',1,'workout_open',true,'setup_pending',false)=to_jsonb(r),'Extra fields';
end $$;
set local request.jwt.claim.sub='10000000-0000-4000-9000-000000002203';
do $$ begin
  assert not exists(select from public.coach_attention()),'Member roster access';
  assert not exists(select from private.coach_saved_counts()),'Member saved items access';
end $$;
reset role;
update public.profiles set disabled_at=now() where id='10000000-0000-4000-9000-000000002202';
update public.profiles set invited_by='10000000-0000-4000-9000-000000002201' where id='10000000-0000-4000-9000-000000002203';
set local role authenticated;
set local request.jwt.claim.sub='10000000-0000-4000-9000-000000002201';
do $$ declare r record; begin
  select * into strict r from public.coach_attention();
  assert r.member_id='10000000-0000-4000-9000-000000002203' and r.saved_count=0
    and not r.workout_open and r.setup_pending,'Missing state or disabled member';
end $$;
reset role;
update public.profiles set coach_removed_at=now() where id='10000000-0000-4000-9000-000000002203';
set local role authenticated;
do $$ begin
  assert not exists(select from public.coach_attention()),'Removed coach';
end $$;
reset role;
do $$ begin
  assert not has_function_privilege('anon','public.coach_attention()','execute'),'Anonymous summary';
  assert not has_function_privilege('anon','private.coach_saved_counts()','execute'),'Anonymous marks';
end $$;
reset role;
-- A larger synthetic roster measures the summary without returning member data.
insert into auth.users(id,email,email_confirmed_at)
select ('10000000-0000-4000-9000-00000000'||n)::uuid,'roster-'||n||'@example.invalid',now()
from generate_series(2300,2449)n;
update public.profiles set approved_at=now(),invited_by='10000000-0000-4000-9000-000000002201'
where id in (select ('10000000-0000-4000-9000-00000000'||n)::uuid from generate_series(2300,2449)n);
insert into public.app_state(user_id,state,revision)
select ('10000000-0000-4000-9000-00000000'||n)::uuid,
  case when n%3=0 then '{"block":{},"draft":{"sets":{}}}'::jsonb else '{"block":{}}'::jsonb end,1
from generate_series(2300,2449)n;
set local role authenticated;
set local request.jwt.claim.sub='10000000-0000-4000-9000-000000002201';
do $$ declare total integer; opened integer; t timestamptz:=clock_timestamp(); begin
  select count(*),count(*) filter (where workout_open) into total,opened from public.coach_attention();
  assert total=150 and opened=50,'Large roster summary';
  perform set_config('test.roster_ms',(1000*extract(epoch from clock_timestamp()-t))::text,true);
end $$;
reset role;
select current_setting('test.roster_ms') as roster_ms,
       'PASS 150 members, 50 open workouts, own saved count, setup, disabled, removed, non-coach and anonymous' as result;
rollback;
