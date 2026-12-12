begin;

create table public.blog_admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

create table public.blog_workspace (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid() references auth.users (id),
  kind text not null check (kind in ('idea', 'draft')),
  title text not null check (char_length(btrim(title)) between 1 and 200),
  body text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.blog_admins enable row level security;
alter table public.blog_workspace enable row level security;

revoke all on public.blog_admins, public.blog_workspace from anon, authenticated;
grant select on public.blog_admins to authenticated;
grant select, insert, update on public.blog_workspace to authenticated;

create policy "Read own admin membership"
  on public.blog_admins for select to authenticated
  using (user_id = (select auth.uid()));

create policy "Admins can read their writing"
  on public.blog_workspace for select to authenticated
  using (author_id in (select user_id from public.blog_admins));

create policy "Admins can save their writing"
  on public.blog_workspace for insert to authenticated
  with check (author_id in (select user_id from public.blog_admins));

create policy "Admins can edit their writing"
  on public.blog_workspace for update to authenticated
  using (author_id in (select user_id from public.blog_admins))
  with check (author_id in (select user_id from public.blog_admins));

create function public.touch_blog_workspace()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger blog_workspace_updated
  before update on public.blog_workspace
  for each row execute function public.touch_blog_workspace();

commit;
