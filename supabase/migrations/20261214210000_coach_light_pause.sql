-- Take a break (owner decision Dec 14, 2026): coaches can pause a member's program with a "pause" light stretch
-- (no workouts until an end date; the program picks up where it left off). Adds 'pause' to the light kinds a coach
-- plan update may carry. Edits only that list inside the current commit_account_changes, whatever version this
-- database has, so it doesn't overwrite other changes to the function. Grants and ownership are kept.
do $mig$
declare
  fn regprocedure := 'public.commit_account_changes(bigint,jsonb,jsonb,jsonb,boolean)'::regprocedure;
  def text := pg_get_functiondef(fn);
  old text := $q$'{light,kind}' in ('recovery','mobility','bw')$q$;
  new text := $q$'{light,kind}' in ('recovery','mobility','bw','pause')$q$;
begin
  if position(new in def)>0 then return; end if;
  if (length(def)-length(replace(def,old,'')))/length(old)<>1 then raise exception 'expected exactly one light-kind list in commit_account_changes'; end if;
  execute replace(def,old,new);
end
$mig$;
