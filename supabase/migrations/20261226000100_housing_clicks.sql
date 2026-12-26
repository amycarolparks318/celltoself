begin;
alter table public.desk_metrics
  drop constraint desk_metrics_metric_check,
  add constraint desk_metrics_metric_check check (metric in ('page', 'source', 'lead', 'updates', 'click'));

-- A click never increments a form, source or page counter.
create or replace function public.count_housing_click(action_name text)
returns void language sql security invoker set search_path = '' as $$
  insert into public.desk_metrics (metric, label)
  select 'click', action_name where action_name in ('directory', 'plan')
  on conflict (day, metric, label) do update set total = public.desk_metrics.total + 1;
$$;
revoke all on function public.count_housing_click(text) from public, anon, authenticated;
grant execute on function public.count_housing_click(text) to service_role;
notify pgrst, 'reload schema';
commit;
