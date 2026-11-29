-- Run after 006_fix_column_permissions.sql and the actual 004 sessions migration.
-- Keep older migrations intact on existing databases.
begin;

-- Live inspection found table-wide UPDATE grants, including mentor approval.
-- Remove broad and sensitive-column grants; retain only form-editable fields.
-- Administrative SECURITY DEFINER RPCs continue to run as their owner.
revoke update on public.mentor_profiles, public.student_profiles from public, anon, authenticated;
revoke update (id, approval_status, reviewed_by, reviewed_at, created_at, updated_at)
  on public.mentor_profiles from public, anon, authenticated;
revoke update (id, updated_at) on public.student_profiles from public, anon, authenticated;
grant update (headline, job_title, organisation, education, years_experience, skills,
  bio, category_id, accepting_students, linkedin_url, custom_category)
  on public.mentor_profiles to authenticated;
grant update (institution, field_of_study, year_of_study, interests, bio, custom_field)
  on public.student_profiles to authenticated;

-- One eligibility predicate for discovery, requests and profile visibility.
create function public.mentor_is_listed(p_mentor uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.mentor_profiles m
    join public.profiles p on p.id = m.id
    left join public.categories c on c.id = m.category_id
    where m.id = p_mentor and p.role = 'mentor' and p.is_active
      and m.approval_status = 'approved' and m.accepting_students
      and btrim(m.headline) <> '' and cardinality(m.skills) > 0
      and (c.is_active or (m.category_id is null and nullif(btrim(m.custom_category), '') is not null))
      and public.current_user_role() is not null
  )
$$;
revoke all on function public.mentor_is_listed(uuid) from public, anon;
grant execute on function public.mentor_is_listed(uuid) to authenticated;

create or replace view public.mentor_directory with (security_invoker = true) as
select p.id, p.full_name, m.headline, m.job_title, m.organisation, m.education,
       m.years_experience, m.skills, array_to_string(m.skills, ' ') as skills_text,
       m.bio, m.category_id, coalesce(c.name, m.custom_category) as category_name, m.created_at,
       s.avg_rating, coalesce(s.review_count, 0) as review_count, p.avatar_path,
       m.linkedin_url, m.custom_category
from public.mentor_profiles m
join public.profiles p on p.id = m.id
left join public.categories c on c.id = m.category_id
left join public.mentor_rating_summary s on s.mentor_id = m.id
where public.mentor_is_listed(m.id);

-- Participants retain names in their own history. Only an active viewer can edit.
alter policy profiles_read on public.profiles using (
  id = auth.uid() or public.is_admin() or
  (public.current_user_role() is not null and (
    (public.current_user_role() = 'student' and public.mentor_is_listed(id))
    or exists (select 1 from public.connections c where
      (c.student_id = auth.uid() and c.mentor_id = profiles.id) or
      (c.mentor_id = auth.uid() and c.student_id = profiles.id))
  ))
);
alter policy mentor_profiles_read on public.mentor_profiles using (
  (id = auth.uid() and public.current_user_role() = 'mentor') or public.is_admin()
  or (public.current_user_role() = 'student' and public.mentor_is_listed(id))
);
alter policy student_profiles_read on public.student_profiles using (
  (id = auth.uid() and public.current_user_role() = 'student') or public.is_admin() or
  (public.current_user_role() = 'mentor' and exists (
    select 1 from public.connections c where c.mentor_id = auth.uid()
    and c.student_id = student_profiles.id and c.status in ('pending','accepted')))
);
alter policy profiles_update_own on public.profiles
  using (id = auth.uid() and public.current_user_role() is not null)
  with check (id = auth.uid() and public.current_user_role() is not null);
alter policy student_profiles_update_own on public.student_profiles
  using (id = auth.uid() and public.current_user_role() = 'student')
  with check (id = auth.uid() and public.current_user_role() = 'student');
alter policy mentor_profiles_update_own on public.mentor_profiles
  using (id = auth.uid() and public.current_user_role() = 'mentor')
  with check (id = auth.uid() and public.current_user_role() = 'mentor');
alter policy slots_delete_own_open on public.availability_slots
  using (mentor_id = auth.uid() and status = 'open' and public.current_user_role() = 'mentor');
alter policy slots_read on public.availability_slots using (
  (mentor_id = auth.uid() and public.current_user_role() = 'mentor') or public.is_admin() or
  (public.current_user_role() = 'student' and status = 'open' and starts_at > now() and exists (
    select 1 from public.connections c where c.student_id = auth.uid()
    and c.mentor_id = availability_slots.mentor_id and c.status = 'accepted'))
);

grant update (linkedin_url, custom_category) on public.mentor_profiles to authenticated;

alter policy categories_read on public.categories using (public.current_user_role() is not null);
alter policy avatars_select_own on storage.objects using (
  bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text and public.current_user_role() is not null
);
alter policy avatars_insert_own on storage.objects with check (
  bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text and public.current_user_role() is not null
);
alter policy avatars_update_own on storage.objects using (
  bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text and public.current_user_role() is not null
) with check (
  bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text and public.current_user_role() is not null
);
alter policy avatars_delete_own on storage.objects using (
  bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text and public.current_user_role() is not null
);

-- Each form saves the common and role-specific record as one transaction.
create function public.save_student_profile(p_data jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  if public.current_user_role() is distinct from 'student' then raise exception 'Not allowed.'; end if;
  if coalesce(btrim(p_data->>'institution'),'') = '' or coalesce(btrim(p_data->>'fieldOfStudy'),'') = ''
    or coalesce(btrim(p_data->>'yearOfStudy'),'') = '' or coalesce(btrim(p_data->>'interests'),'') = ''
    then raise exception 'Complete the required profile fields.'; end if;
  if p_data->>'fieldOfStudy' = 'custom' and
    (nullif(btrim(p_data->>'customField'), '') is null or char_length(btrim(p_data->>'customField')) > 100)
    then raise exception 'Enter your field of study (up to 100 characters).'; end if;
  update public.profiles set full_name = btrim(p_data->>'fullName') where id = auth.uid();
  if not found then raise exception 'Profile not found.'; end if;
  update public.student_profiles set institution = btrim(p_data->>'institution'),
    field_of_study = case when p_data->>'fieldOfStudy' = 'custom' then '' else btrim(p_data->>'fieldOfStudy') end,
    custom_field = case when p_data->>'fieldOfStudy' = 'custom' then btrim(p_data->>'customField') end,
    year_of_study = btrim(p_data->>'yearOfStudy'),
    interests = btrim(p_data->>'interests'), bio = coalesce(btrim(p_data->>'bio'),'') where id = auth.uid();
  if not found then raise exception 'Profile not found.'; end if;
end $$;

create function public.save_mentor_profile(p_data jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  field_id uuid := nullif(p_data->>'categoryId','custom')::uuid;
  other text := case when p_data->>'categoryId' = 'custom' then nullif(btrim(p_data->>'customCategory'),'') end;
  link text := nullif(btrim(p_data->>'linkedinUrl'),'');
  skill_list text[] := array(select btrim(v) from jsonb_array_elements_text(p_data->'skills') v);
begin
  if public.current_user_role() is distinct from 'mentor' then raise exception 'Not allowed.'; end if;
  if coalesce(btrim(p_data->>'headline'),'') = '' or cardinality(skill_list) not between 1 and 10
     or exists (select 1 from unnest(skill_list) s where char_length(s) not between 1 and 40)
    then raise exception 'Complete the required profile fields.'; end if;
  if field_id is null and (other is null or char_length(other) > 100) then raise exception 'Choose a mentoring field.'; end if;
  if field_id is not null and not exists (select 1 from public.categories where id=field_id and is_active)
    then raise exception 'Choose an active mentoring field.'; end if;
  if link is null or char_length(link) > 300 or link !~* '^https://(([a-z]{2,3})\.)?linkedin\.com/in/[a-z0-9_%.-]+/?([?#][^[:space:]]*)?$'
    then raise exception 'Enter your LinkedIn profile URL.'; end if;
  update public.profiles set full_name = btrim(p_data->>'fullName') where id = auth.uid();
  if not found then raise exception 'Profile not found.'; end if;
  update public.mentor_profiles set headline = btrim(p_data->>'headline'),
    job_title = coalesce(p_data->>'jobTitle',''), organisation = coalesce(p_data->>'organisation',''),
    education = coalesce(p_data->>'education',''), years_experience = (p_data->>'yearsExperience')::int,
    skills = skill_list, bio = coalesce(btrim(p_data->>'bio'),''), category_id = field_id,
    custom_category = other, linkedin_url = link, accepting_students = (p_data->>'acceptingStudents')::boolean
    where id = auth.uid();
  if not found then raise exception 'Profile not found.'; end if;
end $$;
revoke all on function public.save_student_profile(jsonb), public.save_mentor_profile(jsonb) from public, anon;
grant execute on function public.save_student_profile(jsonb), public.save_mentor_profile(jsonb) to authenticated;

create index if not exists messages_history_order on public.messages(connection_id, created_at desc, id desc);
create index if not exists messages_unread on public.messages(connection_id, sender_id) where read_at is null;
create function public.conversation_summaries()
returns table(connection_id uuid, last_body text, unread_count bigint, last_at timestamptz)
language sql stable security invoker set search_path = '' as $$
  select c.id, latest.body, unread.n, latest.created_at
  from public.connections c
  left join lateral (select m.body, m.created_at from public.messages m where m.connection_id = c.id
                     order by m.created_at desc, m.id desc limit 1) latest on true
  cross join lateral (select count(*) as n from public.messages m where m.connection_id = c.id
                      and m.sender_id <> auth.uid() and m.read_at is null) unread
  where auth.uid() in (c.student_id, c.mentor_id) and c.status in ('accepted','removed')
$$;
revoke all on function public.conversation_summaries() from public, anon;
grant execute on function public.conversation_summaries() to authenticated;

create or replace function public.send_connection_request(p_mentor_id uuid, p_message text default '')
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_msg  text := btrim(coalesce(p_message, ''));
  v_last public.connections%rowtype;
  v_id   uuid;
begin
  if auth.uid() is null then raise exception 'Please log in first.'; end if;
  if public.current_user_role() is distinct from 'student' then
    raise exception 'Only students can send connection requests.';
  end if;
  if p_mentor_id = auth.uid() then raise exception 'You cannot connect with yourself.'; end if;
  if char_length(v_msg) > 300 then raise exception 'Message must be 300 characters or fewer.'; end if;

  if not public.mentor_is_listed(p_mentor_id) then
    raise exception 'This mentor is not available for new connections.';
  end if;

  select * into v_last from public.connections
   where student_id = auth.uid() and mentor_id = p_mentor_id
   order by created_at desc limit 1;

  if found then
    if v_last.status = 'pending'  then raise exception 'You already sent a request to this mentor.'; end if;
    if v_last.status = 'accepted' then raise exception 'You are already connected with this mentor.'; end if;
    if v_last.status = 'declined' and v_last.responded_at > now() - interval '7 days' then
      raise exception 'This mentor declined your last request. You can send a new request after %.',
        to_char((v_last.responded_at + interval '7 days') at time zone 'Asia/Colombo', 'DD Mon YYYY');
    end if;
  end if;

  insert into public.connections(student_id, mentor_id, intro_message)
  values (auth.uid(), p_mentor_id, v_msg) returning id into v_id;
  return v_id;
end $$;

create or replace function public.respond_connection(p_connection_id uuid, p_accept boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if public.current_user_role() is distinct from 'mentor' then raise exception 'Not allowed.'; end if;
  update public.connections
     set status = case when p_accept then 'accepted' else 'declined' end,
         responded_at = now()
   where id = p_connection_id and mentor_id = auth.uid() and status = 'pending';
  if not found then
    raise exception 'This request was already answered or was cancelled. Please refresh.';
  end if;
end $$;

create or replace function public.mark_conversation_read(p_connection_id uuid)
returns void language sql security definer set search_path = public as $$
  update public.messages m set read_at = now()
   where m.connection_id = p_connection_id and m.sender_id <> auth.uid() and m.read_at is null and public.current_user_role() is not null
     and exists (select 1 from public.connections c
                 where c.id = p_connection_id and (c.student_id = auth.uid() or c.mentor_id = auth.uid()));
$$;

create or replace function public.complete_session(p_session_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v public.sessions%rowtype;
begin
  if public.current_user_role() is distinct from 'mentor' then raise exception 'Only mentors can do this.'; end if;
  select * into v from public.sessions where id = p_session_id and mentor_id = auth.uid() for update;
  if not found then raise exception 'Session not found.'; end if;
  if v.status <> 'accepted' then raise exception 'Only an accepted session can be marked complete.'; end if;
  if v.ends_at > now() then raise exception 'A session can only be marked complete after it has ended.'; end if;
  update public.sessions set status = 'completed' where id = v.id;
end $$;

create or replace function public.request_session(p_slot_id uuid, p_topic text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_topic text := btrim(coalesce(p_topic, ''));
  v_slot  public.availability_slots%rowtype;
  v_conn  public.connections%rowtype;
  v_id    uuid;
begin
  if auth.uid() is null then raise exception 'Please log in first.'; end if;
  if public.current_user_role() is distinct from 'student' then raise exception 'Only students can request sessions.'; end if;
  if char_length(v_topic) = 0 then raise exception 'Please add a short note about what you would like to discuss.'; end if;
  if char_length(v_topic) > 500 then raise exception 'The note must be 500 characters or fewer.'; end if;
  select * into v_slot from public.availability_slots where id = p_slot_id for update;
  if not found or v_slot.status <> 'open' or v_slot.starts_at <= now() then raise exception 'This slot is no longer available.'; end if;
  if not exists (select 1 from public.profiles where id = v_slot.mentor_id and is_active) then raise exception 'This mentor is not available.'; end if;
  select * into v_conn from public.connections where student_id = auth.uid() and mentor_id = v_slot.mentor_id and status = 'accepted' for update;
  if not found then raise exception 'You need an accepted connection with this mentor.'; end if;
  begin
    insert into public.sessions(slot_id, connection_id, student_id, mentor_id, starts_at, ends_at, topic_note)
    values (v_slot.id, v_conn.id, auth.uid(), v_slot.mentor_id, v_slot.starts_at, v_slot.ends_at, v_topic) returning id into v_id;
  exception when unique_violation then raise exception 'This slot is no longer available.'; end;
  update public.availability_slots set status = 'booked' where id = v_slot.id;
  return v_id;
end $$;

create or replace function public.mentor_reviews(p_mentor_id uuid)
returns table (rating smallint, comment text, created_at timestamptz, student_first_name text)
language sql stable security definer set search_path = public as $$
  select f.rating, f.comment, f.created_at, split_part(p.full_name, ' ', 1)
  from public.feedback f
  join public.profiles p on p.id = f.student_id
  join public.mentor_profiles m on m.id = f.mentor_id and m.approval_status = 'approved'
  join public.profiles mp on mp.id = f.mentor_id and mp.is_active
  where f.mentor_id = p_mentor_id and (public.is_admin() or public.mentor_is_listed(p_mentor_id)) and public.current_user_role() in ('student', 'admin')
  order by f.created_at desc limit 20
$$;

create or replace function public.admin_list_users(p_search text default '')
returns table (id uuid, full_name text, email text, role text, is_active boolean,
               approval_status text, created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
declare v_q text := '%' || replace(replace(btrim(coalesce(p_search,'')), '%', ''), '_', '') || '%';
begin
  if not public.is_admin() then raise exception 'Not allowed.'; end if;
  return query
    select p.id, p.full_name, u.email::text, p.role, p.is_active, m.approval_status, p.created_at
      from public.profiles p
      join auth.users u on u.id = p.id
      left join public.mentor_profiles m on m.id = p.id
     where p.full_name ilike v_q or u.email ilike v_q or p.role ilike v_q
     order by p.created_at desc limit 200;
end $$;

-- A security-invoker aggregate over feedback only sees the viewer's own rows.
-- Publish eligible mentors' aggregate ratings without exposing private feedback rows.
create function public.mentor_rating_totals()
returns table(mentor_id uuid, avg_rating numeric, review_count integer)
language sql stable security definer set search_path = '' as $$
  select f.mentor_id, round(avg(f.rating)::numeric,1), count(*)::int
  from public.feedback f
  where public.current_user_role() is not null and (
    public.is_admin() or public.mentor_is_listed(f.mentor_id)
    or (public.current_user_role() = 'mentor' and f.mentor_id = auth.uid())
  )
  group by f.mentor_id
$$;
revoke all on function public.mentor_rating_totals() from public, anon;
grant execute on function public.mentor_rating_totals() to authenticated;
create or replace view public.mentor_rating_summary with (security_invoker = true) as
select * from public.mentor_rating_totals();

create function public.chat_enabled(p_connection uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.connections c
    join public.profiles s on s.id = c.student_id and s.is_active
    join public.profiles m on m.id = c.mentor_id and m.is_active
    join public.mentor_profiles mp on mp.id = c.mentor_id and mp.approval_status = 'approved'
    where c.id = p_connection and c.status = 'accepted' and auth.uid() in (c.student_id, c.mentor_id))
$$;
revoke all on function public.chat_enabled(uuid) from public, anon;
grant execute on function public.chat_enabled(uuid) to authenticated;
alter policy messages_send on public.messages with check (
  sender_id = auth.uid() and public.chat_enabled(connection_id)
);

-- Client tokens may call these entry points only in the authenticated role.
revoke execute on function public.send_connection_request(uuid,text), public.respond_connection(uuid,boolean),
 public.mark_conversation_read(uuid), public.admin_list_users(text),
 public.admin_review_mentor(uuid,text), public.admin_set_active(uuid,boolean)
 from public, anon;
grant execute on function public.send_connection_request(uuid,text), public.respond_connection(uuid,boolean),
 public.mark_conversation_read(uuid), public.admin_list_users(text),
 public.admin_review_mentor(uuid,text), public.admin_set_active(uuid,boolean)
 to authenticated;

-- Trigger execution does not require clients to call trigger functions directly.
revoke execute on function public.handle_new_user() from authenticated;
alter function public.touch_updated_at() set search_path = '';
alter function public.slot_must_be_future() set search_path = '';

revoke execute on function public.request_session(uuid,text), public.respond_session(uuid,boolean),
 public.cancel_session(uuid), public.set_meeting_link(uuid,text), public.complete_session(uuid),
 public.submit_feedback(uuid,int,text), public.remove_connection(uuid), public.report_user(uuid,text),
 public.admin_resolve_report(uuid,text), public.admin_save_category(uuid,text,boolean), public.mentor_reviews(uuid)
 from public, anon;
grant execute on function public.request_session(uuid,text), public.respond_session(uuid,boolean),
 public.cancel_session(uuid), public.set_meeting_link(uuid,text), public.complete_session(uuid),
 public.submit_feedback(uuid,int,text), public.remove_connection(uuid), public.report_user(uuid,text),
 public.admin_resolve_report(uuid,text), public.admin_save_category(uuid,text,boolean), public.mentor_reviews(uuid)
 to authenticated;

create function public.admin_reporting_totals()
returns table(group_name text, metric text, total bigint) language plpgsql stable security invoker set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Not allowed.'; end if;
  return query
    select 'Registrations'::text, 'Last 7 days'::text, count(*) from public.profiles where created_at >= now() - interval '7 days'
    union all select 'Registrations','Last 30 days',count(*) from public.profiles where created_at >= now() - interval '30 days'
    union all select 'Accounts','Active',count(*) from public.profiles where is_active
    union all select 'Accounts','Deactivated',count(*) from public.profiles where not is_active
    union all select 'Connections', st, count(c.id) from unnest(array['pending','accepted','declined','removed']) st
       left join public.connections c on c.status = st group by st
    union all select 'Sessions', st, count(s.id) from unnest(array['pending','accepted','declined','cancelled','completed']) st
       left join public.sessions s on s.status = st group by st;
end $$;
revoke all on function public.admin_reporting_totals() from public, anon;
grant execute on function public.admin_reporting_totals() to authenticated;

-- An accepted learner keeps the booking entry point when a mentor pauses new connections.
create function public.connected_mentor_card(p_mentor uuid) returns setof public.mentor_directory
language sql stable security definer set search_path = '' as $$
  select p.id,p.full_name,m.headline,m.job_title,m.organisation,m.education,m.years_experience,m.skills,
    array_to_string(m.skills,' '),m.bio,m.category_id,coalesce(c.name,m.custom_category),m.created_at,
    r.avg_rating,r.n,p.avatar_path,m.linkedin_url,m.custom_category
  from public.mentor_profiles m join public.profiles p on p.id=m.id
  left join public.categories c on c.id=m.category_id
  cross join lateral (select round(avg(f.rating)::numeric,1) as avg_rating,count(*)::int as n
                      from public.feedback f where f.mentor_id=m.id) r
  where m.id=p_mentor and p.is_active and m.approval_status='approved' and public.current_user_role()='student'
    and exists (select 1 from public.connections x where x.student_id=auth.uid() and x.mentor_id=m.id and x.status='accepted')
$$;
revoke all on function public.connected_mentor_card(uuid) from public, anon;
grant execute on function public.connected_mentor_card(uuid) to authenticated;

commit;
