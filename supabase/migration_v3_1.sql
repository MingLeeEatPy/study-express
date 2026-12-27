-- ============================================================
-- 番茄列车 v3.1 增量升级 SQL（复制到 Supabase SQL Editor 点 Run 即可）
-- 新增：私密小组暗号(passcode)、小组进度墙字段、催上车(nudge)消息类型
-- ============================================================

alter table public.carriages
  add column if not exists passcode text not null default '';

alter table public.carriage_members
  add column if not exists today_done integer not null default 0,
  add column if not exists daily_goal integer not null default 12,
  add column if not exists streak integer not null default 0,
  add column if not exists progress_date text not null default '';

alter table public.carriage_messages
  drop constraint if exists carriage_messages_type_check;

alter table public.carriage_messages
  add constraint carriage_messages_type_check
  check (type in ('chat', 'cheer', 'system', 'pomo_event', 'nudge'));

-- 允许成员更新自己在小组中的今日进度（用于小组进度墙）
drop policy if exists "members_update_own" on public.carriage_members;
create policy "members_update_own" on public.carriage_members
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
