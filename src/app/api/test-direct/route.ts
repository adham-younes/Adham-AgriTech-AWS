import { NextResponse } from "next/server"

// Development-only connectivity check for the AWS database adapter.
export async function PUT() {
  if (process.env.NODE_ENV === "production") return new Response(null, { status: 404 })
  try {
    const { createServiceDbClient } = await import("@/lib/db/server-client")
    const client = createServiceDbClient()
    const { error } = await client.from("tenants").select("id").limit(1)
    if (error) throw new Error(error.code || "QUERY_FAILED")
    return NextResponse.json({ success: true, message: "Database adapter test passed" })
  } catch (error) {
    return NextResponse.json({
      error: "DATABASE_TEST_FAILED",
      message: error instanceof Error ? error.message : "Unknown error",
    }, { status: 500 })
  }
}
