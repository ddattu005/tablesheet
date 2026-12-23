-- TableSheet Supabase Postgres Schema
-- Run this once in the Supabase SQL Editor.
-- Zero AI tables, embeddings, or vectors. Strictly event operations records.

create extension if not exists "pgcrypto";

create table if not exists public.beo_events (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  beo_number text unique not null,
  venue_name text not null default 'The Conservatory House',
  event_name text not null,
  client_name text not null,
  client_company text not null default '',
  client_email text not null default '',
  event_date date not null,
  start_time text not null default '18:00',
  end_time text not null default '22:00',
  room_name text not null,
  room_setup text not null default '',
  av_notes text not null default '',
  expected_guests integer not null default 50,
  guaranteed_guests integer,
  currency text not null default 'USD',
  deposit_percent integer not null default 25,
  deposit_status text not null default 'pending'
    check (deposit_status in ('not_required', 'pending', 'held_stripe', 'held_demo')),
  deposit_paid_at timestamptz,
  deposit_reference text,
  status text not null default 'awaiting_client'
    check (status in ('draft', 'awaiting_client', 'changes_requested', 'approved_locked')),
  version integer not null default 1,
  menu_options jsonb not null default '[]'::jsonb,
  dietary_entries jsonb not null default '[]'::jsonb,
  timeline_items jsonb not null default '[]'::jsonb,
  floor_plan jsonb not null default '{"version":1,"room":{"w":20,"h":14},"items":[]}'::jsonb,
  client_notes text not null default '',
  approved_by text,
  approved_at timestamptz,
  last_change_summary text not null default 'Initial BEO created',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.beo_revisions (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.beo_events(id) on delete cascade,
  version integer not null,
  actor text not null check (actor in ('claude_mcp', 'venue_manager', 'client_host')),
  actor_name text not null,
  summary text not null,
  changed_fields jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_beo_events_slug on public.beo_events(slug);
create index if not exists idx_beo_events_event_date on public.beo_events(event_date asc);
create index if not exists idx_beo_revisions_event_id on public.beo_revisions(event_id, version desc);

-- Idempotent migration for existing deployments:
alter table public.beo_events add column if not exists deposit_percent integer not null default 25;
alter table public.beo_events add column if not exists deposit_status text not null default 'pending';
alter table public.beo_events add column if not exists deposit_paid_at timestamptz;
alter table public.beo_events add column if not exists deposit_reference text;
alter table public.beo_events add column if not exists floor_plan jsonb not null default '{"version":1,"room":{"w":20,"h":14},"items":[]}'::jsonb;

-- Note for quick setup:
-- TableSheet server routes connect using SUPABASE_SERVICE_ROLE_KEY,
-- which bypasses RLS safely on the server side.
-- If you prefer explicit policies while testing with anon key, uncomment below:
-- alter table public.beo_events enable row level security;
-- alter table public.beo_revisions enable row level security;
-- create policy "service_all_events" on public.beo_events for all using (true) with check (true);
-- create policy "service_all_revisions" on public.beo_revisions for all using (true) with check (true);
