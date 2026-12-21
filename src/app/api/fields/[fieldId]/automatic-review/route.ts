import { resolveTenantScope, ScopeError } from '@/lib/supabase/tenant-scope';
import { checkedId, fieldFor, ok, errorResponse } from '@/lib/supabase/mvp-data';
import { observationBoundaryHash, PROCESSOR_VERSION } from '@/lib/supabase/observations';

export const dynamic = 'force-dynamic';

export async function GET(request: Request, { params }: { params: Promise<{fieldId: string}> }) {
  try {
    const scope = await resolveTenantScope();
    const query = new URL(request.url).searchParams;
    const id = checkedId(query.get('observation_id'));
    const language = query.get('language');
    if (language !== 'ar' && language !== 'en') throw new ScopeError('INVALID_LANGUAGE', 400);
    const field = await fieldFor(scope, checkedId((await params).fieldId));
    const observation = await scope.supabase.from('mvp_observations')
      .select('acquisition_mode,boundary_hash,processor_version,kind')
      .eq('tenant_id', field.tenant_id).eq('field_id', field.id).eq('id', id).maybeSingle();
    if (observation.error) throw new ScopeError('REVIEW_LOOKUP_FAILED', 503);
    if (!observation.data) throw new ScopeError('OBSERVATION_NOT_FOUND', 404);
    const record = observation.data;
    if (record.kind !== 'optical' || record.acquisition_mode !== 'scheduled') return ok({ status: 'on_demand' });
    let hash: string;
    try { hash = observationBoundaryHash(field.geometry); } catch { return ok({ status: 'earlier_boundary' }); }
    if (record.boundary_hash !== hash || record.processor_version !== PROCESSOR_VERSION) return ok({ status: 'earlier_boundary' });
    const { data, error } = await scope.supabase.from('field_observation_interpretations')
      .select('status,report,completed_at').eq('tenant_id', field.tenant_id).eq('field_id', field.id)
      .eq('observation_id', id).eq('language', language).eq('boundary_hash', hash).maybeSingle();
    if (error) throw new ScopeError('REVIEW_LOOKUP_FAILED', 503);
    if (!data) return ok({status: 'pending'});
    if (data.status !== 'ready') return ok({status: data.status});
    if (!data.report || data.report.language !== language || data.report.fieldId !== field.id ||
        !Array.isArray(data.report.sources) || !data.report.sources.some((s: {id?: string}) => s?.id === id))
      throw new ScopeError('REVIEW_UNAVAILABLE', 503);
    return ok({status: 'ready', completedAt: data.completed_at, report: data.report});
  } catch (error) { return errorResponse(error); }
}
