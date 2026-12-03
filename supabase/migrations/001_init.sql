-- Dayline: complete schema for a new, empty Supabase project.
-- Security model
--   * Every user-owned row carries user_id and is readable and writable only by that user (RLS).
--   * anon has no privilege on any table or function here.
--   * Child rows use composite foreign keys (parent_id, user_id), so a row can never be
--     attached to another user's parent.
--   * is_admin is not writable through the API: authenticated has no column grant for it.
--   * Admins see account metadata through admin_list_users() and never planner content.

-- Supabase grants broad rights to API roles by default. Stop that for anything created
-- from here on, then grant exactly what is needed at the end of this file.
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke all on functions from anon, authenticated;
alter default privileges revoke execute on functions from public;

-- ---------------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default '',
  business_name text not null default '',
  logo_url text not null default '',
  phone text not null default '',
  timezone text not null default 'Asia/Kolkata',
  is_admin boolean not null default false,
  daily_checks_labels jsonb not null default '["Prayer or meditation", "Reading and learning", "Exercise", "Family time"]'::jsonb,
  time_audit_labels jsonb not null default '["Morning (6 to 10 AM)", "Midday (10 AM to 2 PM)", "Afternoon (2 to 6 PM)", "Evening (6 to 9 PM)"]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Goals (created first: planner days and promotion plans link to them)
-- ---------------------------------------------------------------------------
create table public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  goal text not null default '',
  result_indicator text not null default '',
  action_plan text not null default '',
  todo text not null default '',
  status smallint not null default 0 check (status in (0, 1, 2)), -- not started, in progress, done
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);

-- ---------------------------------------------------------------------------
-- Daily planner
-- ---------------------------------------------------------------------------
create table public.daily_pages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  date date not null,
  check1 boolean not null default false,
  check2 boolean not null default false,
  check3 boolean not null default false,
  check4 boolean not null default false,
  priorities jsonb not null default '["", "", "", "", ""]'::jsonb,
  goal_for_day text not null default '',
  linked_goal_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, date),
  unique (id, user_id),
  foreign key (linked_goal_id, user_id) references public.goals(id, user_id) on delete set null (linked_goal_id)
);

create table public.daily_todos (
  id uuid primary key default gen_random_uuid(),
  daily_page_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  text text not null default '',
  done boolean not null default false,
  sort_order int not null default 0,
  estimated_minutes int,
  scheduled_slot text,
  category text,
  created_at timestamptz not null default now(),
  foreign key (daily_page_id, user_id) references public.daily_pages(id, user_id) on delete cascade
);

create table public.daily_schedule (
  id uuid primary key default gen_random_uuid(),
  daily_page_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  time_slot text not null, -- '6 AM' ... 'Noon' ... '9 PM'
  activity text not null default '',
  created_at timestamptz not null default now(),
  unique (daily_page_id, time_slot),
  foreign key (daily_page_id, user_id) references public.daily_pages(id, user_id) on delete cascade
);

-- ---------------------------------------------------------------------------
-- Monthly review
-- ---------------------------------------------------------------------------
create table public.monthly_reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  year int not null,
  month int not null check (month between 1 and 12),
  time_audit jsonb not null default '{}'::jsonb, -- { "1": [true,false,true,false], ... }
  hours_goal_planning numeric not null default 0,
  hours_implementation numeric not null default 0,
  hours_review numeric not null default 0,
  hours_innovation numeric not null default 0,
  hours_solution numeric not null default 0,
  notes jsonb not null default '{}'::jsonb,
  results text not null default '',
  salary_for_results numeric not null default 0,
  progress_this_month text not null default '',
  progress_last_month text not null default '',
  next_month_goal text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, year, month)
);

-- ---------------------------------------------------------------------------
-- SMART goals
-- ---------------------------------------------------------------------------
create table public.smart_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  goal text not null default '',
  purpose text not null default '',
  challenges text not null default '',
  is_specific boolean not null default false,
  is_measurable boolean not null default false,
  is_achievable boolean not null default false,
  is_reason boolean not null default false,
  is_timebound boolean not null default false,
  completion_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);

create table public.smart_goal_steps (
  id uuid primary key default gen_random_uuid(),
  smart_goal_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  description text not null default '',
  start_date date,
  finish_date date,
  done boolean not null default false,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  foreign key (smart_goal_id, user_id) references public.smart_goals(id, user_id) on delete cascade
);

create table public.smart_goal_milestones (
  id uuid primary key default gen_random_uuid(),
  smart_goal_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  date date,
  measure numeric not null default 0,
  note text not null default '',
  created_at timestamptz not null default now(),
  foreign key (smart_goal_id, user_id) references public.smart_goals(id, user_id) on delete cascade
);

-- ---------------------------------------------------------------------------
-- Promotion plans
-- ---------------------------------------------------------------------------
create table public.promotion_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default '',
  objective text not null default '',
  linked_goal_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  foreign key (linked_goal_id, user_id) references public.goals(id, user_id) on delete set null (linked_goal_id)
);

create table public.promotion_plan_items (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  sl_no int not null default 1,
  plan_of_action text not null default '',
  responsibility text not null default '',
  budget numeric not null default 0,
  deadline date,
  created_at timestamptz not null default now(),
  foreign key (plan_id, user_id) references public.promotion_plans(id, user_id) on delete cascade
);

-- ---------------------------------------------------------------------------
-- Management systems
-- ---------------------------------------------------------------------------
create table public.management_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null check (type in ('system', 'service', 'sales')),
  challenge text not null default '',
  reason text not null default '',
  solution text not null default '',
  status text not null default 'Open' check (status in ('Open', 'Solved')),
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Indexes (unique constraints above already cover days and months)
-- ---------------------------------------------------------------------------
create index on public.goals (user_id);
create index on public.daily_pages (linked_goal_id);
create index on public.daily_todos (daily_page_id);
create index on public.daily_todos (user_id);
create index on public.daily_schedule (user_id);
create index on public.smart_goals (user_id);
create index on public.smart_goal_steps (smart_goal_id);
create index on public.smart_goal_steps (user_id);
create index on public.smart_goal_milestones (smart_goal_id);
create index on public.smart_goal_milestones (user_id);
create index on public.promotion_plans (user_id);
create index on public.promotion_plans (linked_goal_id);
create index on public.promotion_plan_items (plan_id);
create index on public.promotion_plan_items (user_id);
create index on public.management_items (user_id, type);

-- ---------------------------------------------------------------------------
-- Functions and triggers
-- ---------------------------------------------------------------------------
create function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['profiles', 'goals', 'daily_pages', 'monthly_reviews', 'smart_goals', 'promotion_plans', 'management_items'] loop
    execute format('create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

-- Creates the profile on signup. is_admin is never read from signup metadata.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, name, business_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(new.email, '@', 1), ''),
    coalesce(new.raw_user_meta_data->>'business_name', '')
  );
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- SECURITY DEFINER: reads profiles without going through its RLS policies,
-- so checking admin status cannot recurse.
create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select p.is_admin from public.profiles p where p.id = auth.uid()), false);
$$;

-- The only admin surface. Returns account metadata, checked in the database.
create function public.admin_list_users()
returns table (
  id uuid,
  name text,
  business_name text,
  timezone text,
  is_admin boolean,
  created_at timestamptz,
  last_sign_in_at timestamptz
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  return query
    select p.id, p.name, p.business_name, p.timezone, p.is_admin, p.created_at, u.last_sign_in_at
    from public.profiles p
    join auth.users u on u.id = p.id
    order by p.created_at desc;
end $$;

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;

create policy "Read own profile" on public.profiles
  for select to authenticated using (auth.uid() = id);
create policy "Update own profile" on public.profiles
  for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

do $$
declare t text;
begin
  foreach t in array array[
    'goals', 'daily_pages', 'daily_todos', 'daily_schedule', 'monthly_reviews', 'smart_goals',
    'smart_goal_steps', 'smart_goal_milestones', 'promotion_plans', 'promotion_plan_items', 'management_items'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "Own rows only" on public.%I for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id)', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;

-- Profiles: no insert or delete through the API, and no update right on is_admin.
revoke all on public.profiles from public, anon, authenticated;
grant select on public.profiles to authenticated;
grant update (name, business_name, logo_url, phone, timezone, daily_checks_labels, time_audit_labels)
  on public.profiles to authenticated;
grant all on public.profiles to service_role;

revoke all on function public.set_updated_at() from public, anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.is_admin() from public, anon, authenticated;
revoke all on function public.admin_list_users() from public, anon, authenticated;
grant execute on function public.is_admin() to authenticated, service_role;
grant execute on function public.admin_list_users() to authenticated;
