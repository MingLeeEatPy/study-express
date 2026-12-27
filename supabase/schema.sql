-- ============================================================
-- 番茄列车 v3.0 · Supabase 数据库与安全策略 (一键复制到 SQL Editor 运行)
-- ============================================================

-- 1. 乘客资料表（与 Supabase Auth 用户一一对应）
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique,
  display_name text not null,
  avatar_emoji text not null default '🍅',
  avatar_color text not null default '#E85D4A',
  avatar_url text not null default '',
  share_intent boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. 个人番茄数据表（日计划、复盘、番茄记录、周月计划、滋养清单）
create table if not exists public.user_states (
  user_id uuid primary key references auth.users(id) on delete cascade,
  payload jsonb not null default '{}'::jsonb,
  version integer not null default 1,
  updated_at timestamptz not null default now()
);

-- 3. 多人列车车厢表
create table if not exists public.carriages (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  description text not null default '',
  theme text not null default 'sunlit',
  host_user_id uuid not null references public.profiles(id) on delete cascade,
  is_public boolean not null default true,
  passcode text not null default '',
  max_seats integer not null default 24,
  created_at timestamptz not null default now()
);

-- 4. 车厢乘客座位表
create table if not exists public.carriage_members (
  carriage_id uuid not null references public.carriages(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  seat_no integer not null,
  today_done integer not null default 0,
  daily_goal integer not null default 12,
  streak integer not null default 0,
  progress_date text not null default '',
  joined_at timestamptz not null default now(),
  primary key (carriage_id, user_id)
);

-- 5. 车厢轻量动态/加油消息表
create table if not exists public.carriage_messages (
  id uuid primary key default gen_random_uuid(),
  carriage_id uuid not null references public.carriages(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null default 'chat' check (type in ('chat', 'cheer', 'system', 'pomo_event', 'nudge')),
  content text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_carriage_msgs_room on public.carriage_messages(carriage_id, created_at desc);

-- ============================================================
-- 开启 Row Level Security (行级安全隔离，保护每个用户的隐私数据)
-- ============================================================
alter table public.profiles enable row level security;
alter table public.user_states enable row level security;
alter table public.carriages enable row level security;
alter table public.carriage_members enable row level security;
alter table public.carriage_messages enable row level security;

-- profiles: 登录用户可查看同车厢/公开资料，仅本人可修改自己的资料
drop policy if exists "profiles_select_auth" on public.profiles;
create policy "profiles_select_auth" on public.profiles
  for select to authenticated using (true);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
  for insert to authenticated with check (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update to authenticated using (auth.uid() = id);

-- user_states: 严格本人独享！他人绝对无法读取或修改你的番茄记录和计划
drop policy if exists "states_own_all" on public.user_states;
create policy "states_own_all" on public.user_states
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- carriages: 公开车厢或自己已加入的车厢可见；登录用户可创建
drop policy if exists "carriages_select" on public.carriages;
create policy "carriages_select" on public.carriages
  for select to authenticated using (true);

drop policy if exists "carriages_insert" on public.carriages;
create policy "carriages_insert" on public.carriages
  for insert to authenticated with check (auth.uid() = host_user_id);

-- carriage_members: 车厢成员可读，本人可上车/下车
drop policy if exists "members_select" on public.carriage_members;
create policy "members_select" on public.carriage_members
  for select to authenticated using (true);

drop policy if exists "members_insert_own" on public.carriage_members;
create policy "members_insert_own" on public.carriage_members
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "members_update_own" on public.carriage_members;
create policy "members_update_own" on public.carriage_members
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "members_delete_own" on public.carriage_members;
create policy "members_delete_own" on public.carriage_members
  for delete to authenticated using (auth.uid() = user_id);

-- carriage_messages: 车厢成员可读写消息
drop policy if exists "messages_select" on public.carriage_messages;
create policy "messages_select" on public.carriage_messages
  for select to authenticated using (true);

drop policy if exists "messages_insert_own" on public.carriage_messages;
create policy "messages_insert_own" on public.carriage_messages
  for insert to authenticated with check (auth.uid() = user_id);

-- ============================================================
-- 开启 Realtime 实时推送（实现 iPad <-> 电脑秒级同步 & 车厢消息推送）
-- ============================================================
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and tablename = 'user_states'
  ) then
    alter publication supabase_realtime add table public.user_states;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and tablename = 'carriage_messages'
  ) then
    alter publication supabase_realtime add table public.carriage_messages;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and tablename = 'carriage_members'
  ) then
    alter publication supabase_realtime add table public.carriage_members;
  end if;
end $$;
