import { summarizeObservation } from '@/lib/ai/observation-evidence';

const indices = ['NDVI', 'EVI', 'NDRE', 'NDMI'] as const;
const indexFields = ['quality', 'mean', 'validPixels', 'insidePixels', 'coverage', 'resolutionM'] as const;
const result = 'payload->result';
const opticalColumns = indices.flatMap(index => indexFields.map(key =>
  `${index.toLowerCase()}_${key.toLowerCase()}:${result}->indices->${index}->${key}`));

// Request scalar results from PostgREST. The saved JSON also contains large raster overlays.
export const reviewObservationColumns = [
  'id', 'kind', 'source_key', 'captured_at', 'processor_version', 'boundary_hash',
  `provider:${result}->source`, `scene:${result}->sceneId`, `acquisition:${result}->capturedAt`,
  `quality_status:${result}->status`, `vv:${result}->meanBackscatterDb->vv`, `vh:${result}->meanBackscatterDb->vh`,
  `ratio:${result}->vhVvRatioDb`, `pixel_count:${result}->validPixels`, `inside:${result}->insidePixels`,
  `fraction:${result}->coverage`, `orbit:${result}->orbit`, `relative_orbit:${result}->relativeOrbit`, ...opticalColumns,
].join(',');

const indexPath = "payload->result->indices->NDVI->"
export const ndviObservationColumns = [
  "id", "kind", "source_key", "captured_at", "processor_version", "boundary_hash",
  "provider:payload->result->source", "scene:payload->result->sceneId",
  "acquisition:payload->result->capturedAt", "quality_status:payload->result->status",
  ...["quality", "mean", "validPixels", "insidePixels", "coverage", "resolutionM"].map(
    key => "ndvi_" + key.toLowerCase() + ":" + indexPath + key
  ),
].join(",")

type Row = Record<string, unknown>;
const text = (value: unknown) => typeof value === 'string' ? value : null;
const number = (value: unknown) => typeof value === 'number' && Number.isFinite(value) ? value : null;
const object = (value: unknown): Row => value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Row : {};

export function scoutingRecord(row: Row) {
  return {
    observed_on: row.observed_on, note: row.note, author_id: row.author_id, created_at: row.created_at,
    ...(typeof row.category === 'string' && { category: row.category }),
    ...(typeof row.action_taken === 'string' && { action_taken: row.action_taken }),
    ...(typeof row.follow_up_on === 'string' && { follow_up_on: row.follow_up_on }),
  };
}

export const reviewLimitations = {
  boundary: {
    ar: 'ترتبط قياسات الأقمار الصناعية المعروضة بنسخة حدود الحقل عند إنشاء التقرير. تُدرج المشاهد التي تغيرت حدودها أو تعذّر التحقق منها في سجل المصادر.',
    en: 'Satellite measurements use the field boundary in effect when this report was generated. Scenes with different or unverifiable boundaries appear in the source history.',
  },
  optical: {
    ar: 'المؤشرات البصرية متوسطات للبكسلات الصالحة داخل الحقل. توضّح نسبة التغطية مساحة العينة المتاحة بعد استبعاد البكسلات غير الصالحة.',
    en: 'Optical indices are means of valid pixels inside the field. Coverage shows the proportion of sampled field pixels that passed screening.',
  },
  radar: {
    ar: 'تصف قراءات الرادار تشتت الإشارة بالديسيبل. تتطلب مقارنة المشاهد هندسة تصوير ومدارًا متقاربين؛ ويتطلب تقدير رطوبة التربة قياسات إضافية.',
    en: 'Radar values describe backscatter in decibels. Comparing scenes requires similar orbits and acquisition geometry. Estimating soil moisture requires additional measurements.',
  },
  legacy: {
    ar: 'ترتبط سجلات الغطاء النباتي القديمة بمعرّف الحقل. لا تتضمن نسخة من حدوده، وقد تحمل معرّف مشهد موجود أيضًا في سجل الأقمار الصناعية.',
    en: 'Vegetation log entries are linked by field ID. They have no boundary snapshot and may reference a scene also listed in the satellite history.',
  },
  scouting: {
    ar: 'تصف الزيارات ما سجله الفريق يدويًا في تاريخ المعاينة. ترتبط الزيارة بمعرّف الحقل ولا تحمل نسخة من حدوده.',
    en: 'Scouting visits describe what the team recorded on each visit date. They are linked to the field ID and have no boundary snapshot.',
  },
} as const;

export type ReviewMeasurement = { name: string; value: number; unit: 'index' | 'dB'; coverage: number; valid_pixels: number; resolution_m?: number };
export type ReviewObservation = {
  id: string | null; kind: string | null; scene_id: string | null; captured_at: string | null;
  source: string | null; processor_version: string | null; boundary: 'matched' | 'different' | 'unverified';
  status: 'measured' | 'excluded_boundary' | 'unsupported_processor' | 'unverified_result';
  measurements: ReviewMeasurement[]; orbit?: string; relative_orbit?: number;
};

export function summarizeProjectedObservation(row: Row) {
  const storedIndices = Object.fromEntries(indices.map(key => [key, Object.fromEntries(indexFields.map(property =>
    [property, row[`${key.toLowerCase()}_${property.toLowerCase()}`]]))]));
  return summarizeObservation({ ...row, payload: { result: { source: row.provider, sceneId: row.scene,
    capturedAt: row.acquisition, status: row.quality_status, indices: storedIndices,
    meanBackscatterDb: { vv: row.vv, vh: row.vh }, vhVvRatioDb: row.ratio,
    validPixels: row.pixel_count, insidePixels: row.inside, coverage: row.fraction, orbit: row.orbit, relativeOrbit: row.relative_orbit } } });
}

export function fieldReviewObservation(row: Row, boundaryHash: string | null, processor: string): ReviewObservation {
  const savedHash = text(row.boundary_hash);
  const boundary = !boundaryHash || !savedHash || !/^[0-9a-f]{64}$/.test(savedHash) ? 'unverified' : savedHash === boundaryHash ? 'matched' : 'different';
  const entry: ReviewObservation = { id: text(row.id), kind: text(row.kind), scene_id: text(row.source_key),
    captured_at: text(row.captured_at), source: text(row.provider), processor_version: text(row.processor_version),
    boundary, status: 'excluded_boundary', measurements: [] };
  if (boundary !== 'matched') return entry;
  if (row.processor_version !== processor) return { ...entry, status: 'unsupported_processor' };
  const checked = summarizeProjectedObservation(row)
  if (!checked) return { ...entry, status: 'unverified_result' };
  entry.status = 'measured';
  if (checked.kind === 'optical') {
    for (const name of indices) {
      const v = object(checked.values[name]);
      const value = number(v.mean), coverage = number(v.coverage), pixels = number(v.validPixels), resolution = number(v.resolutionM);
      if (value !== null && coverage !== null && pixels !== null && resolution !== null)
        entry.measurements.push({ name, value, unit: 'index', coverage, valid_pixels: pixels, resolution_m: resolution });
    }
  } else {
    const v = checked.values;
    const coverage = number(v.coverage), pixels = number(row.pixel_count);
    if (coverage !== null && pixels !== null) {
      for (const [name, key] of [['VV', 'vvDb'], ['VH', 'vhDb'], ['VH/VV', 'ratioDb']]) {
        const value = number(v[key]);
        if (value !== null) entry.measurements.push({ name, value, unit: 'dB', coverage, valid_pixels: pixels });
      }
    }
    if (typeof v.orbit === 'string') entry.orbit = v.orbit;
    if (typeof v.relativeOrbit === 'number') entry.relative_orbit = v.relativeOrbit;
  }
  return entry;
}

export function vegetationRecord(row: Row) {
  return { obs_date: text(row.obs_date), scene_id: text(row.scene_id), data_source: text(row.data_source),
    ndvi_mean: number(row.ndvi_mean), evi_mean: number(row.evi_mean) };
}

export type ReviewVisit = { observed_on: string; note: string; category?: string; action_taken?: string; follow_up_on?: string };
export type FieldReview = {
  report_type: 'field_review'; version: 1; title: string; field: string; field_id?: string; start: string; end: string; generated_at: string;
  current_boundary_hash: string | null; count: number; records: ReviewObservation[];
  limitations?: Record<keyof typeof reviewLimitations, {ar: string; en: string}>;
  vegetation_log: ReturnType<typeof vegetationRecord>[]; field_scouting_notes: ReviewVisit[];
};

export function isFieldReview(value: unknown): value is FieldReview {
  const r = object(value);
  const nullableText = (v: unknown) => v === null || typeof v === 'string';
  const nullableNumber = (v: unknown) => v === null || number(v) !== null;
  const validObservation = (value: unknown) => {
    const o = object(value);
    return [o.id, o.scene_id, o.kind, o.captured_at, o.source, o.processor_version].every(nullableText)
      && ['matched', 'different', 'unverified'].includes(String(o.boundary))
      && ['measured', 'excluded_boundary', 'unsupported_processor', 'unverified_result'].includes(String(o.status))
      && Array.isArray(o.measurements) && o.measurements.every(item => {
        const m = object(item);
        return typeof m.name === 'string' && (m.unit === 'index' || m.unit === 'dB')
          && [m.value, m.coverage, m.valid_pixels].every(v => number(v) !== null);
      });
  };
  return (r.field_id === undefined || typeof r.field_id === 'string') && r.version === 1 && r.report_type === 'field_review' && typeof r.title === 'string' && typeof r.field === 'string'
    && typeof r.start === 'string' && typeof r.end === 'string' && typeof r.generated_at === 'string'
    && nullableText(r.current_boundary_hash) && typeof r.count === 'number'
    && Array.isArray(r.records) && r.records.every(validObservation)
    && Array.isArray(r.vegetation_log) && r.vegetation_log.every(v => {
      const row = object(v);
      return typeof row.obs_date === 'string' && [row.scene_id, row.data_source].every(nullableText)
        && [row.ndvi_mean, row.evi_mean].every(nullableNumber);
    })
    && Array.isArray(r.field_scouting_notes) && r.field_scouting_notes.every(v => {
      const note = object(v);
      return typeof note.note === 'string' && typeof note.observed_on === 'string'
        && [note.category, note.action_taken, note.follow_up_on].every(s => s === undefined || nullableText(s));
    })
    && (r.limitations === undefined || Object.keys(reviewLimitations).every(k => {
      const description = object(object(r.limitations)[k]);
      return typeof description.ar === 'string' && typeof description.en === 'string';
    }));
}
