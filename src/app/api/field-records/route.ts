import {
  body,
  canWrite,
  checkedId,
  errorResponse,
  fieldFor,
  ok,
} from '@/lib/supabase/mvp-data';
import { isScoutingCategory } from '@/lib/scouting/visit';
import { resolveTenantScope, ScopeError } from '@/lib/supabase/tenant-scope';

export const dynamic = 'force-dynamic';

const sources = {
  soil: {
    table: 'soil_tests',
    select: 'id,field_id,sample_date,ph,ec_ds_m,n,p,k,om_pct',
    date: 'sample_date',
  },
  irrigation: {
    table: 'irrigation_events',
    select: 'id,field_id,ts,volume_liters,source,notes',
    date: 'ts',
  },
  scouting: {
    table: 'field_scouting_notes',
    // Older workspaces do not have the optional follow-up columns. Project the
    // public fields explicitly after reading the row.
    select: '*',
    date: 'observed_on',
  },
  crop: {
    table: 'ndvi_records',
    select:
      'field_id,obs_date,ndvi_mean,evi_mean,valid_pixel_ratio,cloud_fraction,data_source,scene_id',
    date: 'obs_date',
  },
};

function selectedSource(value: unknown) {
  if (
    value !== 'soil' &&
    value !== 'irrigation' &&
    value !== 'crop' &&
    value !== 'scouting'
  )
    throw new ScopeError('INVALID_RECORD_TYPE', 400);
  return sources[value];
}

function measurement(value: unknown, max?: number) {
  if (value == null || value === '') return null;
  if (
    typeof value !== 'number' ||
    !Number.isFinite(value) ||
    value < 0 ||
    (max !== undefined && value > max)
  ) {
    throw new ScopeError('INVALID_MEASUREMENT', 400);
  }
  return value;
}

export async function GET(request: Request) {
  try {
    const scope = await resolveTenantScope();
    const search = new URL(request.url).searchParams;
    const kind = search.get('kind');
    const source = selectedSource(kind);
    if (!scope.tenantIds.length) return ok({ records: [] });
    let query = scope.supabase
      .from(source.table)
      .select(source.select)
      .in('tenant_id', scope.tenantIds);
    const fieldId = search.get('field_id');
    if (fieldId) {
      const field = await fieldFor(scope, checkedId(fieldId));
      query = query.eq('field_id', field.id).eq('tenant_id', field.tenant_id);
    }
    const id = search.get('id');
    if (id && kind !== 'crop') query = query.eq('id', checkedId(id));
    query = query.order(source.date, { ascending: false });
    if (kind === 'scouting') query = query.order('created_at', { ascending: false });
    const { data, error } = await query.limit(id ? 1 : 100);
    if (error) throw new ScopeError('RECORD_LOOKUP_FAILED', 503);
    if (id && !data?.length) throw new ScopeError('RECORD_NOT_FOUND', 404);
    if (kind === 'scouting') {
      const records = (data ?? []).map(row => {
        const { id, field_id, observed_on, note, author_id, created_at,
          category, action_taken, follow_up_on } = row as unknown as Record<string, unknown>;
        return { id, field_id, observed_on, note, author_id, created_at,
          ...(category != null && { category }),
          ...(action_taken != null && { action_taken }),
          ...(follow_up_on != null && { follow_up_on }),
        };
      });
      return ok({ records });
    }
    return ok({ records: data ?? [] });
  } catch (error) {
    return errorResponse(error);
  }
}

function calendarDate(value: unknown) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    throw new ScopeError('INVALID_DATE', 400);
  const time = Date.parse(value + 'T00:00:00Z');
  if (
    !Number.isFinite(time) ||
    new Date(time).toISOString().slice(0, 10) !== value
  )
    throw new ScopeError('INVALID_DATE', 400);
  return value;
}

function observedDate(value: unknown) {
  const date = calendarDate(value);
  if (Date.parse(date + 'T00:00:00Z') > Date.now() + 86400000)
    throw new ScopeError('INVALID_DATE', 400);
  return date;
}

function scoutingDetails(input: Record<string, unknown>, observedOn: string) {
  const details: Record<string, string> = {};
  if (input.category != null && input.category !== '') {
    if (!isScoutingCategory(input.category)) throw new ScopeError('INVALID_SCOUTING_CATEGORY', 400);
    details.category = input.category;
  }
  if (input.action_taken != null) {
    if (typeof input.action_taken !== 'string' || input.action_taken.trim().length > 500)
      throw new ScopeError('INVALID_SCOUTING_ACTION', 400);
    const action = input.action_taken.trim();
    if (action) details.action_taken = action;
  }
  if (input.follow_up_on != null && input.follow_up_on !== '') {
    const followUp = calendarDate(input.follow_up_on);
    if (followUp < observedOn) throw new ScopeError('FOLLOW_UP_BEFORE_VISIT', 400);
    details.follow_up_on = followUp;
  }
  return details;
}

export async function POST(request: Request) {
  try {
    const scope = await resolveTenantScope();
    const input = await body(request);
    const source = selectedSource(input.kind);
    if (input.kind === 'crop')
      throw new ScopeError('USE_VERIFIED_OBSERVATION', 422);
    const field = await fieldFor(scope, checkedId(input.field_id));
    if (!canWrite(scope, field.tenant_id))
      throw new ScopeError('WORKSPACE_READ_ONLY', 403);
    const identity = { field_id: field.id, tenant_id: field.tenant_id };
    let row;
    if (input.kind === 'scouting') {
      const note = typeof input.note === 'string' ? input.note.trim() : '';
      if (!note || note.length > 1500)
        throw new ScopeError('INVALID_SCOUTING_NOTE', 400);
      const observedOn = observedDate(input.observed_on);
      row = { ...identity, observed_on: observedOn, note, ...scoutingDetails(input, observedOn) };
    } else if (input.kind === 'soil') {
      const date = observedDate(input.sample_date);
      const values = {
        ph: measurement(input.ph, 14),
        ec_ds_m: measurement(input.ec_ds_m),
        om_pct: measurement(input.om_pct, 100),
      };
      if (Object.values(values).every(value => value === null))
        throw new ScopeError('MISSING_MEASUREMENT', 400);
      row = { ...identity, ...values, sample_date: date };
    } else {
      const ts = typeof input.ts === 'string' ? Date.parse(input.ts) : NaN;
      const volume = measurement(input.volume_liters);
      if (!Number.isFinite(ts) || ts > Date.now() + 60000 || !volume)
        throw new ScopeError('INVALID_IRRIGATION_EVENT', 400);
      if (
        input.notes != null &&
        (typeof input.notes !== 'string' || input.notes.length > 1000)
      )
        throw new ScopeError('INVALID_NOTES', 400);
      row = {
        ...identity,
        ts: new Date(ts).toISOString(),
        volume_liters: volume,
        notes: input.notes || null,
        source: 'manual',
      };
    }
    const { data, error } = await scope.supabase
      .from(source.table)
      .insert(row)
      .select('id')
      .single();
    if (input.kind === 'scouting' && (error?.code === 'PGRST204' || error?.code === '42703'))
      throw new ScopeError('SCOUTING_DETAILS_UNAVAILABLE', 503);
    if (error || !data) throw new ScopeError('RECORD_WRITE_FAILED', 503);
    return ok({ id: data.id }, 201);
  } catch (error) {
    return errorResponse(error);
  }
}
