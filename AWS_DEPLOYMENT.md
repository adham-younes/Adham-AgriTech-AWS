# AWS Deployment & Operations Guide — Adham AgriTech

- **Target Account:** `959442875784`
- **Region:** `eu-north-1`
- **Production Domain:** `https://adham-agritech.com` (**DNS UNCHANGED — do not switch without explicit approval**)

---

## 1. Pre-Deployment Gates

Before deploying to staging/preview:
1. Authenticate AWS CLI via IAM Identity Center (`adham-project`) and verify:
   ```bash
   aws sts get-caller-identity --profile adham-project
   # Confirm Account === "959442875784"
   ```
2. Approve resource list & estimated monthly costs in `AWS_COST_MODEL.md`.
3. Provision:
   - Dedicated private S3 app bucket (block public access, SSE-S3 encryption, lifecycle rules).
   - AWS Secrets Manager secret `adham-agritech/preview/runtime`.
   - Amplify Gen 3 app (`amplify.jsonc`) connected to GitHub via OIDC/GitHub App.
4. Recover/rotate required third-party provider secrets (CDSE, OpenWeather, Mapbox, AI fallback if used) into Secrets Manager.

---

## 2. CI/CD Workflow (`.github/workflows/ci.yml`)

Every PR and push to `main` / `develop` runs:
1. `npm ci --no-audit --no-fund`
2. `npm run type-check`
3. `npm test` (unit + AWS adapter security tests)
4. `node scripts/audit-supabase-refs.mjs --summary`
5. `npm run build` (Next.js production build)

For automated AWS deployments, configure **GitHub OIDC federation** (`aws-actions/configure-aws-credentials`) with a narrowly scoped IAM role for account `959442875784`. **Never** add static `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` to GitHub Secrets.

---

## 3. First Preview / Staging Deployment (When Approved)

1. Push branch to GitHub or deploy via Amplify CLI:
   ```bash
   aws amplifygen3 deploy --env preview --profile adham-project
   ```
2. Verify migrations applied (`20261223000001_extensions.sql` through `20261223000004_seed_open_reference_data.sql`).
3. Verify health endpoint:
   ```bash
   curl -fsS https://<PREVIEW_URL>/api/aws/health | jq .
   ```
   Confirm `database.connected: true`, `database.postgisVersion` non-null, `database.pgvectorVersion` non-null, `aws.warnings: []`.
4. Verify S3 presigned upload/download with two distinct test tenants (confirm cross-tenant request returns `403`).
5. Verify Arabic RTL and English LTR dashboards, maps, and empty states.

---

## 4. Rollback Procedure

- **Hosting / App:** Amplify supports **instant rollback** to the previous verified deployment from Console or CLI without mutating the database.
- **Database:** Restore production from Amplify PITR backup into a **new isolated backend branch** (leaves live DB untouched while verifying recovered rows).
- **DNS:** Production DNS remains on Vercel until Phase 10 cutover approval; rollback is reverting DNS/alias target.

---

## 5. Production Release Gate (Phase 10 — Requires Explicit Approval)

Do NOT switch `https://adham-agritech.com` DNS until ALL 17 acceptance criteria in `AWS_MIGRATION_STATUS.md` are marked verified against the staging/preview deployment.
