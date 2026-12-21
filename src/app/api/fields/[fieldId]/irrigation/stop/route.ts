import { NextResponse } from "next/server"

export async function POST() {
  return NextResponse.json({
    error: "IRRIGATION_CONTROLLER_NOT_CONNECTED",
    manualEvents: "/dashboard/irrigation",
  }, { status: 503 })
}
