# Supabase database recovery materials

Project: Adham AgriTech
Project ref: utuhqykvoqurmqzpovuu
Region: eu-west-1
PostgreSQL: 17.6
PostGIS: 3.3.7
pgvector: 0.8.0

This folder contains the live schema inventory, generated TypeScript database types,
migration history, indexes, policies, functions, triggers, extensions, storage bucket
metadata, current issue/advisor output, and source exports of the five active Edge
Functions.

IMPORTANT SCOPE LIMITATION: this is a metadata/schema recovery package, not a
complete physical backup of production rows, Auth users, Storage object bytes, cron
run history, or Supabase-managed internal schemas. No production user data has been
copied into this public repository. The production database remains untouched.

The migration history lists 19 applied migrations, with latest
20261130155020_shared_agronomy_memory_and_reviewed_references. The original SQL
migration files were not present in the Vercel source upload. Treat the JSON
introspection files as recovery references, not as ready-to-apply migrations.

The field_scheduler schema contains scheduler/control state and its tables are
not RLS-enabled. Review these policies and privileges carefully before reproducing
them in a new AWS database.

The Edge Function index records their original deployment versions and verify_jwt
settings. Their source is preserved under supabase/functions/. Do not redeploy
these functions until their authentication model and secrets have been reviewed.
