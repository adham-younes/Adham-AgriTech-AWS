import { NextResponse } from "next/server"

export async function POST() {
  return NextResponse.json({
    error: "FIELD_EVIDENCE_REQUIRED",
    advisor: "/dashboard/ai-assistant",
    observations: "/dashboard/fields/observations",
  }, { status: 422 })
}
