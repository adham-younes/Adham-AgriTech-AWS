"use client"

import { useState } from "react"
import { Card } from "@/components/ui/card"
import { indexLabel, measured, reading, type FieldIndex, type FieldLanguage } from "@/lib/field-readings"

interface AdvancedIndexMapProps {
  index: FieldIndex
  value?: number | null
  mapUrl?: string | null
  lang: FieldLanguage
}

export function AdvancedIndexMap({ index, value, mapUrl, lang }: AdvancedIndexMapProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const ar = lang === "ar"
  const name = indexLabel(index, lang)
  const showImage = Boolean(mapUrl && mapUrl !== failedUrl)
  return (
    <Card className="min-w-0 gap-3 p-4">
      <h4 className="font-semibold text-foreground">{name}</h4>
      {measured(value) ? (
        <p className="text-2xl font-semibold tabular-nums text-foreground">
          <bdi dir="ltr">{reading(value, index === "moisture" ? "%" : "")}</bdi>
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">{ar ? "لا توجد قراءة رقمية" : "No numeric reading"}</p>
      )}
      {showImage && mapUrl ? (
        <img src={mapUrl} alt={ar ? `خريطة ${name} للحقل` : `Field map for ${name}`}
          className="max-h-64 w-full rounded-lg border border-border object-contain"
          loading="lazy" decoding="async" onError={() => setFailedUrl(mapUrl)} />
      ) : (
        <p className="text-xs text-muted-foreground">{ar ? "خريطة المؤشر غير متاحة" : "Index map unavailable"}</p>
      )}
    </Card>
  )
}
