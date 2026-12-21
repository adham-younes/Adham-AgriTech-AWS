import { NextResponse } from "next/server"

export function POST() {
  return NextResponse.json(
    {
      code: "GATEWAY_PROVISIONING_REQUIRED",
      message: "Sensor ingestion requires a provisioned gateway with device-scoped credentials.",
      message_ar: "يتطلب استقبال قراءات المستشعرات بوابة مسجّلة ببيانات اعتماد خاصة بالجهاز.",
    },
    { status: 503, headers: { "Cache-Control": "no-store" } },
  )
}
