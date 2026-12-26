-- 个人工作台 · 云端设置表（一人一行，只许本人读写）
-- 用法：Supabase 控制台 → 左侧 SQL Editor → New query → 整段粘贴 → Run
-- 重复执行安全：建表带 if not exists，策略先 drop 再建

create table if not exists public.dash_settings (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.dash_settings enable row level security;

drop policy if exists dash_settings_select_own on public.dash_settings;
drop policy if exists dash_settings_insert_own on public.dash_settings;
drop policy if exists dash_settings_update_own on public.dash_settings;
drop policy if exists dash_settings_delete_own on public.dash_settings;

create policy dash_settings_select_own on public.dash_settings
  for select using (auth.uid() = user_id);

create policy dash_settings_insert_own on public.dash_settings
  for insert with check (auth.uid() = user_id);

create policy dash_settings_update_own on public.dash_settings
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy dash_settings_delete_own on public.dash_settings
  for delete using (auth.uid() = user_id);

grant select, insert, update, delete on public.dash_settings to authenticated;

comment on table public.dash_settings is '个人工作台设置（书签/倒计时/搜索引擎），一人一行 JSON';
