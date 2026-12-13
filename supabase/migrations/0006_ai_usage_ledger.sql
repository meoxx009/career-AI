-- Migration 0006: AI Usage Ledger for atomic persistent quota tracking
-- Allows concurrent Edge Function instances to atomically reserve & track request counts.

create table if not exists public.ai_usage_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  task text not null,
  model text not null,
  tokens_used integer default 0,
  latency_ms integer default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_ai_usage_user_time on public.ai_usage_ledger (user_id, created_at desc);
create index if not exists idx_ai_usage_project_time on public.ai_usage_ledger (created_at desc);

-- RLS: users can only view their own usage history
alter table public.ai_usage_ledger enable row level security;

create policy "Users can view own AI usage"
  on public.ai_usage_ledger for select
  using (auth.uid() = user_id);

create policy "Users and service role can insert AI usage"
  on public.ai_usage_ledger for insert
  with check (auth.uid() = user_id or auth.role() = 'service_role');
