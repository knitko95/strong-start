-- Development only. Check effective privileges, including inherited and column grants.
begin;
do $$
declare
  t record;
begin
  for t in select oid,relname,relrowsecurity from pg_class
    where relnamespace='public'::regnamespace and relkind in ('r','p')
  loop
    assert t.relrowsecurity, 'Missing RLS on ' || t.relname;
    assert not has_table_privilege('anon',t.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
      and not has_any_column_privilege('anon',t.oid,'SELECT,INSERT,UPDATE,REFERENCES'), 'Anonymous grant on ' || t.relname;
    assert not has_table_privilege('authenticated',t.oid,'TRUNCATE,REFERENCES,TRIGGER,DELETE'),
      'Unexpected client maintenance privilege on ' || t.relname;
  end loop;
  assert not has_any_column_privilege('authenticated','public.coaches','SELECT,INSERT,UPDATE,REFERENCES');
  assert not has_any_column_privilege('authenticated','public.app_owners','SELECT,INSERT,UPDATE,REFERENCES');
  assert has_table_privilege('authenticated','public.profiles','SELECT');
  assert has_column_privilege('authenticated','public.profiles','photo','UPDATE');
  assert not has_column_privilege('authenticated','public.profiles','approved_at','UPDATE');
  assert not has_column_privilege('authenticated','public.profiles','disabled_at','UPDATE');
  assert not exists (select from pg_proc where pronamespace='public'::regnamespace
    and (has_function_privilege('anon',oid,'EXECUTE')
      or (prosecdef and has_function_privilege('authenticated',oid,'EXECUTE')
        and not coalesce(proconfig @> array['search_path=""'],false))));
end $$;
select 'PASS anonymous access, role tables, profile columns and privileged function settings' as result;
rollback;
