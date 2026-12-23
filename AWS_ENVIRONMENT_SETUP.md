# AWS Environment Setup Guide — Adham AgriTech

- **Target Account:** `959442875784`
- **Target Region:** `eu-north-1`
- **Local AWS Profile:** `adham-project` (local dev only — **never** in production)

---

## 1. Environment Variable Templates

| File | Purpose |
|---|---|
| `.env.example` | Complete reference template (all AWS + open data + legacy vars) |
| `.env.local.example` | Local development template (Docker PostGIS + SSO profile) |
| `.env.production.example` | Production template (IAM roles + Secrets Manager, no static keys) |

Never commit `.env`, `.env.local`, or `.env.production.local`.

---

## 2. Variable Classification & Configuration Status

| Variable | Public / Secret | Source | Current Status |
|---|---|---|---|
| `AWS_REGION` | Public config | Fixed | `eu-north-1` |
| `AWS_ACCOUNT_ID` | Public config | Fixed | `959442875784` |
| `AWS_PROFILE` | Local-only | Local `~/.aws/config` SSO | `adham-project` (NOT configured in this VM) |
| `APP_ENV` | Public config | Per environment | `development` / `preview` / `staging` / `production` |
| `NEXT_PUBLIC_APP_URL` | Public config | Per environment | `http://localhost:3003` (local) / `https://adham-agritech.com` (prod) |
| `DATABASE_URL` | **Secret** | Amplify Gen 3 / RDS + Secrets Manager | **NOT CONFIGURED** |
| `AWS_S3_BUCKET` | Config | Dedicated private S3 app bucket | **NOT CONFIGURED** (approval required before creation) |
| `AWS_COGNITO_USER_POOL_ID` | Config | Cognito User Pool | **NOT CONFIGURED** |
| `AWS_COGNITO_CLIENT_ID` | Config | Cognito App Client | **NOT CONFIGURED** |
| `AMPLIFY_BACKEND_URL` | Public config | Amplify Gen 3 backend | **NOT CONFIGURED** |
| `AMPLIFY_BACKEND_PUBLISHABLE_KEY` | Public config | Amplify Gen 3 backend | **NOT CONFIGURED** |
| `AWS_AMPLIFY_APP_ID` | Config | Amplify App | **NOT CONFIGURED** |
| `BEDROCK_ENABLED` | Config | Safety flag | `false` (until model access & pricing verified) |
| `BEDROCK_REGION` | Config | Fixed | `eu-north-1` |
| `BEDROCK_MODEL_ID` | Config | Bedrock EU inference profile | `eu.amazon.nova-lite-v1:0` (unverified in account) |
| `AWS_SECRETS_MANAGER_SECRET_ID` | Config | Secrets Manager ARN/name | **NOT CONFIGURED** |
| `AWS_SSM_PARAMETER_PREFIX` | Config | SSM path prefix | `/adham-agritech/<env>/` (unprovisioned) |
| `AWS_SQS_REFRESH_QUEUE_URL` | Config | SQS queue | **NOT CONFIGURED** |
| `AWS_SQS_INTERPRETATION_QUEUE_URL` | Config | SQS queue | **NOT CONFIGURED** |
| `INTERNAL_JOB_TOKEN` | **Secret** | Secrets Manager | **NOT CONFIGURED** |
| `SESSION_SECRET` | **Secret** | Secrets Manager | **NOT CONFIGURED** |
| `AGRITECH_CDSE_CLIENT_ID` / `_SECRET` | **Secret** | Copernicus Data Space | **NOT CONFIGURED** |
| `OPENWEATHER_API_KEY` | **Secret** | OpenWeather | **NOT CONFIGURED** |
| `GROQ_API_KEY` / `GOOGLE_AI_API_KEY` / `OPENAI_API_KEY` | **Secret** | Optional fallback AI providers | **NOT CONFIGURED** |
| `NEXT_PUBLIC_AGRITECH_ARCGIS_IMAGERY_KEY` | Public (origin-restricted) | ArcGIS | Recovered locally outside repo per `README.md` |
| `NEXT_PUBLIC_AGRITECH_GEOAPIFY_MAP_KEY` | Public (origin-restricted) | Geoapify | Recovered locally outside repo per `README.md` |
| `MAPBOX_BROWSER_DISPLAY_TOKEN` / `MAPBOX_SECRET_TOKEN` | **Secret** | Mapbox | **NOT CONFIGURED** |

---

## 3. Local AWS CLI Authentication (IAM Identity Center)

Configure locally on your workstation — **never** use root credentials or permanent IAM access keys:

```bash
aws configure sso --profile adham-project
# Region: eu-north-1
# Account: 959442875784
aws sso login --profile adham-project
aws sts get-caller-identity --profile adham-project
```

Verify the returned `Account` equals `959442875784` before running any AWS command.

---

## 4. Amplify 4 KB Environment Variable Limit

AWS Amplify enforces a **4 KB total JSON limit** on environment variables.
Therefore:
- Put only non-secret config + `AWS_SECRETS_MANAGER_SECRET_ID` / `AWS_SSM_PARAMETER_PREFIX` in Amplify env vars.
- Put `DATABASE_URL`, `SESSION_SECRET`, `INTERNAL_JOB_TOKEN`, `AGRITECH_CDSE_CLIENT_SECRET`, and AI/weather/map secrets inside **AWS Secrets Manager** and resolve them server-side via `src/lib/aws/secrets.ts` using the Amplify/Lambda IAM execution role.

---

## 5. Local PostgreSQL 17 + PostGIS + pgvector Setup

```bash
cp .env.local.example .env.local
# Set a strong LOCAL_DB_PASSWORD in your shell or .env.local
LOCAL_DB_PASSWORD="<strong-local-password>" docker compose up -d db
docker compose exec db pg_isready -U adham_local -d adham_agritech
```

`infra/local-db/init/00_run_migrations.sh` is mounted into `/docker-entrypoint-initdb.d`; on first container initialization it creates the local `extensions` schema and applies every file in `migrations/` in filename order (the Amplify backend already provides `extensions`, which is why the migration itself must not create it).
