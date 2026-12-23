# AWS Target Architecture — Adham AgriTech

- **Account:** `959442875784` (Dedicated project account; never root or Org management)
- **Primary Region:** `eu-north-1` (Europe / Stockholm)
- **Domain:** `https://adham-agritech.com` (DNS unchanged until explicit production cutover approval)
- **Target Markets:** Egypt (initial), GCC, North Africa
- **Languages:** Arabic RTL (default) & English LTR

---

## 1. Architecture Decision Summary

### Primary Choice: **AWS Amplify (Gen 3)** in `eu-north-1`

Verified against official AWS Amplify User Guide documentation (December 2026):

| Requirement | Amplify Gen 3 Support | Verified Notes |
|---|---|---|
| Region `eu-north-1` (Stockholm) | **YES** | Both SSR hosting and managed backends supported |
| Next.js `15.5.29` SSR | **YES** | Supports `15.5.15+` (recommends `16.2+`) |
| Managed PostgreSQL `17` | **YES** | Serverless, scales to zero when idle, branch-isolated preview DBs |
| **PostGIS** (`postgis`, `postgis_raster`) | **YES** | Officially in the 28 allowed extensions list |
| **pgvector** (`vector`) | **YES** | Officially in the 28 allowed extensions list |
| Other needed extensions | **YES** | `uuid-ossp`, `pgcrypto`, `pg_trgm`, `citext`, `unaccent`, `btree_gin`, `btree_gist` |
| RLS (`anon`/`authenticated`/`service_role`) | **YES** | Native PostgreSQL RLS enforced on Data API & direct connections |
| `pg_cron` | **NO** | Disallowed — replaced by **EventBridge Scheduler + SQS + AWS Lambda** |
| Edge Runtime routes | **NO** | Runs middleware/SSR on Node.js runtime |
| Env variable quota | **4 KB max** | Secrets stored in **AWS Secrets Manager** / **SSM Parameter Store** |
| Auth schema note | `auth."user"(id)` | Our new schema uses app-owned `public.users(auth_subject)` for portability across Cognito & Amplify Auth |

### Fallback / Scale-Up Option: **Amazon RDS for PostgreSQL 17**

Choose RDS PostgreSQL 17 instead of Amplify managed PostgreSQL **only if** any of the following become mandatory:
- VPC-private networking with fixed peering/PrivateLink to external services
- Dedicated always-on compute with zero cold-start latency
- Custom `postgresql.conf` superuser parameters or disallowed extensions (e.g., `pg_cron`, `postgres_fdw`)
- Cross-region read replicas or custom backup retention > 14 days

Because our schema (`migrations/*.sql`) and runtime client (`src/lib/aws/db.ts` using `pg`) use **standard PostgreSQL 17 + PostGIS + pgvector**, switching between Amplify Gen 3 PostgreSQL and RDS PostgreSQL requires **only changing `DATABASE_URL`**.

---

## 2. Logical Architecture Diagram

```mermaid
flowchart TD
  User["Browser / Mobile PWA (AR RTL / EN LTR)"] --> Amplify["AWS Amplify Gen 3 Hosting (Next.js 15 SSR, eu-north-1)"]
  Amplify --> Auth["Amazon Cognito / Amplify Auth (JWT / JWKS)"]
  Amplify --> DB["PostgreSQL 17 + PostGIS + pgvector (Fail-Closed RLS)"]
  Amplify --> S3["Private Amazon S3 App Bucket (Presigned URLs, AES-256)"]
  Amplify --> Bedrock["Amazon Bedrock Converse API (EU Inference Profile, Gated)"]
  Amplify --> Secrets["AWS Secrets Manager & SSM Parameter Store"]
  Amplify --> Ext["Open Data: Sentinel-1/2 (CDSE), Landsat, NASA POWER, Open-Meteo, SoilGrids"]

  EB["EventBridge Scheduler"] --> SQS["Amazon SQS (Refresh & Interpretation Queues + DLQ)"]
  SQS --> Lambda["AWS Lambda Workers (infra/lambda/*.ts)"]
  Lambda --> Amplify
  Lambda --> Secrets

  Amplify --> CW["Amazon CloudWatch Logs, Metrics & Alarms"]
  Lambda --> CW
```

---

## 3. Data Lake Separation

Existing bucket `adham-agritech-2027-data-lake-959442875784`:
- **Status:** Untouched, uninspected (no live AWS auth in VM).
- **Policy:** Dedicated **application bucket** required for user uploads, generated reports, and attachments (`AWS_S3_BUCKET`). Code-level guard in `src/lib/aws/s3.ts` explicitly rejects writes/deletes to the data-lake bucket.

---

## 4. Environment Separation

| Environment | Branch | Purpose | Auth/DB Isolation |
|---|---|---|---|
| `development` | local | Docker PostGIS 17 + pgvector (`docker-compose.yml`) | Isolated local container |
| `preview` | PR / `feat/*` | Amplify Gen 3 branch preview environment | Isolated backend branch |
| `staging` | `develop` | Pre-production QA & integration testing | Dedicated DB/S3 prefix/secrets |
| `production` | `main` | Live `https://adham-agritech.com` (approval required) | Dedicated Pro/Pro Plus DB, 7–14d PITR |
