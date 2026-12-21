export const scoutingCategories = {
  crop_condition: { ar: 'حالة المحصول والنمو', en: 'Crop condition and growth' },
  pests_disease: { ar: 'آفات أو أعراض مرضية', en: 'Pests or disease symptoms' },
  water_irrigation: { ar: 'المياه والري', en: 'Water and irrigation' },
  soil_nutrition: { ar: 'التربة والتغذية', en: 'Soil and nutrition' },
  other: { ar: 'ملاحظة أخرى', en: 'Other observation' },
} as const;

export type ScoutingCategory = keyof typeof scoutingCategories;

export function isScoutingCategory(value: unknown): value is ScoutingCategory {
  return typeof value === 'string' && Object.hasOwn(scoutingCategories, value);
}

export type ScoutingDetails = {
  category?: unknown;
  action_taken?: unknown;
  follow_up_on?: unknown;
};
