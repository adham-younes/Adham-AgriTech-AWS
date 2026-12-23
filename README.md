# Adham AgriTech — AWS-Native Agricultural Intelligence SaaS

Agentic AI Agricultural Intelligence SaaS platform for farms, agricultural organizations, agronomists, and consultants across **Egypt** (initial market), **GCC**, and **North Africa**.

- **Languages:** Arabic (RTL, default) & English (LTR)
- **Domain:** `https://adham-agritech.com`
- **Target AWS Account:** `959442875784` | **Region:** `eu-north-1` (Europe / Stockholm)
- **Current State:** Migrating from recovered Vercel/Supabase deployment (`dpl_24vWNh4PhtorAMUHowRgawxom1rz`) to **AWS Amplify Gen 3 (Next.js 15 SSR + PostgreSQL 17 with PostGIS & pgvector)**, **private Amazon S3**, **Amazon Bedrock (gated)**, **EventBridge/SQS/Lambda**, **Secrets Manager/SSM**, and **CloudWatch**.

See [AWS_MIGRATION_STATUS.md](AWS_MIGRATION_STATUS.md) for live phase progress and remaining blockers.

---

## Architecture Documentation

| Document | Contents |
|---|---|
| [AWS_MIGRATION_AUDIT.md](AWS_MIGRATION_AUDIT.md) | Phase 0 repository, Supabase dependency, security & risk audit |
| [AWS_ARCHITECTURE.md](AWS_ARCHITECTURE.md) | Verified AWS Amplify Gen 3 architecture & RDS fallback comparison |
| [AWS_SERVICE_MAPPING.md](AWS_SERVICE_MAPPING.md) | Complete Supabase → AWS service mapping |
| [AWS_ENVIRONMENT_SETUP.md](AWS_ENVIRONMENT_SETUP.md) | Environment templates, variable status & Amplify 4 KB secret guide |
| [AWS_DATABASE_MIGRATION.md](AWS_DATABASE_MIGRATION.md) | PostgreSQL 17 + PostGIS + pgvector schema, RLS & cutover plan |
| [AWS_SECURITY.md](AWS_SECURITY.md) | Least-privilege IAM templates, tenant isolation & secret hygiene |
| [AWS_COST_MODEL.md](AWS_COST_MODEL.md) | Monthly cost estimates & approval checklist |
| [AWS_DEPLOYMENT.md](AWS_DEPLOYMENT.md) | CI/CD, preview deploy, health check & rollback runbook |
| [AWS_TEST_REPORT.md](AWS_TEST_REPORT.md) | Exact verification outputs (`type-check`, `test`, `build`, audit) |

---

## Local Development

Requirements: Node.js 22+, npm, and Docker (for local PostGIS + pgvector database).

```bash
npm ci --no-audit --no-fund
cp .env.local.example .env.local
# Fill only verified local or sandbox values — never commit .env.local.
npm run dev   # http://localhost:3003
```

### Local PostgreSQL 17 + PostGIS + pgvector

```bash
LOCAL_DB_PASSWORD="<strong-local-password>" docker compose up -d db
docker compose exec db pg_isready -U adham_local -d adham_agritech
```

Migrations in `migrations/20261223000001–20261223000004` apply automatically on first startup. To re-run manually against a target DB:

```bash
DATABASE_URL="postgresql://..." ./scripts/run-migrations-local.sh
```

---

## AWS Authentication (Local)

Use IAM Identity Center (never root credentials or permanent IAM access keys):

```bash
aws configure sso --profile adham-project   # Account 959442875784, eu-north-1
aws sso login --profile adham-project
aws sts get-caller-identity --profile adham-project
```

Hosted AWS runtimes use IAM execution roles via the AWS SDK v3 default credential chain.

---

## Testing & Verification

```bash
npm run type-check                        # TypeScript strict check
npm test                                  # Domain + AWS adapter security tests
node scripts/audit-supabase-refs.mjs      # Classify remaining Supabase refs
npm run build                             # Next.js 15 production build
```

---

## Key Safety Rules

- `.env*` files (except `*.example`) are ignored by Git. Never commit secrets, tokens, or private user data.
- Protected bucket `adham-agritech-2027-data-lake-959442875784` is blocked from application writes in `src/lib/aws/s3.ts`.
- `BEDROCK_ENABLED` defaults to `false` until model access, EU inference profiles, and pricing are approved.
- Production DNS (`adham-agritech.com`) and the original Supabase project (`database/README.md`) remain untouched until explicit cutover approval.
