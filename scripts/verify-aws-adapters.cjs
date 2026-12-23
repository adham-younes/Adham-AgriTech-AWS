const { test } = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const path = require("node:path")
const vm = require("node:vm")
const ts = require("typescript")

function loadTs(relPath, mocks = {}, env = {}) {
  const fullPath = path.join(__dirname, "..", "src", relPath)
  const source = fs.readFileSync(fullPath, "utf8")
  const transpiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
    fileName: fullPath,
  }).outputText

  const mod = { exports: {} }
  const customRequire = (id) => {
    if (id === "server-only") return {}
    if (Object.prototype.hasOwnProperty.call(mocks, id)) return mocks[id]
    if (id.startsWith("./")) {
      const sibling = path.posix.join(path.posix.dirname(relPath), id.slice(2))
      const candidate = sibling.endsWith(".ts") ? sibling : `${sibling}.ts`
      if (fs.existsSync(path.join(__dirname, "..", "src", candidate))) {
        return loadTs(candidate, mocks, env)
      }
    }
    return require(id)
  }

  const sandboxProcess = {
    env: { ...env },
  }

  const fn = vm.runInThisContext(
    `(function(require, module, exports, process, Buffer, console, URL, Date) { ${transpiled}\n })`,
    { filename: fullPath }
  )
  fn(customRequire, mod, mod.exports, sandboxProcess, Buffer, console, URL, Date)
  return mod.exports
}

const VALID_ORG = "11111111-1111-4111-8111-111111111111"
const OTHER_ORG = "22222222-2222-4222-8222-222222222222"
const VALID_REPORT = "33333333-3333-4333-8333-333333333333"

test("AWS config defaults to target account 959442875784 and region eu-north-1", () => {
  const { getAwsRuntimeConfig, getAwsReadinessSummary } = loadTs("lib/aws/config.ts", {}, {})
  const cfg = getAwsRuntimeConfig()
  assert.equal(cfg.region, "eu-north-1")
  assert.equal(cfg.accountId, "959442875784")
  assert.equal(cfg.bedrockEnabled, false)
  const summary = getAwsReadinessSummary()
  assert.equal(summary.databaseConfigured, false)
  assert.equal(summary.s3Configured, false)
  assert.equal(summary.bedrockConfigured, false)
  assert.deepEqual(summary.warnings, [])
})

test("AWS config flags static IAM keys, AWS_PROFILE in prod, and protected data-lake bucket", () => {
  const { getAwsReadinessSummary } = loadTs("lib/aws/config.ts", {}, {
    APP_ENV: "production",
    AWS_PROFILE: "adham-project",
    AWS_ACCESS_KEY_ID: "test-placeholder",
    AWS_S3_BUCKET: "adham-agritech-2027-data-lake-959442875784",
  })
  const summary = getAwsReadinessSummary()
  assert.equal(summary.s3Configured, false)
  assert.ok(summary.warnings.some((w) => w.startsWith("STATIC_AWS_KEYS_PRESENT")))
  assert.ok(summary.warnings.some((w) => w.startsWith("AWS_PROFILE_IN_HOSTED_RUNTIME")))
  assert.ok(summary.warnings.some((w) => w.startsWith("PROTECTED_DATA_LAKE_BUCKET_SELECTED")))
})

test("S3 buildTenantS3Key enforces tenant UUID and blocks path traversal", () => {
  const { buildTenantS3Key } = loadTs("lib/aws/s3.ts", {
    "@aws-sdk/client-s3": { S3Client: class {}, PutObjectCommand: class {}, GetObjectCommand: class {}, DeleteObjectCommand: class {} },
    "@aws-sdk/s3-request-presigner": { getSignedUrl: async () => "https://example.invalid/signed" },
  }, { AWS_S3_BUCKET: "adham-agritech-app-staging" })

  assert.equal(
    buildTenantS3Key(VALID_ORG, `${VALID_REPORT}.json`),
    `exports/${VALID_ORG}/${VALID_REPORT}.json`
  )
  assert.throws(() => buildTenantS3Key("not-a-uuid", "a.json"), /Invalid tenant UUID/)
  assert.throws(() => buildTenantS3Key(VALID_ORG, "../secret.json"), /Invalid S3 object path/)
  assert.throws(() => buildTenantS3Key(VALID_ORG, "a\\b.json"), /Invalid S3 object path/)
})

test("S3 refuses writes and presigned URLs against protected data-lake bucket", async () => {
  const { archiveTenantJsonReport, createPresignedUploadUrl } = loadTs("lib/aws/s3.ts", {
    "@aws-sdk/client-s3": { S3Client: class {}, PutObjectCommand: class {}, GetObjectCommand: class {}, DeleteObjectCommand: class {} },
    "@aws-sdk/s3-request-presigner": { getSignedUrl: async () => "https://example.invalid/signed" },
  }, { AWS_S3_BUCKET: "adham-agritech-2027-data-lake-959442875784" })

  const archiveRes = await archiveTenantJsonReport({
    tenantId: VALID_ORG,
    reportId: VALID_REPORT,
    body: { ok: true },
  })
  assert.equal(archiveRes.archived, false)
  assert.equal(archiveRes.reason, "PROTECTED_DATA_LAKE_BUCKET")

  await assert.rejects(
    () =>
      createPresignedUploadUrl({
        tenantId: VALID_ORG,
        fileName: "report.pdf",
        contentType: "application/pdf",
        contentLength: 1024,
      }),
    /protected data-lake bucket/
  )
})

test("S3 presigned download blocks cross-tenant object keys and unsupported MIME uploads", async () => {
  const { createPresignedDownloadUrl, createPresignedUploadUrl } = loadTs("lib/aws/s3.ts", {
    "@aws-sdk/client-s3": { S3Client: class {}, PutObjectCommand: class {}, GetObjectCommand: class {}, DeleteObjectCommand: class {} },
    "@aws-sdk/s3-request-presigner": { getSignedUrl: async () => "https://example.invalid/signed" },
  }, { AWS_S3_BUCKET: "adham-agritech-app-staging" })

  await assert.rejects(
    () => createPresignedDownloadUrl({ tenantId: VALID_ORG, key: `exports/${OTHER_ORG}/file.json` }),
    /Forbidden S3 object key/
  )
  await assert.rejects(
    () =>
      createPresignedUploadUrl({
        tenantId: VALID_ORG,
        fileName: "malware.exe",
        contentType: "application/x-msdownload",
        contentLength: 100,
      }),
    /Unsupported file content type/
  )
})

test("Bedrock Converse API fails closed when BEDROCK_ENABLED is not true", async () => {
  const { converseWithBedrock } = loadTs("lib/aws/bedrock.ts", {
    "@aws-sdk/client-bedrock-runtime": {
      BedrockRuntimeClient: class {},
      ConverseCommand: class {},
      ConverseStreamCommand: class {},
    },
  }, { BEDROCK_ENABLED: "false" })

  await assert.rejects(
    () => converseWithBedrock({ messages: [{ role: "user", content: "Hello" }] }),
    /Amazon Bedrock is disabled/
  )
})

test("Postgres withTenantTransaction rejects non-UUID user IDs before opening connection", async () => {
  let connectCalled = false
  const { withTenantTransaction } = loadTs("lib/aws/db.ts", {
    pg: {
      Pool: class {
        async connect() {
          connectCalled = true
          throw new Error("should not connect")
        }
      },
    },
  }, { DATABASE_URL: "postgresql://user:pass@localhost:5432/db" })

  await assert.rejects(
    () => withTenantTransaction("invalid-user-id", async () => "ok"),
    /Invalid application user UUID/
  )
  assert.equal(connectCalled, false)
})

test("AWS health endpoint never leaks DATABASE_URL or secrets", async () => {
  const { NextResponse } = require("next/server")
  const healthRoute = loadTs("app/api/aws/health/route.ts", {
    "next/server": { NextResponse },
    "@/lib/aws/config": {
      getAwsReadinessSummary: () => ({
        region: "eu-north-1",
        accountId: "959442875784",
        appEnv: "preview",
        databaseConfigured: false,
        s3Configured: false,
        cognitoConfigured: false,
        bedrockConfigured: false,
        secretsManagerConfigured: false,
        ssmConfigured: false,
        warnings: [],
      }),
      getAwsRuntimeConfig: () => ({ databaseUrl: undefined }),
      hasAmplifyBackendConnection: () => false,
    },
    "@/lib/aws/db": {
      checkPostgresHealth: async () => ({ connected: false }),
    },
  })

  const res = await healthRoute.GET()
  assert.equal(res.status, 200)
  const text = await res.text()
  const json = JSON.parse(text)
  assert.equal(json.aws.region, "eu-north-1")
  assert.equal(json.aws.accountId, "959442875784")
  assert.equal(json.status, "unconfigured")
  assert.ok(!text.includes("SECRET"))
  assert.ok(!text.includes("postgresql://"))
})

test("AWS health endpoint treats an Amplify Gen 3 backend deployment as database-configured", async () => {
  const { NextResponse } = require("next/server")
  const healthRoute = loadTs("app/api/aws/health/route.ts", {
    "next/server": { NextResponse },
    "@/lib/aws/config": {
      getAwsReadinessSummary: () => ({
        region: "eu-north-1",
        accountId: "959442875784",
        appEnv: "preview",
        databaseConfigured: true,
        amplifyBackendConfigured: true,
        s3Configured: false,
        cognitoConfigured: false,
        bedrockConfigured: false,
        secretsManagerConfigured: false,
        ssmConfigured: false,
        warnings: [],
      }),
      getAwsRuntimeConfig: () => ({ databaseUrl: undefined }),
      hasAmplifyBackendConnection: () => true,
    },
    "@/lib/aws/db": {
      checkPostgresHealth: async () => ({
        connected: true,
        postgisVersion: "3.5.0",
        pgvectorVersion: "0.8.0",
        latencyMs: 12,
      }),
    },
  })

  const res = await healthRoute.GET()
  assert.equal(res.status, 200)
  const json = JSON.parse(await res.text())
  assert.equal(json.status, "operational")
  assert.equal(json.database.connected, true)
  assert.equal(json.database.postgisVersion, "3.5.0")
  assert.equal(json.database.pgvectorVersion, "0.8.0")
})

test("Postgres uses @aws-amplifygen3/db-js credentials when an Amplify backend deployment is present", async () => {
  const created = []
  class FakePool {
    constructor(config) {
      created.push(config)
    }
    async connect() {
      return { async query() { return { rows: [] } }, release() {} }
    }
    async query() {
      return { rows: [{ ok: 1, postgis_version: "3.5.0", vector_version: "0.8.0" }] }
    }
    async end() {}
  }
  const { getPostgresPool, checkPostgresHealth } = loadTs("lib/aws/db.ts", {
    pg: { Pool: FakePool },
    "@aws-amplifygen3/db-js": {
      createDatabaseConnector: () => ({
        pgConfig: async () => ({
          host: "db.branch.eu-north-1.amplify.local",
          port: 5432,
          user: "amplify_admin",
          database: "postgres",
          password: async () => "ephemeral-signin-token",
          ssl: { rejectUnauthorized: true },
          max: 5,
          idleTimeoutMillis: 30000,
          connectionTimeoutMillis: 15000,
        }),
      }),
    },
  }, {
    DATABASE_URL: "postgresql://should-not-be-used@localhost:5432/ignored",
    AMPLIFY_BACKEND_BRANCH_ARN: "arn:aws:amplifygen3:eu-north-1:959442875784:app/adham-agritech/environment/preview/branch/source-upload",
  })

  await getPostgresPool()
  assert.equal(created.length, 1)
  assert.equal(created[0].host, "db.branch.eu-north-1.amplify.local")
  assert.equal(created[0].user, "amplify_admin")
  assert.equal(created[0].connectionString, undefined)
  assert.equal(created[0].max, 10)

  const health = await checkPostgresHealth()
  assert.equal(health.connected, true)
  assert.equal(health.postgisVersion, "3.5.0")
  assert.equal(health.pgvectorVersion, "0.8.0")
})

test("Postgres fails with a clear error when neither an Amplify backend nor DATABASE_URL is configured", async () => {
  const { queryDb } = loadTs("lib/aws/db.ts", {
    pg: {
      Pool: class {
        constructor() {
          throw new Error("Pool must not be constructed without database configuration")
        }
      },
    },
  }, {})

  await assert.rejects(() => queryDb("select 1"), /No database is configured/)
})
