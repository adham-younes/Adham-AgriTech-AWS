import { NextResponse } from "next/server"

export function POST() {
  return NextResponse.json({ error: "DISEASE_MODEL_UNAVAILABLE" }, { status: 503 })
}
