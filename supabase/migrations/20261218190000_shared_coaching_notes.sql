-- Shared coaching notes (owner decisions Dec 18 2026): notes a member and their coach both see and can edit,
-- separate from messages. Pinned notes stay on top. Each note records who wrote it and who changed it last.
create table if not exists private.shared_notes (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  body text not null default '' check (char_length(body) <= 5000),
  pinned boolean not null default false,
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_by uuid not null references public.profiles(id) on delete cascade,
  updated_at timestamptz not null default now()
);
create index if not exists shared_notes_member_idx on private.shared_notes(member_id, updated_at desc);
alter table private.shared_notes enable row level security;
revoke all on private.shared_notes from anon, authenticated;

-- Who may use a member's shared notes: the member while they have a coach, or a coach allowed to coach them.
create or replace function private.shared_notes_allowed(p_member uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and public.is_approved() and (
    (p_member = auth.uid() and exists(select 1 from public.profiles m where m.id = p_member
       and m.invited_by is not null and m.coach_removed_at is null))
    or private.coach_member_allowed(p_member));
$$;

create or replace function public.shared_notes(p_action text, p_member uuid default null, p_body jsonb default '{}'::jsonb)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := auth.uid(); mid uuid := coalesce(p_member, auth.uid()); r record; t text; b text;
begin
  if not private.shared_notes_allowed(mid) then
    raise exception 'Coaching notes need an active coach' using errcode = '42501';
  end if;
  if p_action = 'list' then
    return coalesce((select jsonb_agg(jsonb_build_object('id',n.id,'title',n.title,'body',n.body,'pinned',n.pinned,
        'created_by',n.created_by,'created_at',n.created_at,'updated_by',n.updated_by,'updated_at',n.updated_at,
        'by_name',(select p.name from public.profiles p where p.id=n.created_by),
        'edited_name',(select p.name from public.profiles p where p.id=n.updated_by))
        order by n.pinned desc, n.updated_at desc)
      from (select * from private.shared_notes where member_id = mid order by pinned desc, updated_at desc limit 200) n), '[]'::jsonb);
  end if;
  t := btrim(coalesce(p_body->>'title','')); b := coalesce(p_body->>'body','');
  if p_action in ('add','edit') then
    if char_length(t) not between 1 and 120 or char_length(b) > 5000
       or (p_body ? 'pinned' and jsonb_typeof(p_body->'pinned') <> 'boolean') then
      raise exception 'Invalid note' using errcode = '22023';
    end if;
  end if;
  if p_action = 'add' then
    if (select count(*) from private.shared_notes where member_id = mid) >= 200 then
      raise exception 'Too many notes' using errcode = '22023';
    end if;
    insert into private.shared_notes(member_id,title,body,pinned,created_by,updated_by)
      values (mid, t, b, coalesce((p_body->>'pinned')::boolean,false), uid, uid) returning id into r;
    return jsonb_build_object('ok',true,'id',r.id);
  elsif p_action = 'edit' then
    update private.shared_notes set title = t, body = b, pinned = coalesce((p_body->>'pinned')::boolean, pinned),
      updated_by = uid, updated_at = now()
      where id = (p_body->>'id')::uuid and member_id = mid;
    return jsonb_build_object('ok', found);
  elsif p_action = 'pin' then
    if jsonb_typeof(p_body->'pinned') <> 'boolean' then raise exception 'Invalid note' using errcode = '22023'; end if;
    update private.shared_notes set pinned = (p_body->>'pinned')::boolean
      where id = (p_body->>'id')::uuid and member_id = mid;
    return jsonb_build_object('ok', found);
  elsif p_action = 'delete' then
    delete from private.shared_notes where id = (p_body->>'id')::uuid and member_id = mid;
    return jsonb_build_object('ok', found);
  end if;
  raise exception 'Unknown action' using errcode = '22023';
end $$;

revoke all on function public.shared_notes(text, uuid, jsonb), private.shared_notes_allowed(uuid) from public, anon;
grant execute on function public.shared_notes(text, uuid, jsonb) to authenticated;
