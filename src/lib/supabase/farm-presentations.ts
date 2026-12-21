type Location = { location_name: string | null; location_lat: number | null; location_lng: number | null }
type Measurement = { area_ha: number | null }
type FieldLocation = Measurement & { centroid_lat: number | null; centroid_lng: number | null; geometry: unknown }

export function farmLocation<T extends Location>(farm: T) {
  return { ...farm, location: farm.location_name, latitude: farm.location_lat, longitude: farm.location_lng }
}

export function fieldPresentation<T extends FieldLocation>(field: T) {
  return {
    ...field, area: field.area_ha === null ? null : Number(field.area_ha) * 10000 / 4200,
    latitude: field.centroid_lat, longitude: field.centroid_lng,
    boundary_coordinates: field.geometry, boundaries: field.geometry,
  }
}

export function farmPresentation<T extends Location, F extends Measurement>(farm: T, fields: F[]) {
  const measured = fields.filter(f => f.area_ha !== null)
  const totalHa = measured.length === fields.length && measured.length
    ? measured.reduce((sum, field) => sum + Number(field.area_ha), 0)
    : null
  return { ...farmLocation(farm), fields, total_area_ha: totalHa, total_area: totalHa === null ? null : totalHa / 0.42 }
}
