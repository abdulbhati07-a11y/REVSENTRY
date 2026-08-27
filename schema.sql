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
  plan                  text,                     -- STARTER | GROWTH | SCALE
  subscription_status   text not null default 'none',
  alert_email           text,
  alert_phone           text
);

create table if not exists stores (
  id                    text primary key,
  user_id               text not null references users(id) on delete cascade,
  shop_domain           text not null unique,
  access_token          text,                     -- Shopify offline token
  installed_at          timestamptz,
  drop_threshold_pct    integer not null default 12
);

create index if not exists stores_user_id_idx on stores(user_id);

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

create index if not exists alerts_store_created_idx on alerts(store_id, created_at desc);
create index if not exists alerts_dedup_idx on alerts(store_id, metric, created_at desc);
