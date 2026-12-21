import {
  checkedId,
  errorResponse,
  fieldFor,
  ok,
} from '@/lib/supabase/mvp-data';
import { resolveTenantScope, ScopeError } from '@/lib/supabase/tenant-scope';
import {
  assertSameOrigin,
  readJsonObject,
  RequestInputError,
} from '@/lib/http/request-policy';
import { validateFieldPolygon } from '@/lib/geospatial/field-polygon';
import { confirmObservationAccess } from '@/lib/supabase/observation-access';
import {
  observationBoundaryHash,
  PROCESSOR_VERSION,
} from '@/lib/supabase/observations';
import {
  readSceneIndex,
  sceneById,
  searchFieldScenes,
} from '@/lib/geospatial/earth-search';
import { indexCatalog, isAnalysisIndex } from '@/lib/geospatial/index-catalog';
import { summarize } from '@/lib/geospatial/spectral-math';
import {
  sameGrid,
  pairedChange,
  type Period,
  type SceneChoice,
} from '@/lib/geospatial/field-comparison';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 120;
const active = new Set<string>();
type Context = { params: Promise<{ fieldId: string }> };
async function access(context: Context) {
  const scope = await resolveTenantScope(),
    field = await fieldFor(scope, checkedId((await context.params).fieldId));
  try {
    return {
      scope,
      field,
      polygon: validateFieldPolygon(field.geometry).polygon,
    };
  } catch {
    throw new ScopeError('FIELD_BOUNDARY_REQUIRED', 422);
  }
}
function failure(e: unknown) {
  if (e instanceof ScopeError) return errorResponse(e);
  if (e instanceof RequestInputError)
    return errorResponse(new ScopeError(e.code, e.status));
  const reason = e instanceof Error ? e.message : '';
  const valid = new Set([
    'INCOMPATIBLE_GRIDS',
    'INCOMPATIBLE_BAND_GRIDS',
    'UNSUPPORTED_SCENE_PROJECTION',
    'FIELD_NOT_FULLY_COVERED',
    'RASTER_WINDOW_TOO_LARGE',
    'SCENE_NOT_FOUND',
    'INVALID_SCENE',
    'REQUIRED_BAND_MISSING',
    'UNSUPPORTED_RASTER_GRID',
  ]);
  return errorResponse(
    new ScopeError(
      valid.has(reason) ? reason : 'SATELLITE_DATA_UNAVAILABLE',
      valid.has(reason) ? 422 : 503
    )
  );
}
export async function GET(request: Request, context: Context) {
  try {
    const { scope, field, polygon } = await access(context);
    const query = new URL(request.url).searchParams;
    const isoToday = new Date().toISOString().slice(0, 10);
    const ends = [
      ...new Set([
        query.get('earlier_end') || query.get('end') || isoToday,
        query.get('end') || isoToday,
      ]),
    ];
    const dates = ends.map(end => {
      const date = new Date(end + 'T23:59:59.999Z');
      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(end) ||
        !Number.isFinite(date.getTime()) ||
        date.toISOString().slice(0, 10) !== end ||
        end < '2015-06-23' ||
        end > isoToday
      )
        throw new ScopeError('INVALID_DATE', 400);
      return date;
    });
    if (ends.length === 2 && ends[0] > ends[1])
      throw new ScopeError('INVALID_DATE', 400);
    const signal = AbortSignal.any([
      request.signal,
      AbortSignal.timeout(20000),
    ]);
    const [catalog, saved] = await Promise.allSettled([
      Promise.all(
        dates.map(end => searchFieldScenes(polygon, end, signal))
      ).then(groups => groups.flat()),
      scope.supabase
        .from('mvp_observations')
        .select('source_key,captured_at')
        .eq('tenant_id', field.tenant_id)
        .eq('field_id', field.id)
        .eq('kind', 'optical')
        .eq('boundary_hash', observationBoundaryHash(polygon))
        .eq('processor_version', PROCESSOR_VERSION)
        .order('captured_at', { ascending: false })
        .limit(20),
    ]);
    const savedOK = saved.status === 'fulfilled' && !saved.value.error;
    const scenes = new Map<string, SceneChoice>();
    if (catalog.status === 'fulfilled')
      for (const s of catalog.value)
        scenes.set(s.id, {
          id: s.id,
          capturedAt: s.properties.datetime,
          saved: false,
          cloud: s.properties['eo:cloud_cover'] ?? null,
        });
    if (saved.status === 'fulfilled')
      for (const s of saved.value.data ?? [])
        scenes.set(s.source_key, {
          id: s.source_key,
          capturedAt: s.captured_at,
          saved: true,
          cloud: scenes.get(s.source_key)?.cloud ?? null,
        });
    if (!scenes.size && catalog.status === 'rejected' && !savedOK)
      throw new ScopeError('CATALOG_UNAVAILABLE', 503);
    return ok({
      fieldId: field.id,
      scenes: [...scenes.values()].sort(
        (a, b) => Date.parse(b.capturedAt) - Date.parse(a.capturedAt)
      ),
      catalogAvailable: catalog.status === 'fulfilled',
      savedAvailable: savedOK,
    });
  } catch (e) {
    return failure(e);
  }
}
type GridResult = Awaited<ReturnType<typeof readSceneIndex>>;
function serialize(o: GridResult): Period {
  const bytes = Buffer.allocUnsafe(o.values.length * 4);
  for (let i = 0; i < o.values.length; i++)
    bytes.writeFloatLE(o.values[i], i * 4);
  return {
    sceneId: o.sceneId,
    capturedAt: o.capturedAt,
    stats: o.stats,
    float32le: bytes.toString('base64'),
  };
}
export async function POST(request: Request, context: Context) {
  let owner: string | undefined;
  try {
    assertSameOrigin(request);
    const { scope, field, polygon } = await access(context);
    const { earlier, later, index } = await readJsonObject(request, 1200);
    if (
      typeof earlier !== 'string' ||
      typeof later !== 'string' ||
      earlier === later ||
      !isAnalysisIndex(index)
    )
      throw new ScopeError('INVALID_PAIR', 400);
    if (active.has(scope.userId))
      throw new ScopeError('ANALYSIS_ALREADY_RUNNING', 429);
    owner = scope.userId;
    active.add(owner);
    const signal = AbortSignal.any([
      request.signal,
      AbortSignal.timeout(110000),
    ]);
    const [a, b] = await Promise.all([
      sceneById(earlier, signal),
      sceneById(later, signal),
    ]);
    if (
      a.properties.datetime.slice(0, 10) >= b.properties.datetime.slice(0, 10)
    )
      throw new ScopeError('INVALID_PAIR', 422);
    const first = await readSceneIndex(polygon, a, index, signal),
      second = await readSceneIndex(polygon, b, index, signal);
    if (!sameGrid(first.grid, second.grid) || first.inside !== second.inside)
      throw new ScopeError('INCOMPATIBLE_GRIDS', 422);
    const change = summarize(
      pairedChange(first.values, second.values),
      first.inside
    );
    if (change.quality !== 'valid')
      throw new ScopeError('INSUFFICIENT_COMMON_COVERAGE', 422);
    await confirmObservationAccess(
      scope.supabase,
      {
        userId: scope.userId,
        fieldId: field.id,
        tenantId: field.tenant_id,
        polygon,
      },
      signal
    );
    return ok({
      field: { id: field.id, name: field.name, polygon },
      source: 'Copernicus Sentinel-2 L2A / Earth Search',
      index,
      formula: indexCatalog[index].formula,
      includeWater: indexCatalog[index].water,
      grid: first.grid,
      earlier: serialize(first),
      later: serialize(second),
      change,
    });
  } catch (e) {
    return failure(e);
  } finally {
    if (owner) active.delete(owner);
  }
}
