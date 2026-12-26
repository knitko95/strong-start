-- Coach codes and coaching requests (owner decisions Dec 17, 2026).
-- Each coach can claim one personal code (letters and numbers, 4-20, unique ignoring case).
-- Anyone signed in can look a code up by name; a request carries the person's setup answers
-- so the coach can review them before accepting. Accepting approves the account (beta access)
-- and makes the coach the person's primary coach, the same as redeeming an invite.
-- Invites also record how the person should start (detailed, quick, own plan, or coach sets it up).

create table private.coach_codes (
  user_id uuid primary key references public.coaches(user_id) on delete cascade,
  code text not null check (code ~ '^[A-Za-z0-9]{4,20}$'),
  updated_at timestamptz not null default now()
);
create unique index coach_codes_code_ci on private.coach_codes (lower(code));
alter table private.coach_codes enable row level security;
revoke all on private.coach_codes from public, anon, authenticated;

create table public.coach_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  coach_id uuid not null references auth.users(id) on delete cascade,
  name text check (name is null or char_length(name) <= 80),
  answers jsonb not null default '{}'::jsonb check (pg_column_size(answers) <= 20000),
  status text not null default 'pending' check (status in ('pending','accepted','declined','cancelled')),
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create unique index coach_requests_one_pending on public.coach_requests (user_id) where status = 'pending';
create index coach_requests_coach_idx on public.coach_requests (coach_id, status);
alter table public.coach_requests enable row level security;
revoke all on public.coach_requests from public, anon, authenticated;
grant select on public.coach_requests to authenticated;
create policy "coach_requests: own or to me" on public.coach_requests for select to authenticated
  using (user_id = (select auth.uid()) or coach_id = (select auth.uid()));

alter table public.invites add column if not exists start_mode text
  check (start_mode is null or start_mode in ('detail','quick','own','coach'));

create function private.active_coach(p_coach uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from private.coaching_staff s join public.profiles p on p.id = s.user_id
    where s.user_id = p_coach and p.disabled_at is null)
$$;
revoke all on function private.active_coach(uuid) from public, anon, authenticated;

-- The signed-in coach's code, or null.
create function public.my_coach_code() returns text
language sql stable security definer set search_path = '' as $$
  select code from private.coach_codes where user_id = (select auth.uid())
$$;

-- Claim or change a code. Returns {ok, code} or {ok:false, reason, suggestions}.
create function public.set_coach_code(p_code text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := (select auth.uid()); c text := trim(coalesce(p_code,'')); s text[] := '{}'; n int := 1; cand text;
begin
  if not (select public.is_coach()) then raise exception 'Only coaches have a coach code' using errcode = '42501'; end if;
  if c !~ '^[A-Za-z0-9]{4,20}$' then return jsonb_build_object('ok', false, 'reason', 'invalid'); end if;
  if exists(select 1 from private.coach_codes where lower(code) = lower(c) and user_id <> uid) then
    while array_length(s,1) is distinct from 3 and n < 60 loop
      cand := left(c, 20 - length(n::text)) || n;
      if not exists(select 1 from private.coach_codes where lower(code) = lower(cand)) then s := s || cand; end if;
      n := n + 1;
    end loop;
    return jsonb_build_object('ok', false, 'reason', 'taken', 'suggestions', to_jsonb(s));
  end if;
  insert into private.coach_codes(user_id, code) values (uid, c)
    on conflict (user_id) do update set code = excluded.code, updated_at = now();
  return jsonb_build_object('ok', true, 'code', c);
end $$;

-- Look up a code: the coach's display name and id, only for an active coach.
create function public.find_coach(p_code text) returns table(coach_id uuid, name text)
language sql stable security definer set search_path = '' as $$
  select c.user_id, coalesce(nullif(trim(p.name),''), 'Your coach')
  from private.coach_codes c join public.profiles p on p.id = c.user_id
  where lower(c.code) = lower(trim(coalesce(p_code,''))) and private.active_coach(c.user_id)
    and c.user_id <> (select auth.uid())
$$;

-- Send (or replace) a request to the coach with this code.
create function public.request_coach(p_code text, p_answers jsonb default '{}'::jsonb, p_name text default null) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := (select auth.uid()); coach uuid; prof public.profiles;
begin
  if uid is null then return 'invalid'; end if;
  if public.is_staff(uid) then return 'staff'; end if;
  select c.user_id into coach from private.coach_codes c
    where lower(c.code) = lower(trim(coalesce(p_code,''))) and private.active_coach(c.user_id);
  if coach is null then return 'invalid'; end if;
  if coach = uid then return 'self'; end if;
  select * into prof from public.profiles where id = uid;
  if found and prof.approved_at is not null and prof.invited_by = coach and prof.coach_removed_at is null then return 'already'; end if;
  update public.coach_requests set status = 'cancelled', decided_at = now() where user_id = uid and status = 'pending';
  insert into public.coach_requests(user_id, coach_id, name, answers)
    values (uid, coach, nullif(left(trim(coalesce(p_name,'')),80),''), coalesce(p_answers,'{}'::jsonb));
  return 'ok';
end $$;

create function public.cancel_coach_request() returns void
language sql volatile security definer set search_path = '' as $$
  update public.coach_requests set status = 'cancelled', decided_at = now()
  where user_id = (select auth.uid()) and status = 'pending'
$$;

-- The coach accepts or declines. Accepting approves the account and assigns this coach.
create function public.decide_coach_request(p_id uuid, p_accept boolean) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := (select auth.uid()); r public.coach_requests;
begin
  select * into r from public.coach_requests where id = p_id for update;
  if not found or r.coach_id <> uid or not private.active_coach(uid) then raise exception 'Not your request' using errcode = '42501'; end if;
  if r.status <> 'pending' then return r.status; end if;
  if not p_accept then
    update public.coach_requests set status = 'declined', decided_at = now() where id = r.id;
    return 'declined';
  end if;
  if public.is_staff(r.user_id) then raise exception 'Staff accounts cannot be coached' using errcode = '42501'; end if;
  insert into public.profiles(id, email) select r.user_id, u.email from auth.users u where u.id = r.user_id on conflict (id) do nothing;
  update public.profiles set approved_at = coalesce(approved_at, now()), invited_by = uid, coach_removed_at = null,
    name = coalesce(name, r.name) where id = r.user_id;
  update public.coach_requests set status = 'accepted', decided_at = now() where id = r.id;
  return 'accepted';
end $$;

-- Invites carry how the person should start.
create function public.create_invite(p_name text, p_mode text) returns table(id uuid, code text, expires_at timestamptz)
language plpgsql volatile security definer set search_path = '' as $$
declare r record;
begin
  if p_mode is not null and p_mode not in ('detail','quick','own','coach') then raise exception 'Unknown start' using errcode = '22023'; end if;
  select * into r from public.create_invite(p_name);
  update public.invites set start_mode = p_mode where invites.id = r.id;
  return query select r.id, r.code, r.expires_at;
end $$;

-- The signed-in member's invite: coach name and how they should start.
create function public.my_invite() returns table(coach_name text, start_mode text)
language sql stable security definer set search_path = '' as $$
  select coalesce(nullif(trim(p.name),''),'Your coach'), i.start_mode
  from public.invites i join public.profiles p on p.id = i.created_by
  where i.used_by = (select auth.uid()) order by i.used_at desc limit 1
$$;

revoke execute on function public.my_coach_code(), public.set_coach_code(text), public.find_coach(text),
  public.request_coach(text,jsonb,text), public.cancel_coach_request(), public.decide_coach_request(uuid,boolean),
  public.create_invite(text,text), public.my_invite() from public, anon;
grant execute on function public.my_coach_code(), public.set_coach_code(text), public.find_coach(text),
  public.request_coach(text,jsonb,text), public.cancel_coach_request(), public.decide_coach_request(uuid,boolean),
  public.create_invite(text,text), public.my_invite() to authenticated;
