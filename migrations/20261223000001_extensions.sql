-- =============================================================================
-- Migration 20261223000001: Required PostgreSQL Extensions
-- =============================================================================
-- Compatible with the AWS Amplify Gen 3 managed PostgreSQL backend (extensions
-- schema) and with Amazon RDS / Aurora PostgreSQL / local PostGIS.
--
-- Rules for the Amplify Gen 3 backend (verified 2026-12-23):
-- - Only extensions on the backend allowlist can be created, always with
--   `with schema extensions cascade`.
-- - `extensions` is a platform schema that already exists; a migration must
--   not create it.
-- - pg_cron is NOT allowed on Amplify Gen 3; scheduled jobs use Amazon
--   EventBridge + SQS + AWS Lambda instead.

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
