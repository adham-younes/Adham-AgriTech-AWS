import 'server-only';
import { checkedId, fieldFor } from '@/lib/supabase/mvp-data';
import {
  observationBoundaryHash,
  PROCESSOR_VERSION,
} from '@/lib/supabase/observations';
import { resolveTenantScope, ScopeError } from '@/lib/supabase/tenant-scope';
import {
  reviewObservationColumns,
  summarizeProjectedObservation,
} from '../reports/field-review';
import { type Evidence } from './observation-evidence';

type Scope = Awaited<ReturnType<typeof resolveTenantScope>>;
export async function currentObservations(
  scope: Scope,
  field: Awaited<ReturnType<typeof fieldFor>>
) {
  let hash: string;
  try {
    hash = observationBoundaryHash(field.geometry);
  } catch {
    return [] as { id: unknown; summary: Evidence }[];
  }
  const { data, error } = await scope.supabase
    .from('mvp_observations')
    .select(reviewObservationColumns)
    .eq('field_id', field.id)
    .eq('tenant_id', field.tenant_id)
    .eq('boundary_hash', hash)
    .eq('processor_version', PROCESSOR_VERSION)
    .order('captured_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(4)
    .returns<Record<string, unknown>[]>();
  if (error) throw new ScopeError('OBSERVATION_LOOKUP_FAILED', 503);
  return (data ?? []).flatMap(row => {
    const summary = summarizeProjectedObservation(row);
    return summary ? [{ id: row.id, summary }] : [];
  });
}

export async function fieldEvidence(scope: Scope, id: string) {
  const field = await fieldFor(scope, checkedId(id));
  const evidence = (await currentObservations(scope, field)).map(
    row => row.summary
  );
  return { crop: field.crop_type ?? field.current_crop ?? null, evidence };
}
