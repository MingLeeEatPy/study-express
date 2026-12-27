-- ============================================================
-- 自习专列 v3.2 银行级私密小组安全加固 + 自定义头像升级 SQL
-- 复制到 Supabase SQL Editor 点 Run 即可生效
-- ============================================================

-- 1. 新增自定义头像字段（支持上传微信头像/相册照片）
alter table public.profiles
  add column if not exists avatar_url text not null default '';

-- 2. 建立独立的私密暗号保险库表（禁止任何前端 SELECT 读取，彻底杜绝 F12 抓包泄露暗号！）
create table if not exists public.carriage_secrets (
  carriage_id uuid primary key references public.carriages(id) on delete cascade,
  passcode text not null
);

alter table public.carriage_secrets enable row level security;

-- 仅车厢创建者可写入暗号；不设任何 SELECT 策略 = 任何人都无法通过 API 读取暗号！
drop policy if exists "secrets_insert_host" on public.carriage_secrets;
create policy "secrets_insert_host" on public.carriage_secrets
  for insert to authenticated
  with check (
    exists (
      select 1 from public.carriages c
      where c.id = carriage_secrets.carriage_id and c.host_user_id = auth.uid()
    )
  );

drop policy if exists "secrets_update_host" on public.carriage_secrets;
create policy "secrets_update_host" on public.carriage_secrets
  for update to authenticated
  using (
    exists (
      select 1 from public.carriages c
      where c.id = carriage_secrets.carriage_id and c.host_user_id = auth.uid()
    )
  );

-- 把旧表里已有的私密暗号自动迁入保险库，并清空旧字段
insert into public.carriage_secrets (carriage_id, passcode)
select id, trim(passcode) from public.carriages
where length(trim(coalesce(passcode, ''))) > 0
on conflict (carriage_id) do update set passcode = excluded.passcode;

update public.carriages set passcode = '' where length(trim(coalesce(passcode, ''))) > 0;

-- 3. 彻底加固私密小组与聊天记录权限：非成员不可见私密小组、不可读写小组消息
drop policy if exists "carriages_select" on public.carriages;
create policy "carriages_select" on public.carriages
  for select to authenticated
  using (
    is_public = true
    or host_user_id = auth.uid()
    or exists (
      select 1 from public.carriage_members cm
      where cm.carriage_id = carriages.id and cm.user_id = auth.uid()
    )
  );

drop policy if exists "messages_select" on public.carriage_messages;
create policy "messages_select" on public.carriage_messages
  for select to authenticated
  using (
    exists (
      select 1 from public.carriage_members cm
      where cm.carriage_id = carriage_messages.carriage_id and cm.user_id = auth.uid()
    )
  );

drop policy if exists "messages_insert_own" on public.carriage_messages;
create policy "messages_insert_own" on public.carriage_messages
  for insert to authenticated
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.carriage_members cm
      where cm.carriage_id = carriage_messages.carriage_id and cm.user_id = auth.uid()
    )
  );

-- 4. 服务端安全入组函数（仅在数据库内部比对暗号，外部永远无法探知暗号）
create or replace function public.join_carriage_secure(p_code text, p_passcode text default '')
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_room record;
  v_secret text;
  v_seat integer;
  v_existing integer;
begin
  if v_uid is null then
    raise exception '请先登录账号';
  end if;

  select * into v_room
  from public.carriages
  where upper(code) = upper(trim(coalesce(p_code, '')))
  limit 1;

  if not found then
    raise exception '未找到该车厢/小组，请检查 6 位邀请码';
  end if;

  select seat_no into v_existing
  from public.carriage_members
  where carriage_id = v_room.id and user_id = v_uid;

  if found then
    return jsonb_build_object('ok', true, 'carriageId', v_room.id, 'code', v_room.code);
  end if;

  select passcode into v_secret
  from public.carriage_secrets
  where carriage_id = v_room.id;

  if not v_room.is_public and length(trim(coalesce(v_secret, ''))) > 0 then
    if trim(coalesce(p_passcode, '')) <> trim(v_secret) then
      raise exception '入组暗号/密码不正确！请向小组发起人核对暗号';
    end if;
  end if;

  select coalesce(
    (
      select s from generate_series(1, v_room.max_seats) s
      where not exists (
        select 1 from public.carriage_members cm
        where cm.carriage_id = v_room.id and cm.seat_no = s
      )
      order by s asc
      limit 1
    ),
    0
  ) into v_seat;

  if v_seat = 0 then
    raise exception '该小组/车厢已满座';
  end if;

  insert into public.carriage_members (carriage_id, user_id, seat_no)
  values (v_room.id, v_uid, v_seat);

  insert into public.carriage_messages (carriage_id, user_id, type, content)
  values (v_room.id, v_uid, 'system', '登上了 ' || v_seat || ' 号座位');

  return jsonb_build_object('ok', true, 'carriageId', v_room.id, 'code', v_room.code);
end;
$$;

grant execute on function public.join_carriage_secure(text, text) to authenticated;
