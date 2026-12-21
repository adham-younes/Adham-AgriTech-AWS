import 'server-only';
import {
  observationBoundaryHash,
  PROCESSOR_VERSION,
} from '@/lib/supabase/observations';
import type { resolveTenantScope } from '@/lib/supabase/tenant-scope';
import {
  summarizeObservation,
  type Evidence,
} from '@/lib/ai/observation-evidence';

type Reading = {
  observationId?: string;
  field: string;
  capturedAt: string;
  sceneId: string;
  source: string;
  value: number;
  coverage: number;
  metric: string;
  resolutionM?: number;
  orbit?: unknown;
  relativeOrbit?: unknown;
  kind: 'optical' | 'radar';
};
export type FieldReviewData = {
  status: 'missing-boundary' | 'empty' | 'unavailable' | 'ready';
  latest?: Reading;
  optical?: Reading;
  previous?: Reading;
};
const keys = ['NDVI', 'EVI', 'NDRE', 'NDMI'];
const stats = [
  'quality',
  'mean',
  'coverage',
  'validPixels',
  'insidePixels',
  'resolutionM',
];
const top = [
  'source',
  'sceneId',
  'capturedAt',
  'status',
  'insidePixels',
  'validPixels',
  'coverage',
  'meanBackscatterDb',
  'vhVvRatioDb',
  'orbit',
  'relativeOrbit',
];
// Select scalar metadata at the database. Image overlays never enter the dashboard response.
const projection = [
  'id',
  'kind',
  'source_key',
  'captured_at',
  ...top.map(k => k + ':payload->result->' + k),
  ...keys.flatMap(k =>
    stats.map(s => k + '_' + s + ':payload->result->indices->' + k + '->' + s)
  ),
].join(',');

function reading(evidence: Evidence, field: string): Reading | null {
  const base = {
    field,
    capturedAt: evidence.capturedAt,
    sceneId: evidence.sceneId,
    source: evidence.source,
  };
  if (evidence.kind === 'radar')
    return {
      ...base,
      kind: 'radar',
      metric: 'VV',
      value: Number(evidence.values.vvDb),
      coverage: Number(evidence.values.coverage),
      orbit: evidence.values.orbit,
      relativeOrbit: evidence.values.relativeOrbit,
    };
  const metric = keys.find(k => evidence.values[k]);
  if (!metric) return null;
  const v = evidence.values[metric] as {
    mean: number;
    coverage: number;
    resolutionM: number;
  };
  return {
    ...base,
    kind: 'optical',
    metric,
    value: v.mean,
    coverage: v.coverage,
    resolutionM: v.resolutionM,
  };
}

function qualifiedReading(row: Record<string, unknown>, fieldId: string): Reading[] {
  const indices = Object.fromEntries(
    keys.map(k => [
      k,
      Object.fromEntries(stats.map(s => [s, row[k + '_' + s]])),
    ])
  );
  const evidence = summarizeObservation({
    ...row,
    payload: { result: { ...row, indices } },
  });
  const value = evidence && reading(evidence, fieldId);
  return value ? [{ ...value, observationId: typeof row.id === 'string' ? row.id : undefined }] : [];
}

export async function readFieldReview(
  scope: Awaited<ReturnType<typeof resolveTenantScope>>,
  field: { id: string; tenant_id: string; geometry: unknown }
): Promise<FieldReviewData> {
  let hash: string;
  try {
    hash = observationBoundaryHash(field.geometry);
  } catch {
    return { status: 'missing-boundary' };
  }
  try {
    const readings: Reading[] = [];
    const pageSize = 30;
    for (let offset = 0; !readings.length; offset += pageSize) {
      const { data, error } = await scope.supabase
        .from('mvp_observations').select(projection)
        .eq('tenant_id', field.tenant_id).eq('field_id', field.id)
        .eq('boundary_hash', hash).eq('processor_version', PROCESSOR_VERSION)
        .in('kind', ['optical', 'radar'])
        .or('kind.eq.radar,payload->result->>status.eq.verified')
        .order('captured_at', { ascending: false }).order('id', { ascending: false })
        .range(offset, offset + pageSize - 1).returns<Record<string, unknown>[]>();
      if (error) return { status: 'unavailable' };
      const rows = data ?? [];
      readings.push(...rows.flatMap(row => qualifiedReading(row, field.id)));
      if (rows.length < pageSize) break;
    }
    const latest = readings[0];
    if (!latest) return { status: 'empty' };
    const previous = readings.find(
      r =>
        r.sceneId !== latest.sceneId &&
        r.capturedAt.slice(0, 10) < latest.capturedAt.slice(0, 10) &&
        r.source === latest.source &&
        r.metric === latest.metric &&
        r.resolutionM === latest.resolutionM &&
        (latest.kind !== 'radar' ||
          (latest.orbit != null &&
            latest.relativeOrbit != null &&
            r.orbit === latest.orbit &&
            r.relativeOrbit === latest.relativeOrbit))
    );
    return { status: 'ready', latest, previous, optical: readings.find(r => r.kind === 'optical') };
  } catch {
    return { status: 'unavailable' };
  }
}
