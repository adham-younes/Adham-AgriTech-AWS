const { test } = require('node:test'),
  assert = require('node:assert/strict');
const fs = require('node:fs'),
  path = require('node:path'),
  ts = require('typescript');

function load(file, mocks = {}) {
  const js = ts.transpileModule(
    fs.readFileSync(path.join(__dirname, '../src', file), 'utf8'),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    }
  ).outputText;
  const m = { exports: {} };
  new Function('module', 'exports', 'require', js)(m, m.exports, n =>
    Object.hasOwn(mocks, n) ? mocks[n] : require(n)
  );
  return m.exports;
}
const { tileCloudLabel, opticalError } = load(
  'components/field-observations/optical-feedback.ts'
);
test('scene cloud metadata preserves clear zero and unknown values in each language', () => {
  assert.equal(tileCloudLabel(0, false), '0%');
  assert.equal(tileCloudLabel(0.032109, false), '0.032%');
  for (const x of [null, undefined, NaN, Infinity, -1, 101, '0']) {
    assert.equal(tileCloudLabel(x, false), 'Not reported');
    assert.equal(tileCloudLabel(x, true), 'غير معلن');
  }
  assert.match(opticalError('NO_SCENE_COVERING_FIELD', false), /45-day/);
  assert.match(opticalError('FIELD_BOUNDARY_CHANGED', true), /تغيّرت/);
});
function endpoint(result) {
  let writes = 0;
  let query;
  class ScopeError extends Error {
    constructor(code, status) {
      super(code);
      this.code = code;
      this.status = status;
    }
  }
  query = {
    select() {
      return this;
    },
    eq() {
      return this;
    },
    in() {
      return this;
    },
    maybeSingle() {
      return {
        data: { id: 'FIELD', tenant_id: 'T', geometry: {} },
        error: null,
      };
    },
  };
  const route = load('app/api/fields/[fieldId]/spectral/route.ts', {
    '@/lib/http/request-policy': {
      assertSameOrigin: () => {},
      RequestInputError: class extends Error {},
    },
    'next/server': { NextResponse: Response },
    '@/lib/supabase/tenant-scope': {
      ScopeError,
      uuidPattern: /^FIELD$/,
      resolveTenantScope: async () => ({
        supabase: { from: () => query },
        userId: 'U',
        tenantIds: ['T'],
      }),
    },
    '@/lib/geospatial/earth-search': {
      analyzeSentinel2: async () => {
        if (result instanceof Error) throw result;
        return result;
      },
    },
    '@/lib/supabase/observation-access': {
      confirmObservationAccess: async () => true,
    },
    '@/lib/supabase/observations': {
      persistObservation: async () => {
        writes++;
        return { persisted: true };
      },
    },
    '@/lib/geospatial/field-polygon': {
      validateFieldPolygon: g => ({ polygon: g }),
    },
  });
  return {
    post: () =>
      route.POST(new Request('http://qa/test', { method: 'POST' }), {
        params: Promise.resolve({ fieldId: 'FIELD' }),
      }),
    writes: () => writes,
  };
}
test('unusable field coverage is returned for inspection without writing a record', async () => {
  const route = endpoint({
    status: 'insufficient_coverage',
    tileCloudCover: 99,
    indices: { NDVI: { mean: null, insidePixels: 100, validPixels: 2 } },
  });
  const res = await route.post(),
    j = await res.json();
  assert.equal(res.status, 200);
  assert.equal(j.storage.reason, 'INSUFFICIENT_COVERAGE');
  assert.equal(j.analysis.indices.NDVI.mean, null);
  assert.equal(route.writes(), 0);
});
test('empty search, source failure and timeout remain distinct and never write observations', async () => {
  for (const [code, status, expected] of [
    ['NO_SCENE_COVERING_FIELD', 422, 'NO_SCENE_COVERING_FIELD'],
    ['CATALOG_UNAVAILABLE', 503, 'SATELLITE_DATA_UNAVAILABLE'],
    ['SATELLITE_REQUEST_TIMEOUT', 504, 'SATELLITE_REQUEST_TIMEOUT'],
  ]) {
    const route = endpoint(Error(code)),
      resp = await route.post();
    assert.equal(resp.status, status);
    assert.equal((await resp.json()).error, expected);
    assert.equal(route.writes(), 0);
  }
});

test('an optional sensor disconnect does not turn working field services into a site failure', () => {
  const { coreServiceStatus } = load('lib/domain/field-service-status.ts');
  const working = Object.fromEntries(
    ['weather', 'geoapify_maps', 'copernicus_catalog', 'supabase'].map(k => [
      k,
      { status: 'success' },
    ])
  );
  assert.equal(
    coreServiceStatus({ ...working, sensors: { status: 'error' } }),
    'healthy'
  );
  assert.equal(
    coreServiceStatus({ ...working, weather: { status: 'error' } }),
    'degraded'
  );
  assert.equal(
    coreServiceStatus({ ...working, supabase: { status: 'error' } }),
    'error'
  );
  assert.equal(coreServiceStatus({}), 'degraded');
});
