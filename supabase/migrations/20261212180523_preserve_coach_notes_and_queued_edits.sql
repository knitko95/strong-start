-- Activity never shares the coach's manual text budget. Existing notes stay byte-for-byte intact.
alter table private.coach_member_notes add column activity jsonb;
create or replace function public.coach_private(p_action text, p_member uuid, p_body jsonb default '{}'::jsonb)
 returns jsonb language plpgsql security definer set search_path to '' as $function$
declare uid uuid:=auth.uid(); r record;
begin
  -- Only someone allowed to coach this member, and only their own notes.
  if uid is null or not public.is_approved() or not private.coach_member_allowed(p_member) then
    raise exception 'Coach access to this member is required' using errcode='42501';
  end if;
  if p_action='get' then
    select notes,seen,seen_at,checkin,activity into r from private.coach_member_notes where member_id=p_member and coach_id=uid;
    return jsonb_build_object('notes',coalesce(r.notes,''),'seen',r.seen,'seen_at',r.seen_at,'activity',r.activity,'checkin',coalesce(r.checkin,'{}'::jsonb));
  elsif p_action='notes' then
    if jsonb_typeof(p_body->'notes') is distinct from 'string' or length(p_body->>'notes')>20000 then raise exception 'Invalid notes' using errcode='22023'; end if;
    -- Old clients prepended automatic activity on open. Without a baseline those writes are unsafe.
    if jsonb_typeof(p_body->'expected_notes') is distinct from 'string' then
      raise exception 'Refresh before editing these notes' using errcode='22023';
    end if;
    insert into private.coach_member_notes(member_id,coach_id,notes) values(p_member,uid,'')
      on conflict(member_id,coach_id) do nothing;
    update private.coach_member_notes set notes=p_body->>'notes',updated_at=now()
      where member_id=p_member and coach_id=uid and notes in (p_body->>'expected_notes',p_body->>'notes');
    if not found then
      select notes into r from private.coach_member_notes where member_id=p_member and coach_id=uid;
      return jsonb_build_object('ok',false,'conflict',true,'notes',r.notes);
    end if;
    return jsonb_build_object('ok',true);
  elsif p_action='seen' then
    if jsonb_typeof(p_body->'seen') is distinct from 'object' or pg_column_size(p_body->'seen')>200000 then raise exception 'Invalid snapshot' using errcode='22023'; end if;
    if p_body ? 'activity' and (jsonb_typeof(p_body#>'{activity,items}') is distinct from 'array'
        or pg_column_size(p_body->'activity')>100000) then raise exception 'Invalid activity' using errcode='22023'; end if;
    insert into private.coach_member_notes as m(member_id,coach_id,seen,seen_at,activity)
      values(p_member,uid,p_body->'seen',now(),p_body->'activity')
      on conflict(member_id,coach_id) do update set seen=excluded.seen,seen_at=now(),updated_at=now(),
        activity=coalesce(excluded.activity,m.activity);
    return jsonb_build_object('ok',true);
  elsif p_action='checkin' then
    if jsonb_typeof(p_body->'checkin') is distinct from 'object' or pg_column_size(p_body->'checkin')>100000 then raise exception 'Invalid check-in' using errcode='22023'; end if;
    insert into private.coach_member_notes(member_id,coach_id) values(p_member,uid)
      on conflict(member_id,coach_id) do nothing;
    update private.coach_member_notes set checkin=p_body->'checkin',updated_at=now()
      where member_id=p_member and coach_id=uid and
        (not (p_body ? 'expected_marks') or coalesce(checkin->'marks','{}')=p_body->'expected_marks'
          or checkin=p_body->'checkin');
    if not found then return jsonb_build_object('ok',false,'conflict',true); end if;
    return jsonb_build_object('ok',true);
  end if;
  raise exception 'Unknown action' using errcode='22023';
end $function$;
revoke all on function public.coach_private(text,uuid,jsonb) from public,anon;
grant execute on function public.coach_private(text,uuid,jsonb) to authenticated;

-- Only the guarded queue can set request_id. Legacy full plans continue to apply in their original format.
alter table public.plan_updates add column request_id uuid;
create unique index plan_request_per_coach on public.plan_updates(user_id,created_by,request_id)
  where request_id is not null;

-- Serialize old clients with the member sync lock. A full legacy plan cannot cover a pending patch.
create function private.guard_legacy_plan_write() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if new.request_id is null then
    if new.update->>'v'='2' then raise exception 'Use the plan queue' using errcode='42501'; end if;
    if auth.uid() is not null then
      if auth.uid()<>new.created_by or not public.is_approved() or not private.coach_member_allowed(new.user_id) then
        raise exception 'Coach access required' using errcode='42501';
      end if;
      perform 1 from public.profiles where id=new.user_id for update;
      if exists(select from public.plan_updates where user_id=new.user_id and applied_at is null and request_id is not null) then
        raise exception 'Refresh before sending another plan' using errcode='40001';
      end if;
    end if;
  end if;
  return new;
end $$;
revoke all on function private.guard_legacy_plan_write() from public,anon,authenticated;
create trigger guard_legacy_plan_write before insert on public.plan_updates
  for each row execute function private.guard_legacy_plan_write();

-- The private function uses the same member boundary as the plan_updates insert policy.
-- The lock also covers the comparison with the member's revision and pending requests.
create function private.queue_coach_plan(p_member uuid,p_update jsonb,p_request uuid,p_revision bigint)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  uid uuid:=auth.uid(); previous record; cnt int; rev bigint; old jsonb; k text; sub text;
  collisions text[]:='{}'; m jsonb; max_step int;
begin
  if uid is null or not public.is_approved() or not private.coach_member_allowed(p_member) then
    raise exception 'Coach access to this member is required' using errcode='42501';
  end if;
  perform 1 from public.profiles where id=p_member for update;
  if not found or not private.coach_member_allowed(p_member) then
    raise exception 'Coach access to this member is required' using errcode='42501';
  end if;
  select count(*) into cnt from public.plan_updates where user_id=p_member and applied_at is null;
  select "update",applied_at into previous from public.plan_updates
    where user_id=p_member and created_by=uid and request_id=p_request;
  if found then
    if previous.update is distinct from p_update then raise exception 'Request changed' using errcode='22023'; end if;
    return jsonb_build_object('ok',true,'pending',cnt,'applied',previous.applied_at is not null);
  end if;
  select revision into rev from public.app_state where user_id=p_member;
  if rev is null or p_revision is distinct from rev then
    return jsonb_build_object('ok',false,'conflict',array['revision'],'pending',cnt);
  end if;
  if p_request is null or jsonb_typeof(p_update) is distinct from 'object' or pg_column_size(p_update)>250000
    or p_update->>'t' is distinct from 'ssplan' or p_update->'v' is distinct from '2'::jsonb
    or jsonb_typeof(p_update->'note') is distinct from 'string' or length(p_update->>'note')>4000
    or (trim(p_update->>'note')='' and p_update-'t'-'v'-'note'='{}') then
    raise exception 'Invalid plan change' using errcode='22023';
  end if;
  for k in select jsonb_object_keys(p_update) loop
    if k not in ('t','v','note','plan','orig','adj','level','sched','names','order','custom','sugg','focus','cardio','open','light','rest','moves')
      or (k in ('plan','orig','adj','sched','names','order','custom','sugg','cardio','rest','moves') and jsonb_typeof(p_update->k)<>'object')
      or (k='focus' and jsonb_typeof(p_update->k)<>'array')
      or (k='light' and jsonb_typeof(p_update->k) not in ('object','null'))
      or (k='open' and jsonb_typeof(p_update->k)<>'boolean')
      or (k='level' and coalesce(p_update->>k,'') not in ('start','back','regular','up')) then
      raise exception 'Invalid plan field' using errcode='22023';
    end if;
  end loop;
  if exists(select from jsonb_object_keys(p_update->'sched') s
        where s not in ('days','mins','flex','order','split','nDays','dayTypes')) then
    raise exception 'Unknown schedule field' using errcode='22023';
  end if;
  for k,m in select * from jsonb_each(p_update->'moves') loop
    max_step:=case k when 'pull' then 6 when 'chin' then 6 when 'push' then 6
      when 'slsquat' then 6 when 'dip' then 4 when 'legraise' then 3 end;
    if max_step is null or (m - array['step','grad','reps','auto','ready'])<>'{}' or jsonb_typeof(m->'auto') is distinct from 'boolean' or
      (m-'auto'<>'{}' and (
        not (m ?& array['step','reps','grad','ready']) or jsonb_typeof(m->'step')<>'number'
        or (m->>'step') !~ '^[1-6]$' or (m->>'step')::int>max_step
        or jsonb_typeof(m->'reps')<>'number' or (m->>'reps') !~ '^([1-9]|[12][0-9]|30)$'
        or (m->'grad'<>'null' and (m->'grad'<>m->'step' or m->'grad'<>to_jsonb(max_step)))
        or (m->'ready'<>'null' and (m->'ready'<>m->'step' or m->'grad'<>'null'))
      )) then raise exception 'Invalid move change' using errcode='22023'; end if;
  end loop;
  for old in select "update" from public.plan_updates where user_id=p_member and applied_at is null loop
    if old->>'v' is distinct from '2' then
      -- Legacy full plans have no trustworthy changed-field list.
      collisions:=array['plan'];exit;
    end if;
    for k in select jsonb_object_keys(p_update-'v'-'t'-'note') loop
      if not (old ? k) then continue; end if;
      if k in ('moves','sched') then
        for sub in select jsonb_object_keys(p_update->k) loop
          if (old->k) ? sub then collisions:=array_append(collisions,k||'.'||sub); end if;
        end loop;
      else collisions:=array_append(collisions,k);
      end if;
    end loop;
  end loop;
  if cardinality(collisions)>0 then return jsonb_build_object('ok',false,'conflict',collisions,'pending',cnt); end if;
  insert into public.plan_updates(user_id,created_by,"update",request_id) values(p_member,uid,p_update,p_request);
  return jsonb_build_object('ok',true,'pending',cnt+1,'applied',false);
end $$;
revoke all on function private.queue_coach_plan(uuid,jsonb,uuid,bigint) from public,anon;
grant execute on function private.queue_coach_plan(uuid,jsonb,uuid,bigint) to authenticated;

create function public.queue_coach_plan(p_member uuid,p_update jsonb,p_request uuid,p_revision bigint)
returns jsonb language sql security invoker set search_path='' as $$
  select private.queue_coach_plan(p_member,p_update,p_request,p_revision)
$$;
revoke all on function public.queue_coach_plan(uuid,jsonb,uuid,bigint) from public,anon;
grant execute on function public.queue_coach_plan(uuid,jsonb,uuid,bigint) to authenticated;

-- Existing sync transaction, with presence checks for v2 fields and explicit movement transitions.
create or replace function public.commit_account_changes(
  p_revision bigint,p_state jsonb,p_upserts jsonb,p_deletes jsonb,p_apply_coach boolean default false
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
  uid uuid:=auth.uid();current_revision bigint;current_state jsonb;next_state jsonb:=p_state;
  upd record;applied integer:=0;changed boolean;affected integer;log_changes integer:=0;sc jsonb;c jsonb;mk text;patch boolean;move jsonb;
begin
  if uid is null then raise exception 'Sign in to save' using errcode='42501'; end if;
  perform 1 from public.profiles where id=uid for update;
  if not found or not public.is_approved() then raise exception 'Approved account required' using errcode='42501'; end if;
  select revision,state into current_revision,current_state from public.app_state where user_id=uid;
  current_revision:=coalesce(current_revision,0);
  if p_revision is distinct from current_revision then return jsonb_build_object('ok',false); end if;
  if jsonb_typeof(p_state) is distinct from 'object' or jsonb_typeof(p_state->'settings') is distinct from 'object'
    or jsonb_typeof(p_upserts) is distinct from 'array' or jsonb_typeof(p_deletes) is distinct from 'array' then
    raise exception 'Invalid account changes' using errcode='22023';
  end if;
  if jsonb_array_length(p_upserts)>250 or jsonb_array_length(p_deletes)>250 then
    raise exception 'Change batch too large' using errcode='22023';
  end if;
  if exists(select 1 from jsonb_array_elements(p_upserts) l where jsonb_typeof(l)<>'object'
      or coalesce(l->>'id','')='' or length(l->>'id')>200 or coalesce(l->>'date','')='')
    or (select count(*) from jsonb_array_elements(p_upserts))<>(select count(distinct l->>'id') from jsonb_array_elements(p_upserts) l)
    or exists(select 1 from jsonb_array_elements(p_deletes) d where jsonb_typeof(d)<>'string' or length(d#>>'{}') not between 1 and 200)
    or (select count(*) from jsonb_array_elements(p_deletes))<>(select count(distinct d) from jsonb_array_elements(p_deletes) d)
    or exists(select 1 from jsonb_array_elements(p_upserts) l where p_deletes ? (l->>'id')) then
    raise exception 'Invalid workout changes' using errcode='22023';
  end if;
  if exists(select 1 from jsonb_array_elements(p_upserts) l join public.workout_log_deletions d on d.user_id=uid and d.id=l->>'id') then
    raise exception 'Deleted workout IDs cannot be reused' using errcode='22023';
  end if;
  -- Apply and acknowledge inside this same transaction, only after the member's
  -- own pending changes are saved and no active or paused draft exists.
  if p_apply_coach and jsonb_typeof(next_state->'block')='object'
      and coalesce(next_state->'draft','null'::jsonb)='null'::jsonb then
    for upd in select id,update from public.plan_updates
        where user_id=uid and applied_at is null order by id for update loop
      patch:=coalesce(upd.update->>'v'='2',false);
      if not patch and jsonb_typeof(upd.update->'plan') is distinct from 'object' then
        raise exception 'Invalid coach plan update' using errcode='22023';
      end if;
      if jsonb_typeof(upd.update->'plan')='object' then
        next_state := jsonb_set(next_state,'{block,plan}',coalesce(next_state#>'{block,plan}','{}') || (upd.update->'plan'));
      end if;
      if jsonb_typeof(upd.update->'orig')='object' then
        next_state := jsonb_set(next_state,'{block,orig}',upd.update->'orig');
      end if;
      if not patch or upd.update ? 'adj' then
        next_state := jsonb_set(next_state,'{adj}',coalesce(nullif(upd.update->'adj','null'),'{}'));
      end if;
      if not patch or length(trim(upd.update->>'note'))>0 then
        next_state := jsonb_set(next_state,'{coach}',jsonb_build_object('note',coalesce(upd.update->>'note','')));
      end if;
      if upd.update->>'level' in ('start','back','regular','up') then
        next_state := jsonb_set(next_state,'{settings,level}',upd.update->'level');
      end if;
      -- Coach-edited schedule, split and workout length (Nov 19 2026). Each value is checked; bad values are skipped.
      sc := upd.update->'sched';
      if jsonb_typeof(sc)='object' then
        if coalesce(sc->>'split','') ~ '^[a-z0-9]{2,16}$' then
          next_state := jsonb_set(next_state,'{settings,split}',sc->'split');
        end if;
        if jsonb_typeof(sc->'days')='array' and jsonb_array_length(sc->'days') between 2 and 5
            and not exists(select 1 from jsonb_array_elements(sc->'days') d where jsonb_typeof(d)<>'number' or (d#>>'{}') not in ('0','1','2','3','4','5','6'))
            and (select count(distinct d) from jsonb_array_elements(sc->'days') d)=jsonb_array_length(sc->'days') then
          next_state := jsonb_set(next_state,'{settings,days}',sc->'days');
        end if;
        if jsonb_typeof(sc->'flex')='boolean' then
          next_state := jsonb_set(next_state,'{settings,flex}',sc->'flex');
        end if;
        if sc->>'nDays' in ('2','3','4','5') then
          next_state := jsonb_set(next_state,'{settings,nDays}',to_jsonb((sc->>'nDays')::int));
        end if;
        if sc->>'mins' in ('30','45','60','75') then
          next_state := jsonb_set(next_state,'{settings,mins}',to_jsonb((sc->>'mins')::int));
        end if;
        -- Choose each day (Dec 7 2026): one day type per workout, from the app's fixed list.
        if jsonb_typeof(sc->'dayTypes')='array' and jsonb_array_length(sc->'dayTypes') between 2 and 5
            and not exists(select 1 from jsonb_array_elements(sc->'dayTypes') t where jsonb_typeof(t)<>'string'
              or (t#>>'{}') not in ('full','upper','lower','push','pull','legs','glutes','chest','back','arms','abs')) then
          next_state := jsonb_set(next_state,'{settings,dayTypes}',sc->'dayTypes');
        end if;
        if jsonb_typeof(sc->'order')='object' and pg_column_size(sc->'order')<=4000 then
          next_state := jsonb_set(next_state,'{settings,order}',sc->'order');
        end if;
      end if;
      -- Coach-renamed workouts: up to 20 names of 1-40 characters, keyed by workout ID.
      if jsonb_typeof(upd.update->'names')='object'
          and (select count(*) from jsonb_each(upd.update->'names'))<=20
          and not exists(select 1 from jsonb_each(upd.update->'names') e
            where e.key !~ '^[A-Za-z0-9_]{1,20}$' or jsonb_typeof(e.value)<>'string' or char_length(e.value#>>'{}') not between 1 and 40) then
        next_state := jsonb_set(next_state,'{names}',upd.update->'names');
      end if;
      -- Coach-edited workouts (Nov 19 2026): exercise order, the exact moves (removed, added, supersets)
      -- and suggested weights. The app reads these defensively; sizes are capped here.
      if jsonb_typeof(upd.update->'order')='object' and pg_column_size(upd.update->'order')<=8000 then
        next_state := jsonb_set(next_state,'{order}',upd.update->'order');
      end if;
      if jsonb_typeof(upd.update->'custom')='object' and pg_column_size(upd.update->'custom')<=16000 then
        next_state := jsonb_set(next_state,'{custom}',upd.update->'custom');
      end if;
      if jsonb_typeof(upd.update->'sugg')='object' and pg_column_size(upd.update->'sugg')<=8000
          and not exists(select 1 from jsonb_each(upd.update->'sugg') e where jsonb_typeof(e.value)<>'object'
            or case when jsonb_typeof(e.value->'w')='number' then (e.value->>'w')::numeric not between 0 and 2000 else true end) then
        next_state := jsonb_set(next_state,'{sugg}',upd.update->'sugg');
      end if;
      -- Focus areas set by the coach (Nov 20 2026): up to two known areas; the coach's choice wins over the member's.
      if jsonb_typeof(upd.update->'focus')='array' and jsonb_array_length(upd.update->'focus')<=2
          and not exists(select 1 from jsonb_array_elements(upd.update->'focus') f
            where jsonb_typeof(f)<>'string' or (f#>>'{}') not in ('glutes','legs','chest','back','shoulders','arms','core')) then
        next_state := jsonb_set(next_state,'{settings,focus}',upd.update->'focus');
        next_state := jsonb_set(next_state,'{settings,focusBy}',case when jsonb_array_length(upd.update->'focus')>0 then '"coach"'::jsonb else '"me"'::jsonb end);
      end if;
      -- Cardio after lifting set by the coach (Nov 23 2026). Bad values are skipped; jog level and other cardio fields are kept.
      if jsonb_typeof(upd.update->'cardio')='object' then
        c := coalesce(nullif(next_state#>'{settings,cardio}','null'::jsonb),'{"style":"walk","jog":"none","adj":0,"checks":0}'::jsonb);
        if jsonb_typeof(c) is distinct from 'object' then c := '{"style":"walk","jog":"none","adj":0,"checks":0}'::jsonb; end if;
        if upd.update#>>'{cardio,after}' in ('0','10','15','20') and jsonb_typeof(upd.update#>'{cardio,after}')='number' then
          c := c || jsonb_build_object('after',(upd.update#>>'{cardio,after}')::int);
        end if;
        if jsonb_typeof(upd.update#>'{cardio,style}')='string'
            and (upd.update#>>'{cardio,style}') ~ '^(mix|(walk|jog|bike|row|ellip|stairs)(,(walk|jog|bike|row|ellip|stairs)){0,5})$' then
          c := c || jsonb_build_object('style',upd.update#>>'{cardio,style}');
        end if;
        if c is distinct from coalesce(next_state#>'{settings,cardio}','null'::jsonb) then
          next_state := jsonb_set(next_state,'{settings,cardio}',c);
          next_state := jsonb_set(next_state,'{settings,cardioBy}','"coach"'::jsonb);
        end if;
      end if;
      -- Body-weight moves set by the coach (Dec 4 2026): {key:{step,auto}} for moves the member already has.
      -- Only known keys with a whole step from 1 to 8 and a true/false auto are applied; workouts on target restart at 0.
      if jsonb_typeof(upd.update->'moves')='object' and jsonb_typeof(next_state->'moves')='object' then
        for mk in select key from jsonb_object_keys(upd.update->'moves') key loop
          -- A v2 auto-only change preserves the current step, readiness and streak.
          -- An explicit step or graduation change starts that target with a fresh streak.
          if patch then
            if jsonb_typeof(next_state->'moves'->mk) is distinct from 'object' then continue; end if;
            move:=upd.update->'moves'->mk;
            if move ? 'step' then
              next_state:=jsonb_set(next_state,array['moves',mk],
                ((next_state->'moves'->mk) - array['grad','ready','prev','easyRun'])
                || jsonb_strip_nulls(move - array['v','hits','rs'])
                || jsonb_build_object('rs',move->'step','v',3,'hits',0,'easyRun',0));
            else
              next_state:=jsonb_set(next_state,array['moves',mk,'auto'],move->'auto');
            end if;
          elsif mk in ('pull','chin','push','dip','legraise','slsquat')
              and jsonb_typeof(next_state->'moves'->mk)='object'
              and jsonb_typeof(upd.update->'moves'->mk->'step')='number'
              and (upd.update->'moves'->mk->>'step') ~ '^[1-8]$'
              and jsonb_typeof(upd.update->'moves'->mk->'auto')='boolean' then
            next_state := jsonb_set(next_state, array['moves',mk],
              ((next_state->'moves'->mk) - 'prev') || jsonb_build_object('step',(upd.update->'moves'->mk->>'step')::int,'auto',(upd.update->'moves'->mk->'auto'),'hits',0));
          end if;
        end loop;
      end if;
      -- Plan editing switch set by the coach (Nov 24 2026): true lets the member use Edit plan; false locks it again.
      if jsonb_typeof(upd.update->'open')='boolean' then
        next_state := case when (upd.update->>'open')::boolean
          then jsonb_set(next_state,'{settings,planOpen}','true'::jsonb)
          else next_state #- '{settings,planOpen}' end;
      end if;
      -- Light stretch set by the coach (Dec 7 2026): recovery, mobility or body-weight workouts until an end date; null ends it.
      -- Kept apart from the program; the member's app moves the program on by the whole weeks it lasted when it ends.
      if upd.update ? 'light' then
        begin
          if jsonb_typeof(upd.update->'light')='null' then
            next_state := next_state - 'light';
          elsif jsonb_typeof(upd.update->'light')='object'
              and upd.update#>>'{light,kind}' in ('recovery','mobility','bw')
              and coalesce(upd.update#>>'{light,start}','') ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
              and coalesce(upd.update#>>'{light,end}','') ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
              and (upd.update#>>'{light,end}')::date between (upd.update#>>'{light,start}')::date - 1 and (upd.update#>>'{light,start}')::date + 62
              and (jsonb_typeof(upd.update#>'{light,why}') is distinct from 'string'
                or upd.update#>>'{light,why}' in ('sick','surgery','sore','travel','busy')) then
            next_state := jsonb_set(next_state,'{light}',jsonb_build_object('kind',upd.update#>>'{light,kind}',
              'start',upd.update#>>'{light,start}','end',upd.update#>>'{light,end}',
              'why',case when jsonb_typeof(upd.update#>'{light,why}')='string' then upd.update#>'{light,why}' else 'null'::jsonb end,'by','coach'));
            next_state := next_state - 'lightBack';
          end if;
        exception when others then null; -- an impossible date is skipped, not fatal
        end;
      end if;
      -- Rest-day suggestions set by the coach (Dec 7 2026): a kind and the weekdays (0 = Sunday) it is offered.
      if jsonb_typeof(upd.update->'rest')='object'
          and upd.update#>>'{rest,kind}' in ('none','mobility','recovery','bw','mix')
          and jsonb_typeof(upd.update#>'{rest,days}')='array' and jsonb_array_length(upd.update#>'{rest,days}')<=7
          and not exists(select 1 from jsonb_array_elements(upd.update#>'{rest,days}') d
            where jsonb_typeof(d)<>'number' or (d#>>'{}') !~ '^[0-6]$') then
        next_state := jsonb_set(next_state,'{settings,rest}',jsonb_build_object('kind',upd.update#>>'{rest,kind}','days',upd.update#>'{rest,days}','by','coach'));
      end if;
      update public.plan_updates set applied_at=now() where id=upd.id and user_id=uid;
      applied := applied+1;
    end loop;
  end if;

  insert into public.workout_log_deletions(user_id,id)
    select uid,value from jsonb_array_elements_text(p_deletes) on conflict do nothing;
  get diagnostics affected=row_count;log_changes:=log_changes+affected;
  delete from public.workout_logs where user_id=uid and id in (select value from jsonb_array_elements_text(p_deletes));
  get diagnostics affected=row_count;log_changes:=log_changes+affected;
  insert into public.workout_logs(user_id,id,date,data)
    select uid,l->>'id',(l->>'date')::timestamptz,l from jsonb_array_elements(p_upserts) l
    on conflict(user_id,id) do update set date=excluded.date,data=excluded.data
      where workout_logs.data is distinct from excluded.data or workout_logs.date is distinct from excluded.date;
  get diagnostics affected=row_count;log_changes:=log_changes+affected;
  changed:=next_state is distinct from current_state or log_changes>0 or applied>0;
  if changed then
    insert into public.app_state(user_id,state,updated_at,saved_at,revision)
      values(uid,next_state,coalesce((next_state->>'updatedAt')::bigint,0),now(),current_revision+1)
      on conflict(user_id) do update set state=excluded.state,updated_at=excluded.updated_at,saved_at=excluded.saved_at,revision=excluded.revision;
    update public.profiles set name=nullif(next_state#>>'{settings,name}','') where id=uid
      and name is distinct from nullif(next_state#>>'{settings,name}','');
    current_revision:=current_revision+1;
  end if;
  return jsonb_build_object('ok',true,'revision',current_revision::text,'state',next_state,'applied',applied);
end $$;
revoke all on function public.commit_account_changes(bigint,jsonb,jsonb,jsonb,boolean) from public,anon;
grant execute on function public.commit_account_changes(bigint,jsonb,jsonb,jsonb,boolean) to authenticated;
