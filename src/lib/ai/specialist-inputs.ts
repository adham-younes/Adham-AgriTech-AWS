import 'server-only';
import { checkedId, fieldFor } from '@/lib/supabase/mvp-data';
import type { resolveTenantScope } from '@/lib/supabase/tenant-scope';
import { currentObservations } from './field-evidence';
import {
  fieldRecordSource,
  satelliteSource,
  type Source,
} from './specialist-report';

export async function specialistInputs(
  scope: Awaited<ReturnType<typeof resolveTenantScope>>,
  id: string
) {
  const field = await fieldFor(scope, checkedId(id));
  const records = [
    {
      kind: 'soil',
      table: 'soil_tests',
      date: 'sample_date',
      columns: 'id,sample_date,ph,ec_ds_m,om_pct',
    },
    {
      kind: 'irrigation',
      table: 'irrigation_events',
      date: 'ts',
      columns: 'id,ts,volume_liters',
    },
    {
      kind: 'visit',
      table: 'field_scouting_notes',
      date: 'observed_on',
      columns: 'id,observed_on,category',
    },
  ] as const;
  const [observations, supplemental] = await Promise.all([
    currentObservations(scope, field),
    Promise.all(
      records.map(async spec => {
        const { data, error } = await scope.supabase
          .from(spec.table)
          .select(spec.columns)
          .eq('tenant_id', field.tenant_id)
          .eq('field_id', field.id)
          .order(spec.date, { ascending: false })
          .order('id', { ascending: false })
          .limit(4)
          .returns<Record<string, unknown>[]>();
        const sources = error
          ? []
          : (data ?? [])
              .map(row => fieldRecordSource(spec.kind, row))
              .filter((s): s is Source => s !== null);
        return { table: spec.table, unavailable: Boolean(error), sources };
      })
    ),
  ]);
  const sources = observations
    .map(o => satelliteSource(o.summary, o.id))
    .filter((s): s is Source => s !== null);
  sources.push(...supplemental.flatMap(result => result.sources));
  return {
    evidence: observations.map(o => o.summary),
    sources,
    unavailableRecords: supplemental
      .filter(r => r.unavailable)
      .map(r => r.table),
  };
}
