export interface DailyWaterInputs {
  referenceMm: number
  cropCoefficient: number
  effectiveRainMm: number
  effectiveIrrigationMm: number
}

export function dailyCropWater(inputs: DailyWaterInputs, areaHa: number | null) {
  if (Object.values(inputs).some(value => !Number.isFinite(value) || value < 0)) {
    throw new RangeError("Water inputs must be finite and nonnegative")
  }
  const cropDemandMm = inputs.referenceMm * inputs.cropCoefficient
  const balanceMm = inputs.effectiveRainMm + inputs.effectiveIrrigationMm - cropDemandMm
  const volumeM3 = areaHa !== null && Number.isFinite(areaHa) && areaHa > 0 ? balanceMm * areaHa * 10 : null
  if (!Number.isFinite(balanceMm) || (volumeM3 !== null && !Number.isFinite(volumeM3)))
    throw new RangeError("Invalid water balance")
  return { cropDemandMm, balanceMm, volumeM3 }
}
