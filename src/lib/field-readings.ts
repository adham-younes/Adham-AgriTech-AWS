export const primaryIndices = ["ndvi", "chlorophyll", "moisture"] as const
export const advancedIndices = ["evi", "nri", "dswi", "ndwi"] as const
export const fieldIndices = [...primaryIndices, ...advancedIndices] as const

export type FieldIndex = typeof fieldIndices[number]
export type FieldReadings = Partial<Record<FieldIndex, number | null>>
export type DatedReadings = FieldReadings & { date: string }
export type FieldLanguage = "ar" | "en"

export function measured(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value)
}

export function indexLabel(index: FieldIndex, lang: FieldLanguage) {
  if (index === "chlorophyll") return lang === "ar" ? "الكلوروفيل" : "Chlorophyll"
  if (index === "moisture") return lang === "ar" ? "الرطوبة" : "Moisture"
  return index.toUpperCase()
}

export function reading(value: number | null | undefined, unit = "", digits = 2) {
  return measured(value) ? `${value.toFixed(digits)}${unit}` : "—"
}

export function measuredCount(values: FieldReadings) {
  return fieldIndices.filter(index => measured(values[index])).length
}

export function percentageChange(current: number | null | undefined, previous: number | null | undefined) {
  if (!measured(current) || !measured(previous) || previous <= 0) return null
  const result = (current - previous) / previous * 100
  return Number.isFinite(result) ? result : null
}

export function chronologicalReadings(history: DatedReadings[]) {
  const dated = history.filter(row => Number.isFinite(Date.parse(row.date)))
  if (!dated.some(row => measuredCount(row) > 0)) return []
  return dated.sort((a, b) => Date.parse(a.date) - Date.parse(b.date))
}
