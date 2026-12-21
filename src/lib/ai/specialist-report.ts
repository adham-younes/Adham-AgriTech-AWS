import type { Evidence } from './observation-evidence';
import { isScoutingCategory, scoutingCategories } from '../scouting/visit';

export type Locale = 'en' | 'ar';
type Copy = readonly [string, string];
export const words = (copy: Copy, language: Locale) =>
  copy[language === 'ar' ? 0 : 1];
export const specialistNames = {
  remote: ['الاستشعار عن بعد', 'Remote sensing'],
  physiology: ['فسيولوجيا النبات', 'Plant physiology'],
  soil: ['علوم التربة', 'Soil science'],
  water: ['المياه والري', 'Water and irrigation'],
  weather: ['الطقس والمناخ', 'Weather and climate'],
  pests: ['المخاطر والآفات', 'Pest and disease risk'],
  statistics: ['التحليل الإحصائي', 'Statistical review'],
  economics: ['الاقتصاد الزراعي', 'Farm economics'],
} as const;
type Role = keyof typeof specialistNames;
type Kind = 'optical' | 'radar' | 'soil' | 'irrigation' | 'visit';
export type Metric = {
  name: string;
  value: number;
  unit: string;
  coverage?: number;
  pixels?: number;
  resolutionM?: number;
};
export type Source = {
  id: string;
  kind: Kind;
  date: string;
  origin: string;
  scene?: string;
  metrics: Metric[];
  category?: string;
  orbit?: string;
  relativeOrbit?: number;
};
type Routed = {
  role: Role;
  status: 'reviewed' | 'skipped';
  sourceIds: string[];
  observation: string | null;
  limitation: string;
};
export type Priority = { role: Role; sourceId: string; action: string };
export type Finding = { role: Role; sourceId: string; description: string };
type Comparison = {
  metric: string;
  unit: string;
  previousId: string;
  latestId: string;
  difference: number;
};
export type SpecialistReport = {
  version: 1;
  fieldId?: string;
  generatedAt: string;
  comparisons: Comparison[];
  findings: Finding[];
  language: Locale;
  sources: Source[];
  specialists: Routed[];
  priorities: Priority[];
  synthesis: string;
  unavailableRecords: string[];
};
type Row = Record<string, unknown>;
const finite = (v: unknown): v is number =>
  typeof v === 'number' && Number.isFinite(v);
const validId = (v: unknown): v is string =>
  typeof v === 'string' &&
  /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(v);
const day = (v: unknown) => {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}(?:$|T)/.test(v))
    return null;
  const parsed = new Date(v);
  return Number.isFinite(parsed.valueOf()) &&
    parsed.toISOString().slice(0, 10) === v.slice(0, 10)
    ? parsed.toISOString()
    : null;
};

export function satelliteSource(e: Evidence, id: unknown): Source | null {
  if (!validId(id) || (e.kind !== 'radar' && e.kind !== 'optical')) return null;
  const result: Source = {
    id,
    kind: e.kind,
    date: e.capturedAt,
    origin: e.source,
    scene: e.sceneId,
    metrics: [],
  };
  if (e.kind === 'radar') {
    for (const [name, key] of [
      ['VV', 'vvDb'],
      ['VH', 'vhDb'],
      ['VH/VV', 'ratioDb'],
    ]) {
      const v = e.values[key];
      if (finite(v) && finite(e.values.coverage))
        result.metrics.push({
          name,
          value: v,
          unit: 'dB',
          coverage: e.values.coverage,
        });
    }
    if (typeof e.values.orbit === 'string' && finite(e.values.relativeOrbit)) {
      result.orbit = e.values.orbit;
      result.relativeOrbit = e.values.relativeOrbit;
    }
  } else {
    for (const [name, metric] of Object.entries(e.values)) {
      const m = metric as Partial<{
        mean: number;
        coverage: number;
        validPixels: number;
        resolutionM: number;
      }> | null;
      if (
        m &&
        finite(m.mean) &&
        finite(m.coverage) &&
        finite(m.validPixels) &&
        finite(m.resolutionM)
      )
        result.metrics.push({
          name,
          value: m.mean,
          unit: 'index',
          coverage: m.coverage,
          pixels: m.validPixels,
          resolutionM: m.resolutionM,
        });
    }
  }
  return result.metrics.length ? result : null;
}

export function fieldRecordSource(
  kind: 'soil' | 'irrigation' | 'visit',
  row: Row
): Source | null {
  const date = day(
    row[
      kind === 'soil' ? 'sample_date' : kind === 'visit' ? 'observed_on' : 'ts'
    ]
  );
  if (!validId(row.id) || !date) return null;
  const s: Source = {
    id: row.id,
    kind,
    date,
    origin: {
      soil: 'soil_tests',
      irrigation: 'irrigation_events',
      visit: 'field_scouting_notes',
    }[kind],
    metrics: [],
  };
  if (kind === 'visit') {
    if (!isScoutingCategory(row.category)) return null;
    return { ...s, category: row.category };
  }
  const fields =
    kind === 'irrigation'
      ? ([['volume_liters', 'Volume', 'L', Infinity]] as const)
      : ([
          ['ph', 'pH', 'pH', 14],
          ['ec_ds_m', 'EC', 'dS/m', Infinity],
          ['om_pct', 'OM', '%', 100],
        ] as const);
  for (const [key, name, unit, max] of fields) {
    const value = row[key];
    if (finite(value) && value >= 0 && value <= max)
      s.metrics.push({ name, value, unit });
  }
  return s.metrics.length ? s : null;
}

export function describeFieldReading(source: Source, language: Locale) {
  const ar = language === 'ar';
  const date = new Intl.DateTimeFormat(language, {dateStyle: 'medium', timeZone: 'UTC'}).format(new Date(source.date));
  const metric = source.metrics[0];
  if (!metric) {
    const category = isScoutingCategory(source.category) ? scoutingCategories[source.category][language] : '';
    return [date, ar ? 'ملاحظة الزيارة' : 'Visit note', category].filter(Boolean).join(' · ');
  }
  const labels: Record<string, Copy> = {
    Volume: ['ماء الري', 'Water applied'], pH: ['حموضة التربة (pH)', 'Soil pH'],
    EC: ['التوصيل الكهربائي', 'Electrical conductivity'], OM: ['المادة العضوية', 'Organic matter'],
  };
  const label = labels[metric.name] ? words(labels[metric.name], language) : metric.name;
  const unit = metric.unit === 'index' || metric.unit === 'pH' ? '' : ar && metric.unit === 'L' ? 'لتر' : metric.unit;
  const value = new Intl.NumberFormat(language, {maximumFractionDigits:4}).format(metric.value);
  const parts = [date, [label, value, unit].filter(Boolean).join(' ')];
  if (metric.coverage !== undefined) {
    const coverage = new Intl.NumberFormat(language, {style:'percent', maximumFractionDigits:1}).format(metric.coverage);
    parts.push(ar ? 'التغطية الصالحة ' + coverage : 'Valid coverage ' + coverage);
  }
  return parts.join(' · ');
}

const limits: Record<Role, Copy> = {
  remote: [
    'القياس طيفي أو راداري داخل الحدود المحفوظة، وقد تختلف تغطية البكسلات.',
    'Measurements describe the saved footprint. Valid-pixel coverage can differ by acquisition.',
  ],
  physiology: [
    'تحتاج قراءة مرحلة النمو إلى زيارة مصنفة لحالة المحصول ومشهد بصري. تصنيف الزيارة وحده لا يحدد المرحلة.',
    'Review requires a crop-condition visit and an optical acquisition. The visit category alone cannot establish a growth stage.',
  ],
  soil: [
    'يلزم تحليل تربة مؤرخ يشمل pH أو التوصيل الكهربائي أو المادة العضوية. يتطلب تعميمه معرفة عمق العينة وموقعها.',
    'A dated pH, EC or organic-matter record is required. Sample depth and location determine how broadly it applies.',
  ],
  water: [
    'يلزم سجل ري مؤرخ بحجم مسجل. تقدير الاحتياج يتطلب قياس الماء في منطقة الجذور والمطر الفعّال والطلب المناخي.',
    'A dated irrigation volume is required. Water demand also needs root-zone measurements, effective rain and weather-based demand.',
  ],
  weather: [
    'يلزم سجل طقس محفوظ للحقل ومؤرخ بوحداته ومصدره. لا يتضمن هذا التقرير توقعات مباشرة.',
    'A saved field-linked weather series with dates, units and source is needed. Live forecasts are outside this report.',
  ],
  pests: [
    'يلزم سجل زيارة مصنف للآفات أو الأعراض. تحديد الكائن المسبب يحتاج معاينة أو فحصًا مستقلًا.',
    'A pest- or symptom-category scouting record is required. Identification requires independent inspection or testing.',
  ],
  statistics: [
    'تتطلب المقارنة تاريخين مختلفين ومصدرًا ومؤشرًا ودقة متطابقة. ويتطلب الرادار المدار النسبي والاتجاه نفسيهما. تغطية البكسلات قد تختلف.',
    'Comparison needs different dates and matching source, metric and resolution. Radar also needs matching orbit and pass direction. Valid pixels can differ.',
  ],
  economics: [
    'يتطلب التقييم تكاليف وإنتاجًا وأسعارًا مؤرخة تخص الحقل. لا تتضمن السجلات الواردة هذه المدخلات.',
    'Economics requires dated field costs, quantities and prices. Those records are outside the supplied evidence.',
  ],
};
const actions: Record<Role, Copy> = {
  remote: [
    'اختر بقعتين واضحتين تختلف قراءتاهما، وقارن النباتات فيهما أثناء الزيارة.',
    'Walk two clear patches with different readings and compare the plants you find there.',
  ],
  physiology: [
    'قارن تاريخ مشهد الغطاء بتاريخ الزيارة وسجّل مرحلة نمو النبات في الحقل.',
    'Compare canopy and visit dates, then record the crop growth stage in the field.',
  ],
  soil: [
    'تحقّق من عمق عينة التربة ومكان أخذها قبل تطبيق النتيجة على بقية الحقل.',
    'Check where the soil sample was taken and at what depth before applying the result elsewhere.',
  ],
  water: [
    'افحص التربة عند عمق الجذور وراجع المطر المسجّل يوم الري.',
    'Check the soil at root depth and look up how much rain fell on the irrigation date.',
  ],
  pests: [
    'عاين المنطقة المذكورة ووثّق الأعراض والعينة والتاريخ قبل أي قرار علاجي.',
    'Revisit the recorded area and document symptoms, sample and date before a treatment decision.',
  ],
  statistics: [
    'راجع تغطية كل مشهد، ثم استخدم مقارنة البكسلات الصالحة في التاريخين.',
    'Review both coverages, then compare the pixels valid on both dates.',
  ],
  weather: [
    'اجمع سجلًا جويًّا مؤرخًا للموقع.',
    'Collect dated weather data for the site.',
  ],
  economics: [
    'وثّق الإنتاج والتكاليف والأسعار للفترة نفسها.',
    'Record output, costs and prices for the same period.',
  ],
};

function comparable(a: Source, b: Source) {
  if (
    a.kind !== b.kind ||
    a.origin !== b.origin ||
    a.scene === b.scene ||
    a.date.slice(0, 10) === b.date.slice(0, 10)
  )
    return false;
  if (
    a.kind === 'radar' &&
    (!a.orbit ||
      !a.relativeOrbit ||
      a.orbit !== b.orbit ||
      a.relativeOrbit !== b.relativeOrbit)
  )
    return false;
  return a.metrics.some(x =>
    b.metrics.some(
      y =>
        x.name === y.name &&
        x.unit === y.unit &&
        x.resolutionM === y.resolutionM
    )
  );
}

function specialistObservation(
  role: Role,
  sources: Source[],
  language: Locale
) {
  if (!sources.length) return null;
  const n = (value: number) =>
    new Intl.NumberFormat(language, { maximumFractionDigits: 3 }).format(value);
  const sorted = [...sources].sort((a, b) => b.date.localeCompare(a.date)),
    latest = sorted[0];
  if (role === 'remote') {
    const coverage = sorted.flatMap(s =>
      s.metrics.flatMap(m =>
        m.coverage === undefined ? [] : [m.coverage * 100]
      )
    );
    return (
      words(
        ['نطاق تغطية القياسات الصالحة', 'Range of valid acquisition coverage'],
        language
      ) +
      ' · ' +
      n(Math.min(...coverage)) +
      '–' +
      n(Math.max(...coverage)) +
      '%'
    );
  }
  if (role === 'physiology') {
    const image = sorted.find(s => s.kind === 'optical')!;
    const visit = sorted
      .filter(s => s.kind === 'visit')
      .sort(
        (a, b) =>
          Math.abs(Date.parse(a.date) - Date.parse(image.date)) -
          Math.abs(Date.parse(b.date) - Date.parse(image.date))
      )[0];
    return (
      words(
        [
          'تاريخ أحدث مشهد وأقرب زيارة مسجلة لحالة المحصول',
          'Latest optical acquisition and nearest recorded crop-condition visit',
        ],
        language
      ) +
      ' · ' +
      image.date.slice(0, 10) +
      ' / ' +
      visit.date.slice(0, 10)
    );
  }
  if (role === 'soil' || role === 'water') {
    const summary = latest.metrics
      .map(
        m => m.name + ' ' + n(m.value) + (m.unit === 'pH' ? '' : ' ' + m.unit)
      )
      .join(' · ');
    return (
      words(
        role === 'soil'
          ? ['آخر عينة مسجلة', 'Latest recorded sample']
          : ['آخر ري مسجل', 'Latest recorded irrigation'],
        language
      ) +
      ' · ' +
      latest.date.slice(0, 10) +
      ' · ' +
      summary
    );
  }
  if (role === 'pests')
    return (
      words(
        [
          'عدد الزيارات المصنفة للأعراض أو الآفات',
          'Visits classified as pest or symptom observations',
        ],
        language
      ) +
      ' · ' +
      n(sorted.length) +
      ' · ' +
      latest.date.slice(0, 10)
    );
  if (role === 'statistics')
    return (
      words(
        [
          'عدد المشاهد ذات مرجع قابل للمقارنة',
          'Acquisitions with a comparable reference',
        ],
        language
      ) +
      ' · ' +
      n(sorted.length)
    );
  return null;
}

export function routeSpecialists(
  sources: Source[],
  language: Locale
): Routed[] {
  const satellite = sources.filter(
    s => s.kind === 'optical' || s.kind === 'radar'
  );
  const cropVisits = sources.filter(s => s.category === 'crop_condition'),
    optical = satellite.filter(s => s.kind === 'optical');
  const refs: Record<Role, Source[]> = {
    remote: satellite,
    physiology:
      cropVisits.length && optical.length ? [...optical, ...cropVisits] : [],
    soil: sources.filter(s => s.kind === 'soil'),
    water: sources.filter(s => s.kind === 'irrigation'),
    pests: sources.filter(s => s.category === 'pests_disease'),
    weather: [],
    economics: [],
    statistics: satellite.filter(s =>
      satellite.some(other => comparable(s, other))
    ),
  };
  return (Object.keys(specialistNames) as Role[]).map(role => ({
    role,
    status: refs[role].length ? 'reviewed' : 'skipped',
    sourceIds: refs[role].map(s => s.id),
    observation: specialistObservation(role, refs[role], language),
    limitation: words(limits[role], language),
  }));
}

// The inference provider chooses among verified specialist/source pairs using temporary references.
// Every published measurement, attribution, limitation and action is reconstructed locally.
export function reviewOptions(sources: Source[], routes: Routed[]) {
  return routes.flatMap(r =>
    r.sourceIds.map(id => ({
      role: r.role,
      ref: 'S' + (sources.findIndex(s => s.id === id) + 1),
    }))
  );
}

export function finishReport(
  sources: Source[],
  routes: Routed[],
  language: Locale,
  decision: unknown,
  unavailableRecords: string[]
): SpecialistReport {
  if (
    !decision ||
    typeof decision !== 'object' ||
    !('priorities' in decision) ||
    Object.keys(decision).length !== 1
  )
    throw Error('UNVERIFIED_SYNTHESIS');
  const selected = decision.priorities,
    options = reviewOptions(sources, routes);
  if (!Array.isArray(selected) || !selected.length || selected.length > 3)
    throw Error('UNVERIFIED_SYNTHESIS');
  const visited = new Set<string>();
  const priorities: Priority[] = selected.map(choice => {
    if (
      !choice ||
      typeof choice !== 'object' ||
      Object.keys(choice).length !== 2
    )
      throw Error('UNVERIFIED_SYNTHESIS');
    const pair = options.find(
      o => o.role === choice.role && o.ref === choice.ref
    );
    if (!pair || visited.has(pair.role)) throw Error('UNVERIFIED_SYNTHESIS');
    visited.add(pair.role);
    return {
      role: pair.role,
      sourceId: sources[Number(pair.ref.slice(1)) - 1].id,
      action: words(actions[pair.role], language),
    };
  });
  const ordered = sources
    .filter(s => s.kind === 'radar' || s.kind === 'optical')
    .sort((a, b) => b.date.localeCompare(a.date));
  const comparisons: Comparison[] = [];
  for (const latest of ordered) {
    const previous = ordered.find(
      s => s.date < latest.date && comparable(latest, s)
    );
    if (!previous) continue;
    for (const metric of latest.metrics) {
      const prior = previous.metrics.find(
        m =>
          m.name === metric.name &&
          m.unit === metric.unit &&
          m.resolutionM === metric.resolutionM
      );
      if (prior && !comparisons.some(c => c.metric === metric.name))
        comparisons.push({
          metric: metric.name,
          unit: metric.unit,
          previousId: previous.id,
          latestId: latest.id,
          difference: metric.value - prior.value,
        });
    }
  }
  const findings: Finding[] = priorities.map(p => {
    const source = sources.find(item => item.id === p.sourceId)!;
    return {role: p.role, sourceId: source.id, description: describeFieldReading(source, language)};
  });
  const synthesis = priorities
    .map((p, i) => {
      return (
        findings[i].description +
        '\n' +
        p.action
      );
    })
    .join('\n\n');
  return {
    version: 1,
    generatedAt: new Date().toISOString(),
    language,
    sources,
    specialists: routes,
    priorities,
    comparisons,
    findings,
    synthesis,
    unavailableRecords,
  };
}
