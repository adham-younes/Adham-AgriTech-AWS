# AWS Security Architecture & IAM Guide — Adham AgriTech

- **Target Account:** `959442875784` (never root; never AWS Organizations management account)
- **Region:** `eu-north-1`

---

## 1. Authentication & Credential Hygiene

- **Local development:** IAM Identity Center (`aws configure sso --profile adham-project`). Never create permanent IAM access keys.
- **CI/CD (GitHub Actions):** GitHub OIDC federation assuming a narrowly scoped deployment role (`sts:AssumeRoleWithWebIdentity`).
- **Hosted AWS runtimes (Amplify SSR & Lambda):** IAM execution roles via AWS SDK v3 default credential provider chain.
- **Runtime guardrails:** `src/lib/aws/config.ts` (`getAwsReadinessSummary()`) actively emits warnings if `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` are set or if `AWS_PROFILE` is present in a hosted runtime.

---

## 2. Least-Privilege IAM Policy Templates

### A. Runtime Execution Role (Amplify SSR / Lambda)
Scope explicitly to account `959442875784`, region `eu-north-1`, and project resource prefixes:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "S3AppBucketTenantObjects",
      "Effect": "Allow",
      "Action": ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"],
      "Resource": "arn:aws:s3:::<APP_BUCKET_NAME>/exports/*"
    },
    {
      "Sid": "ExplicitDenyProtectedDataLakeWrites",
      "Effect": "Deny",
      "Action": ["s3:PutObject", "s3:DeleteObject", "s3:PutBucketPolicy", "s3:PutBucketAcl"],
      "Resource": [
        "arn:aws:s3:::adham-agritech-2027-data-lake-959442875784",
        "arn:aws:s3:::adham-agritech-2027-data-lake-959442875784/*"
      ]
    },
    {
      "Sid": "SecretsManagerReadProjectSecret",
      "Effect": "Allow",
      "Action": ["secretsmanager:GetSecretValue"],
      "Resource": "arn:aws:secretsmanager:eu-north-1:959442875784:secret:adham-agritech/*"
    },
    {
      "Sid": "SSMReadProjectParameters",
      "Effect": "Allow",
      "Action": ["ssm:GetParametersByPath", "ssm:GetParameter"],
      "Resource": "arn:aws:ssm:eu-north-1:959442875784:parameter/adham-agritech/*"
    },
    {
      "Sid": "BedrockConverseOnlyAfterApproval",
      "Effect": "Allow",
      "Action": ["bedrock:InvokeModel", "bedrock:InvokeModelWithResponseStream"],
      "Resource": [
        "arn:aws:bedrock:eu-north-1::foundation-model/amazon.nova-*",
        "arn:aws:bedrock:eu-north-1:959442875784:inference-profile/eu.amazon.nova-*"
      ]
    }
  ]
}
```

### B. Developer SSO Role (`adham-project`)
Grant read-only discovery + Amplify preview deploy permissions only; require explicit break-glass approval for production DB restores, billing, IAM changes, and DNS updates.

---

## 3. Multi-Tenant Isolation & Defense in Depth

1. **Application Layer:** Every API route (including `/api/aws/storage/presign`) verifies the authenticated user's membership in `organizationId` before touching data or generating S3 URLs. Client-supplied tenant IDs are never trusted alone.
2. **Database Layer (Force RLS):** `migrations/20261223000003_rls_and_tenant_isolation.sql` enables `FORCE ROW LEVEL SECURITY` on all 16 tenant-scoped tables plus `organizations`, `memberships`, `users`, `audit_logs`, `knowledge_documents`, and `knowledge_chunks`. `withTenantTransaction()` sets `app.current_user_id` transaction-locally and rejects non-UUIDs before opening a DB connection.
3. **Storage Layer (Private S3):**
   - Block all public access (`BlockPublicAcls`, `IgnorePublicAcls`, `BlockPublicPolicy`, `RestrictPublicBuckets`).
   - Default SSE-S3 (`AES256`) or SSE-KMS encryption.
   - Strict tenant UUID prefix (`exports/<tenantId>/...`), path-traversal blocking, MIME allowlist, 25 MiB cap, and 5–15 minute presigned URL expiry.
   - Hard code-level block against writing/deleting inside `adham-agritech-2027-data-lake-959442875784`.
4. **AI Safety (Amazon Bedrock):**
   - `BEDROCK_ENABLED` defaults to `false`; fails closed until model access, quotas, and pricing are approved.
   - Existing evidence/citation validation guards (`src/lib/ai/field-evidence.ts`, `specialist-report.ts`) remain enforced.
5. **Web Security Headers:** Existing CSP and security headers preserved in `next.config.mjs` and `vercel.json` (replicate in Amplify custom headers).
6. **Secret Redaction:** `/api/aws/health` returns only booleans, region, account ID, and non-sensitive extension versions — never connection strings, tokens, or stack traces.

---

## 4. Legacy Security Issues Remediated / Tracked

- **5 Supabase Edge Functions had `verify_jwt: false`:** Replaced by SQS-triggered Lambda workers (`infra/lambda/*.ts`) authenticating via Secrets Manager `INTERNAL_JOB_TOKEN` with no public anonymous trigger.
- **`field_scheduler` non-RLS tables:** Consolidated into RLS-protected `public.processing_jobs`.
- **Supabase Advisor warnings** (callable `SECURITY DEFINER`, disabled leaked password protection, extension schema placement): Resolved in `migrations/20261223000001–20261223000003` (`extensions` schema, fixed `search_path`, Cognito/Amplify password policies).
- **Still pending before production:** Rotate all 39 redacted provider credentials tracked in `database/environment/recovery-status.json`; confirm no secrets exist in client bundles via CI check.
