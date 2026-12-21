# Adham AgriTech

Recovery copy of the source uploaded to Vercel Production deployment
dpl_24vWNh4PhtorAMUHowRgawxom1rz (created 26 November 2026).

This copy was recovered from the deployment's CLI-uploaded source tree, not from
the old GitHub repository. Vercel reported the deployment source as cli; it did
not include a Git commit SHA or branch reference. The source root contained 510
files and approximately 156 MB.

## Local setup

Requirements: Node.js compatible with the lockfile and npm.

    npm ci
    cp .env.example .env.local
    # Fill required credentials from the relevant providers.
    npm run dev

The app's development command uses port 3003. Production build:

    npm run build

## Integrations

The project uses Supabase, maps/imagery providers (Mapbox, Geoapify, ArcGIS),
Copernicus Data Space/Sentinel, weather services, EOSDA, Groq and Google AI/Vertex
AI. See .env.example for variable names and database/environment/ for credential
recovery status.

Credentials are intentionally not included in this repository. The Vercel CLI
initially replaced 42 secret values with [SENSITIVE]. The ArcGIS and Geoapify map
keys were recovered from Vercel, and the public Supabase URL and anon key were
recovered through the connected Supabase project. These values are stored only
in a local environment file outside this repository. After those recoveries,
39 sensitive placeholders remain in that local Vercel-pulled file; the exact
variable names are listed in database/environment/recovery-status.json.
The Mapbox browser/server tokens, Supabase service-role key, Groq, Copernicus,
Google AI/Vertex, EOSDA and internal job secrets still require secure retrieval
or rotation. Mapbox-backed views and server integrations cannot be considered
fully restored until their missing credentials are supplied.

## Database materials

See database/README.md. This repository contains database schema metadata and
generated types, not production user rows or private storage objects. The original
Supabase project remains unchanged.

## Safety and deployment

- .env* files (except .env.example) are ignored by Git.
- Do not commit service-role keys, provider secrets, OAuth credentials, database
  passwords, storage exports or private user data.
- This repository is a source recovery handoff for future AWS work. No AWS
  resources were provisioned and no Vercel Production deployment was changed.
- Review environment variables, database policies, Edge Function authentication,
  deployment commands and AWS replacements before any deployment.
