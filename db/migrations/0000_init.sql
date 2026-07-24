-- GMBVault initial schema. Isolated in the `gmbvault` schema; functions/triggers
-- in `gmbvault_private`. Applied via Supabase MCP (owner: postgres).

create schema if not exists gmbvault;
create schema if not exists gmbvault_private;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table if not exists gmbvault.users (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  email_normalized text not null unique,
  password_hash text,
  name text not null,
  session_version integer not null default 1,
  created_at timestamptz not null default now()
);

create table if not exists gmbvault.orgs (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  plan text not null default 'free',
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists gmbvault.memberships (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references gmbvault.users(id) on delete cascade,
  org_id uuid not null references gmbvault.orgs(id) on delete cascade,
  role text not null default 'owner',
  created_at timestamptz not null default now(),
  constraint memberships_user_org_uq unique (user_id, org_id)
);

create table if not exists gmbvault.profiles (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references gmbvault.orgs(id) on delete cascade,
  external_location_id text not null,
  name text not null,
  address text not null,
  phone text,
  website text,
  primary_category text not null,
  categories jsonb not null default '[]'::jsonb,
  status text not null default 'active',
  timezone text not null default 'America/New_York',
  schedule_preset text not null default 'daily',
  schedule_cron text,
  retention_days integer not null default 365,
  next_capture_at timestamptz,
  notify_prefs jsonb not null default '{"email":true,"critical":true}'::jsonb,
  connected_at timestamptz not null default now(),
  constraint profiles_org_location_uq unique (org_id, external_location_id)
);
create index if not exists profiles_org_idx on gmbvault.profiles(org_id);

create table if not exists gmbvault.snapshots (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references gmbvault.profiles(id) on delete cascade,
  sequence integer not null,
  schema_version integer not null default 1,
  evidence_version integer not null default 1,
  kind text not null default 'scheduled',
  run_id uuid,
  captured_started_at timestamptz not null,
  captured_finished_at timestamptz not null,
  source text not null default 'simulated',
  connector_version text not null,
  state jsonb not null,
  evidence_body jsonb not null,
  rating numeric,
  review_count integer not null default 0,
  photo_count integer not null default 0,
  completeness text not null default 'complete',
  content_hash text not null,
  previous_hash text,
  signature text not null,
  signature_algorithm text not null default 'HMAC-SHA256',
  signing_key_id text not null,
  taken_at timestamptz not null default now(),
  constraint snapshots_profile_seq_uq unique (profile_id, sequence),
  constraint snapshots_run_uq unique (run_id)
);
create index if not exists snapshots_profile_idx on gmbvault.snapshots(profile_id, sequence);

create table if not exists gmbvault.capture_results (
  id uuid primary key default gen_random_uuid(),
  snapshot_id uuid not null references gmbvault.snapshots(id) on delete cascade,
  resource_type text not null,
  completeness text not null,
  item_count integer not null default 0,
  page_count integer not null default 1,
  raw_digest text not null,
  error text,
  constraint capture_results_snap_type_uq unique (snapshot_id, resource_type)
);

create table if not exists gmbvault.snapshot_reviews (
  id uuid primary key default gen_random_uuid(),
  snapshot_id uuid not null references gmbvault.snapshots(id) on delete cascade,
  external_review_id text not null,
  author_name text not null,
  rating integer not null,
  text text,
  google_created_at timestamptz,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);
create index if not exists snapshot_reviews_snap_idx on gmbvault.snapshot_reviews(snapshot_id);

create table if not exists gmbvault.changes (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references gmbvault.profiles(id) on delete cascade,
  from_snapshot_id uuid,
  to_snapshot_id uuid not null,
  entity_type text not null,
  external_entity_id text,
  type text not null,
  field_path text,
  before jsonb,
  after jsonb,
  severity text not null default 'info',
  fingerprint text not null,
  detected_at timestamptz not null default now(),
  constraint changes_transition_fp_uq unique (from_snapshot_id, to_snapshot_id, fingerprint)
);
create index if not exists changes_profile_idx on gmbvault.changes(profile_id, detected_at);

create table if not exists gmbvault.incidents (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references gmbvault.orgs(id) on delete cascade,
  profile_id uuid not null references gmbvault.profiles(id) on delete cascade,
  type text not null,
  status text not null default 'open',
  title text not null,
  baseline_snapshot_id uuid,
  incident_snapshot_id uuid,
  detected_at timestamptz not null default now(),
  resolved_at timestamptz,
  created_by uuid,
  created_at timestamptz not null default now()
);
create index if not exists incidents_org_idx on gmbvault.incidents(org_id);
create index if not exists incidents_profile_idx on gmbvault.incidents(profile_id);

create table if not exists gmbvault.alerts (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references gmbvault.orgs(id) on delete cascade,
  profile_id uuid not null references gmbvault.profiles(id) on delete cascade,
  change_id uuid,
  incident_id uuid,
  level text not null default 'info',
  message text not null,
  dedupe_key text not null,
  read_at timestamptz,
  emailed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint alerts_org_dedupe_uq unique (org_id, dedupe_key)
);
create index if not exists alerts_org_idx on gmbvault.alerts(org_id, created_at);

create table if not exists gmbvault.email_outbox (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references gmbvault.orgs(id) on delete cascade,
  "to" text not null,
  subject text not null,
  body text not null,
  status text not null default 'queued',
  dedupe_key text not null,
  attempts integer not null default 0,
  next_attempt_at timestamptz,
  last_error text,
  provider_message_id text,
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  constraint email_outbox_org_dedupe_uq unique (org_id, dedupe_key)
);

create table if not exists gmbvault.packets (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references gmbvault.orgs(id) on delete cascade,
  profile_id uuid not null references gmbvault.profiles(id) on delete cascade,
  incident_id uuid,
  title text not null,
  cover_letter text not null default '',
  status text not null default 'draft',
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists gmbvault.packet_snapshots (
  packet_id uuid not null references gmbvault.packets(id) on delete cascade,
  snapshot_id uuid not null references gmbvault.snapshots(id) on delete cascade,
  position integer not null default 0,
  primary key (packet_id, snapshot_id)
);

create table if not exists gmbvault.packet_changes (
  packet_id uuid not null references gmbvault.packets(id) on delete cascade,
  change_id uuid not null references gmbvault.changes(id) on delete cascade,
  position integer not null default 0,
  primary key (packet_id, change_id)
);

create table if not exists gmbvault.packet_versions (
  id uuid primary key default gen_random_uuid(),
  packet_id uuid not null references gmbvault.packets(id) on delete cascade,
  version integer not null,
  manifest jsonb not null,
  content_hash text not null,
  render_template_version text not null default 'v1',
  cover_letter text not null default '',
  created_at timestamptz not null default now(),
  constraint packet_versions_packet_version_uq unique (packet_id, version)
);

create table if not exists gmbvault.share_links (
  id uuid primary key default gen_random_uuid(),
  packet_version_id uuid not null references gmbvault.packet_versions(id) on delete cascade,
  token_hash text not null unique,
  created_by uuid,
  expires_at timestamptz,
  revoked_at timestamptz,
  last_viewed_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists gmbvault.api_keys (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references gmbvault.orgs(id) on delete cascade,
  hashed_key text not null unique,
  prefix text not null unique,
  label text not null,
  scopes jsonb not null default '["read"]'::jsonb,
  created_by uuid,
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  expires_at timestamptz,
  revoked_at timestamptz
);

create table if not exists gmbvault.org_invites (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references gmbvault.orgs(id) on delete cascade,
  email_normalized text not null,
  role text not null default 'viewer',
  token_hash text not null unique,
  created_by uuid,
  expires_at timestamptz,
  accepted_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists gmbvault.org_settings (
  org_id uuid primary key references gmbvault.orgs(id) on delete cascade,
  timezone text not null default 'America/New_York',
  schedule_preset text not null default 'daily',
  default_retention_days integer not null default 365,
  notify_prefs jsonb not null default '{"email":true,"critical":true}'::jsonb,
  email_delivery_mode text not null default 'outbox'
);

create table if not exists gmbvault.cron_dispatch_runs (
  id uuid primary key default gen_random_uuid(),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  status text not null default 'running',
  profiles_considered integer not null default 0,
  profiles_run integer not null default 0,
  error text
);

create table if not exists gmbvault.diff_runs (
  id uuid primary key default gen_random_uuid(),
  from_snapshot_id uuid,
  to_snapshot_id uuid not null,
  status text not null,
  suppression_reason text,
  incomplete_resources jsonb not null default '[]'::jsonb,
  error_message text,
  created_at timestamptz not null default now()
);

create table if not exists gmbvault.snapshot_runs (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references gmbvault.profiles(id) on delete cascade,
  org_id uuid not null references gmbvault.orgs(id) on delete cascade,
  idempotency_key text not null unique,
  trigger text not null default 'manual',
  requested_by uuid,
  scheduled_for timestamptz,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  status text not null default 'running',
  items_backed_up integer not null default 0,
  error text
);

create table if not exists gmbvault.snapshot_purge_events (
  id uuid primary key default gen_random_uuid(),
  org_id_copy uuid,
  profile_id_copy uuid,
  reason text not null,
  request_id text not null unique,
  actor_user_id uuid,
  snapshot_count integer not null default 0,
  first_sequence integer,
  last_sequence integer,
  first_hash text,
  last_hash text,
  signature text,
  signing_key_id text,
  created_at timestamptz not null default now()
);

create table if not exists gmbvault.seed_state (
  dataset text primary key,
  version integer not null default 1,
  active_org_id uuid,
  reset_generation integer not null default 0,
  applied_at timestamptz not null default now(),
  last_reset_at timestamptz
);

-- ---------------------------------------------------------------------------
-- Append-only enforcement on snapshots (evidence integrity)
-- ---------------------------------------------------------------------------
create or replace function gmbvault_private.guard_snapshot_mutation()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if tg_op = 'DELETE'
     and current_setting('gmbvault.purge_mode', true) = 'demo-reset'
     and current_user = 'postgres' then
    return old;
  end if;
  raise exception 'gmbvault.snapshots are append-only (attempted %)', tg_op using errcode = '55000';
end;
$$;

drop trigger if exists snapshots_append_only on gmbvault.snapshots;
create trigger snapshots_append_only
before update or delete on gmbvault.snapshots
for each row execute function gmbvault_private.guard_snapshot_mutation();

create or replace function gmbvault_private.reject_truncate()
returns trigger language plpgsql as $$
begin
  raise exception 'gmbvault.snapshots cannot be truncated' using errcode = '55000';
end;
$$;

drop trigger if exists snapshots_no_truncate on gmbvault.snapshots;
create trigger snapshots_no_truncate
before truncate on gmbvault.snapshots
for each statement execute function gmbvault_private.reject_truncate();

-- ---------------------------------------------------------------------------
-- Audited demo-reset purge (SECURITY DEFINER, owner: postgres)
-- ---------------------------------------------------------------------------
create or replace function gmbvault_private.purge_demo_data(p_request_id text, p_actor uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid;
  v_count integer;
  v_first integer;
  v_last integer;
begin
  select active_org_id into v_org from gmbvault.seed_state where dataset = 'demo-v1';
  if v_org is null then
    v_org := '22222222-2222-4222-8222-222222222222';
  end if;

  perform 1 from gmbvault.orgs where id = v_org and is_demo = true;
  if not found then
    raise exception 'refusing to purge non-demo org %', v_org;
  end if;

  perform pg_advisory_xact_lock(hashtext('gmbvault-demo-purge'));
  perform set_config('gmbvault.purge_mode', 'demo-reset', true);

  select count(*), min(s.sequence), max(s.sequence)
    into v_count, v_first, v_last
    from gmbvault.snapshots s
    join gmbvault.profiles p on p.id = s.profile_id
   where p.org_id = v_org;

  insert into gmbvault.snapshot_purge_events(org_id_copy, reason, request_id, actor_user_id, snapshot_count, first_sequence, last_sequence)
    values (v_org, 'demo-reset', p_request_id, p_actor, coalesce(v_count, 0), v_first, v_last)
    on conflict (request_id) do nothing;

  delete from gmbvault.diff_runs dr
    using gmbvault.snapshots s
    join gmbvault.profiles p on p.id = s.profile_id
   where dr.to_snapshot_id = s.id and p.org_id = v_org;

  delete from gmbvault.packets where org_id = v_org;
  delete from gmbvault.alerts where org_id = v_org;
  delete from gmbvault.incidents where org_id = v_org;
  delete from gmbvault.email_outbox where org_id = v_org;
  delete from gmbvault.api_keys where org_id = v_org;
  delete from gmbvault.org_invites where org_id = v_org;
  delete from gmbvault.snapshot_runs where org_id = v_org;
  -- profiles cascade to snapshots (allowed under purge_mode), capture_results, snapshot_reviews, changes
  delete from gmbvault.profiles where org_id = v_org;

  update gmbvault.seed_state
     set last_reset_at = now(), reset_generation = reset_generation + 1
   where dataset = 'demo-v1';
end;
$$;

-- ---------------------------------------------------------------------------
-- Restricted runtime role. The app connects as gmbvault_app (never postgres),
-- so it physically cannot UPDATE/DELETE evidence tables.
-- ---------------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'gmbvault_app') then
    create role gmbvault_app login password 'n8wxHyxmHxWk49JQqLqfnH3HWcw1'
      noinherit nosuperuser nocreatedb nocreaterole noreplication nobypassrls;
  else
    alter role gmbvault_app with login password 'n8wxHyxmHxWk49JQqLqfnH3HWcw1';
  end if;
end
$$;

grant usage on schema gmbvault to gmbvault_app;
grant usage on schema gmbvault_private to gmbvault_app;
grant select, insert, update, delete on all tables in schema gmbvault to gmbvault_app;

-- Evidence / immutable tables: read + append only (no update/delete/truncate)
revoke update, delete, truncate on gmbvault.snapshots from gmbvault_app;
revoke update, delete, truncate on gmbvault.capture_results from gmbvault_app;
revoke update, delete, truncate on gmbvault.snapshot_reviews from gmbvault_app;
revoke update, delete, truncate on gmbvault.packet_versions from gmbvault_app;
revoke update, delete, truncate on gmbvault.snapshot_purge_events from gmbvault_app;

grant execute on function gmbvault_private.purge_demo_data(text, uuid) to gmbvault_app;
revoke all on function gmbvault_private.purge_demo_data(text, uuid) from public;

-- Future tables default to no access for gmbvault_app unless granted explicitly.
