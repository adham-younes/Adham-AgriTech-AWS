import { NextResponse } from "next/server"

export function POST() {
  return NextResponse.json({ error: "LEGACY_ANALYSIS_RETIRED" }, { status: 410 })
}
