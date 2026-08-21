create table if not exists public.lanji_snapshots (
  user_id uuid primary key references auth.users(id) on delete cascade,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.lanji_snapshots enable row level security;

revoke all on table public.lanji_snapshots from anon, authenticated;
grant select, insert, update, delete on table public.lanji_snapshots to authenticated;

create policy "Users can read their own Lanji snapshot"
  on public.lanji_snapshots
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can create their own Lanji snapshot"
  on public.lanji_snapshots
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own Lanji snapshot"
  on public.lanji_snapshots
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own Lanji snapshot"
  on public.lanji_snapshots
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);
