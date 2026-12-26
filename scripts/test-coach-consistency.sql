-- Development only. All identities, assignments, messages and updates roll back.
begin;
insert into auth.users(id,email,email_confirmed_at)
select ('10000000-0000-4000-9000-00000000'||n)::uuid,'phase2-'||n||'@example.invalid',now()
from generate_series(2201,2203)n;
insert into auth.identities(provider_id,user_id,identity_data,provider)
select id::text,id,jsonb_build_object('sub',id::text,'email',email),'google' from auth.users
where id='10000000-0000-4000-9000-000000002201';
update public.profiles set approved_at=now()
where id between '10000000-0000-4000-9000-000000002201' and '10000000-0000-4000-9000-000000002203';
insert into private.coaching_organizations(id,name) values('10000000-0000-4000-9000-000000002200','Phase 2 test');
insert into public.coaches(user_id) values('10000000-0000-4000-9000-000000002201');
insert into private.coaching_staff(user_id,organization_id,role,is_admin)
values('10000000-0000-4000-9000-000000002201','10000000-0000-4000-9000-000000002200','coach',false);
update public.profiles set invited_by='10000000-0000-4000-9000-000000002201'
where id='10000000-0000-4000-9000-000000002202';
insert into public.app_state(user_id,state,revision) values('10000000-0000-4000-9000-000000002202',
  '{"block":{"plan":{"p":"bench"}},"settings":{"mins":45},"draft":{"sets":{}},"adj":{"p":{"sets":3}},
    "moves":{"push":{"step":6,"hits":2,"ready":6,"reps":12},"pull":{"step":2,"hits":2,"ready":2},"chin":{"step":1,"hits":1}}}',7);

set local role authenticated;
set local request.jwt.claim.sub='10000000-0000-4000-9000-000000002201';
do $$
declare
  m uuid:='10000000-0000-4000-9000-000000002202'; a uuid:='10000000-0000-4000-9000-000000002210';
  b uuid:=gen_random_uuid(); answer jsonb; longnote text:=repeat('x',19996)||'tail';
  rename jsonb:='{"t":"ssplan","v":2,"note":"Test change","names":{"fullA":"Friday"}}';
  timing jsonb:='{"t":"ssplan","v":2,"note":"","sched":{"mins":75}}';
begin
  begin perform public.queue_coach_plan('10000000-0000-4000-9000-000000002203',rename,a,7);
    raise exception 'Wrong member accepted';exception when insufficient_privilege then null; end;
  begin perform public.coach_private('notes','10000000-0000-4000-9000-000000002203','{}');
    raise exception 'Wrong member note';exception when insufficient_privilege then null; end;

  answer:=public.coach_private('notes',m,jsonb_build_object('notes',longnote,'expected_notes',''));
  assert answer->>'ok'='true','Initial note';
  perform public.coach_private('seen',m,'{"seen":{},"activity":{"items":["Synthetic activity"]}}');
  perform public.coach_private('seen',m,'{"seen":{"rev":"7"}}');
  answer:=public.coach_private('get',m);
  assert answer->>'notes'=longnote and answer#>>'{activity,items,0}'='Synthetic activity','Activity lost or truncated manual text';
  answer:=public.coach_private('notes',m,'{"notes":"stale","expected_notes":""}');
  assert answer->>'conflict'='true' and answer->>'notes'=longnote,'Missing note collision';
  begin perform public.coach_private('notes',m,'{"notes":"legacy summary"}');
    raise exception 'Old automatic note overwritten';exception when invalid_parameter_value then null;end;
  begin perform public.coach_private('notes',m,jsonb_build_object('expected_notes',longnote,'notes',longnote||'!'));
    raise exception 'Over-limit save accepted';exception when invalid_parameter_value then null;end;
  perform public.coach_private('checkin',m,'{"expected_marks":{},"checkin":{"marks":{"wk":{"s":"saved","note":"Keep"}}}}');
  answer:=public.coach_private('checkin',m,'{"expected_marks":{},"checkin":{"marks":{}}}');
  assert answer->>'conflict'='true','Stale check-in overwrite';
  answer:=public.coach_private('get',m);
  assert answer#>>'{checkin,marks,wk,note}'='Keep' and answer->>'notes'=longnote,'Saved mark lost';

  assert public.queue_coach_plan(m,rename,a,6)#>>'{conflict,0}'='revision','Stale revision';
  assert public.queue_coach_plan(m,rename,a,7)->>'pending'='1','First edit';
  assert public.queue_coach_plan(m,rename,a,7)->>'pending'='1','Retry queued twice';
  begin perform public.queue_coach_plan(m,timing,a,7);
    raise exception 'Changed payload under same request'; exception when invalid_parameter_value then null;end;
  assert public.queue_coach_plan(m,timing,b,7)->>'pending'='2','Second edit';
  assert public.queue_coach_plan(m,'{"t":"ssplan","v":2,"note":"","sched":{"mins":30}}',gen_random_uuid(),7)#>>'{conflict,0}'='sched.mins','Missing collision';
  begin insert into public.plan_updates(user_id,"update") values(m,'{"plan":{},"names":{}}');
    raise exception 'Legacy full write hid a pending edit';exception when serialization_failure then null;end;
  begin insert into public.plan_updates(user_id,"update") values(m,timing);
    raise exception 'Unvalidated patch';exception when insufficient_privilege then null;end;
  assert public.queue_coach_plan(m,'{"t":"ssplan","v":2,"note":"","moves":{"push":{"step":6,"auto":true,"grad":6,"reps":12,"ready":null}}}',gen_random_uuid(),7)->>'pending'='3','Graduation';
  assert public.queue_coach_plan(m,'{"t":"ssplan","v":2,"note":"","moves":{"pull":{"auto":false}},"sched":{"dayTypes":["push","pull","legs"],"split":"custom"}}',gen_random_uuid(),7)->>'pending'='4','Independent move';
  assert (select count(*) from public.coach_messages where sender_id=auth.uid())=1,'Duplicate plan message';
end $$;
set local request.jwt.claim.sub='10000000-0000-4000-9000-000000002202';
do $$
declare s jsonb; r jsonb;
begin
  select state into s from public.app_state where user_id=auth.uid();
  r:=public.commit_account_changes(7,s,'[]','[]',true);
  assert r->>'applied'='0' and r#>>'{state,settings,mins}'='45','Pending plan changed draft';
  r:=public.commit_account_changes(7,s-'draft','[]','[]',false);
  assert r->>'applied'='0' and r->>'revision'='8','Draft completion';
  r:=public.commit_account_changes(8,r->'state','[]','[]',true);
  s:=r->'state';
  assert r->>'applied'='4' and s#>>'{settings,mins}'='75' and s#>>'{names,fullA}'='Friday','Queued edits lost';
  assert s#>>'{coach,note}'='Test change' and s#>>'{adj,p,sets}'='3' and s#>>'{block,plan,p}'='bench','Unrelated fields lost';
  assert s#>>'{settings,dayTypes,1}'='pull' and s#>>'{moves,push,grad}'='6' and s#>>'{moves,push,hits}'='0'
    and not ((s#>'{moves,push}')?'ready'),'Graduation not applied';
  assert s#>>'{moves,pull,auto}'='false' and s#>>'{moves,pull,hits}'='2' and s#>>'{moves,pull,ready}'='2'
    and s#>>'{moves,chin,hits}'='1','Unrelated streak changed';
  r:=public.commit_account_changes(9,s,'[]','[]',true);
  assert r->>'applied'='0' and r->'state'=s,'Repeat applied twice';
  begin perform public.queue_coach_plan(auth.uid(),'{}',gen_random_uuid(),9);
    raise exception 'Self coaching';exception when insufficient_privilege then null;end;
end $$;
set local request.jwt.claim.sub='10000000-0000-4000-9000-000000002201';
do $$
declare m uuid:='10000000-0000-4000-9000-000000002202'; r jsonb;
begin
  r:=public.queue_coach_plan(m,'{"t":"ssplan","v":2,"note":"Test change","names":{"fullA":"Friday"}}',
    '10000000-0000-4000-9000-000000002210',7);
  assert r->>'applied'='true' and r->>'pending'='0','Retry after delivery';
  assert public.queue_coach_plan(m,'{"t":"ssplan","v":2,"note":"","moves":{"push":{"step":5,"grad":null,"auto":false,"ready":null,"reps":2}}}',gen_random_uuid(),9)->>'pending'='1','Reverse step';
end $$;
set local request.jwt.claim.sub='10000000-0000-4000-9000-000000002202';
do $$
declare s jsonb;
begin
  select state into s from public.app_state where user_id=auth.uid();
  s:=public.commit_account_changes(9,s,'[]','[]',true)#>'{state,moves,push}';
  assert not (s?'grad') and s->>'step'='5' and s->>'rs'='5' and s->>'reps'='2','Reverse step failed';
end $$;
set local role anon;
do $$ begin
  assert not has_function_privilege(current_user,'public.queue_coach_plan(uuid,jsonb,uuid,bigint)','execute'),'Anonymous plan RPC';
  assert not has_function_privilege(current_user,'public.coach_private(text,uuid,jsonb)','execute'),'Anonymous note access';
end $$;
reset role;
select 'PASS manual notes, stale tabs, coach permissions, pending changes, retries, overlap, draft deferral, graduation and reversal' as result;
rollback;
