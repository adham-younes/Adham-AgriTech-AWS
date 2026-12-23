-- =============================================================================
-- Migration 20261223000005: Legacy-compatible application schema
-- =============================================================================
-- The original Adham AgriTech application was written against the legacy
-- public schema (profiles / tenants / memberships / farms / fields / ...).
-- The first generation of migrations (0002-0004) provisioned a new normalized
-- domain schema that the application never referenced. This migration replaces
-- it with the schema the application actually uses, so the same code that ran
-- on Supabase runs against the Amplify Gen 3 managed PostgreSQL backend.
--
-- All tables are created idempotently. Access is enforced by the application
-- layer (cookie/JWT sessions + explicit tenant/user filters) because the
-- server connects through the Amplify admin role which bypasses RLS.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Remove the unused first-generation domain tables
-- -----------------------------------------------------------------------------
drop table if exists
  public.usage_records,
  public.subscriptions,
  public.audit_logs,
  public.processing_jobs,
  public.knowledge_chunks,
  public.knowledge_documents,
  public.ai_messages,
  public.ai_conversations,
  public.ai_reports,
  public.recommendations,
  public.field_inspections,
  public.soil_observations,
  public.weather_observations,
  public.vegetation_indices,
  public.satellite_scenes,
  public.crop_seasons,
  public.field_boundaries,
  public.fields,
  public.farms,
  public.data_sources,
  public.crop_types,
  public.memberships,
  public.users,
  public.organizations
cascade;

drop function if exists public.match_knowledge_chunks_v2(extensions.vector, uuid, integer) cascade;
drop function if exists app_security.is_org_admin(uuid) cascade;
drop function if exists app_security.is_org_writer(uuid) cascade;
drop function if exists app_security.is_org_member(uuid) cascade;

-- -----------------------------------------------------------------------------
-- 2. Session context helper (replaces Supabase auth.uid())
-- -----------------------------------------------------------------------------
create or replace function public.app_current_user_id()
returns uuid
language sql
stable
as $$
  select nullif(current_setting('app.current_user_id', true), '')::uuid
$$;

create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc'::text, now());
  return new;
end;
$$;


-- -----------------------------------------------------------------------------
-- 3. Tenancy, farms, fields (legacy-compatible)
-- -----------------------------------------------------------------------------

create table if not exists public.tenants (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'Workspace',
  region text not null default 'EG',
  country_code text not null default 'EG',
  market_segment text not null default 'B2B2F',
  pilot_package text not null default 'pilot_3_months',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.memberships (
  user_id uuid not null,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  role text not null default 'farmer',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, tenant_id)
);
create index if not exists memberships_tenant_idx on public.memberships(tenant_id);

create table if not exists public.farms (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid,
  org_id uuid,
  user_id uuid,
  owner_id uuid,
  name text not null default 'Farm',
  name_ar text,
  location_name text,
  location text,
  location_lat numeric,
  location_lng numeric,
  latitude double precision,
  longitude double precision,
  country text default 'Egypt',
  governorate text,
  description text,
  description_ar text,
  area numeric,
  total_area numeric,
  area_ha numeric,
  soil_type text,
  irrigation_type text,
  status text default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists farms_tenant_idx on public.farms(tenant_id);
create index if not exists farms_user_idx on public.farms(user_id);

create table if not exists public.fields (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid,
  farm_id uuid references public.farms(id) on delete cascade,
  user_id uuid,
  name text not null default 'Field',
  name_ar text,
  geometry jsonb,
  boundary extensions.geometry(MultiPolygon,4326),
  boundary_coordinates jsonb,
  boundaries jsonb,
  centroid jsonb,
  centroid_lat numeric,
  centroid_lng numeric,
  latitude double precision,
  longitude double precision,
  area numeric,
  area_ha numeric,
  crop_type text,
  crop_type_ar text,
  current_crop text,
  soil_type text,
  planting_date date,
  expected_harvest_date date,
  irrigation_method text default 'other',
  irrigation_type text,
  ndvi_score numeric,
  last_ndvi numeric,
  last_moisture numeric,
  last_temperature numeric,
  last_reading_at timestamptz,
  moisture_index numeric,
  yield_potential numeric,
  last_snapshot_at timestamptz,
  is_archived boolean not null default false,
  status text default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists fields_tenant_idx on public.fields(tenant_id);
create index if not exists fields_farm_idx on public.fields(farm_id);
create index if not exists fields_user_idx on public.fields(user_id);


create or replace function public.is_tenant_member(p_tenant uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.memberships m
    where m.tenant_id = p_tenant and m.user_id = public.app_current_user_id()
  )
$$;

create or replace function public.is_tenant_admin(p_tenant uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.memberships m
    where m.tenant_id = p_tenant and m.user_id = public.app_current_user_id()
      and m.role in ('owner', 'admin', 'ops_manager')
  )
$$;


alter table public.farms add column if not exists owner_id uuid;
alter table public.farms add column if not exists user_id uuid;
alter table public.farms add column if not exists tenant_id uuid;
alter table public.farms add column if not exists area_ha numeric;
alter table public.farms add column if not exists latitude double precision;
alter table public.farms add column if not exists longitude double precision;
alter table public.farms add column if not exists location_name text;
alter table public.farms add column if not exists location_lat numeric;
alter table public.farms add column if not exists location_lng numeric;
alter table public.farms add column if not exists country text;
alter table public.farms add column if not exists governorate text;

alter table public.fields add column if not exists tenant_id uuid;
alter table public.fields add column if not exists geometry jsonb;
alter table public.fields add column if not exists boundary extensions.geometry(MultiPolygon,4326);
alter table public.fields add column if not exists boundary_coordinates jsonb;
alter table public.fields add column if not exists centroid jsonb;
alter table public.fields add column if not exists centroid_lat numeric;
alter table public.fields add column if not exists centroid_lng numeric;
alter table public.fields add column if not exists area_ha numeric;
alter table public.fields add column if not exists area numeric;
alter table public.fields add column if not exists crop_type text;
alter table public.fields add column if not exists current_crop text;
alter table public.fields add column if not exists soil_type text;
alter table public.fields add column if not exists planting_date date;
alter table public.fields add column if not exists irrigation_method text default 'other';
alter table public.fields add column if not exists is_archived boolean not null default false;
alter table public.fields add column if not exists last_ndvi numeric;
alter table public.fields add column if not exists last_moisture numeric;
alter table public.fields add column if not exists last_temperature numeric;
alter table public.fields add column if not exists last_reading_at timestamptz;
alter table public.fields add column if not exists user_id uuid;


-- -----------------------------------------------------------------------------
-- 4. Production domain tables (generated from database/schema/public-tables.json)
-- -----------------------------------------------------------------------------

create table if not exists public.sites (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid,
  name text,
  location_name text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.greenhouses (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid,
  site_id uuid,
  name text,
  greenhouse_type text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.zones (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid,
  greenhouse_id uuid,
  name text,
  area_m2 numeric,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.gateways (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid,
  site_id uuid,
  serial_number text,
  connectivity text,
  status text default 'active'::text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.devices (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid,
  gateway_id uuid,
  sensor_id uuid,
  serial_number text,
  device_type text,
  status text default 'active'::text,
  last_seen_at timestamptz,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.device_tokens (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid,
  device_id uuid,
  token_hash text,
  is_active boolean default true,
  expires_at timestamptz,
  last_used_at timestamptz,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.fertigation_events (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid,
  zone_id uuid,
  ts timestamptz,
  recipe_name text,
  ec_ds_m numeric,
  ph numeric,
  notes text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.incidents (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid,
  alert_id uuid,
  title text,
  description text,
  status text,
  source text,
  opened_at timestamptz default now(),
  resolved_at timestamptz,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.incident_actions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid,
  incident_id uuid,
  actor_user_id uuid,
  action_type text,
  note text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.work_orders (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid,
  incident_id uuid,
  title text,
  description text,
  status text,
  due_at timestamptz,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.work_order_tasks (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid,
  work_order_id uuid,
  title text,
  is_done boolean default false,
  done_at timestamptz,
  evidence_image_url text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.work_order_assignments (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid,
  work_order_id uuid,
  assigned_user_id uuid,
  assigned_at timestamptz default now(),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.ingestion_jobs (
  id uuid primary key default gen_random_uuid(),
  job_name text,
  schedule text,
  description text,
  is_active boolean default true,
  last_run_at timestamptz,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.job_runs (
  id uuid primary key default gen_random_uuid(),
  job_id uuid,
  tenant_id uuid,
  idempotency_key text,
  status text,
  started_at timestamptz default now(),
  finished_at timestamptz,
  duration_ms integer,
  error_message text,
  metadata jsonb default '{}'::jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.data_quality_events (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid,
  sensor_id uuid,
  ndvi_record_id uuid,
  event_type text,
  severity text,
  details jsonb default '{}'::jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.audit_events (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid,
  actor_user_id uuid,
  action text,
  entity_type text,
  entity_id uuid,
  context jsonb default '{}'::jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.plans (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid,
  plan_code text,
  name text,
  billing_cycle text,
  is_active boolean default true,
  features jsonb default '{}'::jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid,
  plan_id uuid,
  status text,
  starts_at timestamptz,
  ends_at timestamptz,
  renewal_at timestamptz,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.usage_events (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid,
  subscription_id uuid,
  metric text,
  quantity numeric,
  unit text,
  measured_at timestamptz default now(),
  metadata jsonb default '{}'::jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.knowledge_documents (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid,
  title text,
  source text,
  language text default 'en'::text,
  source_url text,
  content text,
  metadata jsonb default '{}'::jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.knowledge_chunks (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid,
  document_id uuid,
  chunk_index integer,
  content text,
  embedding extensions.vector,
  metadata jsonb default '{}'::jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid,
  user_id uuid,
  title text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid,
  conversation_id uuid,
  role text,
  content text,
  citations jsonb default '[]'::jsonb,
  uncertainty_score numeric,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.weather_snapshots_daily (
  id uuid primary key default gen_random_uuid(),
  field_id uuid,
  date date,
  source text default 'NASA_POWER'::text,
  payload jsonb,
  created_at timestamptz default now()
);

create table if not exists public.irrigation_recommendations_daily (
  id uuid primary key default gen_random_uuid(),
  field_id uuid,
  date date,
  et0_mm numeric,
  recommended_mm numeric,
  reasoning text,
  confidence numeric,
  created_at timestamptz default now()
);

create table if not exists public.satellite_ndvi_timeseries (
  id uuid primary key default gen_random_uuid(),
  field_id uuid,
  date date,
  source text default 'SENTINEL_HUB'::text,
  ndvi_mean numeric,
  cloud_pct numeric,
  preview_url text,
  created_at timestamptz default now()
);

create table if not exists public.articles (
  id uuid primary key default gen_random_uuid(),
  slug text,
  title text,
  excerpt text,
  content_md text,
  tags text[] default '{}'::text[],
  locale text default 'ar'::text,
  published_at timestamptz,
  created_at timestamptz default now()
);

create table if not exists public.plan_limits (
  plan text primary key,
  fields_limit integer,
  reports_per_month integer,
  ndvi_checks_per_month integer
);

create table if not exists public.external_api_cache (
  id uuid primary key default gen_random_uuid(),
  provider text,
  cache_key text,
  payload jsonb,
  expires_at timestamptz,
  created_at timestamptz default now()
);

create table if not exists public.weather_snapshots_daily_archive (
  id uuid default gen_random_uuid(),
  field_id uuid,
  date date,
  source text default 'NASA_POWER'::text,
  payload jsonb,
  created_at timestamptz default now(),
  archived_at timestamptz default now(),
  archived_reason text default 'retention_policy'::text
);

create table if not exists public.satellite_ndvi_timeseries_archive (
  id uuid default gen_random_uuid(),
  field_id uuid,
  date date,
  source text default 'SENTINEL_HUB'::text,
  ndvi_mean numeric,
  cloud_pct numeric,
  preview_url text,
  created_at timestamptz default now(),
  archived_at timestamptz default now(),
  archived_reason text default 'retention_policy'::text
);

create table if not exists public.agro_memory_editions (
  knowledge_key text,
  revision integer,
  crop text,
  topic text,
  country text,
  evidence_type text,
  body_ar text,
  body_en text,
  keywords text,
  citation text,
  source_url text,
  reviewed_by text,
  published_at timestamptz default now(),
  valid_until date,
  retired_at timestamptz,
  search_vector tsvector,
  primary key (knowledge_key, revision)
);

create table if not exists public.agro_memory_submissions (
  id uuid primary key default gen_random_uuid(),
  field_id uuid,
  submitted_by uuid default public.app_current_user_id(),
  verification text,
  outcome text,
  allow_generalization boolean default false,
  submitted_at timestamptz default now(),
  decision text default 'pending'::text,
  knowledge_key text,
  revision integer
);

create table if not exists public.sensors (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid,
  gateway_id uuid,
  field_id uuid references public.fields(id) on delete cascade,
  zone_id uuid,
  type text,
  unit text,
  meta_json jsonb not null default '{}'::jsonb,
  installed_at timestamptz,
  hardware_id text,
  sensor_type text default 'moisture',
  firmware_version text,
  location jsonb,
  calibration jsonb,
  status text default 'online',
  last_reading_at timestamptz,
  last_payload jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists sensors_field_idx on public.sensors(field_id);

create table if not exists public.sensor_readings (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid,
  sensor_id uuid references public.sensors(id) on delete cascade,
  ts timestamptz,
  value numeric,
  quality_flag text default 'OK',
  source text default 'simulated',
  recorded_at timestamptz not null default now(),
  moisture numeric,
  temperature numeric,
  ph numeric,
  salinity numeric,
  battery_status numeric,
  payload jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists sensor_readings_sensor_idx on public.sensor_readings(sensor_id, recorded_at desc);

create table if not exists public.irrigation_events (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid,
  zone_id uuid,
  field_id uuid references public.fields(id) on delete cascade,
  ts timestamptz,
  volume_liters numeric,
  source text default 'manual',
  notes text,
  scheduled_date timestamptz,
  duration_minutes integer,
  water_amount numeric,
  status text default 'scheduled',
  actual_start_time timestamptz,
  actual_end_time timestamptz,
  flow_rate_lpm numeric,
  pressure_bar numeric,
  efficiency_rating numeric,
  sensor_readings jsonb,
  cost_estimate numeric,
  weather_adjustment boolean default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists irrigation_events_field_idx on public.irrigation_events(field_id);

create table if not exists public.soil_tests (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid,
  field_id uuid references public.fields(id) on delete cascade,
  sample_date date,
  ph numeric,
  ec_ds_m numeric,
  n numeric,
  p numeric,
  k numeric,
  om_pct numeric,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists soil_tests_field_idx on public.soil_tests(field_id);

create table if not exists public.ndvi_records (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid,
  field_id uuid references public.fields(id) on delete cascade,
  obs_date date,
  ndvi_mean numeric,
  evi_mean numeric,
  valid_pixel_ratio numeric,
  cloud_fraction numeric,
  cloud_cover numeric,
  data_source text default 'mock',
  scene_id text,
  image_ref text,
  aoi_hash text,
  processing_version text default 'v1',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists ndvi_records_field_idx on public.ndvi_records(field_id, obs_date desc);

create table if not exists public.alerts (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid,
  field_id uuid,
  zone_id uuid,
  severity text default 'medium',
  title text,
  message text,
  status text default 'open',
  source text,
  metadata jsonb not null default '{}'::jsonb,
  triggered_at timestamptz not null default now(),
  resolved_at timestamptz,
  "type" text,
  "date" date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists alerts_tenant_idx on public.alerts(tenant_id, triggered_at desc);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid,
  org_id uuid,
  user_id uuid,
  farm_id uuid,
  field_id uuid,
  report_type text,
  "type" text,
  title text,
  title_ar text,
  status text,
  storage_path text,
  generated_by uuid,
  generated_at timestamptz not null default now(),
  month date,
  metadata jsonb not null default '{}'::jsonb,
  content jsonb,
  "data" jsonb,
  payload jsonb,
  date_from date,
  date_to date,
  file_url text,
  public_token text,
  artifact_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists reports_tenant_idx on public.reports(tenant_id, generated_at desc);

create table if not exists public.mvp_observations (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  field_id uuid not null,
  kind text not null,
  source_key text not null,
  processor_version text not null,
  boundary_hash text not null,
  captured_at timestamptz not null,
  payload jsonb not null,
  acquisition_mode text not null default 'manual',
  created_at timestamptz not null default now(),
  constraint mvp_observation_dedupe unique (field_id, kind, source_key, processor_version, boundary_hash)
);
create index if not exists mvp_observations_tenant_capture_idx on public.mvp_observations(tenant_id, captured_at desc);
create index if not exists mvp_observations_field_idx on public.mvp_observations(field_id, kind, captured_at desc);

create table if not exists public.mvp_private_assistant_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default public.app_current_user_id(),
  message text not null,
  response text not null,
  language text,
  created_at timestamptz not null default now()
);
create index if not exists mvp_private_assistant_history_owner_idx on public.mvp_private_assistant_history(user_id, created_at desc);

create table if not exists public.field_scouting_notes (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid,
  field_id uuid references public.fields(id) on delete cascade,
  observed_on date not null default current_date,
  author_id uuid default public.app_current_user_id(),
  note text not null,
  category text,
  action_taken text,
  follow_up_on date,
  created_at timestamptz not null default now()
);
create index if not exists field_scouting_notes_field_idx on public.field_scouting_notes(field_id, observed_on desc);
create index if not exists field_scouting_notes_tenant_idx on public.field_scouting_notes(tenant_id);

create table if not exists public.field_refresh_status (
  field_id uuid primary key references public.fields(id) on delete cascade,
  tenant_id uuid not null,
  status text not null,
  checked_at timestamptz,
  last_checked_boundary_hash text,
  last_scene_id text,
  last_successful_observation_id uuid,
  last_successful_captured_at timestamptz,
  last_successful_boundary_hash text,
  reason text
);

create table if not exists public.field_refresh_capacity (
  singleton boolean primary key default true,
  limit_reason text,
  next_check_at timestamptz
);

create table if not exists public.field_observation_interpretations (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  field_id uuid not null,
  observation_id uuid not null references public.mvp_observations(id) on delete cascade,
  language text not null,
  boundary_hash text,
  source_key text,
  processor_version text,
  captured_at timestamptz,
  status text not null default 'pending',
  report jsonb,
  model text,
  reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz,
  unique (observation_id, language)
);
create index if not exists field_interpretation_history on public.field_observation_interpretations(tenant_id, field_id, captured_at desc);

create table if not exists public.weather_forecasts (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid,
  farm_id uuid,
  forecast_time timestamptz,
  temperature_c numeric,
  precipitation_mm numeric,
  humidity_pct numeric,
  wind_speed_m_s numeric,
  provider text,
  provider_payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid,
  subscription_id uuid,
  amount numeric,
  currency text default 'USD',
  status text,
  issued_at timestamptz default now(),
  due_at timestamptz,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);


-- -----------------------------------------------------------------------------
-- 5. Legacy tables + knowledge base
-- -----------------------------------------------------------------------------


-- =============================================================================
-- Legacy application tables (original LTS-compatible schema)
-- =============================================================================
create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  email text,
  full_name text,
  role text default 'farmer',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.profiles (
  id uuid primary key,
  email text,
  full_name text,
  phone text,
  role text not null default 'farmer',
  avatar_url text,
  language text not null default 'ar',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.farm_owners (
  farm_id uuid not null references public.farms(id) on delete cascade,
  user_id uuid not null,
  role text not null default 'owner',
  added_at timestamptz not null default now(),
  primary key (farm_id, user_id)
);

create table if not exists public.field_satellite_snapshots (
  id uuid primary key default gen_random_uuid(),
  field_id uuid not null references public.fields(id) on delete cascade,
  scene_id text,
  provider text,
  index_name text default 'ndvi',
  "index" text,
  ndvi numeric,
  chlorophyll numeric,
  url text,
  image_url text,
  tile_url text,
  preview_url text,
  bounds jsonb,
  cloud_cover numeric,
  statistics jsonb,
  captured_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (field_id)
);

create table if not exists public.soil_analysis (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  field_id uuid references public.fields(id) on delete cascade,
  analysis_date date not null default current_date,
  ph_level numeric,
  electrical_conductivity numeric,
  nitrogen numeric,
  phosphorus numeric,
  potassium numeric,
  organic_matter numeric,
  moisture numeric,
  temperature numeric,
  ai_recommendations text,
  ai_recommendations_ar text,
  fertilizer_recommendations jsonb,
  irrigation_recommendations text,
  irrigation_recommendations_ar text,
  satellite_image_url text,
  ndvi_value numeric,
  evi_value numeric,
  satellite_provider text default 'EOSDA',
  analysis_confidence numeric,
  health_status text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists soil_analysis_field_idx on public.soil_analysis(field_id, analysis_date desc);

create table if not exists public.crop_monitoring (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  field_id uuid references public.fields(id) on delete cascade,
  monitoring_date date not null default current_date,
  health_status text,
  ndvi_value numeric,
  evi_value numeric,
  ndwi_value numeric,
  chlorophyll_content numeric,
  leaf_area_index numeric,
  biomass_estimate numeric,
  water_stress numeric,
  temperature_stress numeric,
  disease_risk text,
  pest_pressure text,
  temperature_celsius numeric,
  satellite_image_url text,
  notes text,
  notes_ar text,
  created_at timestamptz not null default now()
);
create index if not exists crop_monitoring_field_idx on public.crop_monitoring(field_id, monitoring_date desc);

create table if not exists public.weather_data (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid references public.farms(id) on delete cascade,
  "date" date not null default current_date,
  temperature numeric,
  humidity numeric,
  precipitation numeric,
  wind_speed numeric,
  wind_direction text,
  pressure numeric,
  weather_condition text,
  weather_condition_ar text,
  forecast_data jsonb,
  created_at timestamptz not null default now()
);
create index if not exists weather_data_farm_idx on public.weather_data(farm_id, "date" desc);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  title text not null,
  title_ar text,
  message text not null,
  message_ar text,
  "type" text not null default 'info',
  category text default 'general',
  priority text default 'medium',
  is_read boolean not null default false,
  link text,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_idx on public.notifications(user_id, created_at desc);

create table if not exists public.ai_chat_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  farm_id uuid,
  field_id uuid,
  message text not null,
  response text not null,
  context jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.irrigation_systems (
  id uuid primary key default gen_random_uuid(),
  field_id uuid references public.fields(id) on delete cascade,
  system_name text not null default 'Irrigation system',
  system_type text default 'drip',
  status text not null default 'off',
  flow_rate numeric,
  pressure numeric,
  last_maintenance_date date,
  next_maintenance_date date,
  sensor_data jsonb,
  sensor_integration boolean default false,
  efficiency numeric,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.irrigation_schedules (
  id uuid primary key default gen_random_uuid(),
  irrigation_system_id uuid not null references public.irrigation_systems(id) on delete cascade,
  start_time time not null,
  duration integer not null,
  days_of_week integer[] not null,
  is_active boolean default true,
  created_at timestamptz not null default now()
);

create table if not exists public.marketplace_products (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid,
  name text not null,
  name_ar text,
  description text,
  description_ar text,
  category text not null default 'other',
  price numeric not null default 0,
  currency text not null default 'EGP',
  quantity integer not null default 0,
  stock_quantity integer default 0,
  unit text not null default 'piece',
  image_url text,
  images jsonb,
  status text not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.marketplace_orders (
  id uuid primary key default gen_random_uuid(),
  buyer_id uuid,
  product_id uuid references public.marketplace_products(id) on delete cascade,
  quantity integer not null default 1,
  total_price numeric not null default 0,
  status text not null default 'pending',
  delivery_address text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.forum_posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid,
  title text not null,
  title_ar text,
  content text not null,
  content_ar text,
  category text default 'general',
  images jsonb,
  tags text[],
  views integer default 0,
  likes_count integer not null default 0,
  likes integer default 0,
  comments_count integer not null default 0,
  is_pinned boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.forum_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.forum_posts(id) on delete cascade,
  author_id uuid,
  content text not null,
  content_ar text,
  likes_count integer not null default 0,
  likes integer default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.forum_likes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  post_id uuid references public.forum_posts(id) on delete cascade,
  comment_id uuid references public.forum_comments(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  field_id uuid references public.fields(id) on delete cascade,
  user_id uuid,
  name text not null default 'Task',
  description text,
  due_date date,
  status text not null default 'pending',
  recommendations jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.satellite_images (
  id uuid primary key default gen_random_uuid(),
  field_id uuid references public.fields(id) on delete cascade,
  user_id uuid,
  provider text not null default 'Sentinel',
  captured_at timestamptz not null default now(),
  image_url text,
  file_path text,
  band_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ndvi_indices (
  id uuid primary key default gen_random_uuid(),
  field_id uuid references public.fields(id) on delete cascade,
  image_id uuid references public.satellite_images(id) on delete cascade,
  user_id uuid,
  provider text not null default 'Sentinel',
  ndvi_value numeric,
  evi_value numeric,
  ndwi_value numeric,
  computed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.service_health_snapshots (
  id uuid primary key default gen_random_uuid(),
  service_id text not null,
  service_label text,
  status text not null,
  status_code integer,
  latency_ms integer,
  details text,
  overall_status text not null default 'degraded',
  checked_at timestamptz not null default now(),
  metadata jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.usage_metrics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  workspace_id uuid,
  feature_id text not null,
  action text not null,
  plan_id text not null,
  units integer not null default 1,
  metadata jsonb,
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index if not exists usage_metrics_user_idx on public.usage_metrics(user_id, occurred_at desc);

-- =============================================================================
-- Agronomy knowledge base (crop / disease / soil / input catalogues)
-- =============================================================================
create table if not exists public.crop_categories (
  id serial primary key,
  name_en text not null,
  name_ar text not null
);

create table if not exists public.crops (
  id serial primary key,
  name_en text not null,
  name_ar text not null,
  category_id integer references public.crop_categories(id),
  water_requirement_en text,
  water_requirement_ar text,
  soil_type_en text,
  soil_type_ar text,
  ph_min numeric(3,1),
  ph_max numeric(3,1),
  ec_min numeric(4,2),
  ec_max numeric(4,2),
  salt_sensitivity_en text,
  salt_sensitivity_ar text,
  optimal_temp_min_c numeric(4,1),
  optimal_temp_max_c numeric(4,1),
  suitable_regions_en text,
  suitable_regions_ar text,
  days_to_emergence integer,
  days_to_flowering integer,
  days_to_maturity integer
);

create table if not exists public.propagation_methods (
  id serial primary key,
  method_en text not null,
  method_ar text not null
);

create table if not exists public.crop_propagation (
  crop_id integer not null references public.crops(id) on delete cascade,
  method_id integer not null references public.propagation_methods(id)
);

create table if not exists public.growth_stages (
  id serial primary key,
  crop_id integer not null references public.crops(id) on delete cascade,
  stage_name_en text not null,
  stage_name_ar text not null,
  ndvi_min numeric(3,2),
  ndvi_optimal numeric(3,2),
  ndvi_max numeric(3,2),
  chlorophyll_min numeric(4,1),
  chlorophyll_max numeric(4,1),
  soil_moisture_min numeric(4,1),
  soil_moisture_optimal numeric(4,1),
  soil_moisture_max numeric(4,1),
  temp_min_c numeric(4,1),
  temp_optimal_c numeric(4,1),
  temp_max_c numeric(4,1),
  ph_min numeric(3,1),
  ph_max numeric(3,1),
  ec_max numeric(4,2)
);

create table if not exists public.disease_pests (
  id serial primary key,
  name_en text not null,
  name_ar text not null,
  type_en text not null,
  type_ar text not null,
  conditions_en text,
  conditions_ar text,
  severity_en text,
  severity_ar text
);

create table if not exists public.crop_diseases (
  crop_id integer not null references public.crops(id) on delete cascade,
  disease_id integer not null references public.disease_pests(id) on delete cascade
);

create table if not exists public.fertilizers (
  id serial primary key,
  name_en text not null,
  name_ar text not null,
  type_en text,
  type_ar text,
  usage_en text,
  usage_ar text,
  composition text
);

create table if not exists public.pesticides (
  id serial primary key,
  name_en text not null,
  name_ar text not null,
  target_en text not null,
  target_ar text not null,
  usage_en text,
  usage_ar text,
  active_ingredients text
);

create table if not exists public.treatments (
  id serial primary key,
  name_en text not null,
  name_ar text not null,
  type_en text,
  type_ar text,
  description_en text,
  description_ar text,
  notes_en text,
  notes_ar text
);

create table if not exists public.issue_treatments (
  issue_id integer not null references public.disease_pests(id) on delete cascade,
  treatment_id integer not null references public.treatments(id) on delete cascade
);

create table if not exists public.soil_types (
  id serial primary key,
  name_en text not null,
  name_ar text not null,
  texture_en text,
  texture_ar text,
  drainage_en text,
  drainage_ar text,
  water_holding_capacity_en text,
  water_holding_capacity_ar text,
  ph_range text,
  salinity_ec numeric(5,2),
  notes_en text,
  notes_ar text
);

create table if not exists public.innovations (
  id serial primary key,
  name_en text not null,
  name_ar text not null,
  category_en text,
  category_ar text,
  description_en text,
  description_ar text,
  benefits_en text,
  benefits_ar text,
  adoption_en text,
  adoption_ar text,
  reference_links text
);

create table if not exists public.diseases (
  id uuid primary key default gen_random_uuid(),
  name_ar text,
  name_en text,
  symptoms_ar text,
  symptoms_en text,
  causes_ar text,
  causes_en text,
  treatment_ar text,
  treatment_en text,
  prevention_ar text,
  prevention_en text,
  crop_type text,
  severity text,
  created_at timestamptz not null default now()
);

create table if not exists public.fertilizer_types (
  id uuid primary key default gen_random_uuid(),
  name_ar text,
  name_en text,
  type_ar text,
  type_en text,
  description_ar text,
  description_en text,
  usage_ar text,
  usage_en text,
  composition text,
  created_at timestamptz not null default now()
);

create table if not exists public.pesticide_types (
  id uuid primary key default gen_random_uuid(),
  name_ar text,
  name_en text,
  target_ar text,
  target_en text,
  usage_ar text,
  usage_en text,
  active_ingredient text,
  safety_ar text,
  safety_en text,
  created_at timestamptz not null default now()
);

create table if not exists public.soil_standards (
  id uuid primary key default gen_random_uuid(),
  parameter text,
  parameter_ar text,
  unit text,
  optimal_min numeric,
  optimal_max numeric,
  low_threshold numeric,
  high_threshold numeric,
  notes_ar text,
  notes_en text,
  created_at timestamptz not null default now()
);

create table if not exists public.ml_models_registry (
  id uuid primary key default gen_random_uuid(),
  name text,
  model_type text,
  version text,
  accuracy numeric,
  is_active boolean not null default true,
  description text,
  metadata jsonb default '{}'::jsonb,
  created_at timestamptz not null default now()
);


-- Legacy columns added to production tables
alter table public.profiles add column if not exists phone text;
alter table public.profiles add column if not exists avatar_url text;
alter table public.profiles add column if not exists language text not null default 'ar';

alter table public.fields add column if not exists last_ndvi numeric;
alter table public.fields add column if not exists last_moisture numeric;
alter table public.fields add column if not exists last_temperature numeric;
alter table public.fields add column if not exists last_reading_at timestamptz;

alter table public.reports add column if not exists title text;
alter table public.reports add column if not exists title_ar text;
alter table public.reports add column if not exists content jsonb;
alter table public.reports add column if not exists data jsonb;
alter table public.reports add column if not exists date_from date;
alter table public.reports add column if not exists date_to date;
alter table public.reports add column if not exists file_url text;
alter table public.reports add column if not exists updated_at timestamptz not null default now();

alter table public.alerts add column if not exists type text;
alter table public.alerts add column if not exists date date;

alter table public.field_satellite_snapshots add column if not exists "index" text;
alter table public.field_satellite_snapshots add column if not exists image_url text;
alter table public.field_satellite_snapshots add column if not exists tile_url text;
alter table public.field_satellite_snapshots add column if not exists preview_url text;
alter table public.field_satellite_snapshots add column if not exists bounds jsonb;
alter table public.field_satellite_snapshots add column if not exists cloud_cover numeric;
alter table public.field_satellite_snapshots add column if not exists provider text;
alter table public.field_satellite_snapshots add column if not exists captured_at timestamptz default now();

-- -----------------------------------------------------------------------------
-- 6. Seed the singleton capacity row
-- -----------------------------------------------------------------------------
insert into public.field_refresh_capacity(singleton) values (true) on conflict (singleton) do nothing;

-- -----------------------------------------------------------------------------
-- 6b. Legacy compatibility triggers
-- -----------------------------------------------------------------------------
-- Keep the legacy (user_id / latitude / longitude / crop_type) and workspace
-- (tenant_id / location_lat / location_lng / current_crop) views of a farm and
-- field in sync no matter which application surface wrote the row.
create or replace function public.farms_before_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.user_id is null then
    new.user_id := public.app_current_user_id();
  end if;
  if new.tenant_id is null and new.user_id is not null then
    select m.tenant_id into new.tenant_id
      from public.memberships m
      where m.user_id = new.user_id
      order by case when m.role = 'owner' then 0 else 1 end, m.created_at
      limit 1;
  end if;
  if new.location_lat is null and new.latitude is not null then
    new.location_lat := new.latitude;
  elsif new.latitude is null and new.location_lat is not null then
    new.latitude := new.location_lat::double precision;
  end if;
  if new.location_lng is null and new.longitude is not null then
    new.location_lng := new.longitude;
  elsif new.longitude is null and new.location_lng is not null then
    new.longitude := new.location_lng::double precision;
  end if;
  if new.location_name is null and new.location is not null then
    new.location_name := new.location;
  elsif new.location is null and new.location_name is not null then
    new.location := new.location_name;
  end if;
  if tg_op = 'UPDATE' then
    new.updated_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists farms_before_write on public.farms;
create trigger farms_before_write
  before insert or update on public.farms
  for each row execute function public.farms_before_write();

create or replace function public.farms_after_insert_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.user_id is not null then
    insert into public.farm_owners(farm_id, user_id, role)
    values (new.id, new.user_id, 'owner')
    on conflict (farm_id, user_id) do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists farms_after_insert_owner on public.farms;
create trigger farms_after_insert_owner
  after insert on public.farms
  for each row execute function public.farms_after_insert_owner();

create or replace function public.fields_before_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.user_id is null then
    new.user_id := public.app_current_user_id();
  end if;
  if new.farm_id is not null then
    if new.tenant_id is null then
      select f.tenant_id into new.tenant_id from public.farms f where f.id = new.farm_id;
    end if;
    if new.user_id is null then
      select f.user_id into new.user_id from public.farms f where f.id = new.farm_id;
    end if;
  end if;
  if new.tenant_id is null and new.user_id is not null then
    select m.tenant_id into new.tenant_id from public.memberships m
      where m.user_id = new.user_id
      order by case when m.role = 'owner' then 0 else 1 end, m.created_at
      limit 1;
  end if;
  if new.geometry is null and new.boundary_coordinates is not null then
    new.geometry := new.boundary_coordinates;
  elsif new.boundary_coordinates is null and new.geometry is not null then
    new.boundary_coordinates := new.geometry;
  end if;
  if new.crop_type is null and new.current_crop is not null then
    new.crop_type := new.current_crop;
  elsif new.current_crop is null and new.crop_type is not null then
    new.current_crop := new.crop_type;
  end if;
  if new.centroid_lat is null and new.latitude is not null then
    new.centroid_lat := new.latitude;
  elsif new.latitude is null and new.centroid_lat is not null then
    new.latitude := new.centroid_lat::double precision;
  end if;
  if new.centroid_lng is null and new.longitude is not null then
    new.centroid_lng := new.longitude;
  elsif new.longitude is null and new.centroid_lng is not null then
    new.longitude := new.centroid_lng::double precision;
  end if;
  if new.area is null and new.area_ha is not null then
    new.area := new.area_ha;
  elsif new.area_ha is null and new.area is not null then
    new.area_ha := new.area;
  end if;
  if (new.latitude is null or new.longitude is null) and new.centroid is not null then
    if new.latitude is null then new.latitude := nullif(new.centroid->>'lat', '')::double precision; end if;
    if new.longitude is null then new.longitude := nullif(new.centroid->>'lng', '')::double precision; end if;
  end if;
  if tg_op = 'UPDATE' then
    new.updated_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists fields_before_write on public.fields;
create trigger fields_before_write
  before insert or update on public.fields
  for each row execute function public.fields_before_write();

-- -----------------------------------------------------------------------------
-- 7. Security credentials + password reset tokens (no Supabase auth schema)
-- -----------------------------------------------------------------------------
create schema if not exists app_security;
revoke all on schema app_security from public;

create table if not exists app_security.credentials (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  email citext not null unique,
  password_hash text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists app_security.password_resets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists password_resets_user_idx on app_security.password_resets(user_id);


-- -----------------------------------------------------------------------------
-- 8. Application RPCs (MVP workspace / field geometry)
-- -----------------------------------------------------------------------------
create or replace function public.mvp_ensure_workspace()
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := public.app_current_user_id();
  existing uuid;
  created uuid;
begin
  if uid is null then
    raise exception 'AUTH_REQUIRED' using errcode = '42501';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(uid::text, 123456789));
  select m.tenant_id into existing
    from public.memberships m
    where m.user_id = uid
    order by case when m.role = 'owner' then 0 when m.role = 'ops_manager' then 1 else 2 end, m.created_at, m.tenant_id
    limit 1;
  if existing is not null then
    return existing;
  end if;
  insert into public.tenants(name, market_segment, pilot_package)
    values ('Field workspace', 'B2B2F', 'pilot_3_months')
    returning id into created;
  insert into public.memberships(user_id, tenant_id, role) values (uid, created, 'owner');
  return created;
end;
$$;

create or replace function public.mvp_save_field(
  p_farm_id uuid,
  p_name text,
  p_geometry jsonb,
  p_crop text default null,
  p_soil text default null,
  p_field_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := public.app_current_user_id();
  tid uuid;
  g extensions.geometry;
  center extensions.geometry;
  m2 double precision;
  saved uuid;
  lat double precision;
  lng double precision;
  geojson jsonb;
begin
  if uid is null then
    raise exception 'AUTH_REQUIRED' using errcode = '42501';
  end if;
  select f.tenant_id into tid from public.farms f where f.id = p_farm_id;
  if tid is null or not public.is_tenant_admin(tid) then
    raise exception 'FARM_NOT_FOUND' using errcode = '42501';
  end if;
  if p_name is null or pg_catalog.length(pg_catalog.btrim(p_name)) not between 1 and 120 then
    raise exception 'INVALID_NAME' using errcode = '22023';
  end if;
  if p_geometry is null or p_geometry->>'type' is distinct from 'Polygon' or pg_catalog.octet_length(p_geometry::text) > 100000 then
    raise exception 'INVALID_POLYGON' using errcode = '22023';
  end if;
  g := extensions.st_setsrid(extensions.st_geomfromgeojson(p_geometry), 4326);
  if extensions.st_geometrytype(g) <> 'ST_Polygon' or extensions.st_isempty(g) or not extensions.st_isvalid(g)
    or extensions.st_npoints(g) > 1000 or extensions.st_ndims(g) <> 2
    or extensions.st_xmin(g) < -180 or extensions.st_xmax(g) > 180
    or extensions.st_ymin(g) < -80 or extensions.st_ymax(g) > 84
    or extensions.st_xmax(g) - extensions.st_xmin(g) > 2 then
    raise exception 'INVALID_POLYGON' using errcode = '22023';
  end if;
  m2 := extensions.st_area(g::extensions.geography);
  if m2 is null or m2 <= 0 or m2 > 10000000 then
    raise exception 'INVALID_AREA' using errcode = '22023';
  end if;
  center := extensions.st_centroid(g);
  lat := extensions.st_y(center);
  lng := extensions.st_x(center);
  geojson := extensions.st_asgeojson(g, 9)::jsonb;
  if p_field_id is null then
    insert into public.fields(
      tenant_id, farm_id, user_id, name, geometry, boundary, boundary_coordinates, centroid,
      centroid_lat, centroid_lng, latitude, longitude, area, area_ha, crop_type, current_crop, soil_type
    ) values (
      tid, p_farm_id, uid, pg_catalog.btrim(p_name), geojson, extensions.st_multi(g), geojson,
      pg_catalog.jsonb_build_object('lat', lat, 'lng', lng),
      lat, lng, lat, lng, round((m2 / 10000)::numeric, 4), m2 / 10000,
      nullif(pg_catalog.left(p_crop, 120), ''), nullif(pg_catalog.left(p_crop, 120), ''), nullif(pg_catalog.left(p_soil, 120), '')
    ) returning id into saved;
  else
    update public.fields set
      farm_id = p_farm_id, name = pg_catalog.btrim(p_name), geometry = geojson, boundary = extensions.st_multi(g),
      boundary_coordinates = geojson, centroid = pg_catalog.jsonb_build_object('lat', lat, 'lng', lng),
      centroid_lat = lat, centroid_lng = lng, latitude = lat, longitude = lng,
      area = round((m2 / 10000)::numeric, 4), area_ha = m2 / 10000,
      crop_type = nullif(pg_catalog.left(p_crop, 120), ''), current_crop = nullif(pg_catalog.left(p_crop, 120), ''),
      soil_type = nullif(pg_catalog.left(p_soil, 120), ''), updated_at = now()
    where id = p_field_id and tenant_id = tid
    returning id into saved;
    if saved is null then
      raise exception 'FIELD_NOT_FOUND' using errcode = '42501';
    end if;
  end if;
  return pg_catalog.jsonb_build_object(
    'id', saved, 'farm_id', p_farm_id, 'tenant_id', tid, 'area_ha', m2 / 10000,
    'geometry', geojson, 'centroid_lat', lat, 'centroid_lng', lng
  );
end;
$$;

grant execute on function public.mvp_ensure_workspace() to public;
grant execute on function public.mvp_save_field(uuid, text, jsonb, text, text, uuid) to public;


-- -----------------------------------------------------------------------------
-- 9. Background field refresh / interpretation scheduler (no pg_cron / pg_net)
-- -----------------------------------------------------------------------------
create schema if not exists field_scheduler;

create table if not exists field_scheduler.control (
  singleton boolean primary key default true check (singleton),
  daily_minute smallint not null default 0 check (daily_minute between 0 and 59),
  daily_hour smallint not null default 2 check (daily_hour between 0 and 23),
  cycle date,
  draining boolean not null default false,
  ai_dispatch_enabled boolean not null default false
);

create table if not exists field_scheduler.work (
  field_id uuid primary key references public.fields(id) on delete cascade,
  tenant_id uuid not null,
  cycle date not null,
  phase text not null check (phase in ('queued','dispatched','running','finished')),
  attempts smallint not null default 0 check (attempts between 0 and 3),
  not_before timestamptz not null default now(),
  ticket_digest bytea unique,
  lease_id uuid,
  expires_at timestamptz,
  request_id bigint
);
create index if not exists field_refresh_due on field_scheduler.work(cycle, phase, not_before, field_id);

create table if not exists field_scheduler.deliveries (
  request_id bigint primary key,
  field_id uuid not null references public.fields(id) on delete cascade,
  cycle date not null,
  queued_at timestamptz not null default now(),
  finished_at timestamptz,
  outcome text,
  http_status integer,
  budget_settled boolean not null default false,
  worker_kind text not null default 'optical'
);

create table if not exists field_scheduler.ai_work (
  job_id uuid primary key default gen_random_uuid(),
  observation_id uuid not null unique references public.mvp_observations(id) on delete cascade,
  tenant_id uuid not null,
  field_id uuid not null references public.fields(id) on delete cascade,
  phase text not null default 'queued' check (phase in ('queued','dispatched','running','finished')),
  attempts smallint not null default 0 check (attempts between 0 and 3),
  not_before timestamptz not null default now(),
  ticket_digest bytea unique,
  lease_id uuid,
  expires_at timestamptz,
  submitted_at timestamptz,
  request_id bigint
);
create index if not exists field_ai_work_due on field_scheduler.ai_work(phase, not_before);

insert into field_scheduler.control(singleton) values (true) on conflict (singleton) do nothing;

create or replace function public.claim_field_refresh(p_dispatch_token text)
returns table(field_id uuid, tenant_id uuid, geometry jsonb, lease_id uuid, last_scene_id text, last_captured_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  w field_scheduler.work%rowtype;
  shape jsonb;
  previous_scene text;
  previous_time timestamptz;
begin
  if p_dispatch_token is null or p_dispatch_token !~ '^[0-9a-f]{64}$' then
    raise exception 'DISPATCH_UNAUTHORIZED' using errcode = '28000';
  end if;
  select q.* into w from field_scheduler.work q
    where q.ticket_digest = extensions.digest(p_dispatch_token, 'sha256')
      and q.phase = 'dispatched' and q.expires_at > clock_timestamp()
    for update;
  if not found then
    raise exception 'DISPATCH_UNAUTHORIZED' using errcode = '28000';
  end if;
  select f.geometry into shape from public.fields f
    where f.id = w.field_id and f.tenant_id = w.tenant_id and f.geometry->>'type' = 'Polygon';
  if shape is null then
    update field_scheduler.work q set phase = 'finished', ticket_digest = null, expires_at = null where q.field_id = w.field_id;
    update public.field_refresh_status s set status = 'error', reason = 'FIELD_UNAVAILABLE', checked_at = now() where s.field_id = w.field_id;
    update field_scheduler.deliveries d set outcome = 'field_unavailable', finished_at = now() where d.request_id = w.request_id;
    return;
  end if;
  update field_scheduler.work q
    set phase = 'running', lease_id = gen_random_uuid(), ticket_digest = null,
        expires_at = clock_timestamp() + interval '4 minutes'
    where q.field_id = w.field_id
    returning q.* into w;
  update public.field_refresh_status s set status = 'running', reason = null where s.field_id = w.field_id;
  select o.source_key, o.captured_at into previous_scene, previous_time
    from public.mvp_observations o
    where o.field_id = w.field_id and o.tenant_id = w.tenant_id
      and o.kind = 'optical' and o.payload #>> '{result,status}' = 'verified'
      and o.payload #>> '{result,indices,NDVI,quality}' = 'valid' and o.payload -> 'polygon' = shape
    order by o.captured_at desc, o.created_at desc limit 1;
  return query select w.field_id, w.tenant_id, shape, w.lease_id, previous_scene, previous_time;
end;
$$;

create or replace function public.finish_field_refresh(
  p_field_id uuid, p_tenant_id uuid, p_lease_id uuid, p_status text, p_geometry jsonb, p_boundary_hash text,
  p_scene_id text, p_captured_at timestamptz, p_processor_version text, p_result jsonb, p_reason text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  w field_scheduler.work%rowtype;
  shape jsonb;
  canonical public.mvp_observations%rowtype;
  final_status text := p_status;
  reason_code text;
begin
  select q.* into w from field_scheduler.work q
    where q.field_id = p_field_id and q.tenant_id = p_tenant_id
      and q.phase = 'running' and q.lease_id = p_lease_id and q.expires_at > clock_timestamp()
    for update;
  if not found then
    raise exception 'LEASE_EXPIRED' using errcode = '40001';
  end if;
  if p_status is null or p_status not in ('updated','unchanged','cloudy','no_scene','error') then
    raise exception 'INVALID_OUTCOME' using errcode = '22023';
  end if;
  reason_code := case when p_reason ~ '^[A-Z0-9_]{1,80}$' then p_reason when p_reason is not null then 'PROCESSING_FAILED' end;
  select f.geometry into shape from public.fields f
    where f.id = w.field_id and f.tenant_id = w.tenant_id for share of f;
  if shape is null then
    final_status := 'error'; reason_code := 'FIELD_UNAVAILABLE';
  elsif shape is distinct from p_geometry then
    final_status := 'error'; reason_code := 'BOUNDARY_CHANGED';
  elsif p_status in ('updated','unchanged') then
    if p_scene_id is null or length(p_scene_id) not between 1 and 250 or p_captured_at is null
      or p_boundary_hash is null or p_boundary_hash !~ '^[a-f0-9]{64}$'
      or p_processor_version is null or length(p_processor_version) not between 1 and 50 then
      raise exception 'INVALID_OBSERVATION' using errcode = '22023';
    end if;
    if p_status = 'updated' then
      if p_result is null or jsonb_typeof(p_result) <> 'object' or octet_length(p_result::text) > 2000000
        or p_result->>'status' is distinct from 'verified'
        or p_result #>> '{indices,NDVI,quality}' is distinct from 'valid' then
        raise exception 'INVALID_OBSERVATION_RESULT' using errcode = '22023';
      end if;
      insert into public.mvp_observations(tenant_id, field_id, kind, source_key, processor_version, boundary_hash, captured_at, payload, acquisition_mode)
      values (w.tenant_id, w.field_id, 'optical', p_scene_id, p_processor_version, p_boundary_hash, p_captured_at,
              jsonb_build_object('polygon', shape, 'result', p_result), 'scheduled')
      on conflict on constraint mvp_observation_dedupe do nothing;
      if not found then
        final_status := 'unchanged';
      end if;
    end if;
    select o.* into canonical from public.mvp_observations o
      where o.field_id = w.field_id and o.tenant_id = w.tenant_id
        and o.kind = 'optical' and o.source_key = p_scene_id and o.boundary_hash = p_boundary_hash
        and o.processor_version = p_processor_version and o.payload -> 'polygon' = shape
        and o.payload #>> '{result,status}' = 'verified'
        and o.payload #>> '{result,indices,NDVI,quality}' = 'valid';
    if not found then
      final_status := 'error'; reason_code := 'OBSERVATION_UNAVAILABLE';
    end if;
  end if;
  if shape = p_geometry then
    select o.* into canonical from public.mvp_observations o
      where o.field_id = w.field_id and o.tenant_id = w.tenant_id and o.kind = 'optical'
        and o.payload #>> '{result,status}' = 'verified'
        and o.payload #>> '{result,indices,NDVI,quality}' = 'valid'
        and o.payload -> 'polygon' = shape and o.boundary_hash = p_boundary_hash
        and o.processor_version = p_processor_version
      order by o.captured_at desc, o.created_at desc limit 1;
  end if;
  update public.field_refresh_status s set
    status = final_status, checked_at = now(), reason = reason_code,
    last_scene_id = case when shape = p_geometry then p_scene_id end,
    last_checked_boundary_hash = case when shape = p_geometry and p_boundary_hash ~ '^[a-f0-9]{64}$' then p_boundary_hash end,
    last_successful_observation_id = coalesce(canonical.id, s.last_successful_observation_id),
    last_successful_captured_at = coalesce(canonical.captured_at, s.last_successful_captured_at),
    last_successful_boundary_hash = coalesce(canonical.boundary_hash, s.last_successful_boundary_hash)
  where s.field_id = w.field_id;
  update field_scheduler.work set
    phase = case when final_status = 'error' and w.attempts < 3 and shape is not null then 'queued' else 'finished' end,
    not_before = now() + make_interval(mins => w.attempts * 3), lease_id = null, expires_at = null
    where field_id = w.field_id;
  update field_scheduler.deliveries set outcome = final_status, finished_at = now() where request_id = w.request_id;
  return final_status;
end;
$$;

create or replace function public.claim_field_interpretation(p_dispatch_token text)
returns table(
  job_id uuid, lease_id uuid, field_id uuid, tenant_id uuid, observation_id uuid, language text,
  boundary_hash text, processor_version text, source_key text, captured_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  w field_scheduler.ai_work%rowtype;
  o public.mvp_observations%rowtype;
begin
  if p_dispatch_token is null or p_dispatch_token !~ '^[0-9a-f]{64}$' then
    raise exception 'DISPATCH_UNAUTHORIZED' using errcode = '28000';
  end if;
  select q.* into w from field_scheduler.ai_work q
    where q.ticket_digest = extensions.digest(p_dispatch_token, 'sha256')
      and q.phase = 'dispatched' and q.expires_at > clock_timestamp()
    for update;
  if not found then
    raise exception 'DISPATCH_UNAUTHORIZED' using errcode = '28000';
  end if;
  select * into o from public.mvp_observations m
    where m.id = w.observation_id and m.kind = 'optical' and m.acquisition_mode = 'scheduled'
      and m.payload #>> '{result,status}' = 'verified'
      and m.payload #>> '{result,indices,NDVI,quality}' = 'valid';
  if not found then
    update field_scheduler.ai_work q set phase = 'finished', ticket_digest = null, expires_at = null where q.job_id = w.job_id;
    update public.field_observation_interpretations a set status = 'unavailable', reason = 'BOUNDARY_CHANGED', updated_at = now()
      where a.observation_id = w.observation_id and a.status <> 'ready';
    update field_scheduler.deliveries d set outcome = 'ai_unavailable', finished_at = now() where d.request_id = w.request_id;
    return;
  end if;
  update field_scheduler.ai_work q
    set phase = 'running', ticket_digest = null, lease_id = gen_random_uuid(),
        expires_at = clock_timestamp() + interval '4 minutes'
    where q.job_id = w.job_id
    returning q.* into w;
  update public.field_observation_interpretations a set status = 'running', reason = null, updated_at = now()
    where a.observation_id = w.observation_id and a.status <> 'ready';
  return query select w.job_id, w.lease_id, w.field_id, w.tenant_id, w.observation_id, 'en'::text,
    o.boundary_hash, o.processor_version, o.source_key, o.captured_at;
end;
$$;

create or replace function public.begin_field_interpretation(p_job_id uuid, p_lease_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  update field_scheduler.ai_work q
    set submitted_at = clock_timestamp()
    where q.job_id = p_job_id and q.lease_id = p_lease_id and q.phase = 'running'
      and q.expires_at > clock_timestamp() and q.submitted_at is null;
  return found;
end;
$$;

create or replace function public.finish_field_interpretation(
  p_job_id uuid, p_lease_id uuid, p_status text, p_report jsonb, p_model text, p_reason text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  w field_scheduler.ai_work%rowtype;
  final_state text := p_status;
  why text;
begin
  select q.* into w from field_scheduler.ai_work q
    where q.job_id = p_job_id and q.lease_id = p_lease_id and q.phase = 'running'
      and q.expires_at > clock_timestamp()
    for update;
  if not found then
    raise exception 'LEASE_EXPIRED' using errcode = '40001';
  end if;
  if p_status is null or p_status not in ('ready','retry','unavailable') then
    raise exception 'INVALID_OUTCOME' using errcode = '22023';
  end if;
  why := case when p_reason ~ '^[A-Z0-9_]{1,80}$' then p_reason else 'PROCESSING_FAILED' end;
  if p_status = 'ready' then
    if w.submitted_at is null or jsonb_typeof(p_report->'en') is distinct from 'object'
      or jsonb_typeof(p_report->'ar') is distinct from 'object' or octet_length(p_report::text) > 240000
      or p_report #>> '{en,language}' is distinct from 'en' or p_report #>> '{ar,language}' is distinct from 'ar'
      or p_report #>> '{en,fieldId}' is distinct from w.field_id::text
      or p_report #>> '{ar,fieldId}' is distinct from w.field_id::text
      or p_model is null or length(p_model) not between 1 and 160 then
      raise exception 'INVALID_INTERPRETATION' using errcode = '22023';
    end if;
  elsif p_status = 'retry' then
    if w.submitted_at is not null and why not in ('GROQ_RATE_LIMIT','PROVIDER_RATE_LIMIT') then
      final_state := 'unavailable'; why := 'DELIVERY_UNCERTAIN';
    elsif w.attempts >= 3 then
      final_state := 'unavailable';
    end if;
  end if;
  update public.field_observation_interpretations a set
    status = final_state, reason = why, updated_at = now(),
    report = case when final_state = 'ready' then p_report -> a.language end,
    model = case when final_state = 'ready' then p_model end,
    completed_at = case when final_state = 'ready' then now() end
    where a.observation_id = w.observation_id and a.status <> 'ready';
  update field_scheduler.ai_work q set
    phase = case when final_state = 'retry' then 'queued' else 'finished' end,
    not_before = now() + make_interval(mins => 3 * w.attempts), lease_id = null, expires_at = null,
    submitted_at = case when final_state = 'retry' then null else q.submitted_at end
    where q.job_id = w.job_id;
  update field_scheduler.deliveries set outcome = 'ai_' || final_state, finished_at = now() where request_id = w.request_id;
  return final_state;
end;
$$;

grant execute on function public.claim_field_refresh(text) to public;
grant execute on function public.finish_field_refresh(uuid, uuid, uuid, text, jsonb, text, text, timestamptz, text, jsonb, text) to public;
grant execute on function public.claim_field_interpretation(text) to public;
grant execute on function public.begin_field_interpretation(uuid, uuid) to public;
grant execute on function public.finish_field_interpretation(uuid, uuid, text, jsonb, text, text) to public;
