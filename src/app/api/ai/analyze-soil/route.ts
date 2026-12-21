import { NextResponse } from "next/server"

export async function POST() {
  return NextResponse.json({
    error: "MEASURED_SAMPLE_REQUIRED",
    soilSamples: "/dashboard/soil-analysis/new",
    regionalSoilEstimates: "/dashboard/fields/observations?kind=soil",
  }, { status: 422 })
}
