import { createClient } from '@supabase/supabase-js';
import { observationBoundaryHash, PROCESSOR_VERSION } from '@/lib/supabase/observations';
import { fieldReviewObservation, reviewLimitations, reviewObservationColumns, scoutingRecord, vegetationRecord } from '@/lib/reports/field-review';
import {
  body,
  canWrite,
  checkedId,
  errorResponse,
  fieldFor,
  ok,
} from '@/lib/supabase/mvp-data';
import { resolveTenantScope, ScopeError } from '@/lib/supabase/tenant-scope';

export const dynamic = 'force-dynamic';
const columns = 'id,field_id,report_type,status,generated_at,metadata';
const dataTypes = {
  scouting: [
    'field_scouting_notes',
    '*',
    'observed_on',
  ],
  soil: ['soil_tests', 'sample_date,ph,ec_ds_m,om_pct', 'sample_date'],
  irrigation: ['irrigation_events', 'ts,volume_liters,source', 'ts'],
  optical: [
    'ndvi_records',
    'obs_date,ndvi_mean,evi_mean,data_source,scene_id',
    'obs_date',
  ],
  field_review: ['mvp_observations', reviewObservationColumns, 'captured_at'],
  observations: [
    'mvp_observations',
    'kind,source_key,captured_at,processor_version',
    'captured_at',
  ],
} as const;

function date(value: unknown) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    throw new ScopeError('INVALID_DATE', 400);
  const t = Date.parse(value + 'T00:00:00Z');
  if (!Number.isFinite(t) || new Date(t).toISOString().slice(0, 10) !== value)
    throw new ScopeError('INVALID_DATE', 400);
  return t;
}

export async function GET(request: Request) {
  try {
    const scope = await resolveTenantScope();
    const id = new URL(request.url).searchParams.get('id');
    if (!scope.tenantIds.length) {
      if (id) throw new ScopeError('REPORT_NOT_FOUND', 404);
      return ok({ reports: [] });
    }
    if (id) {
      const { data, error } = await scope.supabase
        .from('reports')
        .select(columns + ',payload')
        .in('tenant_id', scope.tenantIds)
        .eq('id', checkedId(id))
        .maybeSingle();
      if (error) throw new ScopeError('REPORT_LOOKUP_FAILED', 503);
      if (!data) throw new ScopeError('REPORT_NOT_FOUND', 404);
      return ok({ report: data });
    }
    const { data, error } = await scope.supabase
      .from('reports')
      .select(columns)
      .in('tenant_id', scope.tenantIds)
      .order('generated_at', { ascending: false })
      .limit(100);
    if (error) throw new ScopeError('REPORT_LOOKUP_FAILED', 503);
    return ok({ reports: data ?? [] });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const scope = await resolveTenantScope();
    const input = await body(request);
    const field = await fieldFor(scope, checkedId(input.field_id));
    if (!canWrite(scope, field.tenant_id))
      throw new ScopeError('WORKSPACE_READ_ONLY', 403);
    const id = checkedId(input.id);
    const title = typeof input.title === 'string' ? input.title.trim() : '';
    const type = input.type;
    if (
      !title ||
      title.length > 140 ||
      (type !== 'optical' &&
        type !== 'irrigation' &&
        type !== 'soil' &&
        type !== 'observations' &&
        type !== 'scouting' && type !== 'field_review')
    )
      throw new ScopeError('INVALID_REPORT', 400);
    const start = date(input.start),
      end = date(input.end);
    if (start > end || end - start > 366 * 86400000)
      throw new ScopeError('INVALID_REPORT_PERIOD', 400);
    const existing = await scope.supabase
      .from('reports')
      .select('id')
      .eq('id', id)
      .eq('field_id', field.id)
      .eq('tenant_id', field.tenant_id)
      .maybeSingle();
    if (existing.error) throw new ScopeError('REPORT_LOOKUP_FAILED', 503);
    if (existing.data) return ok({ id });
    const before = new Date(end + 86400000).toISOString().slice(0, 10);
    async function readRows(kind: keyof typeof dataTypes) {
      const [table, select, time] = dataTypes[kind];
      const { data, error } = await scope.supabase
        .from(table)
        .select(select)
        .eq('field_id', field.id)
        .eq('tenant_id', field.tenant_id)
        .gte(time, input.start)
        .lt(time, before)
        .order(time)
        .limit(501);
      if (error) throw new ScopeError('REPORT_SOURCE_UNAVAILABLE', 503);
      const rows: unknown[] = data ?? [];
      return rows.map(row => {
        if (!row || typeof row !== 'object' || Array.isArray(row)) throw new ScopeError('REPORT_SOURCE_UNAVAILABLE', 503);
        return row as Record<string, unknown>;
      });
    }
    const [primaryRows, noteRows, vegetationRows] = await Promise.all([
      readRows(type),
      type === 'scouting' ? Promise.resolve([]) : readRows('scouting'),
      type === 'field_review' ? readRows('optical') : Promise.resolve([]),
    ]);
    const count = primaryRows.length + noteRows.length + vegetationRows.length;
    if (!count) throw new ScopeError('NO_RECORDS_IN_PERIOD', 422);
    if (count > 500) throw new ScopeError('SELECT_SHORTER_PERIOD', 422);
    const notes = (type === 'scouting' ? primaryRows : noteRows).map(scoutingRecord);
    const metadata = {
      title, start: input.start, end: input.end, count, scouting_count: notes.length,
      ...(type === 'field_review' && { observation_count: primaryRows.length, vegetation_count: vegetationRows.length }),
    };
    let report;
    if (type === 'field_review') {
      let hash: string | null = null;
      try { hash = observationBoundaryHash(field.geometry); } catch { /* Field records can predate a saved polygon. */ }
      report = { ...metadata, report_type: type, version: 1, field: field.name, field_id: field.id,
        generated_at: new Date().toISOString(), date_timezone: 'UTC', current_boundary_hash: hash,
        records: primaryRows.map(row => fieldReviewObservation(row, hash, PROCESSOR_VERSION)),
        vegetation_log: vegetationRows.map(vegetationRecord), field_scouting_notes: notes,
        limitations: reviewLimitations };
    } else {
      report = { ...metadata, report_type: type, field: field.name,
        records: type === 'scouting' ? notes : primaryRows,
        ...(type === 'scouting' ? {} : { field_scouting_notes: notes }) };
    }

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (url !== 'https://utuhqykvoqurmqzpovuu.supabase.co' || !key)
      return ok({ report, archived: false });
    const storage = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    }).storage;
    const bucket = await storage.getBucket('exports');
    if (!bucket.data || bucket.data.public !== false)
      return ok({ report, archived: false });
    const object = field.tenant_id + '/' + id + '.json';
    const files = storage.from('exports');
    const uploaded = await files.upload(object, JSON.stringify(report), {
      contentType: 'application/json',
      upsert: false,
    });
    if (uploaded.error) return ok({ report, archived: false });
    const inserted = await scope.supabase
      .from('reports')
      .insert({
        id,
        tenant_id: field.tenant_id,
        field_id: field.id,
        farm_id: field.farm_id,
        report_type: type,
        generated_by: scope.userId,
        storage_path: object,
        status: 'ready',
        metadata,
        payload: report,
      })
      .select('id')
      .single();
    if (inserted.error || !inserted.data) {
      if (inserted.error?.code) await files.remove([object]);
      return ok({ report, archived: false });
    }
    return ok({ id, archived: true }, 201);
  } catch (error) {
    return errorResponse(error);
  }
}
