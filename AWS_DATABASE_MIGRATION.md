# AWS Database Migration Plan — Adham AgriTech

- **Source Database:** Supabase PostgreSQL `17.6` (`utuhqykvoqurmqzpovuu`, `eu-west-1`) — **UNTOUCHED**
- **Target Database:** AWS Amplify Gen 3 Managed PostgreSQL `17` (`eu-north-1`) — RDS PostgreSQL `17` documented as scale-up fallback
- **Required Extensions:** `postgis`, `vector` (`pgvector`), `uuid-ossp`, `pgcrypto`, `pg_trgm`, `citext` (all verified allowed on Amplify Gen 3)

---

## 1. New SQL Migration Suite (`migrations/`)

| File | Purpose |
|---|---|
| `migrations/20261223000001_extensions.sql` | Enables `postgis`, `vector`, `uuid-ossp`, `pgcrypto`, `pg_trgm`, `citext` in `extensions` schema (Amplify-safe; omits disallowed `pg_cron`) |
| `migrations/20261223000002_core_domain_schema.sql` | Normalized multi-tenant domain schema: `organizations`, `users`, `memberships`, `crop_types`, `data_sources`, `farms`, `fields`, `field_boundaries` (PostGIS `MultiPolygon 4326` + `ST_IsValid` + generated `area_ha` + GIST index), `crop_seasons`, `satellite_scenes`, `vegetation_indices`, `weather_observations`, `soil_observations`, `field_inspections`, `recommendations`, `ai_reports`, `ai_conversations`, `ai_messages`, `knowledge_documents`, `knowledge_chunks` (`vector(1024)` + HNSW index), `processing_jobs`, `audit_logs`, `subscriptions`, `usage_records` |
| `migrations/20261223000003_rls_and_tenant_isolation.sql` | Fail-closed **Force RLS** across all tenant tables via `app_security.current_app_user_id()`, `is_org_member()`, `is_org_writer()`, `is_org_admin()`, plus tenant-safe `match_knowledge_chunks_v2()` |
| `migrations/20261223000004_seed_open_reference_data.sql` | Open reference metadata only: 20 MENA crop types (`wheat`, `rice`, `barley`, `maize`, `cotton`, `sugarcane`, `sugar_beet`, `potato`, `onion`, `tomato`, `citrus`, `date_palm`, `olive`, `mango`, `grape`, `fava_bean`, `clover`, `alfalfa`, `sesame`, `strawberry`) & 7 open data sources (`sentinel-2-l2a`, `sentinel-1-grd`, `landsat-c2-l2`, `nasa-power`, `open-meteo`, `soilgrids-v2`, `manual-scouting`). **Zero fake farms or sensor readings.** |

---

## 2. Source-to-Target Entity Mapping

| Legacy Supabase Table(s) | AWS Target Table | Key Transformation |
|---|---|---|
| `public.tenants` | `public.organizations` | Rename for clarity; add `country_code`, `default_language`, `timezone` |
| `auth.users` + `profiles` | `public.users` | Decouple from `auth.users`; store `auth_provider` + `auth_subject` (`sub`) |
| `public.memberships` | `public.memberships` | `tenant_id` → `organization_id`; enforce role enum + status |
| `public.farms` | `public.farms` | Add PostGIS `centroid geometry(Point, 4326)` + GIST index |
| `public.fields` | `public.fields` | Add `crop_type_id`, PostGIS `current_geometry`, `boundary_hash` |
| (inline GeoJSON) | `public.field_boundaries` | Versioned PostGIS `MultiPolygon` history with auto-computed `area_ha` |
| `ndvi_records` / `satellite_ndvi_timeseries` | `satellite_scenes` + `vegetation_indices` | Full provenance: source, acquisition/processing timestamps, resolution, methodology, quality, version |
| `weather_snapshots_daily` / `weather_forecasts` | `public.weather_observations` | Unified observation + forecast with `is_forecast` & provenance |
| `soil_tests` | `public.soil_observations` | Distinguishes `lab_test`, `sensor`, and `gridded_estimate` |
| `field_scouting_notes` | `public.field_inspections` | Adds optional PostGIS point + S3 attachment keys |
| `irrigation_recommendations_daily` | `public.recommendations` | Generalizes across crop/irrigation/nutrition/scouting/pest/soil |
| `reports` / `field_observation_interpretations` | `public.ai_reports` | Tracks model provider/ID, evidence JSON, S3 key |
| `ai_conversations` / `ai_messages` | Same names | Adds `organization_id`, token usage metering, model ID |
| `knowledge_documents` / `knowledge_chunks` | Same names | `vector(1024)` + HNSW cosine index + tenant-aware RPC |
| `field_scheduler.*` / `ingestion_jobs` / `job_runs` | `public.processing_jobs` | Moves scheduling to EventBridge + SQS + Lambda (RLS enabled!) |
| `audit_events` | `public.audit_logs` | Read-only for org admins under Force RLS |
| `subscriptions` / `usage_events` | `subscriptions` / `usage_records` | Clean tenant-scoped SaaS metering |

---

## 3. Safe Production Data Cutover Procedure (When Approved)

1. **Snapshot & Backup:** Take logical `pg_dump` export of Supabase (stored encrypted outside Git, never in repo).
2. **Apply Schema to Staging First:** Run `scripts/run-migrations-local.sh` against staging AWS DB (`DATABASE_URL`).
3. **Transform & Load:** Map `tenants` → `organizations`, export valid GeoJSON polygons into `field_boundaries` using `ST_Multi(ST_GeomFromGeoJSON(...))`, verify `ST_IsValid`.
4. **Validate Counts & Integrity:** Compare source vs target row counts per table, foreign-key orphans (`0`), PostGIS area deltas (`<0.1%`), and RLS cross-tenant isolation tests.
5. **Dual-Run / Freeze Window:** Cutover read/write traffic only after stakeholder sign-off.
6. **Keep Supabase Intact:** Do **not** delete the Supabase project or data during stabilization.

---

## 4. Data Retention & Backups

- **Amplify Gen 3 Pro:** 7-day automated PITR (Pro Plus: 14-day). Restore creates a new isolated backend branch without overwriting production.
- **Temporal Pruning:** Archive raw weather/satellite payloads > 24 months to private S3 Glacier Instant Retrieval via scheduled Lambda (replaces `archive_and_prune_temporal_data` `pg_cron` job).
