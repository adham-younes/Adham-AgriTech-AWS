/**
 * AWS Lambda worker replacing Supabase Edge Function `fetch-ndvi` + `pg_cron`.
 * Triggered by Amazon EventBridge Scheduler -> Amazon SQS queue.
 *
 * Security: runs under a least-privilege IAM execution role (no static keys).
 * Calls the internal Next.js worker endpoint using a short-lived token loaded
 * from AWS Secrets Manager.
 */
import { GetSecretValueCommand, SecretsManagerClient } from "@aws-sdk/client-secrets-manager"

interface SqsEvent {
  Records: Array<{ messageId: string; body: string }>
}

const region = process.env.AWS_REGION ?? "eu-north-1"
const secretsClient = new SecretsManagerClient({ region })

async function getInternalToken(): Promise<string> {
  const secretId = process.env.AWS_SECRETS_MANAGER_SECRET_ID
  if (!secretId) throw new Error("AWS_SECRETS_MANAGER_SECRET_ID not set")
  const res = await secretsClient.send(new GetSecretValueCommand({ SecretId: secretId }))
  const parsed = JSON.parse(res.SecretString ?? "{}") as { INTERNAL_JOB_TOKEN?: string }
  if (!parsed.INTERNAL_JOB_TOKEN) throw new Error("INTERNAL_JOB_TOKEN missing from secret")
  return parsed.INTERNAL_JOB_TOKEN
}

export async function handler(event: SqsEvent) {
  const baseUrl = process.env.APP_BASE_URL
  if (!baseUrl) throw new Error("APP_BASE_URL not set")
  const token = await getInternalToken()

  const batchItemFailures: Array<{ itemIdentifier: string }> = []
  for (const record of event.Records) {
    try {
      const response = await fetch(`${baseUrl.replace(/\/$/, "")}/api/jobs/daily-field-review`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: record.body,
        signal: AbortSignal.timeout(25_000),
      })
      if (!response.ok) {
        throw new Error(`Worker returned HTTP ${response.status}`)
      }
    } catch (error) {
      console.error("Daily field review dispatch failed", {
        messageId: record.messageId,
        error: error instanceof Error ? error.message : String(error),
      })
      batchItemFailures.push({ itemIdentifier: record.messageId })
    }
  }

  return { batchItemFailures }
}
