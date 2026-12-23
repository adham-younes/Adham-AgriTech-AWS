# AWS Migration Audit — Adham AgriTech

- **Product:** Adham AgriTech (`https://adham-agritech.com`)
- **Target AWS Account:** `959442875784` (Region: `eu-north-1`, Europe / Stockholm)
- **Audit Date:** 2026-12-23
- **Branch:** `feat/aws-migration` (branched from `main` at `c30a3c7`)
- **AWS Cloud Mutations Performed:** **NONE** — AWS CLI is not installed and no AWS credentials are authenticated in this environment.

---

## 1. AWS Environment Verification (Phase 0)

| Check | Result |
|---|---|
| AWS CLI | **NOT INSTALLED** |
| AWS Caller Identity | **UNAUTHENTICATED** (cannot verify account `959442875784` from this VM) |
| AWS Profiles | None configured |
| AWS Env Vars | None set (`AWS_*`, `BEDROCK_*`, `AMPLIFY_*`) |
| Docker | Installed & running (`Docker version 29.10.0`) |
| Node / npm | `v22.23.5` / `12.2.2` |
| Protected S3 Bucket | `adham-agritech-2027-data-lake-959442875784` — **NOT inspected/modified** (unauthenticated) |

Per engineering directive Section 2, all cloud mutations were halted and work proceeded on safe repository modernization, verified AWS architecture design, SDK v3 adapters, SQL migrations, tests, and deliverables.

---

## 2. Existing Architecture

- **Source Origin:** Recovery copy of Vercel Production deployment `dpl_24vWNh4PhtorAMUHowRgawxom1rz` (CLI upload, no prior Git SHA).
- **Frontend Framework:** Next.js `15.5.29` (App Router), React `19.3.1`, TypeScript `5`, Tailwind CSS `4`.
- **i18n / Directionality:** Arabic RTL default (`<html lang="ar" dir="rtl">` in `src/app/layout.tsx`) with English LTR toggle (`src/lib/i18n/locales/ar.json`, `en.json`).
- **Backend / API Layer:** Next.js Route Handlers under `src/app/api/**` plus legacy `src/pages/api/billing/index.ts`.
- **Dashboard Routes:** 39 pages under `src/app/dashboard/**` (farms, fields, boundaries, observations, crop monitoring, irrigation, soil analysis, weather, reports, AI assistant, forum, marketplace, settings).
- **Database Metadata (`database/`):** Supabase PostgreSQL `17.6` (`utuhqykvoqurmqzpovuu`, `eu-west-1`), PostGIS `3.3.7`, pgvector `0.8.0`, `pg_cron` `1.6.4`, 52 `public` tables, 6 `field_scheduler` tables (non-RLS), 19 applied migrations (latest: `20261130155020_shared_agronomy_memory_and_reviewed_references`).
- **Edge Functions (`database/edge-functions/`):** 5 active Deno functions (`job-dispatcher`, `system-health`, `fetch-weather-daily`, `fetch-ndvi`, `generate-report-monthly`) — **all configured with `"verify_jwt": false`**.
- **AI Providers:** Vercel AI SDK (`ai` v5) with Groq (`@ai-sdk/groq`), Google (`@ai-sdk/google`), OpenAI (`@ai-sdk/openai`), and xAI compatible support in `src/lib/ai/provider-registry.ts`.
- **Geospatial / Data Providers:** Mapbox GL, Leaflet, Geoapify, ArcGIS, Copernicus Data Space (`CDSE`), EOSDA, OpenWeather, NASA POWER.

---

## 3. Supabase Dependency Inventory (Pre-Migration Scan)

Exact scan across `src/`, `scripts/`, `public/`, root configs (excluding `node_modules/`, `.next/`, `.git/`, `database/`):

- **Total files referencing `supabase`:** **120 files**
- **Files directly importing `@supabase/*`:** **29 files**

### Pattern Breakdown in `src/`
| Pattern | Files | Notes |
|---|---|---|
| `@supabase` imports | 29 | 15 in `src/lib/`, 9 client pages (`createBrowserClient`), 4 API routes, 1 field component |
| `createClient` | 38 | Mix of Supabase helper & SDK calls |
| `createBrowserClient` | 11 | Dashboard client components |
| `createServerClient` | 2 | `src/lib/supabase/server.ts`, `src/lib/supabase/middleware.ts` |
| `NEXT_PUBLIC_SUPABASE` | 24 | Public URL/anon key references |
| `SUPABASE_SERVICE_ROLE_KEY` | 8 | Server privileged client/routes |
| `storage.from` | **1** | Only `src/app/api/field-reports/route.ts` (`exports` bucket) |
| `auth.getUser` | 16 | Session verification |
| `auth.getSession` | 1 | Client session check |
| `supabase.functions` | **0** | Not invoked from Next.js `src/` |
| Realtime (`.channel(` / `realtime`) | **0** | No active Realtime subscriptions in `src/` |
| `pgvector` / `match_` | **0** | Defined in DB (`match_knowledge_chunks`), unused by `src/` |
| `.rpc(` | 3 | `field-refresh.ts`, `field-interpretation.ts`, `mvp-data.ts` |

### Other Cloud / Provider References in `src/`
| Provider | Files | Action |
|---|---|---|
| `mapbox` | 14 | Preserve (requires token recovery/rotation) |
| `eosda` | 23 | Preserve as optional secondary provider |
| `copernicus` / `CDSE` | 13 | Preserve (primary free Sentinel-1/2 source) |
| `openweather` | 11 | Preserve alongside NASA POWER / Open-Meteo |
| `arcgis` / `geoapify` | 10 / 9 | Preserve public origin-restricted basemaps |
| `firebase` | 1 | Audit & remove if unused |
| `insforge` | 2 | Legacy unused auth shim (`src/lib/insforge/`) |
| `@google-cloud` / `stripe` / `osiris` | 0 | Unused packages in `package.json` |

### Reproducible Classification Command
Run `node scripts/audit-supabase-refs.mjs` (or `--summary`) at any time to reclassify every file as `runtime`, `migration`, `docs`, `test`, or `unused`.

---

## 4. Existing Defects, Security Findings & Technical Debt

1. **TypeScript Build Blocker (FIXED on `feat/aws-migration`):** `tsconfig.json` excluded `"supabase/functions"` only, not `"database"` or `"infra"`, causing 88 Deno TS errors that broke `npm run type-check` and `npm run build`.
2. **Unauthenticated Edge Functions:** All 5 recovered Supabase Edge Functions had `"verify_jwt": false`.
3. **Database Advisor Issues (`database/advisors/current-issues.json`):** 9 issues (6 warnings: callable `SECURITY DEFINER` functions, leaked password protection disabled, RLS `auth.*` init plan re-evaluation, extensions in `public`, multiple permissive policies; 3 info: missing PK, unindexed FKs, unused indexes).
4. **Non-RLS Scheduler Schema:** 6 tables in `field_scheduler` lack RLS (`control`, `work`, `deliveries`, `dispatch_budget`, `ai_work`, `ai_budget`).
5. **Missing Legacy Script Targets in `package.json`:** `tests/sensors-payload.test.ts`, `scripts/activate-services.sh`, `scripts/000_create_functions.sql`, `scripts/reset-database.sql`, `scripts/async-post-deploy.js`, `scripts/monitor-health.js`.
6. **Duplicate Root App Files:** `src/app/new-page.tsx`, `src/app/_page.tsx`, `src/app/page.tsx.new`.
7. **Unresolved Secrets (39 placeholders):** Documented in `database/environment/recovery-status.json`. No secret values are committed.

---

## 5. Features That Must Be Preserved

- Multi-tenant farm & field CRUD with polygon boundary editing & SHA-256 boundary hashing.
- Sentinel-2 optical (NDVI/NDMI/NDRE) and Sentinel-1 SAR (VH/VV) analysis pipelines with provenance.
- NASA POWER / OpenWeather climate & daily water budget calculations.
- Field scouting notes, typed follow-up records, and specialist review workflow.
- Evidence-based AI assistant with strict hallucination/citation guards (`src/lib/ai/*`).
- Arabic RTL & English LTR responsive UI and PWA caching.
- Existing 108/108 domain verification tests in `scripts/verify-*.cjs`.

---

## 6. Migration Risks & Mitigations

| Risk | Severity | Mitigation |
|---|---|---|
| No live AWS auth in VM | High | Zero cloud mutations; complete repo/IaC/migrations/tests cleanly first |
| PostGIS & pgvector compatibility | High | Verified official AWS Amplify Gen 3 PG 17 allowed extensions list (`postgis`, `postgis_raster`, `vector`) |
| `pg_cron` disallowed on Amplify Gen 3 | Medium | Replaced with EventBridge Scheduler + SQS + AWS Lambda (`infra/lambda/`) |
| Amplify 4 KB env var total cap | Medium | Move secrets to AWS Secrets Manager / SSM (`src/lib/aws/secrets.ts`) |
| Amplify Gen 3 Edge Runtime unsupported | Medium | Standard Node.js SSR middleware compatibility documented |
| 39 missing provider credentials | High | Recover/rotate in provider consoles & store in Secrets Manager; never hardcode |
| Existing `supabase` data migration | High | Keep Supabase project untouched until row/geometry/RLS validation passes |
| Accidental writes to existing S3 data lake | Critical | Hard guard in `src/lib/aws/s3.ts` blocks writes/deletes to `adham-agritech-2027-data-lake-959442875784` |

---

## 7. Required IAM Permissions (Least Privilege)

See `AWS_SECURITY.md` for full scoped policies required by:
1. Deployment Role (GitHub OIDC / Amplify CI/CD)
2. Runtime SSR & Lambda Execution Role (S3 app bucket prefix, Bedrock `Converse`/`ConverseStream`, Secrets Manager read, SSM path read, CloudWatch Logs, SQS send/receive)
3. Developer SSO Permission Set (`adham-project` in account `959442875784`)
