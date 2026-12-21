const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const ts = require('typescript');
require.extensions['.ts'] = (mod, filename) =>
  mod._compile(
    ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        esModuleInterop: true,
      },
    }).outputText,
    filename
  );
const { indexCatalog } = require('../src/lib/geospatial/index-catalog.ts');
const {
  sameGrid,
  pairedChange,
  utmProjection,
} = require('../src/lib/geospatial/field-comparison.ts');
const g = {
  epsg: 32722,
  x: 240000,
  y: 6850000,
  width: 4,
  height: 3,
  resolutionM: 10,
  corners: [],
};

test('projected comparisons require matching cell origin, CRS, dimensions and resolution', () => {
  assert.ok(sameGrid(g, { ...g }));
  for (const k of ['x', 'y', 'epsg', 'width', 'height', 'resolutionM'])
    assert.equal(sameGrid(g, { ...g, [k]: g[k] + 1 }), false);
  assert.match(utmProjection(32722), /zone=22 \+south/);
  assert.doesNotMatch(utmProjection(32622), /south/);
  assert.throws(() => utmProjection(4326));
});
test('change is later minus earlier on jointly observed pixels only', () => {
  const a = Float32Array.of(0.5, NaN, 0, 0.75),
    b = Float32Array.of(0.25, 1, 0, NaN);
  assert.deepEqual([...pairedChange(a, b)], [-0.25, NaN, 0, NaN]);
  assert.throws(() => pairedChange(a, b.subarray(1)));
});
test('water, soil and vegetation formulas keep their actual bands, masks and signs', () => {
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6);
  near(indexCatalog.SAVI.calculate(0.6, 0.2), (1.5 * 0.4) / 1.3);
  near(
    indexCatalog.MSAVI2.calculate(0.6, 0.2),
    (2.2 - Math.sqrt(2.2 ** 2 - 3.2)) / 2
  );
  near(indexCatalog.GNDVI.calculate(0.6, 0.2), 0.5);
  near(indexCatalog.NDWI.calculate(0.2, 0.6), -0.5);
  near(indexCatalog.MNDWI.calculate(0.4, 0.1), 0.6);
  near(indexCatalog.BSI.calculate(0.3, 0.2, 0.4, 0.1), 0);
  near(indexCatalog.NBR.calculate(0.7, 0.3), 0.4);
  assert.deepEqual(
    Object.entries(indexCatalog)
      .filter(([, v]) => v.water)
      .map(([k]) => k),
    ['NDWI', 'MNDWI']
  );
});

test('GeoTIFF roundtrip preserves signed float cells, nodata, footprint and southern CRS', async () => {
  const { writeArrayBuffer, fromArrayBuffer } = require('geotiff');
  const {
    geoTiffMetadata,
  } = require('../src/lib/geospatial/field-comparison.ts');
  const values = Float32Array.of(0, 0.25, -0.125, NaN);
  const grid = { ...g, width: 2, height: 2 };
  const data = writeArrayBuffer(values, geoTiffMetadata(grid));
  const image = await (await fromArrayBuffer(data)).getImage();
  const cells = await image.readRasters({ samples: [0], interleave: true });
  assert.ok(cells instanceof Float32Array);
  assert.deepEqual([...cells], [...values]);
  assert.equal(image.getGeoKeys().ProjectedCSTypeGeoKey, 32722);
  assert.deepEqual(image.getOrigin().slice(0, 2), [grid.x, grid.y]);
  assert.deepEqual(image.getResolution().slice(0, 2), [10, -10]);
  assert.ok(Number.isNaN(image.getGDALNoData()));
});

test('GeoJSON import preserves irregular southern and western field polygons with holes', () => {
  const {
    importBoundary,
  } = require('../src/lib/geospatial/import-boundary.ts');
  const geometry = {
    type: 'Polygon',
    coordinates: [
      [
        [-53.49, -28.43],
        [-53.485, -28.43],
        [-53.484, -28.428],
        [-53.486, -28.426],
        [-53.49, -28.427],
        [-53.49, -28.43],
      ],
      [
        [-53.488, -28.429],
        [-53.487, -28.429],
        [-53.487, -28.428],
        [-53.488, -28.429],
      ],
    ],
  };
  const feature = { type: 'Feature', geometry, properties: { name: 'Test' } };
  for (const input of [
    geometry,
    feature,
    { type: 'FeatureCollection', features: [feature] },
  ]) {
    const parsed = importBoundary(JSON.stringify(input));
    assert.deepEqual(parsed.polygon, geometry);
    assert.ok(parsed.areaM2 > 0);
  }
  assert.throws(
    () =>
      importBoundary(
        JSON.stringify({
          type: 'FeatureCollection',
          features: [feature, feature],
        })
      ),
    /SINGLE_FIELD_REQUIRED/
  );
  assert.throws(
    () =>
      importBoundary(
        JSON.stringify({
          ...geometry,
          crs: { type: 'name', properties: { name: 'EPSG:3857' } },
        })
      ),
    /UNSUPPORTED_CRS/
  );
  assert.throws(
    () =>
      importBoundary(
        JSON.stringify({
          type: 'Polygon',
          coordinates: [geometry.coordinates[0].slice(0, -1)],
        })
      ),
    /UNCLOSED_RING/
  );
});
