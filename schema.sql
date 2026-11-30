-- REVSENTRY — Postgres schema
-- Mirrors the domain model in lib/server/types.ts. Apply this to your database
-- (Neon, Supabase, RDS, etc.) when migrating off the local JSON file store:
--
--   psql "$DATABASE_URL" -f schema.sql
--
-- The repository API in lib/server/db.ts is intentionally narrow so an async
-- Postgres adapter can back these tables without changing any callers' shapes.

create table if not exists users (
  id                    text primary key,
  email                 text not null unique,
  password_hash         text not null,           -- scrypt `salt:hash` (hex)
  store_name            text not null,
  created_at            timestamptz not null default now(),
  stripe_customer_id    text unique,
  paddle_customer_id    text unique,
  plan                  text,                     -- STARTER | GROWTH | SCALE
  subscription_status   text not null default 'none',
  alert_email           text,
  alert_phone           text
);

-- A database created before Paddle billing already has the users table, and
-- `create table if not exists` is a no-op on a table that exists — so the column
-- above would never appear. This adds it in place; `if not exists` makes re-running
-- schema.sql safe, which matters because that is how the file is meant to be applied.
alter table users add column if not exists paddle_customer_id text unique;

create table if not exists stores (
  id                    text primary key,
  user_id               text not null references users(id) on delete cascade,
  shop_domain           text not null unique,
  access_token          text,                     -- Shopify offline token (expiring)
  refresh_token         text,                     -- renews it; rotates on every use
  token_expires_at      timestamptz,              -- when access_token stops working
  installed_at          timestamptz,
  drop_threshold_pct    integer not null default 12
);

-- Shopify retired non-expiring offline access tokens and the Admin API now
-- refuses them outright, so these two columns are what keep ingestion alive: the
-- access token lasts about an hour and the refresh token renews it for 90 days.
-- A database created before them already has stores rows, and `create table if
-- not exists` is a no-op on a table that exists — so they are added in place.
--
-- A row with neither set holds a pre-migration permanent token, which Shopify
-- rejects. Nothing can upgrade it in place; its merchant has to reconnect.
alter table stores add column if not exists refresh_token text;
alter table stores add column if not exists token_expires_at timestamptz;

create index if not exists stores_user_id_idx on stores(user_id);

alter table stores add column if not exists currency text;
alter table stores add column if not exists time_zone text;
alter table stores add column if not exists last_synced_at timestamptz;
alter table stores add column if not exists sync_error text;

-- One aggregated day of store metrics. (store_id, date) is unique so ingestion
-- can upsert idempotently.
create table if not exists metric_points (
  store_id      text not null references stores(id) on delete cascade,
  date          date not null,                    -- YYYY-MM-DD
  revenue       numeric not null default 0,
  orders        integer not null default 0,
  refunds       integer not null default 0,
  refund_amount numeric not null default 0,
  sessions      integer,
  ad_spend      numeric,
  primary key (store_id, date)
);

create table if not exists alerts (
  id             text primary key,
  store_id       text not null references stores(id) on delete cascade,
  created_at     timestamptz not null default now(),
  metric         text not null,
  current_value  numeric not null,
  baseline_value numeric not null,
  delta_pct      numeric not null,
  severity       text not null,                    -- info | warn | critical
  cause          text,
  confidence     integer,
  action         text,
  channels_sent  text[] not null default '{}'
);

alter table metric_points add column if not exists conversion_rate numeric;

create index if not exists alerts_store_created_idx on alerts(store_id, created_at desc);
alter table alerts add column if not exists analysis_source text;
create index if not exists alerts_dedup_idx on alerts(store_id, metric, created_at desc);

-- Fixed-window rate limiting for the public auth endpoints. One row per
-- (bucket, window); a bucket is a non-secret identifier such as
-- 'login:<ip>:<email>' or 'signup:<ip>'. Passwords and other credentials are
-- never stored here. The service_role key bypasses RLS like the other tables.
--
-- `window_start` rows accumulate over time; they can be swept by the existing
-- daily cron (DELETE FROM rate_limits WHERE window_start < now() - interval '1 day').
create table if not exists rate_limits (
  bucket        text not null,
  window_start  timestamptz not null,
  count         integer not null default 0,
  primary key (bucket, window_start)
);

create index if not exists rate_limits_window_idx on rate_limits(window_start);

-- Atomic fixed-window bump: increments the counter and returns the new value in
-- a single statement. This is what makes the limiter correct across serverless
-- instances — two concurrent requests cannot both read a below-limit count and
-- both proceed, because the read-modify-write happens inside Postgres. Callers
-- must go through this function rather than read-then-write.
create or replace function bump_rate_limit(
  p_key          text,
  p_window_start timestamptz
) returns integer
language sql
as $$
  insert into rate_limits (bucket, window_start, count)
  values (p_key, p_window_start, 1)
  on conflict (bucket, window_start)
    do update set count = rate_limits.count + 1
  returning count;
$$;
