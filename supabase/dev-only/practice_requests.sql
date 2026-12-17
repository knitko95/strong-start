-- TEST DATABASE ONLY (strong-start-dev). Never apply to production; this folder is not a migration.
-- Owner request Dec 17 2026: the practice page (no sign-in) can send a coaching request to a coach code,
-- and the coach sees it on People in the test app as a Practice request. No account is created or approved.
create table if not exists private.practice_requests (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null references public.coaches(user_id) on delete cascade,
  name text check (name is null or char_length(name) <= 80),
  answers jsonb not null default '{}'::jsonb check (pg_column_size(answers) <= 20000),
  created_at timestamptz not null default now()
);
alter table private.practice_requests enable row level security;
revoke all on private.practice_requests from anon, authenticated;

create or replace function public.practice_find_coach(p_code text)
returns text language sql stable security definer set search_path = '' as $$
  select coalesce(nullif(trim(p.name),''),'Your coach') from private.coach_codes c
  join public.coaches k on k.user_id = c.user_id
  left join public.profiles p on p.id = c.user_id
  where lower(c.code) = lower(trim(p_code)) limit 1;
$$;

create or replace function public.practice_request(p_code text, p_name text, p_answers jsonb)
returns text language plpgsql volatile security definer set search_path = '' as $$
declare v_coach uuid;
begin
  if p_code is null or p_code !~ '^[A-Za-z0-9]{4,20}$' then return 'invalid'; end if;
  select c.user_id into v_coach from private.coach_codes c join public.coaches k on k.user_id = c.user_id
    where lower(c.code) = lower(p_code) limit 1;
  if v_coach is null then return 'invalid'; end if;
  if pg_column_size(coalesce(p_answers,'{}'::jsonb)) > 20000 or jsonb_typeof(coalesce(p_answers,'{}'::jsonb)) <> 'object' then return 'invalid'; end if;
  insert into private.practice_requests(coach_id, name, answers)
    values (v_coach, left(nullif(trim(p_name),''),80), coalesce(p_answers,'{}'::jsonb));
  delete from private.practice_requests where coach_id = v_coach and id not in
    (select id from private.practice_requests where coach_id = v_coach order by created_at desc limit 20);
  return 'ok';
end $$;

create or replace function public.my_practice_requests()
returns table(id uuid, name text, answers jsonb, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select r.id, r.name, r.answers, r.created_at from private.practice_requests r
  where r.coach_id = auth.uid() order by r.created_at desc limit 20;
$$;

create or replace function public.clear_practice_request(p_id uuid)
returns void language sql volatile security definer set search_path = '' as $$
  delete from private.practice_requests where id = p_id and coach_id = auth.uid();
$$;

revoke all on function public.practice_find_coach(text), public.practice_request(text,text,jsonb),
  public.my_practice_requests(), public.clear_practice_request(uuid) from public;
grant execute on function public.practice_find_coach(text), public.practice_request(text,text,jsonb) to anon, authenticated;
grant execute on function public.my_practice_requests(), public.clear_practice_request(uuid) to authenticated;
revoke execute on function public.my_practice_requests(), public.clear_practice_request(uuid) from anon;
