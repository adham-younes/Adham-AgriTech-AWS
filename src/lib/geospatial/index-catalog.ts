import { enhancedVegetation, normalizedDifference } from './spectral-math';

const bands = {
  blue: 10,
  green: 10,
  red: 10,
  nir: 10,
  rededge1: 20,
  nir08: 20,
  swir16: 20,
  swir22: 20,
} as const;
export type BandKey = keyof typeof bands;
export const bandResolution = bands;
type Definition = {
  formula: string;
  bands: BandKey[];
  grid: BandKey;
  water: boolean;
  calculate: (...values: number[]) => number | null;
};

export const indexCatalog = {
  NDVI: {
    formula: '(B08−B04)/(B08+B04)',
    bands: ['nir', 'red'],
    grid: 'red',
    water: false,
    calculate: normalizedDifference,
  },
  EVI: {
    formula: '2.5(B08−B04)/(B08+6B04−7.5B02+1)',
    bands: ['nir', 'red', 'blue'],
    grid: 'red',
    water: false,
    calculate: enhancedVegetation,
  },
  NDRE: {
    formula: '(B8A−B05)/(B8A+B05)',
    bands: ['nir08', 'rededge1'],
    grid: 'rededge1',
    water: false,
    calculate: normalizedDifference,
  },
  NDMI: {
    formula: '(B8A−B11)/(B8A+B11)',
    bands: ['nir08', 'swir16'],
    grid: 'swir16',
    water: false,
    calculate: normalizedDifference,
  },
  SAVI: {
    formula: '1.5(B08−B04)/(B08+B04+0.5)',
    bands: ['nir', 'red'],
    grid: 'red',
    water: false,
    calculate: (n, r) => (1.5 * (n - r)) / (n + r + 0.5),
  },
  MSAVI2: {
    formula: '(2B08+1−√((2B08+1)²−8(B08−B04)))/2',
    bands: ['nir', 'red'],
    grid: 'red',
    water: false,
    calculate: (n, r) => {
      const t = 2 * n + 1;
      const d = t * t - 8 * (n - r);
      return d >= 0 ? (t - Math.sqrt(d)) / 2 : null;
    },
  },
  GNDVI: {
    formula: '(B08−B03)/(B08+B03)',
    bands: ['nir', 'green'],
    grid: 'green',
    water: false,
    calculate: normalizedDifference,
  },
  NDWI: {
    formula: '(B03−B08)/(B03+B08)',
    bands: ['green', 'nir'],
    grid: 'green',
    water: true,
    calculate: normalizedDifference,
  },
  MNDWI: {
    formula: '(B03−B11)/(B03+B11)',
    bands: ['green', 'swir16'],
    grid: 'swir16',
    water: true,
    calculate: normalizedDifference,
  },
  BSI: {
    formula: '((B11+B04)−(B08+B02))/((B11+B04)+(B08+B02))',
    bands: ['swir16', 'red', 'nir', 'blue'],
    grid: 'swir16',
    water: false,
    calculate: (s, r, n, b) => normalizedDifference(s + r, n + b),
  },
  NBR: {
    formula: '(B08−B12)/(B08+B12)',
    bands: ['nir', 'swir22'],
    grid: 'swir22',
    water: false,
    calculate: normalizedDifference,
  },
} satisfies Record<string, Definition>;
export type AnalysisIndex = keyof typeof indexCatalog;
export const analysisIndices = Object.keys(indexCatalog) as AnalysisIndex[];
export function isAnalysisIndex(value: unknown): value is AnalysisIndex {
  return (
    typeof value === 'string' &&
    Object.prototype.hasOwnProperty.call(indexCatalog, value)
  );
}
