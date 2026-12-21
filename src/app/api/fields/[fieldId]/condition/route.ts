import { readFieldReview } from '@/app/dashboard/fields/[id]/field-review-data';
import { checkedId, errorResponse, fieldFor, ok } from '@/lib/supabase/mvp-data';
import { observationBoundaryHash, PROCESSOR_VERSION } from '@/lib/supabase/observations';
import { resolveTenantScope, ScopeError } from '@/lib/supabase/tenant-scope';

export const dynamic = 'force-dynamic';

async function latestInterpretation(
  scope: Awaited<ReturnType<typeof resolveTenantScope>>,
  field: { id: string; tenant_id: string },
  boundaryHash: string,
  language: 'ar' | 'en',
) {
  const records = (columns: string) => scope.supabase.from('field_observation_interpretations')
    .select(columns).eq('tenant_id', field.tenant_id).eq('field_id', field.id)
    .eq('boundary_hash', boundaryHash).eq('processor_version', PROCESSOR_VERSION).eq('language', language)
    .order('captured_at', { ascending: false }).order('id', { ascending: false }).limit(1);
  const { data: saved, error } = await records('report,observation_id,captured_at').eq('status', 'ready')
    .maybeSingle<{ report: Record<string, unknown>; observation_id: string; captured_at: string }>();
  if (error) return { status: 'unavailable' };
  if (saved) {
    const report = saved.report;
    if (report?.fieldId !== field.id || report.language !== language || !Array.isArray(report.sources) ||
        !report.sources.some(source => source?.id === saved.observation_id) ||
        !Array.isArray(report.findings) || !Array.isArray(report.priorities)) return { status: 'unavailable' };
    return { status: 'ready', observationId: saved.observation_id, capturedAt: saved.captured_at, report };
  }
  const latest = await records('status').maybeSingle<{ status: string }>();
  if (latest.error || latest.data?.status === 'unavailable') return { status: 'unavailable' };
  return { status: latest.data ? 'pending' : 'none' };
}

export async function GET(request: Request, { params }: { params: Promise<{ fieldId: string }> }) {
  try {
    const language = new URL(request.url).searchParams.get('language');
    if (language !== 'ar' && language !== 'en') throw new ScopeError('INVALID_LANGUAGE', 400);
    const scope = await resolveTenantScope();
    const field = await fieldFor(scope, checkedId((await params).fieldId));
    let hash: string;
    try { hash = observationBoundaryHash(field.geometry); }
    catch { return ok({ reading: { status: 'missing-boundary' }, interpretation: { status: 'none' } }); }
    const [reading, interpretation] = await Promise.all([
      readFieldReview(scope, field),
      latestInterpretation(scope, field, hash, language),
    ]);
    return ok({ reading, interpretation });
  } catch (error) { return errorResponse(error); }
}
