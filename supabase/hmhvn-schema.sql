-- Home Haven ZA owner dashboard: first-party clicks and real-user performance.
-- Run once in the dedicated Home Haven ZA Supabase project, or commit it and run
-- `supabase db push`. Never run this in a project that belongs to another app:
-- this schema is HMHVN-only and only HMHVN's own project should hold it.
--
-- Home Haven ZA project: hmhvn-analytics (ref vsuxusvkxvmlzteyidyx, sa-east-1).
-- That project is HMHVN's alone; every env var below points at it, never at a
-- database shared with another app.
-- Google Analytics supplies visitors, pageviews, sources and engagement; this
-- schema holds what GA cannot label for us (which button was clicked) plus the
-- Core Web Vitals samples.

create table if not exists public.hmhvn_events (
  id          bigserial primary key,
  created_at  timestamptz not null default now(),
  day         date        not null,
  type        text        not null check (type in ('pv', 'click', 'vitals')),
  visitor     text,
  path        text,
  label       text,
  referrer    text,
  country     text,
  device      text,
  lcp         integer,
  cls         numeric(8, 4),
  inp         integer,
  ttfb        integer
);

create index if not exists hmhvn_events_day_idx on public.hmhvn_events (day);
create index if not exists hmhvn_events_type_day_idx on public.hmhvn_events (type, day);
create index if not exists hmhvn_events_created_idx on public.hmhvn_events (created_at desc);

alter table public.hmhvn_events enable row level security;
-- Deliberately no policies: only the service role (server side) reads or writes.

create table if not exists public.hmhvn_rate (
  key          text primary key,
  window_start timestamptz not null,
  hits         integer     not null default 0
);

alter table public.hmhvn_rate enable row level security;

-- Sliding window counter for the beacon flood guard and the sign-in throttle.
create or replace function public.hmhvn_rate_hit(p_key text, p_window_seconds integer default 60)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_window timestamptz;
  v_hits   integer;
begin
  v_window := to_timestamp(
    floor(extract(epoch from now()) / greatest(p_window_seconds, 1)) * greatest(p_window_seconds, 1)
  );
  insert into public.hmhvn_rate (key, window_start, hits)
  values (p_key, v_window, 1)
  on conflict (key) do update
    set hits = case when public.hmhvn_rate.window_start = excluded.window_start then public.hmhvn_rate.hits + 1 else 1 end,
        window_start = excluded.window_start
  returning hits into v_hits;
  return v_hits;
end;
$$;

-- 120 days of history, which is what the dashboard states.
create or replace function public.hmhvn_prune(p_days integer default 120)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_removed integer;
begin
  delete from public.hmhvn_events
   where day < (now() at time zone 'Africa/Johannesburg')::date - p_days;
  get diagnostics v_removed = row_count;
  delete from public.hmhvn_rate where window_start < now() - interval '1 day';
  return v_removed;
end;
$$;

-- Everything the dashboard needs in one round trip.
create or replace function public.hmhvn_stats(p_days integer default 14)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
with cfg as (
  select least(90, greatest(7, coalesce(p_days, 14))) as n,
         (now() at time zone 'Africa/Johannesburg')::date as today
),
win as (
  select cfg.n, cfg.today, cfg.today - (cfg.n - 1) as start_day from cfg
),
daily as (
  select e.day,
         count(*) filter (where e.type = 'pv')::int as pageviews,
         count(distinct e.visitor) filter (where e.type = 'pv')::int as visitors,
         count(*) filter (where e.type = 'click')::int as clicks
    from public.hmhvn_events e
   where e.day >= (select start_day from win)
   group by e.day
),
series as (
  select coalesce(jsonb_agg(jsonb_build_object(
           'date', to_char(d.day, 'YYYY-MM-DD'),
           'pageviews', coalesce(daily.pageviews, 0),
           'visitors', coalesce(daily.visitors, 0),
           'clicks', coalesce(daily.clicks, 0)
         ) order by d.day), '[]'::jsonb) as rows
    from generate_series((select start_day from win), (select today from win), interval '1 day') as d(day)
    left join daily on daily.day = d.day::date
),
alltime as (
  select count(*) filter (where type = 'pv')::int as pageviews,
         count(distinct visitor)::int as visitors,
         count(*) filter (where type = 'click')::int as clicks
    from public.hmhvn_events
),
live as (
  select count(distinct visitor)::int as n
    from public.hmhvn_events
   where type = 'pv' and created_at > now() - interval '5 minutes'
),
lastseen as (
  select max(created_at) as ts from public.hmhvn_events
),
pages as (
  select coalesce(jsonb_agg(jsonb_build_object('name', t.name, 'count', t.n) order by t.n desc), '[]'::jsonb) as rows
    from (select path as name, count(*)::int as n
            from public.hmhvn_events
           where type = 'pv' and path is not null and day >= (select start_day from win)
           group by path
           order by n desc
           limit 8) t
),
clicks as (
  select coalesce(jsonb_agg(jsonb_build_object('name', t.name, 'count', t.n) order by t.n desc), '[]'::jsonb) as rows
    from (select label as name, count(*)::int as n
            from public.hmhvn_events
           where type = 'click' and label is not null and day >= (select start_day from win)
           group by label
           order by n desc
           limit 10) t
),
referrers as (
  select coalesce(jsonb_agg(jsonb_build_object('name', t.name, 'count', t.n) order by t.n desc), '[]'::jsonb) as rows
    from (select referrer as name, count(*)::int as n
            from public.hmhvn_events
           where type = 'pv' and referrer is not null and referrer <> '' and day >= (select start_day from win)
           group by referrer
           order by n desc
           limit 6) t
),
countries as (
  select coalesce(jsonb_agg(jsonb_build_object('name', t.name, 'count', t.n) order by t.n desc), '[]'::jsonb) as rows
    from (select country as name, count(*)::int as n
            from public.hmhvn_events
           where type = 'pv' and country is not null and day >= (select start_day from win)
           group by country
           order by n desc
           limit 6) t
),
devices as (
  select coalesce(jsonb_agg(jsonb_build_object('name', t.name, 'count', t.n) order by t.n desc), '[]'::jsonb) as rows
    from (select device as name, count(*)::int as n
            from public.hmhvn_events
           where type = 'pv' and device is not null and day >= (select start_day from win)
           group by device
           order by n desc
           limit 4) t
),
vitals as (
  select jsonb_build_object(
    'lcp', (select jsonb_build_object('p75', round(percentile_cont(0.75) within group (order by s.lcp)::numeric, 0), 'samples', count(*))
              from (select lcp from public.hmhvn_events where type = 'vitals' and lcp is not null order by created_at desc limit 2000) s),
    'cls', (select jsonb_build_object('p75', round(percentile_cont(0.75) within group (order by s.cls)::numeric, 3), 'samples', count(*))
              from (select cls from public.hmhvn_events where type = 'vitals' and cls is not null order by created_at desc limit 2000) s),
    'inp', (select jsonb_build_object('p75', round(percentile_cont(0.75) within group (order by s.inp)::numeric, 0), 'samples', count(*))
              from (select inp from public.hmhvn_events where type = 'vitals' and inp is not null order by created_at desc limit 2000) s),
    'ttfb', (select jsonb_build_object('p75', round(percentile_cont(0.75) within group (order by s.ttfb)::numeric, 0), 'samples', count(*))
              from (select ttfb from public.hmhvn_events where type = 'vitals' and ttfb is not null order by created_at desc limit 2000) s)
  ) as v
)
select jsonb_build_object(
  'days', (select n from win),
  'series', (select rows from series),
  'totals', (select jsonb_build_object('pageviews', pageviews, 'visitors', visitors, 'clicks', clicks) from alltime),
  'live', (select n from live),
  'lastSeen', (select ts from lastseen),
  'pages', (select rows from pages),
  'clicks', (select rows from clicks),
  'referrers', (select rows from referrers),
  'countries', (select rows from countries),
  'devices', (select rows from devices),
  'vitals', (select v from vitals)
);
$$;

revoke all on function public.hmhvn_stats(integer) from public;
revoke all on function public.hmhvn_prune(integer) from public;
revoke all on function public.hmhvn_rate_hit(text, integer) from public;

grant execute on function public.hmhvn_stats(integer) to service_role, postgres;
grant execute on function public.hmhvn_prune(integer) to service_role, postgres;
grant execute on function public.hmhvn_rate_hit(text, integer) to service_role, postgres;

grant select, insert on public.hmhvn_events to service_role;
grant select, insert, update, delete on public.hmhvn_rate to service_role;
grant usage, select on sequence public.hmhvn_events_id_seq to service_role;
