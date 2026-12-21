import type { AnalysisIndex } from './index-catalog';
import type { IndexSummary } from './spectral-math';

export type NativeGrid = {
  epsg: number;
  x: number;
  y: number;
  width: number;
  height: number;
  resolutionM: number;
  corners: [number, number][];
};
export type ComparisonLayer = 'earlier' | 'later' | 'change';
export type Period = {
  sceneId: string;
  capturedAt: string;
  stats: IndexSummary;
  float32le: string;
};
export type Comparison = {
  field: { id: string; name: string; polygon: GeoJSON.Polygon };
  index: AnalysisIndex;
  source: string;
  formula: string;
  includeWater: boolean;
  grid: NativeGrid;
  earlier: Period;
  later: Period;
  change: IndexSummary;
};
export type SceneChoice = {
  id: string;
  capturedAt: string;
  saved: boolean;
  cloud: number | null;
};
export function sameGrid(a: NativeGrid, b: NativeGrid) {
  return (
    a.epsg === b.epsg &&
    a.x === b.x &&
    a.y === b.y &&
    a.width === b.width &&
    a.height === b.height &&
    a.resolutionM === b.resolutionM
  );
}
export function pairedChange(earlier: Float32Array, later: Float32Array) {
  if (earlier.length !== later.length) throw Error('INCOMPATIBLE_GRIDS');
  return Float32Array.from(earlier, (v, i) => later[i] - v);
}

export function utmProjection(epsg: number) {
  const north = epsg >= 32601 && epsg <= 32660,
    south = epsg >= 32701 && epsg <= 32760;
  if (!north && !south) throw new Error('UNSUPPORTED_SCENE_PROJECTION');
  return (
    '+proj=utm +zone=' +
    (epsg % 100) +
    (south ? ' +south' : '') +
    ' +datum=WGS84 +units=m +no_defs'
  );
}

export function geoTiffMetadata(grid: NativeGrid) {
  return {
    width: grid.width,
    height: grid.height,
    ModelPixelScale: [grid.resolutionM, grid.resolutionM, 0],
    ModelTiepoint: [0, 0, 0, grid.x, grid.y, 0],
    GTModelTypeGeoKey: 1,
    GTRasterTypeGeoKey: 1,
    ProjectedCSTypeGeoKey: grid.epsg,
    GDAL_NODATA: 'nan',
    SamplesPerPixel: [1],
    SampleFormat: [3],
    BitsPerSample: [32],
  };
}
