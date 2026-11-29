-- Read-only metadata checks after migrations 001 through 007 on dedicated staging.
select 'RLS enabled on all ten application tables' as check_name,
  (select count(*) = 10 and bool_and(c.relrowsecurity)
   from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relname = any(array['profiles','mentor_profiles','student_profiles',
     'categories','connections','messages','availability_slots','sessions','feedback','reports'])) as passed
union all select 'mentor form columns granted',
  has_column_privilege('authenticated','public.mentor_profiles','custom_category','UPDATE')
  and has_column_privilege('authenticated','public.mentor_profiles','linkedin_url','UPDATE')
  and has_column_privilege('authenticated','public.student_profiles','custom_field','UPDATE')
union all select 'approval and account-role fields remain protected',
  not has_column_privilege('authenticated','public.mentor_profiles','approval_status','UPDATE')
  and not has_column_privilege('authenticated','public.profiles','role','UPDATE')
  and not has_column_privilege('authenticated','public.profiles','is_active','UPDATE')
union all select 'one active session per slot index',
  exists(select 1 from pg_indexes where schemaname='public' and indexname='sessions_one_active_per_slot'
    and indexdef ilike '%unique%' and indexdef ilike '%pending%' and indexdef ilike '%accepted%')
union all select 'same-mentor slot exclusion',
  exists(select 1 from pg_constraint where conname='slots_no_overlap' and contype='x' and conrelid='public.availability_slots'::regclass)
union all select 'messages published for realtime',
  exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='messages')
union all select 'new profile actions installed',
  to_regprocedure('public.save_mentor_profile(jsonb)') is not null
  and to_regprocedure('public.save_student_profile(jsonb)') is not null
union all select 'anonymous booking permission disabled',
  not has_function_privilege('anon','public.request_session(uuid,text)','EXECUTE')
union all select 'avatar bucket has submitted size limit',
  exists(select 1 from storage.buckets where id='avatars' and file_size_limit=2097152)
union all select 'aggregate rating helper installed',
  to_regprocedure('public.mentor_rating_totals()') is not null
union all select 'anonymous privileged application RPC access disabled',
  not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.prosecdef and has_function_privilege('anon',p.oid,'EXECUTE'))
union all select 'trigger search paths fixed',
  (select count(*)=2 and bool_and(p.proconfig is not null)
   from pg_proc p join pg_namespace n on n.oid=p.pronamespace
   where n.nspname='public' and p.proname in ('touch_updated_at','slot_must_be_future'));