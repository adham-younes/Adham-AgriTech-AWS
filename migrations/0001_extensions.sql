-- =============================================================================
-- Migration 0001: Required PostgreSQL Extensions (AWS Amplify Gen 3 & RDS PG 17)
-- =============================================================================
-- Compatible with both AWS Amplify Gen 3 managed PostgreSQL 17 (extensions schema)
-- and Amazon RDS / Aurora PostgreSQL 17 / local Docker PostGIS.
-- Note: pg_cron is intentionally NOT enabled here because Amplify Gen 3 disallows
-- pg_cron; scheduled jobs use Amazon EventBridge + AWS Lambda + SQS instead.

create schema if not exists extensions;

-- Geospatial types, spatial indexing (GIST), and GeoJSON conversion
create extension if not exists "postgis" with schema extensions cascade;

-- Vector similarity search (HNSW / IVFFlat) for agronomy RAG knowledge base
create extension if not exists "vector" with schema extensions cascade;

-- UUID generation and cryptographic helpers
create extension if not exists "uuid-ossp" with schema extensions cascade;
create extension if not exists "pgcrypto" with schema extensions cascade;

-- Trigram text search & case-insensitive text (Arabic + English labels)
create extension if not exists "pg_trgm" with schema extensions cascade;
create extension if not exists "citext" with schema extensions cascade;

-- Ensure extensions schema is resolvable without explicit qualification
do $$
begin
  if not exists (
    select 1 from pg_settings where name = 'search_path' and setting like '%extensions%'
  ) then
    -- Session-level only (Amplify/RDS non-superuser safe); configure DB search_path in RDS/Amplify console if needed.
    perform set_config('search_path', current_setting('search_path') || ', extensions', false);
  end if;
end $$;
