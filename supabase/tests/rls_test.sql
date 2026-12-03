-- Dayline RLS test. Run in the Supabase SQL editor (as postgres) after 001_init.sql.
-- Everything happens in one transaction and is rolled back: no test users remain.
-- Any failure raises an exception. Success returns "RLS TEST PASSED".
begin;

insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'rls-a@example.test', '{"full_name":"User A","is_admin":true}'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'rls-b@example.test', '{"full_name":"User B"}');

-- One row per table for B, written as B through the API role.
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-000000000002","role":"authenticated"}', true);
set local role authenticated;
insert into public.goals (id, user_id, goal) values ('b0000000-0000-4000-8000-000000000001', auth.uid(), 'B');
insert into public.daily_pages (id, user_id, date) values ('b0000000-0000-4000-8000-000000000002', auth.uid(), '2030-01-01');
insert into public.daily_todos (daily_page_id, user_id, text) values ('b0000000-0000-4000-8000-000000000002', auth.uid(), 'B');
insert into public.daily_schedule (daily_page_id, user_id, time_slot) values ('b0000000-0000-4000-8000-000000000002', auth.uid(), '6 AM');
insert into public.monthly_reviews (user_id, year, month) values (auth.uid(), 2030, 1);
insert into public.smart_goals (id, user_id) values ('b0000000-0000-4000-8000-000000000003', auth.uid());
insert into public.smart_goal_steps (smart_goal_id, user_id) values ('b0000000-0000-4000-8000-000000000003', auth.uid());
insert into public.smart_goal_milestones (smart_goal_id, user_id) values ('b0000000-0000-4000-8000-000000000003', auth.uid());
insert into public.promotion_plans (id, user_id) values ('b0000000-0000-4000-8000-000000000004', auth.uid());
insert into public.promotion_plan_items (plan_id, user_id) values ('b0000000-0000-4000-8000-000000000004', auth.uid());
insert into public.management_items (user_id, type) values (auth.uid(), 'system');
reset role;

-- Act as A.
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;
do $$
declare
  t text;
  n int;
  b constant uuid := 'bbbbbbbb-0000-4000-8000-000000000002';
  tables constant text[] := array['goals','daily_pages','daily_todos','daily_schedule','monthly_reviews','smart_goals','smart_goal_steps','smart_goal_milestones','promotion_plans','promotion_plan_items','management_items'];
  ok boolean;
begin
  foreach t in array tables loop
    execute format('select count(*) from public.%I', t) into n;
    if n <> 0 then raise exception 'A can read % row(s) of %', n, t; end if;

    execute format('update public.%I set user_id = user_id where user_id = %L', t, b);
    get diagnostics n = row_count;
    if n <> 0 then raise exception 'A can update %', t; end if;

    execute format('delete from public.%I where user_id = %L', t, b);
    get diagnostics n = row_count;
    if n <> 0 then raise exception 'A can delete from %', t; end if;
  end loop;

  -- A cannot insert rows owned by B.
  ok := false;
  begin insert into public.goals (user_id, goal) values (b, 'forged');
  exception when insufficient_privilege then ok := true; end;
  if not ok then raise exception 'A can insert a goal as B'; end if;

  -- A cannot overwrite B's row through an upsert on its id.
  ok := false;
  begin
    insert into public.goals (id, user_id, goal) values ('b0000000-0000-4000-8000-000000000001', auth.uid(), 'stolen')
    on conflict (id) do update set goal = excluded.goal, user_id = excluded.user_id;
  exception when insufficient_privilege then ok := true; end;
  if not ok then raise exception 'A can upsert over a goal of B'; end if;

  -- A cannot attach own children to B's parents.
  ok := false;
  begin insert into public.daily_todos (daily_page_id, user_id) values ('b0000000-0000-4000-8000-000000000002', auth.uid());
  exception when foreign_key_violation then ok := true; end;
  if not ok then raise exception 'A can attach a to-do to a day of B'; end if;
  ok := false;
  begin insert into public.promotion_plans (user_id, linked_goal_id) values (auth.uid(), 'b0000000-0000-4000-8000-000000000001');
  exception when foreign_key_violation then ok := true; end;
  if not ok then raise exception 'A can link a plan to a goal of B'; end if;

  -- Positive control: A works normally with own data, and cannot give a row away.
  insert into public.goals (user_id, goal) values (auth.uid(), 'A');
  select count(*) into n from public.goals;
  if n <> 1 then raise exception 'A cannot use own rows'; end if;
  ok := false;
  begin update public.goals set user_id = b;
  exception when insufficient_privilege then ok := true; end;
  if not ok then raise exception 'A can reassign a row to B'; end if;

  -- Profiles.
  select count(*) into n from public.profiles;
  if n <> 1 then raise exception 'A sees % profiles, expected 1', n; end if;
  update public.profiles set name = 'Renamed' where id = auth.uid();
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'A cannot update own profile'; end if;
  update public.profiles set name = 'Hacked' where id = b;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'A can update the profile of B'; end if;
  if (select is_admin from public.profiles where id = auth.uid()) then
    raise exception 'Signup metadata granted admin'; end if;
  ok := false;
  begin update public.profiles set is_admin = true where id = auth.uid();
  exception when insufficient_privilege then ok := true; end;
  if not ok then raise exception 'A can set is_admin'; end if;
  ok := false;
  begin insert into public.profiles (id) values (gen_random_uuid());
  exception when insufficient_privilege then ok := true; end;
  if not ok then raise exception 'A can insert a profile'; end if;

  -- The admin function refuses non-admins.
  if public.is_admin() then raise exception 'A is reported as admin'; end if;
  ok := false;
  begin perform * from public.admin_list_users();
  exception when insufficient_privilege then ok := true; end;
  if not ok then raise exception 'A can list users'; end if;
end $$;
reset role;

-- Promote A as the database owner. Admins gain metadata, not planner content.
update public.profiles set is_admin = true where id = 'aaaaaaaa-0000-4000-8000-000000000001';
set local role authenticated;
do $$
declare n int;
begin
  select count(*) into n from public.admin_list_users();
  if n < 2 then raise exception 'Admin cannot list users'; end if;
  select count(*) into n from public.profiles;
  if n <> 1 then raise exception 'Admin reads raw profiles of others'; end if;
  select count(*) into n from public.goals;
  if n <> 1 then raise exception 'Admin reads goals of other users'; end if;
  select count(*) into n from public.daily_todos;
  if n <> 0 then raise exception 'Admin reads to-dos of other users'; end if;
end $$;
reset role;

-- anon gets nothing: every statement must be refused, not just return no rows.
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
do $$
declare t text; ok boolean;
begin
  foreach t in array array['profiles','goals','daily_pages','daily_todos','daily_schedule','monthly_reviews','smart_goals','smart_goal_steps','smart_goal_milestones','promotion_plans','promotion_plan_items','management_items'] loop
    ok := false;
    begin execute format('select 1 from public.%I limit 1', t);
    exception when insufficient_privilege then ok := true; end;
    if not ok then raise exception 'anon can select from %', t; end if;
    ok := false;
    begin execute format('insert into public.%I default values', t);
    exception when insufficient_privilege then ok := true; end;
    if not ok then raise exception 'anon can insert into %', t; end if;
    ok := false;
    begin execute format('delete from public.%I', t);
    exception when insufficient_privilege then ok := true; end;
    if not ok then raise exception 'anon can delete from %', t; end if;
  end loop;
  ok := false;
  begin perform public.is_admin(); exception when insufficient_privilege then ok := true; end;
  if not ok then raise exception 'anon can call is_admin'; end if;
  ok := false;
  begin perform * from public.admin_list_users(); exception when insufficient_privilege then ok := true; end;
  if not ok then raise exception 'anon can call admin_list_users'; end if;
end $$;
reset role;

-- B's data is intact.
do $$
begin
  if (select goal from public.goals where id = 'b0000000-0000-4000-8000-000000000001') is distinct from 'B' then
    raise exception 'A goal of B was changed';
  end if;
end $$;

rollback;

select 'RLS TEST PASSED' as result;
