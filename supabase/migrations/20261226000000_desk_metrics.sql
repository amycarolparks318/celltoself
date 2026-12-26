begin;

-- One daily total per label. No individual visit, message or account records.
create table public.desk_metrics (
  day date not null default (now() at time zone 'utc')::date,
  metric text not null check (metric in ('page', 'source', 'lead', 'updates')),
  label text not null check (length(label) between 1 and 180),
  total integer not null default 1 check (total > 0),
  primary key (day, metric, label)
);
alter table public.desk_metrics enable row level security;
revoke all on public.desk_metrics from public, anon, authenticated;
grant select on public.desk_metrics to authenticated;
create policy "Writing desk admins can read aggregate metrics"
  on public.desk_metrics for select to authenticated
  using (exists (select 1 from public.blog_admins where user_id = (select auth.uid())));

create function public.count_desk_activity(page_path text, source_group text, lead_kind text, wants_updates boolean)
returns void language sql security invoker set search_path = '' as $$
  insert into public.desk_metrics (metric, label)
    select metric, label from (values
      ('page', page_path), ('source', source_group), ('lead', lead_kind),
      ('updates', case when wants_updates then 'Email updates' end)
    ) as counts(metric, label) where label is not null
  on conflict (day, metric, label) do update set total = public.desk_metrics.total + 1;
$$;
revoke all on function public.count_desk_activity(text,text,text,boolean) from public, anon, authenticated;
grant execute on function public.count_desk_activity(text,text,text,boolean) to service_role;
grant select, insert, update on public.desk_metrics to service_role;

-- Return one row per day so the REST row limit cannot truncate a busy month.
create function public.desk_report(period_days integer)
returns table(day date, pages jsonb, sources jsonb, leads jsonb, updates integer)
language sql stable security invoker set search_path = '' as $$
  select m.day,
    jsonb_object_agg(m.label, m.total) filter (where m.metric = 'page'),
    jsonb_object_agg(m.label, m.total) filter (where m.metric = 'source'),
    jsonb_object_agg(m.label, m.total) filter (where m.metric = 'lead'),
    coalesce(max(m.total) filter (where m.metric = 'updates'), 0)
  from public.desk_metrics m
  where m.day between (now() at time zone 'utc')::date - (least(period_days, 90) - 1)
    and (now() at time zone 'utc')::date
  group by m.day order by m.day;
$$;
revoke all on function public.desk_report(integer) from public, anon;
grant execute on function public.desk_report(integer) to authenticated;
notify pgrst, 'reload schema';
commit;
