import { validateFieldPolygon } from './field-polygon';

export const MAX_BOUNDARY_BYTES = 100_000;

function record(value: unknown): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value))
    throw Error('INVALID_GEOJSON');
  return value as Record<string, unknown>;
}
function coordinatesAreWgs84(input: Record<string, unknown>) {
  if (!input.crs) return;
  const crs = record(input.crs),
    props = record(crs.properties);
  if (
    crs.type !== 'name' ||
    ![
      'urn:ogc:def:crs:OGC:1.3:CRS84',
      'urn:ogc:def:crs:EPSG::4326',
      'EPSG:4326',
      'OGC:CRS84',
    ].includes(String(props.name))
  )
    throw Error('UNSUPPORTED_CRS');
}
export function importBoundary(text: string) {
  if (new TextEncoder().encode(text).byteLength > MAX_BOUNDARY_BYTES)
    throw Error('BOUNDARY_TOO_LARGE');
  let geo: unknown;
  try {
    geo = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch {
    throw Error('INVALID_GEOJSON');
  }
  let item = record(geo);
  coordinatesAreWgs84(item);
  if (item.type === 'FeatureCollection') {
    if (!Array.isArray(item.features) || item.features.length !== 1)
      throw Error('SINGLE_FIELD_REQUIRED');
    item = record(item.features[0]);
    coordinatesAreWgs84(item);
    if (item.type !== 'Feature') throw Error('INVALID_GEOJSON');
  }
  if (item.type === 'Feature') {
    item = record(item.geometry);
    coordinatesAreWgs84(item);
  }
  return validateFieldPolygon(item);
}
