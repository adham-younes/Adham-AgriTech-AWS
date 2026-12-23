import "server-only"

const PROTECTED_DATA_LAKE_BUCKET = "adham-agritech-2027-data-lake-959442875784"

export const AWS_DEFAULTS = {
  region: "eu-north-1",
  accountId: "959442875784",
  bedrockModelId: "eu.amazon.nova-lite-v1:0",
  reportsPrefix: "exports/",
} as const

function trimEnv(name: string): string | undefined {
  const value = process.env[name]?.trim()
  return value ? value : undefined
}

export interface AwsRuntimeConfig {
  appEnv: string
  region: string
  accountId: string
  isHostedAws: boolean
  databaseUrl?: string
  databaseSslMode: "require" | "disable"
  databasePoolMax: number
  s3Bucket?: string
  s3Region: string
  s3ReportsPrefix: string
  cognitoUserPoolId?: string
  cognitoClientId?: string
  cognitoRegion: string
  bedrockEnabled: boolean
  bedrockRegion: string
  bedrockModelId: string
  secretsManagerSecretId?: string
  ssmParameterPrefix?: string
  amplifyAppId?: string
  amplifyBackendUrl?: string
  amplifyBackendBranchArn?: string
  sqsRefreshQueueUrl?: string
  sqsInterpretationQueueUrl?: string
}

export function getAwsRuntimeConfig(): AwsRuntimeConfig {
  const region = trimEnv("AWS_REGION") ?? trimEnv("AWS_DEFAULT_REGION") ?? AWS_DEFAULTS.region
  const appEnv = trimEnv("APP_ENV") ?? trimEnv("NODE_ENV") ?? "development"
  const isHostedAws = Boolean(
    trimEnv("AWS_EXECUTION_ENV") ||
      trimEnv("AWS_LAMBDA_FUNCTION_NAME") ||
      trimEnv("AMPLIFY_BRANCH") ||
      appEnv === "production"
  )
  const poolMaxRaw = Number(trimEnv("DATABASE_POOL_MAX") ?? "10")
  const databasePoolMax = Number.isFinite(poolMaxRaw) ? Math.min(Math.max(Math.trunc(poolMaxRaw), 1), 50) : 10
  const sslModeEnv = (trimEnv("DATABASE_SSL_MODE") ?? (appEnv === "development" ? "disable" : "require")).toLowerCase()

  return {
    appEnv,
    region,
    accountId: trimEnv("AWS_ACCOUNT_ID") ?? AWS_DEFAULTS.accountId,
    isHostedAws,
    databaseUrl: trimEnv("DATABASE_URL"),
    databaseSslMode: sslModeEnv === "disable" ? "disable" : "require",
    databasePoolMax,
    s3Bucket: trimEnv("AWS_S3_BUCKET"),
    s3Region: trimEnv("AWS_S3_REGION") ?? region,
    s3ReportsPrefix: (trimEnv("AWS_S3_REPORTS_PREFIX") ?? AWS_DEFAULTS.reportsPrefix).replace(/^\/+/, ""),
    cognitoUserPoolId: trimEnv("AWS_COGNITO_USER_POOL_ID"),
    cognitoClientId: trimEnv("AWS_COGNITO_CLIENT_ID"),
    cognitoRegion: trimEnv("AWS_COGNITO_REGION") ?? region,
    bedrockEnabled: trimEnv("BEDROCK_ENABLED")?.toLowerCase() === "true",
    bedrockRegion: trimEnv("BEDROCK_REGION") ?? region,
    bedrockModelId: trimEnv("BEDROCK_MODEL_ID") ?? AWS_DEFAULTS.bedrockModelId,
    secretsManagerSecretId: trimEnv("AWS_SECRETS_MANAGER_SECRET_ID"),
    ssmParameterPrefix: trimEnv("AWS_SSM_PARAMETER_PREFIX"),
    amplifyAppId: trimEnv("AWS_AMPLIFY_APP_ID"),
    amplifyBackendUrl: trimEnv("AMPLIFY_BACKEND_URL"),
    amplifyBackendBranchArn: trimEnv("AMPLIFY_BACKEND_BRANCH_ARN"),
    sqsRefreshQueueUrl: trimEnv("AWS_SQS_REFRESH_QUEUE_URL"),
    sqsInterpretationQueueUrl: trimEnv("AWS_SQS_INTERPRETATION_QUEUE_URL"),
  }
}

export function isProtectedDataLakeBucket(bucketName: string): boolean {
  return bucketName.trim() === PROTECTED_DATA_LAKE_BUCKET
}

/**
 * True when the app runs on an AWS Amplify Gen 3 backend deployment: the
 * deployment injects AMPLIFY_BACKEND_BRANCH_ARN (cloud) or AMPLIFY_BACKEND_URL
 * (local stack), and @aws-amplifygen3/db-js mints short-lived DB credentials.
 */
export function hasAmplifyBackendConnection(): boolean {
  return Boolean(trimEnv("AMPLIFY_BACKEND_BRANCH_ARN") || trimEnv("AMPLIFY_BACKEND_URL"))
}

/**
 * Returns non-secret configuration readiness flags safe for logs and health checks.
 * Never includes credentials, tokens, or connection strings.
 */
export function getAwsReadinessSummary() {
  const cfg = getAwsRuntimeConfig()
  const hasStaticKeys = Boolean(trimEnv("AWS_ACCESS_KEY_ID") || trimEnv("AWS_SECRET_ACCESS_KEY"))
  const hasProfileInProd = cfg.isHostedAws && Boolean(trimEnv("AWS_PROFILE"))

  return {
    region: cfg.region,
    accountId: cfg.accountId,
    appEnv: cfg.appEnv,
    databaseConfigured: Boolean(cfg.databaseUrl) || hasAmplifyBackendConnection(),
    amplifyBackendConfigured: hasAmplifyBackendConnection(),
    s3Configured: Boolean(cfg.s3Bucket && !isProtectedDataLakeBucket(cfg.s3Bucket)),
    cognitoConfigured: Boolean(cfg.cognitoUserPoolId && cfg.cognitoClientId),
    bedrockConfigured: cfg.bedrockEnabled && Boolean(cfg.bedrockModelId),
    secretsManagerConfigured: Boolean(cfg.secretsManagerSecretId),
    ssmConfigured: Boolean(cfg.ssmParameterPrefix),
    warnings: [
      ...(hasStaticKeys ? ["STATIC_AWS_KEYS_PRESENT: prefer IAM execution roles or SSO/OIDC"] : []),
      ...(hasProfileInProd ? ["AWS_PROFILE_IN_HOSTED_RUNTIME: remove AWS_PROFILE in production"] : []),
      ...(cfg.s3Bucket && isProtectedDataLakeBucket(cfg.s3Bucket)
        ? ["PROTECTED_DATA_LAKE_BUCKET_SELECTED: configure a dedicated application bucket"]
        : []),
    ],
  }
}
