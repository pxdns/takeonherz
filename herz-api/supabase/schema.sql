-- Herz API schema. Run this whole file in the Supabase SQL editor.
-- Safe to re-run: every statement is idempotent.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- packages
-- ---------------------------------------------------------------------------
-- Flat columns mirror fields of the Herz package manifest (herz-package.json)
-- for indexing / filtering; `manifest` holds the verbatim manifest object.
-- Manifest keys are camelCase (platformTarget, resourceFolders, …); the columns
-- here are snake_case per SQL convention and mapped by the API.
create table if not exists packages (
  id              uuid primary key default gen_random_uuid(),
  package_name    text not null,          -- "namespace:name", e.g. ada:example_package
  package_version text not null,
  herz_version    text not null,
  uuid            text not null,          -- package uuid (manifest "uuid")
  authors         text[] not null default '{}',
  description     text[] not null default '{}',
  platform_target          text,          -- manifest.platformTarget,  e.g. eagler/1_8_8
  platform_target_version  text,          -- manifest.platformTargetVersion, e.g. u53
  platform_author          text,          -- manifest.platformAuthor
  resource_folders text[] not null default '{}',   -- manifest.resourceFolders
  dependencies    jsonb  not null default '{}',    -- manifest.dependencies { label: "uuid:version" }
  permissions     text[] not null default '{}',    -- manifest.permissions
  assets          jsonb  not null default '[]',    -- manifest.assets [{type,source,target}]
  download_url    text,                   -- public URL of the .hpckg artifact
  manifest        jsonb,                  -- verbatim herz-package.json
  published_by    uuid,
  published_at    timestamptz not null default now()
);

alter table packages add column if not exists published_by uuid;
alter table packages add column if not exists resource_folders text[] not null default '{}';
alter table packages add column if not exists dependencies jsonb not null default '{}';
alter table packages add column if not exists assets jsonb not null default '[]';

create unique index if not exists packages_name_version_idx
  on packages (package_name, package_version);
create index if not exists packages_uuid_idx on packages (uuid);
create index if not exists packages_platform_idx on packages (platform_target);
create index if not exists packages_name_fts_idx
  on packages using gin (to_tsvector('english', package_name));

alter table packages enable row level security;
drop policy if exists "Public read" on packages;
create policy "Public read" on packages for select using (true);
-- Writes go through the API with the service role key, which bypasses RLS.

-- ---------------------------------------------------------------------------
-- api_keys  (publish / delete credentials, one per author identity)
-- ---------------------------------------------------------------------------
create table if not exists api_keys (
  id            uuid primary key default gen_random_uuid(),
  author        text not null,
  key_prefix    text not null,
  key_hash      text not null unique,
  scopes        text[] not null default '{publish}',
  note          text,
  created_at    timestamptz not null default now(),
  last_used_at  timestamptz,
  revoked_at    timestamptz
);
create index if not exists api_keys_prefix_idx on api_keys (key_prefix);

alter table api_keys enable row level security;
-- No policies: anon/authenticated get nothing. Service role bypasses RLS.

-- ---------------------------------------------------------------------------
-- rate_limits  (token-bucket state; see check_rate_limit below)
-- ---------------------------------------------------------------------------
create table if not exists rate_limits (
  bucket      text primary key,
  tokens      integer not null,
  updated_at  timestamptz not null default now()
);

alter table rate_limits enable row level security;

-- Atomically consume one token from `p_bucket`. Returns true if allowed.
-- Capacity p_max, refilling one token every p_refill_seconds.
create or replace function check_rate_limit(
  p_bucket text,
  p_max integer,
  p_refill_seconds numeric
) returns boolean
language plpgsql
as $$
declare
  v_tokens  integer;
  v_updated timestamptz;
  v_refill  integer;
begin
  select tokens, updated_at into v_tokens, v_updated
  from rate_limits where bucket = p_bucket for update;

  if not found then
    insert into rate_limits (bucket, tokens, updated_at)
    values (p_bucket, p_max - 1, now())
    on conflict (bucket) do nothing;
    return true;
  end if;

  v_refill := floor(extract(epoch from (now() - v_updated)) / p_refill_seconds);
  if v_refill > 0 then
    v_tokens  := least(p_max, v_tokens + v_refill);
    v_updated := v_updated + make_interval(secs => v_refill * p_refill_seconds);
  end if;

  if v_tokens <= 0 then
    update rate_limits set tokens = v_tokens, updated_at = v_updated where bucket = p_bucket;
    return false;
  end if;

  update rate_limits set tokens = v_tokens - 1, updated_at = v_updated where bucket = p_bucket;
  return true;
end;
$$;

-- ---------------------------------------------------------------------------
-- builds  (compile jobs run by the GitHub Actions worker)
-- ---------------------------------------------------------------------------
create table if not exists builds (
  id            uuid primary key default gen_random_uuid(),
  platform      text not null,                    -- e.g. eagler/1_12_2
  subplatforms  text[] not null default '{}',     -- e.g. {teavm-js}
  packages      text[] not null default '{}',     -- {"uuid:version", ...}
  platform_dir  text,                             -- optional override, e.g. 1.12/Herz-1_12-Build
  gradle_task   text,                             -- optional override, default "build"
  artifact_glob text,                             -- optional override for artifact discovery
  status        text not null default 'queued',   -- queued|running|done|failed
  logs          text,
  artifact_url  text,
  error         text,
  requested_by  uuid,                             -- api_keys.id
  dispatched_at timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists builds_status_idx on builds (status);
create index if not exists builds_created_idx on builds (created_at desc);

alter table builds enable row level security;
drop policy if exists "Public read builds" on builds;
create policy "Public read builds" on builds for select using (true);

-- ---------------------------------------------------------------------------
-- storage buckets (public read, signed-URL writes)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('package-artifacts', 'package-artifacts', true)
on conflict (id) do update set public = true;

insert into storage.buckets (id, name, public)
values ('build-artifacts', 'build-artifacts', true)
on conflict (id) do update set public = true;
