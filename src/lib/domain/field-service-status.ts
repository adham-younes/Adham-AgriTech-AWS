export const fieldServiceLabels = {
  copernicus_catalog: ['فهرس صور الحقول', 'Field imagery catalogue'],
  geoapify_maps: ['خريطة الأساس', 'Basemap'],
  weather: ['الطقس الحالي', 'Current weather'],
  supabase: ['السجلات المحفوظة', 'Saved field records'],
  sensors: ['شبكة الحساسات الاختيارية', 'Optional sensor network'],
} as const;

export type FieldService = keyof typeof fieldServiceLabels;

export function coreServiceStatus(
  services: Record<string, { status: string }>
) {
  if (services.supabase?.status === 'error') return 'error';
  const required = (Object.keys(fieldServiceLabels) as FieldService[]).filter(
    key => key !== 'sensors'
  );
  return required.every(key => services[key]?.status === 'success')
    ? 'healthy'
    : 'degraded';
}
