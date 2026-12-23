# AWS Service Mapping — Supabase to AWS

| Supabase Capability | Current Usage in Repo | AWS Replacement | Code / IaC Location | Status |
|---|---|---|---|---|
| **Supabase Auth** | 16 `auth.getUser`, 1 `auth.getSession`, 11 `createBrowserClient`, 2 `createServerClient` | **Amazon Cognito** (JWKS JWT verification) or **Amplify Gen 3 Auth** | `src/lib/aws/auth.ts` | Adapter complete; UI/route cutover pending live pool |
| **Supabase PostgreSQL** | 52 `public` tables, PostGIS `3.3.7`, `pgvector 0.8.0` | **Amplify Gen 3 PostgreSQL 17** (or **RDS PG 17** fallback) | `migrations/20261223000001–20261223000004`, `src/lib/aws/db.ts`, `docker-compose.yml` | Schema, RLS, pool & Docker setup complete |
| **Supabase Storage** | 1 file: `src/app/api/field-reports/route.ts` (`exports` bucket) | **Private Amazon S3 App Bucket** + presigned URLs | `src/lib/aws/s3.ts`, `src/app/api/aws/storage/presign/route.ts` | Adapter + presign route complete; bucket provisioning pending approval |
| **Supabase Edge Functions** | 5 Deno functions in `database/edge-functions/` (`verify_jwt: false`) | **AWS Lambda** (Node.js 22) behind SQS | `infra/lambda/daily-field-review.ts`, `infra/lambda/field-interpretation.ts` | Handlers implemented; IaC deploy pending AWS auth |
| **Supabase `pg_cron`** | `configure_adham_cron_jobs` + `field_scheduler.*` | **Amazon EventBridge Scheduler + SQS + DLQ** | `infra/lambda/*` | Architecture & workers ready; schedule deploy pending AWS auth |
| **Supabase Realtime** | **0 usages** in `src/` | Polling / HTTP refresh (add AppSync Events only if real-time UI required) | N/A (not needed) | No migration needed |
| **Supabase Vector (`pgvector`)** | `knowledge_chunks` + `match_knowledge_chunks` RPC | PostgreSQL 17 **`vector` (`pgvector`) + HNSW index** | `migrations/20261223000001_extensions.sql`, `20261223000002_core_domain_schema.sql`, `20261223000003_rls_and_tenant_isolation.sql` (`match_knowledge_chunks_v2`) | Schema & tenant-safe RPC ready |
| **Supabase RLS** | Policies in `database/schema/policies.json` | **PostgreSQL Force RLS** using `app.current_user_id` | `migrations/20261223000003_rls_and_tenant_isolation.sql`, `withTenantTransaction()` | Complete & tested for fail-closed guard |
| **Supabase Secrets (`read_secret`)** | `read_secret` DB function + `.env.production.local` | **AWS Secrets Manager** & **SSM Parameter Store** | `src/lib/aws/secrets.ts` | Complete with TTL cache & IAM default chain |
| **AI Providers (Groq/Google/OpenAI)** | `src/lib/ai/provider-registry.ts` | **Amazon Bedrock Converse API** (EU inference profile) behind abstraction | `src/lib/aws/bedrock.ts` | Adapter complete; gated by `BEDROCK_ENABLED=false` |
| **Hosting (Vercel)** | `vercel.json` | **AWS Amplify Gen 3 Hosting** (Next.js 15 SSR, `eu-north-1`) | `amplify.jsonc`, `.github/workflows/ci.yml` | Config & CI ready; deployment pending AWS auth |
| **Monitoring / Logs** | Console logs + `/api/services/health` | **Amazon CloudWatch** + `/api/aws/health` | `src/app/api/aws/health/route.ts` | Health endpoint complete & unit-tested |

---

## Explicitly Rejected / Unnecessary AWS Services

To avoid over-engineering and unnecessary cost:
- **DynamoDB:** Rejected — core product is relational + geospatial (`PostGIS`) + vector (`pgvector`).
- **API Gateway (REST/HTTP):** Not needed for Next.js SSR routes hosted on Amplify; reserve only for external third-party webhook ingestion if needed later.
- **Step Functions:** Not justified yet — EventBridge + SQS + Lambda covers daily field refresh & interpretation with partial batch failure handling and DLQ.
- **Amazon OpenSearch Serverless:** Rejected — `pgvector` HNSW inside PostgreSQL handles early/mid-scale RAG at \$0 incremental cost.
- **NAT Gateway (unless VPC RDS required):** Avoided on Amplify Gen 3 serverless DB to save ~\$35+/month.
