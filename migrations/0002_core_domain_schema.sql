-- =============================================================================
-- Migration 0002: Adham AgriTech AWS-Native Multi-Tenant Domain Schema
-- =============================================================================
-- Supports Egypt, GCC, and North Africa; Arabic (RTL) & English (LTR);
-- all agricultural crops (never restricted to specific crops).
-- Uses PostgreSQL 17 + PostGIS (SRID 4326) + pgvector (1024-dim for Cohere/Titan EU).
-- Preserves existing Supabase domain semantics while removing auth.users coupling.

set local search_path = public, extensions;

-- -----------------------------------------------------------------------------
-- 1. Identity, Organizations & Multi-Tenant Access
-- -----------------------------------------------------------------------------
create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 2 and 160),
  slug citext unique not null,
  country_code char(2) not null default 'EG' check (country_code ~ '^[A-Z]{2}$'),
  default_language text not null default 'ar' check (default_language in ('ar', 'en')),
  timezone text not null default 'Africa/Cairo',
  status text not null default 'active' check (status in ('active', 'suspended', 'archived')),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Application-owned user directory mapped to external IdP subject
-- (Amazon Cognito sub or Amplify Gen 3 auth."user".id)
create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  auth_provider text not null default 'cognito' check (auth_provider in ('cognito', 'amplify', 'migrated_supabase')),
  auth_subject text unique not null,
  email citext unique not null,
  full_name text,
  phone text,
  preferred_language text not null default 'ar' check (preferred_language in ('ar', 'en')),
  role text not null default 'farmer' check (role in ('owner', 'admin', 'agronomist', 'consultant', 'operator', 'viewer', 'farmer')),
  email_verified boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.memberships (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  role text not null check (role in ('owner', 'admin', 'agronomist', 'consultant', 'operator', 'viewer')),
  status text not null default 'active' check (status in ('active', 'invited', 'revoked')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, user_id)
);
create index if not exists idx_memberships_user on public.memberships (user_id) where status = 'active';
create index if not exists idx_memberships_org on public.memberships (organization_id);

-- -----------------------------------------------------------------------------
-- 2. Open Reference Catalogs: Crops & Provenance Data Sources
-- -----------------------------------------------------------------------------
create table if not exists public.crop_types (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  name_en text not null,
  name_ar text not null,
  scientific_name text,
  category text not null check (category in ('cereal', 'vegetable', 'fruit', 'legume', 'forage', 'oilseed', 'tree', 'fiber', 'herb', 'other')),
  regions text[] not null default array['EG'],
  typical_growing_days integer check (typical_growing_days is null or typical_growing_days > 0),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.data_sources (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  provider_name text not null,
  source_type text not null check (source_type in ('satellite_optical', 'satellite_sar', 'weather', 'soil', 'field_sensor', 'manual_scouting', 'knowledge_base')),
  license_type text not null default 'open',
  base_url text,
  spatial_resolution_m numeric(10, 2),
  temporal_revisit_days numeric(6, 2),
  attribution text not null,
  is_active boolean not null default true,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 3. Farms, Fields, PostGIS Boundaries & Crop Seasons
-- -----------------------------------------------------------------------------
create table if not exists public.farms (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 160),
  description text,
  country_code char(2) not null default 'EG' check (country_code ~ '^[A-Z]{2}$'),
  region_name text,
  centroid geometry(Point, 4326),
  total_area_ha numeric(12, 4) check (total_area_ha is null or total_area_ha >= 0),
  created_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_farms_org on public.farms (organization_id);
create index if not exists idx_farms_centroid_gist on public.farms using gist (centroid);

create table if not exists public.fields (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  farm_id uuid not null references public.farms(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 160),
  crop_type_id uuid references public.crop_types(id) on delete set null,
  crop_label text,
  soil_type text,
  irrigation_system text,
  area_ha numeric(12, 4) check (area_ha is null or area_ha >= 0),
  current_geometry geometry(MultiPolygon, 4326),
  boundary_hash text,
  status text not null default 'active' check (status in ('active', 'fallow', 'archived')),
  metadata jsonb not null default '{}'::jsonb,
  created_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_fields_org on public.fields (organization_id);
create index if not exists idx_fields_farm on public.fields (farm_id);
create index if not exists idx_fields_geometry_gist on public.fields using gist (current_geometry);

-- Versioned field boundary history with PostGIS validation
create table if not exists public.field_boundaries (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  field_id uuid not null references public.fields(id) on delete cascade,
  version integer not null check (version >= 1),
  geometry geometry(MultiPolygon, 4326) not null check (ST_IsValid(geometry)),
  geojson jsonb not null,
  boundary_hash text not null,
  area_ha numeric(12, 4) generated always as ((ST_Area(geometry::geography) / 10000.0)::numeric(12, 4)) stored,
  is_current boolean not null default true,
  source_id uuid references public.data_sources(id) on delete set null,
  created_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (field_id, version)
);
create index if not exists idx_field_boundaries_org on public.field_boundaries (organization_id);
create index if not exists idx_field_boundaries_field_current on public.field_boundaries (field_id) where is_current = true;
create index if not exists idx_field_boundaries_geom_gist on public.field_boundaries using gist (geometry);

create table if not exists public.crop_seasons (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  field_id uuid not null references public.fields(id) on delete cascade,
  crop_type_id uuid references public.crop_types(id) on delete set null,
  season_name text not null,
  variety text,
  planting_date date,
  expected_harvest_date date,
  actual_harvest_date date,
  expected_yield_t_ha numeric(10, 3) check (expected_yield_t_ha is null or expected_yield_t_ha >= 0),
  actual_yield_t_ha numeric(10, 3) check (actual_yield_t_ha is null or actual_yield_t_ha >= 0),
  status text not null default 'planned' check (status in ('planned', 'active', 'harvested', 'failed', 'archived')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (expected_harvest_date is null or planting_date is null or expected_harvest_date >= planting_date)
);
create index if not exists idx_crop_seasons_org_field on public.crop_seasons (organization_id, field_id);

-- -----------------------------------------------------------------------------
-- 4. Satellite Scenes, Vegetation Indices, Weather & Soil (with Provenance)
-- -----------------------------------------------------------------------------
create table if not exists public.satellite_scenes (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  field_id uuid not null references public.fields(id) on delete cascade,
  data_source_id uuid not null references public.data_sources(id),
  scene_identifier text not null,
  collection text not null,
  acquisition_date timestamptz not null,
  processing_date timestamptz not null default now(),
  resolution_m numeric(8, 2),
  cloud_cover_pct numeric(5, 2) check (cloud_cover_pct is null or (cloud_cover_pct >= 0 and cloud_cover_pct <= 100)),
  valid_pixel_ratio numeric(5, 4) check (valid_pixel_ratio is null or (valid_pixel_ratio >= 0 and valid_pixel_ratio <= 1)),
  orbit_direction text check (orbit_direction is null or orbit_direction in ('ASCENDING', 'DESCENDING')),
  s3_bucket text,
  s3_key text,
  methodology text not null,
  quality_flags jsonb not null default '{}'::jsonb,
  processor_version text not null,
  boundary_hash text,
  created_at timestamptz not null default now(),
  unique (field_id, data_source_id, scene_identifier)
);
create index if not exists idx_satellite_scenes_org_field_date on public.satellite_scenes (organization_id, field_id, acquisition_date desc);

create table if not exists public.vegetation_indices (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  field_id uuid not null references public.fields(id) on delete cascade,
  satellite_scene_id uuid references public.satellite_scenes(id) on delete set null,
  data_source_id uuid not null references public.data_sources(id),
  index_type text not null check (index_type in ('NDVI', 'NDMI', 'NDRE', 'EVI', 'SAVI', 'VH_VV_RATIO')),
  acquisition_date timestamptz not null,
  processing_date timestamptz not null default now(),
  mean_value numeric(8, 5) not null check (mean_value >= -2 and mean_value <= 2),
  median_value numeric(8, 5),
  min_value numeric(8, 5),
  max_value numeric(8, 5),
  std_dev numeric(8, 5) check (std_dev is null or std_dev >= 0),
  coverage_ratio numeric(5, 4) check (coverage_ratio is null or (coverage_ratio >= 0 and coverage_ratio <= 1)),
  resolution_m numeric(8, 2),
  methodology text not null,
  quality_status text not null default 'valid' check (quality_status in ('valid', 'partial', 'cloudy', 'estimated', 'invalid')),
  processor_version text not null,
  boundary_hash text,
  raster_s3_key text,
  created_at timestamptz not null default now()
);
create index if not exists idx_vegetation_indices_lookup on public.vegetation_indices (organization_id, field_id, index_type, acquisition_date desc);

create table if not exists public.weather_observations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  field_id uuid not null references public.fields(id) on delete cascade,
  data_source_id uuid not null references public.data_sources(id),
  observed_at timestamptz not null,
  is_forecast boolean not null default false,
  temp_min_c numeric(6, 2),
  temp_max_c numeric(6, 2),
  temp_avg_c numeric(6, 2),
  humidity_pct numeric(5, 2) check (humidity_pct is null or (humidity_pct >= 0 and humidity_pct <= 100)),
  precipitation_mm numeric(8, 2) check (precipitation_mm is null or precipitation_mm >= 0),
  et0_mm numeric(8, 2) check (et0_mm is null or et0_mm >= 0),
  wind_speed_ms numeric(6, 2) check (wind_speed_ms is null or wind_speed_ms >= 0),
  solar_radiation_kwh_m2 numeric(8, 4) check (solar_radiation_kwh_m2 is null or solar_radiation_kwh_m2 >= 0),
  methodology text not null,
  quality_info jsonb not null default '{}'::jsonb,
  processor_version text not null,
  processing_date timestamptz not null default now(),
  created_at timestamptz not null default now(),
  check (temp_max_c is null or temp_min_c is null or temp_max_c >= temp_min_c)
);
create index if not exists idx_weather_obs_lookup on public.weather_observations (organization_id, field_id, observed_at desc);

create table if not exists public.soil_observations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  field_id uuid not null references public.fields(id) on delete cascade,
  data_source_id uuid not null references public.data_sources(id),
  sampled_at timestamptz not null,
  observation_kind text not null check (observation_kind in ('lab_test', 'sensor', 'gridded_estimate')),
  depth_cm_top numeric(6, 2) default 0,
  depth_cm_bottom numeric(6, 2),
  ph numeric(4, 2) check (ph is null or (ph >= 0 and ph <= 14)),
  ec_ds_m numeric(8, 3) check (ec_ds_m is null or ec_ds_m >= 0),
  moisture_pct numeric(5, 2) check (moisture_pct is null or (moisture_pct >= 0 and moisture_pct <= 100)),
  organic_matter_pct numeric(5, 2) check (organic_matter_pct is null or (organic_matter_pct >= 0 and organic_matter_pct <= 100)),
  nitrogen_ppm numeric(10, 2),
  phosphorus_ppm numeric(10, 2),
  potassium_ppm numeric(10, 2),
  texture_class text,
  methodology text not null,
  quality_info jsonb not null default '{}'::jsonb,
  processor_version text not null,
  processing_date timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index if not exists idx_soil_obs_lookup on public.soil_observations (organization_id, field_id, sampled_at desc);

-- -----------------------------------------------------------------------------
-- 5. Field Inspections, Recommendations & AI Reports / Knowledge RAG
-- -----------------------------------------------------------------------------
create table if not exists public.field_inspections (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  field_id uuid not null references public.fields(id) on delete cascade,
  inspector_id uuid references public.users(id) on delete set null,
  inspected_at timestamptz not null default now(),
  category text check (category is null or category in ('growth', 'irrigation', 'pest', 'disease', 'nutrient', 'soil', 'harvest', 'other')),
  severity text not null default 'info' check (severity in ('info', 'low', 'medium', 'high', 'critical')),
  location geometry(Point, 4326),
  note text not null,
  recommended_action text,
  follow_up_date date,
  attachment_s3_keys text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_field_inspections_org_field on public.field_inspections (organization_id, field_id, inspected_at desc);
create index if not exists idx_field_inspections_loc_gist on public.field_inspections using gist (location);

create table if not exists public.recommendations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  field_id uuid not null references public.fields(id) on delete cascade,
  crop_season_id uuid references public.crop_seasons(id) on delete set null,
  category text not null check (category in ('irrigation', 'nutrition', 'scouting', 'pest_disease', 'soil', 'harvest', 'monitoring')),
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high', 'urgent')),
  language text not null default 'ar' check (language in ('ar', 'en')),
  title text not null,
  rationale text not null,
  evidence jsonb not null default '[]'::jsonb,
  confidence text not null default 'moderate' check (confidence in ('low', 'moderate', 'high')),
  source_model text,
  status text not null default 'open' check (status in ('open', 'accepted', 'dismissed', 'completed')),
  valid_until timestamptz,
  created_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_recommendations_org_field on public.recommendations (organization_id, field_id, status);

create table if not exists public.ai_reports (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  field_id uuid references public.fields(id) on delete cascade,
  farm_id uuid references public.farms(id) on delete cascade,
  report_type text not null,
  language text not null default 'ar' check (language in ('ar', 'en')),
  period_start date,
  period_end date,
  summary text,
  payload jsonb not null default '{}'::jsonb,
  evidence_sources jsonb not null default '[]'::jsonb,
  model_provider text,
  model_id text,
  s3_bucket text,
  s3_key text,
  status text not null default 'ready' check (status in ('queued', 'processing', 'ready', 'failed')),
  generated_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists idx_ai_reports_org_field on public.ai_reports (organization_id, field_id, created_at desc);

create table if not exists public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  field_id uuid references public.fields(id) on delete set null,
  title text,
  language text not null default 'ar' check (language in ('ar', 'en')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  conversation_id uuid not null references public.ai_conversations(id) on delete cascade,
  role text not null check (role in ('system', 'user', 'assistant')),
  content text not null,
  citations jsonb not null default '[]'::jsonb,
  model_provider text,
  model_id text,
  input_tokens integer,
  output_tokens integer,
  created_at timestamptz not null default now()
);
create index if not exists idx_ai_messages_conv on public.ai_messages (conversation_id, created_at);

create table if not exists public.knowledge_documents (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete cascade, -- NULL = shared reviewed public reference
  title text not null,
  language text not null default 'ar' check (language in ('ar', 'en')),
  source_url text,
  citation text,
  is_reviewed boolean not null default false,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.knowledge_chunks (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete cascade,
  document_id uuid not null references public.knowledge_documents(id) on delete cascade,
  chunk_index integer not null check (chunk_index >= 0),
  content text not null,
  embedding vector(1024),
  created_at timestamptz not null default now(),
  unique (document_id, chunk_index)
);
create index if not exists idx_knowledge_chunks_hnsw on public.knowledge_chunks using hnsw (embedding vector_cosine_ops);

-- -----------------------------------------------------------------------------
-- 6. Processing Jobs, Audit Logs, Subscriptions & Usage Metering
-- -----------------------------------------------------------------------------
create table if not exists public.processing_jobs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  field_id uuid references public.fields(id) on delete cascade,
  job_type text not null,
  status text not null default 'queued' check (status in ('queued', 'leased', 'running', 'completed', 'failed', 'cancelled')),
  lease_id uuid,
  lease_expires_at timestamptz,
  attempts integer not null default 0,
  max_attempts integer not null default 3,
  idempotency_key text unique,
  payload jsonb not null default '{}'::jsonb,
  result jsonb,
  error_reason text,
  scheduled_for timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists idx_processing_jobs_status on public.processing_jobs (status, scheduled_for);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete set null,
  actor_user_id uuid references public.users(id) on delete set null,
  action text not null,
  resource_type text not null,
  resource_id text,
  request_id text,
  ip_address inet,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists idx_audit_logs_org_time on public.audit_logs (organization_id, created_at desc);

create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null unique references public.organizations(id) on delete cascade,
  plan_code text not null default 'free' check (plan_code in ('free', 'starter', 'pro', 'enterprise')),
  status text not null default 'active' check (status in ('trialing', 'active', 'past_due', 'cancelled')),
  billing_provider text not null default 'manual',
  external_customer_id text,
  external_subscription_id text,
  current_period_start timestamptz,
  current_period_end timestamptz,
  limits jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.usage_records (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  metric_name text not null,
  quantity numeric(14, 4) not null check (quantity >= 0),
  unit text not null,
  period_date date not null default current_date,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists idx_usage_records_org_metric_date on public.usage_records (organization_id, metric_name, period_date desc);
