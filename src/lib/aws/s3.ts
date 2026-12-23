import "server-only"

import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3"
import { getSignedUrl } from "@aws-sdk/s3-request-presigner"

import { getAwsRuntimeConfig, isProtectedDataLakeBucket } from "./config"

const TENANT_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const ALLOWED_MIME_TYPES = new Set([
  "application/json",
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/tiff",
  "image/webp",
  "text/csv",
  "application/geo+json",
])
const MAX_UPLOAD_BYTES = 25 * 1024 * 1024 // 25 MiB

let s3ClientInstance: S3Client | null = null

function getS3Client(): S3Client {
  if (!s3ClientInstance) {
    const cfg = getAwsRuntimeConfig()
    s3ClientInstance = new S3Client({ region: cfg.s3Region })
  }
  return s3ClientInstance
}

function resolveAppBucket(): string {
  const cfg = getAwsRuntimeConfig()
  if (!cfg.s3Bucket) {
    throw new Error("AWS_S3_BUCKET is not configured")
  }
  if (isProtectedDataLakeBucket(cfg.s3Bucket)) {
    throw new Error(
      "Refusing write/delete against protected data-lake bucket; configure a dedicated AWS_S3_BUCKET"
    )
  }
  return cfg.s3Bucket
}

/**
 * Builds a strict tenant-scoped S3 object key, blocking path traversal and arbitrary prefixes.
 */
export function buildTenantS3Key(tenantId: string, relativePath: string, prefix?: string): string {
  if (!TENANT_ID_RE.test(tenantId)) {
    throw new Error("Invalid tenant UUID for S3 object key")
  }
  const cleanRel = relativePath.trim().replace(/^\/+/, "")
  if (!cleanRel || cleanRel.includes("..") || cleanRel.includes("\\") || /[\u0000-\u001f]/.test(cleanRel)) {
    throw new Error("Invalid S3 object path")
  }
  const cleanPrefix = (prefix ?? getAwsRuntimeConfig().s3ReportsPrefix)
    .trim()
    .replace(/^\/+/, "")
    .replace(/\/+$/, "")
  return cleanPrefix ? `${cleanPrefix}/${tenantId}/${cleanRel}` : `${tenantId}/${cleanRel}`
}

export async function archiveTenantJsonReport(params: {
  tenantId: string
  reportId: string
  body: unknown
}): Promise<{ archived: boolean; bucket?: string; key?: string; reason?: string }> {
  const cfg = getAwsRuntimeConfig()
  if (!cfg.s3Bucket) {
    return { archived: false, reason: "S3_NOT_CONFIGURED" }
  }
  if (isProtectedDataLakeBucket(cfg.s3Bucket)) {
    return { archived: false, reason: "PROTECTED_DATA_LAKE_BUCKET" }
  }
  if (!TENANT_ID_RE.test(params.reportId)) {
    throw new Error("Invalid report UUID")
  }

  const key = buildTenantS3Key(params.tenantId, `${params.reportId}.json`)
  const payload = JSON.stringify(params.body)
  if (Buffer.byteLength(payload, "utf8") > MAX_UPLOAD_BYTES) {
    throw new Error("Report payload exceeds maximum S3 upload limit")
  }

  await getS3Client().send(
    new PutObjectCommand({
      Bucket: cfg.s3Bucket,
      Key: key,
      Body: payload,
      ContentType: "application/json",
      ServerSideEncryption: "AES256",
      Metadata: {
        "tenant-id": params.tenantId,
        "report-id": params.reportId,
      },
    })
  )

  return { archived: true, bucket: cfg.s3Bucket, key }
}

export async function createPresignedUploadUrl(params: {
  tenantId: string
  fileName: string
  contentType: string
  contentLength: number
  expiresInSeconds?: number
}): Promise<{ url: string; bucket: string; key: string; expiresIn: number }> {
  if (!ALLOWED_MIME_TYPES.has(params.contentType)) {
    throw new Error(`Unsupported file content type: ${params.contentType}`)
  }
  if (!Number.isFinite(params.contentLength) || params.contentLength <= 0 || params.contentLength > MAX_UPLOAD_BYTES) {
    throw new Error(`File size must be between 1 byte and ${MAX_UPLOAD_BYTES} bytes`)
  }
  const bucket = resolveAppBucket()
  const safeName = params.fileName.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120)
  const key = buildTenantS3Key(params.tenantId, `uploads/${Date.now()}-${safeName}`)
  const expiresIn = Math.min(Math.max(params.expiresInSeconds ?? 300, 60), 900)

  const url = await getSignedUrl(
    getS3Client(),
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      ContentType: params.contentType,
      ContentLength: params.contentLength,
      ServerSideEncryption: "AES256",
      Metadata: { "tenant-id": params.tenantId },
    }),
    { expiresIn }
  )

  return { url, bucket, key, expiresIn }
}

export async function createPresignedDownloadUrl(params: {
  tenantId: string
  key: string
  expiresInSeconds?: number
}): Promise<{ url: string; expiresIn: number }> {
  const bucket = resolveAppBucket()
  const expectedSegment = `/${params.tenantId}/`
  const isOwnerKey =
    params.key.startsWith(`${params.tenantId}/`) || params.key.includes(expectedSegment)
  if (!TENANT_ID_RE.test(params.tenantId) || !isOwnerKey || params.key.includes("..")) {
    throw new Error("Forbidden S3 object key outside tenant boundary")
  }
  const expiresIn = Math.min(Math.max(params.expiresInSeconds ?? 300, 60), 900)
  const url = await getSignedUrl(
    getS3Client(),
    new GetObjectCommand({ Bucket: bucket, Key: params.key }),
    { expiresIn }
  )
  return { url, expiresIn }
}

export async function deleteTenantS3Object(tenantId: string, key: string): Promise<void> {
  const bucket = resolveAppBucket()
  if (
    !TENANT_ID_RE.test(tenantId) ||
    (!key.startsWith(`${tenantId}/`) && !key.includes(`/${tenantId}/`)) ||
    key.includes("..")
  ) {
    throw new Error("Forbidden S3 delete outside tenant boundary")
  }
  await getS3Client().send(new DeleteObjectCommand({ Bucket: bucket, Key: key }))
}
