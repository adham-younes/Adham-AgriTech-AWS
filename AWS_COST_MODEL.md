# AWS Cost Model & Approval Estimates — Adham AgriTech

- **Target Account:** `959442875784`
- **Region:** `eu-north-1` (Europe / Stockholm)
- **Rule:** **No paid AWS resources were created.** Explicit approval is required before provisioning any billed resource below.
- **Note:** Verify actual AWS Free Tier / credit eligibility inside Billing Console; do not assume credits cover third-party Marketplace models (e.g., Anthropic) or overages.

---

## 1. Estimated Monthly Costs by Stage

### Option A (Recommended): AWS Amplify Gen 3 Stack

| Service | Purpose | Region | Configuration | Est. Dev/Preview | Est. Early Production | Overage / Notes |
|---|---|---|---|---:|---:|---|
| **AWS Amplify Gen 3** | Next.js 15 SSR hosting, CDN, firewall, managed PostgreSQL 17 (PostGIS + pgvector), Auth, Data API | `eu-north-1` | Dev/Preview: **Basic** (1 BCU, 1 GB, auto-pause 7d). Prod: **Pro** (up to 4 BCU, 7d PITR) | **\$0/mo** | **\$20/mo** (Pro Plus: \$45/mo) | Overage **OFF by default**; can set explicit monthly cap |
| **Amazon S3** (dedicated app bucket) | Private uploads, generated JSON/PDF reports, raster outputs | `eu-north-1` | Standard, AES-256, lifecycle to IA/Glacier after 90/365d, 10–50 GB | **\$0–\$1/mo** | **\$1–\$5/mo** | Plus small PUT/GET request fees & egress |
| **Amazon Cognito** *(only if used instead of Amplify Better Auth)* | User pool, email verification, password reset | `eu-north-1` | Essentials tier, < 10,000 MAU | **\$0/mo** | **\$0/mo** | Verify current Cognito MAU free tier |
| **Amazon Bedrock** *(disabled until approved)* | AI agricultural assistant (Converse API) | `eu-north-1` | `eu.amazon.nova-lite-v1:0` (pay-per-token) | **\$0/mo** (disabled) | **\$5–\$25/mo** *(usage-based)* | Depends heavily on tokens/day; cap via rate limit & `maxTokens` |
| **AWS Lambda + SQS + EventBridge** | Scheduled daily review & interpretation workers (replaces `pg_cron`) | `eu-north-1` | 2 Lambdas (512 MB), 2 SQS queues + DLQs, daily schedules | **\$0/mo** | **\$0–\$2/mo** | Typically within Always Free allowances at low volume |
| **AWS Secrets Manager** | Encrypted storage for DB URL, CDSE, AI, weather keys | `eu-north-1` | 1–2 bundled JSON secrets | **\$0.40–\$0.80/mo** | **\$0.80–\$2/mo** | \$0.40/secret/mo + \$0.05 per 10k API calls |
| **Amazon CloudWatch** | Runtime logs, alarms, dashboards | `eu-north-1` | 5 GB/mo free ingestion, 14–30d retention | **\$0/mo** | **\$0–\$5/mo** | Set log retention explicitly to prevent runaway cost |
| **TOTAL (Estimated)** | | | | **~\$0.40–\$2/mo** | **~\$27–\$59/mo** | Excludes external provider plans (Mapbox/EOSDA) |

### Option B (Fallback): Amazon RDS for PostgreSQL 17

| Additional Cost Delta | Configuration | Est. Monthly Cost |
|---|---|---:|
| RDS PostgreSQL `db.t4g.micro` (Single-AZ, 20 GB gp3) | Always-on managed PG 17 + PostGIS + pgvector | **~\$18–\$25/mo** (after free tier) |
| RDS PostgreSQL `db.t4g.small` (Multi-AZ, 50 GB gp3) | HA production DB | **~\$75–\$95/mo** |
| VPC NAT Gateway (only if private Lambdas need internet) | 1 AZ | **~\$35–\$45/mo** |

**Recommendation:** Start with **Option A (Amplify Gen 3 Basic \$0 for preview → Pro \$20/mo for staging/prod)** to minimize idle cost and avoid NAT Gateway overhead while retaining full PostGIS + pgvector support.

---

## 2. Mandatory Approval Checklist Before Creating Resources

- [ ] Amplify Gen 3 app (`preview` Basic \$0, then approve `production` Pro \$20/mo)
- [ ] Dedicated private S3 app bucket (separate from `adham-agritech-2027-data-lake-959442875784`)
- [ ] Secrets Manager secret bundle (`adham-agritech/<env>/runtime`, ~\$0.40/mo each)
- [ ] Bedrock model access & agreement acceptance (EU Nova Lite/Pro) — **never auto-accepted**
- [ ] EventBridge + SQS + Lambda workers
- [ ] Route 53 / DNS cutover for `adham-agritech.com` (only at Phase 10)

---

## 3. Shutdown / Cost Containment Procedure

- Keep Amplify overage **OFF** and configure AWS Budgets alerts at **\$10, \$25, and \$50/mo**.
- Keep `BEDROCK_ENABLED=false` in preview/CI environments.
- Set CloudWatch log group retention to **14 days** (preview) and **30 days** (production).
- Pause/delete unused preview backend branches (`aws amplifygen3 branch delete`).
