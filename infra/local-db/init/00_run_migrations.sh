#!/bin/sh
# Local Docker initialization only (postgis/postgis image).
# On AWS Amplify Gen 3 the `extensions` schema already exists as a platform
# schema and migrations must not create it, so the schema is created here and
# then every file in migrations/ is applied in filename order.
set -e
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" -c 'create schema if not exists extensions;'
for f in /migrations/*.sql; do
  echo "Applying local migration: $f"
  psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" -f "$f"
done
