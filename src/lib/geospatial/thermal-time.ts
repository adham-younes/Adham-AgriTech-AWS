export type ThermalDay = { date: string; minC: number | null; maxC: number | null }

// Horizontal cutoff applied to both extremes, expressed in Celsius degree-days.
export function thermalTime(days: ThermalDay[], baseC: number, ceilingC: number) {
  if (!Number.isFinite(baseC) || !Number.isFinite(ceilingC) || ceilingC <= baseC) return null
  const bounded = (value: number) => Math.max(baseC, Math.min(ceilingC, value))
  let sum = 0
  let count = 0
  const series = days.map(({ date, minC, maxC }) => {
    if (minC === null || maxC === null || !Number.isFinite(minC) || !Number.isFinite(maxC) || minC > maxC)
      return { date, degreeDays: null }
    const degreeDays = (bounded(minC) + bounded(maxC)) / 2 - baseC
    sum += degreeDays
    count++
    return { date, degreeDays }
  })
  return { observedTotal: count ? sum : null, count, expected: days.length, series }
}
