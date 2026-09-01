-- Run this in the Supabase SQL editor to set up the packages table.

create extension if not exists "pgcrypto";

create table if not exists packages (
  id              uuid primary key default gen_random_uuid(),
  package_name    text not null,
  package_version text not null,
  herz_version    text not null,
  uuid            text not null,
  authors         text[] not null default '{}',
  description     text[] not null default '{}',
  platform_target          text,
  platform_target_version  text,
  platform_author          text,
  permissions     text[] not null default '{}',
  download_url    text,
  manifest        jsonb,
  published_at    timestamptz not null default now()
);

-- Prevent duplicate name+version pairs
create unique index if not exists packages_name_version_idx
  on packages (package_name, package_version);

-- Fast lookup by herz uuid
create index if not exists packages_uuid_idx on packages (uuid);

-- Search by platform
create index if not exists packages_platform_idx on packages (platform_target);

-- Full-text search on package name
create index if not exists packages_name_fts_idx
  on packages using gin (to_tsvector('english', package_name));

-- Enable Row Level Security but allow all reads; writes are service-role only.
alter table packages enable row level security;

create policy "Public read" on packages
  for select using (true);

-- Inserts/updates/deletes are blocked for anon/authenticated roles.
-- The API uses the service role key, which bypasses RLS.
