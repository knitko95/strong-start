-- Profile photos (owner request Dec 9, 2026): everyone can add a small profile photo that shows
-- as their thumbnail in coach messages, and everyone is asked once to add one.
-- photo: a small square JPEG (the app resizes it to 256 x 256) stored as a data URL.
-- photo_asked_at: when this account was shown the "Add a profile photo" pop-up (answered either way).
alter table public.profiles add column photo text,add column photo_asked_at timestamptz;
alter table public.profiles add constraint profiles_photo_format
  check (photo is null or (photo like 'data:image/jpeg;base64,%' and length(photo)<=120000));

-- People change only their own row (existing "profiles: update own" policy); these two columns join name/email/last_seen.
grant update(photo,photo_asked_at) on public.profiles to authenticated;

-- Photos for the people the caller may see: themselves, members they coach (existing coach rule),
-- and their own coach or a coach on their coaching team. Anyone else is left out silently.
create or replace function public.profile_photos(p_ids uuid[])
returns table(id uuid,photo text)
language sql stable security definer set search_path='' as $$
  select p.id,p.photo from public.profiles p
  where auth.uid() is not null and p.id=any(p_ids[1:200]) and p.photo is not null
    and (p.id=auth.uid() or private.coach_member_allowed(p.id,true) or private.coach_pair_allowed(auth.uid(),p.id))
$$;
revoke all on function public.profile_photos(uuid[]) from public,anon;
grant execute on function public.profile_photos(uuid[]) to authenticated;
