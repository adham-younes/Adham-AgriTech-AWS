"use client"

import { useSearchParams } from "next/navigation"
import SeasonalComparison from "@/components/field-observations/seasonal-comparison"

export default function FieldComparisonPage() {
  const fieldId = useSearchParams()?.get("field_id") ?? null
  return <SeasonalComparison fieldId={fieldId} />
}
