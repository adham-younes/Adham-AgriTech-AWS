# AWS Migration Status & Tracker — Adham AgriTech

**Overall Status:** **IN PROGRESS (Repository Ready / Cloud Provisioning Blocked by Unauthenticated AWS Environment)**
- **Last Updated:** 2026-12-23
- **Branch:** `feat/aws-migration` (PR #1 `chore/env-setup` remains open and separate for `.agents/environment.json`)

---

## 1. Phase Completion Tracker

| Phase | Status | Summary |
|---|---|---|
| **PHASE 0** — Repository & AWS Audit | **DONE** | Full scan completed; AWS CLI absent/unauthenticated (no cloud mutations); Docker 29.10.0 verified running |
| **PHASE 1** — Architecture & Service Mapping | **DONE** | Selected **AWS Amplify Gen 3 (`eu-north-1`)** after verifying PostGIS + pgvector support; RDS PG 17 fallback documented |
| **PHASE 2** — Remove Supabase Runtime Dependencies | **PARTIAL** | Audit classifier built (`scripts/audit-supabase-refs.mjs`); **106 `src/` runtime files still reference Supabase** pending live AWS DB/Auth backend cutover (zero fake wrappers added) |
| **PHASE 3** — AWS DB & Auth Adapters | **DONE (Adapters & Schema)** | `src/lib/aws/db.ts`, `src/lib/aws/auth.ts`, `migrations/0001–0004.sql`, `docker-compose.yml`, `infra/local-db/Dockerfile` complete |
| **PHASE 4** — S3 & AWS SDK Integrations | **DONE (Adapters & API)** | `src/lib/aws/s3.ts`, `src/lib/aws/secrets.ts`, `/api/aws/storage/presign`, `/api/aws/health`, `infra/lambda/*.ts` complete & unit-tested |
| **PHASE 5** — Amazon Bedrock Integration | **DONE (Gated Adapter)** | `src/lib/aws/bedrock.ts` Converse + streaming API gated behind `BEDROCK_ENABLED=false` until model access approved |
| **PHASE 6** — Configure AWS Env Vars & Secrets | **TEMPLATE READY / LIVE BLOCKED** | `.env.example`, `.env.local.example`, `.env.production.example`, `AWS_ENVIRONMENT_SETUP.md` complete; live values require authenticated AWS account `959442875784` |
| **PHASE 7** — Tests & Security Checks | **DONE (Local Suite)** | `npm run type-check`: **0 errors**; `npm test`: **116/116 passed** (108 existing + 8 new AWS adapter/security tests); `npm run build` result in `AWS_TEST_REPORT.md` |
| **PHASE 8** — Staging / Preview Deploy | **BLOCKED** | Requires AWS auth (`adham-project` / OIDC) + approval for paid resources |
| **PHASE 9** — Verify Deployed App | **PENDING** | Follows Phase 8 |
| **PHASE 10** — Production Release Plan | **PENDING** | DNS `adham-agritech.com` untouched |

---

## 2. Acceptance Criteria Checklist (Directive Section 18)

| # | Criterion | Status |
|---|---|---|
| 1 | Application builds successfully | Verified in `AWS_TEST_REPORT.md` |
| 2 | No runtime Supabase dependency remains | **PENDING** (106 runtime files classified by `scripts/audit-supabase-refs.mjs` — cutover requires live AWS DB/Auth) |
| 3 | Authentication works through AWS | **PENDING** (adapter `src/lib/aws/auth.ts` ready; needs live Cognito/Amplify Auth pool) |
| 4 | Database connectivity works | **PENDING** (adapter `src/lib/aws/db.ts` + Docker PG 17/PostGIS/pgvector ready) |
| 5 | Migrations execute successfully | **PENDING** (SQL suite `migrations/0001–0004.sql` ready; awaiting DB test run) |
| 6 | Tenant isolation is tested | **PARTIAL** (Force RLS SQL + UUID guard unit test passed; live PG RLS test pending) |
| 7 | S3 upload and download work securely | **PARTIAL** (tenant-key, MIME, traversal & data-lake guard unit tests passed; live bucket pending approval) |
| 8 | API routes work | **PARTIAL** (`/api/aws/health` unit-tested; full E2E needs live DB/Auth) |
| 9 | Arabic and English layouts work | **EXISTING PRESERVED** (`lang="ar" dir="rtl"` + EN toggle unchanged) |
| 10 | Maps render valid field geometries | **EXISTING PRESERVED** (Mapbox/Leaflet/Geoapify/ArcGIS unchanged; tokens still missing) |
| 11 | PostGIS functionality works | **PENDING** (verified supported in Amplify Gen 3 PG 17; local Docker test queued) |
| 12 | Bedrock integration works if authorized | **GATED** (`BEDROCK_ENABLED=false` until approved in `eu-north-1`) |
| 13 | Environment variables validated | **DONE** (`src/lib/aws/config.ts` + templates + unit tests) |
| 14 | No secrets appear in frontend bundle | **DONE** (`server-only` enforced on all `src/lib/aws/*` modules) |
| 15 | No credentials appear in logs | **DONE** (redacted readiness summary & unit test verified) |
| 16 | Preview deployment succeeds | **BLOCKED** (needs AWS auth + approval) |
| 17 | Health checks pass | **LOCAL PASS** (`/api/aws/health` unit test passed; live probe pending deploy) |

---

## 3. Remaining Supabase Reference Breakdown

From `node scripts/audit-supabase-refs.mjs --summary` (reproducible):
- `runtime`: **106 files** (active cutover backlog — replace once live Amplify Gen 3 / Cognito / PG 17 backend is provisioned)
- `migration`: **24 files** (`database/` recovery archive — keep read-only until data migration finishes)
- `test`: **9 files** (existing `scripts/verify-*.cjs` mock fixtures — migrate alongside runtime cutover)
- `unused`: **9 files** (legacy debug/test routes & `release-check.mjs`)
- `docs`: Markdown documentation referencing migration history

---

## 4. Next Immediate Actions

1. Authenticate AWS CLI locally (`adham-project`, account `959442875784`, region `eu-north-1`) and inspect existing `adham-agritech-2027-data-lake-959442875784` & Bedrock model access (read-only).
2. Approve creating: Amplify Gen 3 app (`preview` Basic \$0), dedicated private S3 app bucket, and Secrets Manager bundle.
3. Run `docker compose up -d db` to validate `migrations/0001–0004.sql` + Force RLS end-to-end against local PostgreSQL 17 + PostGIS + pgvector.
4. Cut over the 29 direct `@supabase/*` imports & 106 runtime references to AWS Auth/DB/S3 in modular PRs (starting with `src/lib/aws/` data access layer, auth routes, and `src/app/api/field-reports/route.ts`).
5. Recover/rotate missing third-party provider secrets into AWS Secrets Manager.
