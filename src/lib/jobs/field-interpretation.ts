import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { analyzeWithAgents } from '@/lib/ai/mvp-advisor';
import { finishReport, routeSpecialists, satelliteSource, type SpecialistReport } from '@/lib/ai/specialist-report';
import { reviewObservationColumns, summarizeProjectedObservation } from '@/lib/reports/field-review';
import { observationBoundaryHash, PROCESSOR_VERSION } from '@/lib/supabase/observations';

type Claim = {
  job_id: string; lease_id: string; tenant_id: string; field_id: string;
  observation_id: string; source_key: string; captured_at: string; boundary_hash: string; processor_version: string;
};
type Row = Record<string, unknown>;
type Outcome = {
  status: 'ready' | 'retry' | 'unavailable'; reason: string;
  report?: Record<'ar' | 'en', SpecialistReport>; model?: string;
};
export class InterpretationRequestError extends Error {
  constructor(readonly status: number, readonly code: string) { super(code); }
}
const uuid = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i;
const question = 'Review the newest optical acquisition S1, using its measured vegetation indices and clear-pixel coverage. Compare with the prior verified acquisition only when available. Select a next field check supported by S1.';

function verifiedSource(row: Row, job: Claim) {
  if (row.field_id !== job.field_id || row.tenant_id !== job.tenant_id || row.kind !== 'optical' ||
      row.processor_version !== PROCESSOR_VERSION || row.boundary_hash !== job.boundary_hash) return null;
  const evidence = summarizeProjectedObservation(row);
  if (!evidence?.values.NDVI) return null;
  const source = satelliteSource(evidence, row.id);
  return source ? { source, evidence } : null;
}

async function reviewInputs(client: SupabaseClient, job: Claim) {
  if (job.processor_version !== PROCESSOR_VERSION) throw Error('OBSERVATION_UNVERIFIED');
  const select = () => client.from('mvp_observations').select(reviewObservationColumns + ',tenant_id,field_id,acquisition_mode')
    .eq('tenant_id', job.tenant_id).eq('field_id', job.field_id).eq('kind', 'optical')
    .eq('boundary_hash', job.boundary_hash).eq('processor_version', PROCESSOR_VERSION)
    .eq('payload->result->>status', 'verified').eq('payload->result->indices->NDVI->>quality', 'valid');
  const [field, current, earlier] = await Promise.all([
    client.from('fields').select('geometry').eq('tenant_id', job.tenant_id).eq('id', job.field_id).maybeSingle(),
    select().eq('id', job.observation_id).eq('source_key', job.source_key).eq('acquisition_mode', 'scheduled').maybeSingle(),
    select().lt('captured_at', job.captured_at).neq('source_key', job.source_key)
      .order('captured_at', { ascending: false }).order('id', { ascending: false }).limit(4),
  ]);
  if (field.error || current.error || earlier.error) throw Error('INPUT_LOOKUP_FAILED');
  let hash: string;
  try { hash = observationBoundaryHash(field.data?.geometry); }
  catch { throw Error('BOUNDARY_CHANGED'); }
  if (hash !== job.boundary_hash) throw Error('BOUNDARY_CHANGED');
  const row = current.data as Row | null;
  const active = row && row.acquisition_mode === 'scheduled' && row.id === job.observation_id &&
    row.source_key === job.source_key && Date.parse(String(row.captured_at)) === Date.parse(job.captured_at)
    ? verifiedSource(row, job) : null;
  if (!active) throw Error('OBSERVATION_UNVERIFIED');
  for (const previous of (earlier.data ?? []) as unknown as Row[]) {
    if (previous.source_key === job.source_key || !(Date.parse(String(previous.captured_at)) < Date.parse(job.captured_at))) continue;
    const checked = verifiedSource(previous, job);
    if (checked) return [active, checked];
  }
  return [active];
}

function allowedLimits(headers?: Record<string, string | undefined>) {
  const limits: Record<string, number> = {};
  for (const key of ['limit-requests', 'remaining-requests', 'limit-tokens', 'remaining-tokens']) {
    const value = headers?.['x-ratelimit-' + key];
    if (value && /^\d{1,12}$/.test(value)) limits[key] = Number(value);
  }
  return limits;
}

function failure(error: unknown, submitted: boolean): Outcome {
  const message = error instanceof Error ? error.message : '';
  if (!submitted) {
    if (message === 'BOUNDARY_CHANGED' || message === 'OBSERVATION_UNVERIFIED') return { status: 'unavailable', reason: message };
    return { status: 'retry', reason: message === 'AI_PROVIDER_NOT_CONFIGURED' ? message : 'INPUT_LOOKUP_FAILED' };
  }
  const status = error && typeof error === 'object' && 'statusCode' in error ? error.statusCode : null;
  if (status === 429) return { status: 'retry', reason: 'GROQ_RATE_LIMIT' };
  if ([400, 401, 403, 404, 413].includes(Number(status))) return { status: 'unavailable', reason: 'PROVIDER_REJECTED' };
  if (error instanceof SyntaxError || message === 'UNVERIFIED_SYNTHESIS') return { status: 'unavailable', reason: 'UNVERIFIED_SYNTHESIS' };
  return { status: 'unavailable', reason: 'DELIVERY_UNCERTAIN' };
}

export async function runFieldInterpretation(client: SupabaseClient, ticket: string) {
  const claim = await client.rpc('claim_field_interpretation', { p_dispatch_token: ticket }).maybeSingle();
  if (claim.error?.code === '28000') throw new InterpretationRequestError(401, 'INVALID_DISPATCH');
  if (claim.error) throw new InterpretationRequestError(503, 'CLAIM_UNAVAILABLE');
  if (!claim.data) return { processed: 0, outcome: 'idle' };
  const job = claim.data as Claim;
  if (![job.job_id, job.lease_id, job.tenant_id, job.field_id, job.observation_id].every(id => typeof id === 'string' && uuid.test(id)) ||
      !/^[0-9a-f]{64}$/.test(job.boundary_hash)) throw new InterpretationRequestError(503, 'INVALID_LEASE');

  const lease = { p_job_id: job.job_id, p_lease_id: job.lease_id };
  let submitted = false;
  let limits: Record<string, number> = {};
  let outcome: Outcome;
  try {
    const records = await reviewInputs(client, job);
    const sources = records.map(record => record.source);
    const result = await analyzeWithAgents({
      question, language: 'en', sources, evidence: records.map(record => record.evidence), unavailableRecords: [],
    }, {
      async beginInference() {
        const started = await client.rpc('begin_field_interpretation', lease);
        if (started.error?.code === '40001' || started.data === false) throw new InterpretationRequestError(409, 'LEASE_EXPIRED');
        if (started.error || started.data !== true) throw new InterpretationRequestError(503, 'START_UNAVAILABLE');
        submitted = true;
      },
      recordAllowance(headers) { limits = allowedLimits(headers); },
    });
    const en = { ...result.report, fieldId: job.field_id };
    // Only the trusted English report's validated role/source choices are reused. All display copy is localized locally.
    const choices = en.priorities.map(priority => ({ role: priority.role, ref: 'S' + (sources.findIndex(s => s.id === priority.sourceId) + 1) }));
    const ar = finishReport(sources, routeSpecialists(sources, 'ar'), 'ar', { priorities: choices }, []);
    outcome = { status: 'ready', reason: 'VERIFIED_OPTICAL_REVIEW', model: result.model,
      report: { en, ar: { ...ar, fieldId: job.field_id, generatedAt: en.generatedAt } } };
  } catch (error) {
    if (error instanceof InterpretationRequestError) throw error;
    outcome = failure(error, submitted);
  }
  const finished = await client.rpc('finish_field_interpretation', {
    ...lease, p_status: outcome.status, p_reason: outcome.reason, p_report: outcome.report ?? null, p_model: outcome.model ?? null,
  });
  if (finished.error?.code === '40001') throw new InterpretationRequestError(409, 'LEASE_EXPIRED');
  if (finished.error || !['ready', 'retry', 'unavailable'].includes(finished.data))
    throw new InterpretationRequestError(503, 'FINISH_UNAVAILABLE');
  return { processed: 1, outcome: finished.data as string,
    ...(finished.data === 'ready' && { cached: false, languages: 2, provider_limits: limits }) };
}
