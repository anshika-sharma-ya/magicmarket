-- Idempotent: scripts/migrate.ts runs this file on every deploy.
create extension if not exists vector;

-- array_to_string is only STABLE, which a generated column refuses; joining text with a space is safe to mark IMMUTABLE.
create or replace function words(text[]) returns text language sql immutable as $$ select array_to_string($1, ' ') $$;

create table if not exists listings (
  id           text primary key,            -- "<workspace>/<product>", same as the api.market URL path
  workspace    text not null,
  slug         text not null,
  title        text not null,
  description  text not null default '',
  categories   text[] not null default '{}',
  tags         text[] not null default '{}',
  rating       real,
  review_count int not null default 0,
  total_calls  bigint not null default 0,
  subscribers  int not null default 0,
  text_hash    text not null,
  embedded_hash text,                       -- text_hash when the embedding was made
  embedding    vector(384),
  search_tsv   tsvector generated always as (
    setweight(to_tsvector('english', title), 'A') ||
    setweight(to_tsvector('english', words(tags) || ' ' || words(categories)), 'B') ||
    setweight(to_tsvector('english', description), 'C')
  ) stored,
  crawled_at   timestamptz not null default now()
);
alter table listings add column if not exists seller_updated_at timestamptz; -- product.updatedAt on api.market
alter table listings add column if not exists niche_rank int; -- see refreshNicheRanks in lib/search.ts
alter table listings add column if not exists api_prefix text; -- gateway path segment, often differs from slug
create index if not exists listings_tsv on listings using gin (search_tsv);
create index if not exists listings_embedding on listings using hnsw (embedding vector_cosine_ops);

create table if not exists endpoints (
  listing_id text not null references listings(id) on delete cascade,
  method     text not null,
  path       text not null,
  primary key (listing_id, method, path)
);

create table if not exists plans (
  listing_id     text not null references listings(id) on delete cascade,
  name           text not null,
  monthly_usd    numeric not null default 0,
  included_calls bigint not null default 0,
  per_call_usd   numeric,                   -- price of each call past the included ones; null = hard limit
  primary key (listing_id, name)
);

create table if not exists activity_snapshots (
  listing_id  text not null references listings(id) on delete cascade,
  day         date not null default current_date,
  total_calls bigint not null,
  subscribers int not null,
  primary key (listing_id, day)
);

create table if not exists probe_targets (
  id         serial primary key,
  listing_id text not null references listings(id) on delete cascade,
  method     text not null default 'GET',
  url        text not null,                 -- full gateway URL, checked by hand in the API playground first
  body       jsonb,
  cost_usd   numeric not null default 0,    -- what one call costs us; 0 on a free plan
  enabled    boolean not null default true
);

create table if not exists probes (
  target_id  int not null references probe_targets(id) on delete cascade,
  at         timestamptz not null default now(),
  status     int,
  latency_ms int,
  ok         boolean not null,
  error      text
);
create index if not exists probes_target_at on probes (target_id, at desc);

-- Health per listing. Thresholds mirror docs/ARCHITECTURE.md.
-- Query embeddings, cached so repeat queries skip the model.
create table if not exists query_cache (
  q text primary key,
  embedding vector(384) not null,
  created_at timestamptz not null default now()
);

-- API.market's own uptime monitors (status.api.market), refreshed hourly by scripts/status.ts.
create table if not exists status_monitors (
  monitor_id int primary key,
  name text not null,
  up_24h numeric,
  last_status int,
  last_at timestamptz,
  seen_at timestamptz not null default now()
);

drop view if exists listing_health;
create view listing_health as
with act as (
  select listing_id,
         coalesce(max(day) filter (where grew), min(day)) as last_growth,  -- never grew: count from first sight
         count(*) as days,
         bool_or(grew) as grew_ever,
         min(day) as first_day
  from (
    select listing_id, day,
           total_calls > lag(total_calls) over (partition by listing_id order by day) as grew
    from activity_snapshots
  ) s
  group by listing_id
),
pr as (
  select t.listing_id,
         count(*) as runs,
         avg(p.ok::int) as success_rate,
         percentile_cont(0.5) within group (order by p.latency_ms) as median_ms
  from probes p join probe_targets t on t.id = p.target_id
  where p.at > now() - interval '7 days'
  group by t.listing_id
),
-- shortcut: monitor names look like "/workspace/api-prefix/path" or a bare slug; matched by
-- workspace + api prefix, workspace/slug, or slug alone. Add a mapping table if a monitor lands on the wrong listing.
km as (
  select l.id as listing_id, min(m.up_24h) as up_24h, bool_or(m.last_status = 0) as down
  from status_monitors m
  join listings l on l.id = split_part(ltrim(m.name, '/'), '/', 1) || '/' || split_part(ltrim(m.name, '/'), '/', 2)
                  or (l.workspace = split_part(ltrim(m.name, '/'), '/', 1) and l.api_prefix = split_part(ltrim(m.name, '/'), '/', 2))
                  or (position('/' in m.name) = 0 and l.slug = m.name)
  group by l.id
)
select l.id as listing_id,
       act.last_growth,
       pr.runs as probe_runs,
       pr.success_rate,
       pr.median_ms,
       km.up_24h as status_up_24h,
       case
         when km.down then 'red'
         when km.up_24h < 0.95 then 'red'
         when km.up_24h < 0.99 then 'amber'
         when pr.runs > 0 and pr.success_rate < 0.95 then 'red'
         when pr.runs > 0 and pr.success_rate < 0.99 then 'amber'
         -- a live uptime monitor that is passing beats activity guesses
         when km.listing_id is not null then 'green'
         -- most listings get a handful of calls a month, so a listing with no new calls yet is only
         -- judged once it has been watched for a week
         when coalesce(pr.runs, 0) = 0 and (coalesce(act.days, 0) < 2
              or (not coalesce(act.grew_ever, false) and act.first_day > current_date - 7)) then 'unknown'
         when act.last_growth < current_date - 30 then 'red'
         when act.last_growth < current_date - 7 then 'amber'
         else 'green'
       end as light,
       coalesce(pr.runs, 0) = 0 and km.listing_id is null as activity_only
from listings l
left join act on act.listing_id = l.id
left join pr on pr.listing_id = l.id
left join km on km.listing_id = l.id;

-- Counts only, per day and source (web, api, mcp:<tool>); no queries, IPs or users are stored.
create table if not exists usage_daily (
  day    date not null default current_date,
  source text not null,
  hits   int  not null default 0,
  primary key (day, source)
);
