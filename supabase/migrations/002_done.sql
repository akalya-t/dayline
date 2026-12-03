-- Lets people mark SMART goals and promotion tasks as done. Safe to run more than once.
-- Row level security and grants from 001_init.sql already cover new columns.
alter table public.smart_goals add column if not exists done boolean not null default false;
alter table public.promotion_plan_items add column if not exists done boolean not null default false;

notify pgrst, 'reload schema';
