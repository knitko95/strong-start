-- Clients use authenticated RPCs for roles and deletions. Keep profile reads
-- and column-specific self edits. No app table supports anonymous access.
revoke all privileges on table public.app_state, public.workout_logs,
  public.plan_updates, public.coaches, public.profiles from anon;
revoke all privileges on table public.coaches from authenticated;
revoke delete, truncate, references, trigger on public.profiles from authenticated;

-- Cover the referencing side for staff and member changes and account deletion.
create index if not exists coach_member_notes_coach_id_idx on private.coach_member_notes (coach_id);
create index if not exists coach_thread_hidden_member_id_idx on private.coach_thread_hidden (member_id);
create index if not exists coaching_audit_actor_id_idx on private.coaching_audit (actor_id);
create index if not exists coaching_audit_target_id_idx on private.coaching_audit (target_id);
