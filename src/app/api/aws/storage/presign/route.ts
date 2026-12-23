import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"

import { createPresignedDownloadUrl, createPresignedUploadUrl } from "@/lib/aws/s3"
import { resolveTenantScope, ScopeError } from "@/lib/supabase/tenant-scope"

export const dynamic = "force-dynamic"

const presignUploadSchema = z.object({
  action: z.literal("upload"),
  organizationId: z.string().uuid(),
  fileName: z.string().min(1).max(160),
  contentType: z.string().min(3).max(100),
  contentLength: z.number().int().positive().max(25 * 1024 * 1024),
})

const presignDownloadSchema = z.object({
  action: z.literal("download"),
  organizationId: z.string().uuid(),
  key: z.string().min(1).max(512),
})

const presignSchema = z.discriminatedUnion("action", [presignUploadSchema, presignDownloadSchema])

/**
 * Generates short-lived private S3 presigned URLs after verifying authenticated
 * tenant membership. Never trusts client-provided organizationId without membership check.
 */
export async function POST(request: NextRequest) {
  try {
    const scope = await resolveTenantScope()
    const payload = presignSchema.parse(await request.json())

    const membership = scope.memberships.find((m) => m.tenant_id === payload.organizationId)
    if (!membership) {
      return NextResponse.json({ error: "FORBIDDEN_TENANT" }, { status: 403 })
    }

    if (payload.action === "upload") {
      if (!["owner", "admin", "agronomist", "operator"].includes(String(membership.role ?? ""))) {
        return NextResponse.json({ error: "READ_ONLY_MEMBERSHIP" }, { status: 403 })
      }
      const signed = await createPresignedUploadUrl({
        tenantId: payload.organizationId,
        fileName: payload.fileName,
        contentType: payload.contentType,
        contentLength: payload.contentLength,
      })
      return NextResponse.json(signed, { headers: { "Cache-Control": "no-store" } })
    }

    const signed = await createPresignedDownloadUrl({
      tenantId: payload.organizationId,
      key: payload.key,
    })
    return NextResponse.json(signed, { headers: { "Cache-Control": "no-store" } })
  } catch (error) {
    if (error instanceof ScopeError) {
      return NextResponse.json({ error: error.code }, { status: error.status })
    }
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "INVALID_REQUEST", details: error.flatten() }, { status: 400 })
    }
    const message = error instanceof Error ? error.message : "Presign failed"
    return NextResponse.json(
      { error: "STORAGE_UNAVAILABLE", detail: message },
      { status: message.includes("Forbidden") ? 403 : 503 }
    )
  }
}
