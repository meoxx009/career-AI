-- Migration: 0005_complete_persistence_and_stable_tasks.sql
-- Forward-only additive migration for complete profile persistence and stable roadmap tasks identity.
-- Preserves existing tables, rows, constraints, and RLS policies from migrations 0001-0004.

-- 1. Profiles Table Expansion for Textual Learning Status
alter table public.profiles
  add column if not exists learning_status text;

-- 2. Roadmap Tasks Expansion & Unique Constraints for Non-Destructive Upsert
-- Backfill template_id if null
update public.roadmap_tasks
  set template_id = id::text
  where template_id is null;

-- Add unique constraint on (roadmap_id, template_id) to enable native idempotent upsert
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'roadmap_tasks_roadmap_template_key'
  ) then
    alter table public.roadmap_tasks
      add constraint roadmap_tasks_roadmap_template_key unique (roadmap_id, template_id);
  end if;
end $$;

-- 3. Performance Indexes
create index if not exists idx_profiles_learning_status on public.profiles(learning_status);
create index if not exists idx_roadmap_tasks_roadmap_template on public.roadmap_tasks(roadmap_id, template_id);
