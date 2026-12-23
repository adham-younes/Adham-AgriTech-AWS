import "server-only"

import { GetSecretValueCommand, SecretsManagerClient } from "@aws-sdk/client-secrets-manager"
import { GetParametersByPathCommand, SSMClient } from "@aws-sdk/client-ssm"

import { getAwsRuntimeConfig } from "./config"

const DEFAULT_CACHE_TTL_MS = 5 * 60 * 1000

interface CachedEntry<T> {
  value: T
  expiresAt: number
}

const secretCache = new Map<string, CachedEntry<Record<string, string>>>()
const paramCache = new Map<string, CachedEntry<Record<string, string>>>()

let secretsClient: SecretsManagerClient | null = null
let ssmClient: SSMClient | null = null

function getSecretsClient(region: string): SecretsManagerClient {
  if (!secretsClient) {
    secretsClient = new SecretsManagerClient({ region })
  }
  return secretsClient
}

function getSsmClient(region: string): SSMClient {
  if (!ssmClient) {
    ssmClient = new SSMClient({ region })
  }
  return ssmClient
}

/**
 * Loads a JSON secret map from AWS Secrets Manager using the default IAM credential chain.
 * Never logs secret values.
 */
export async function loadSecretsMap(
  secretId?: string,
  ttlMs: number = DEFAULT_CACHE_TTL_MS
): Promise<Record<string, string>> {
  const cfg = getAwsRuntimeConfig()
  const targetId = secretId ?? cfg.secretsManagerSecretId
  if (!targetId) return {}

  const now = Date.now()
  const cached = secretCache.get(targetId)
  if (cached && cached.expiresAt > now) {
    return cached.value
  }

  const response = await getSecretsClient(cfg.region).send(
    new GetSecretValueCommand({ SecretId: targetId })
  )

  if (!response.SecretString) {
    throw new Error("Secrets Manager entry did not contain a SecretString payload")
  }

  const parsed = JSON.parse(response.SecretString) as Record<string, unknown>
  const normalized: Record<string, string> = {}
  for (const [key, value] of Object.entries(parsed)) {
    if (typeof value === "string") {
      normalized[key] = value
    }
  }

  secretCache.set(targetId, { value: normalized, expiresAt: now + ttlMs })
  return normalized
}

/**
 * Loads parameters under an SSM Parameter Store path prefix with decryption enabled.
 * Returns leaf key names mapped to values without logging secrets.
 */
export async function loadSsmParameters(
  prefix?: string,
  ttlMs: number = DEFAULT_CACHE_TTL_MS
): Promise<Record<string, string>> {
  const cfg = getAwsRuntimeConfig()
  const targetPrefix = prefix ?? cfg.ssmParameterPrefix
  if (!targetPrefix) return {}

  const now = Date.now()
  const cached = paramCache.get(targetPrefix)
  if (cached && cached.expiresAt > now) {
    return cached.value
  }

  const result: Record<string, string> = {}
  let nextToken: string | undefined
  do {
    const page = await getSsmClient(cfg.region).send(
      new GetParametersByPathCommand({
        Path: targetPrefix,
        Recursive: true,
        WithDecryption: true,
        NextToken: nextToken,
      })
    )
    for (const param of page.Parameters ?? []) {
      if (param.Name && typeof param.Value === "string") {
        const key = param.Name.slice(targetPrefix.length).replace(/^\/+/, "")
        if (key) result[key] = param.Value
      }
    }
    nextToken = page.NextToken
  } while (nextToken)

  paramCache.set(targetPrefix, { value: result, expiresAt: now + ttlMs })
  return result
}

export async function resolveRuntimeSecret(name: string): Promise<string | undefined> {
  const envValue = process.env[name]?.trim()
  if (envValue) return envValue

  const cfg = getAwsRuntimeConfig()
  if (cfg.secretsManagerSecretId) {
    const secrets = await loadSecretsMap(cfg.secretsManagerSecretId)
    if (secrets[name]?.trim()) return secrets[name].trim()
  }
  if (cfg.ssmParameterPrefix) {
    const params = await loadSsmParameters(cfg.ssmParameterPrefix)
    if (params[name]?.trim()) return params[name].trim()
  }
  return undefined
}
