'use client';
import { useEffect, useState, useRef } from 'react';
import dynamic from 'next/dynamic';
import type { Polygon } from 'geojson';
import { ThermalTimePanel } from './thermal-time-panel';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import {
  PageTitle,
  StatusMessage,
  useArabic,
  jsonRequest,
  inputClass,
  humanError,
  initialField,
  useFieldAddress,
} from './shared';
type Field = { id: string; name: string; hasGeometry: boolean };
type Kind = 'radar' | 'weather' | 'soil';
type WeatherData = Awaited<
  ReturnType<typeof import('@/lib/geospatial/environment').fieldForecast>
>;
type HistoryData = Awaited<
  ReturnType<typeof import('@/lib/geospatial/environment').climateHistory>
>;
type SoilData = Awaited<
  ReturnType<typeof import('@/lib/geospatial/environment').modeledSoil>
>;
type RadarData = Awaited<
  ReturnType<typeof import('@/lib/geospatial/radar').analyzeRadar>
>;
type Result = {
  field: { id: string; name: string; polygon: Polygon };
  soil?: SoilData;
  observation?: RadarData;
  storage?: { persisted: boolean };
  forecast?: WeatherData | null;
  history?: HistoryData | null;
};
const fmt = (v: unknown, d = 2) =>
  typeof v === 'number' && Number.isFinite(v) ? v.toFixed(d) : '—';
const Raster = dynamic(
  () => import('./observation-raster-maps').then(module => module.RadarMap),
  { ssr: false }
);
export function EnvironmentWorkbench({ kind }: { kind: Kind }) {
  const ar = useArabic(),
    [fields, setFields] = useState<Field[] | null>(null),
    [id, setId] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [data, setData] = useState<Result | null>(null),
    [band, setBand] = useState<'vv' | 'vh'>('vv');
  const setAddress = useFieldAddress();
  const activeRun = useRef<AbortController | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    jsonRequest<{ fields?: Field[] }>('/api/spectral/fields', {
      signal: controller.signal,
    })
      .then(d => {
        if (controller.signal.aborted) return;
        const f = d.fields ?? [];
        setFields(f);
        const wanted = new URLSearchParams(window.location.search).get(
          'field_id'
        );
        const initial = initialField(f, wanted);
        setId(initial);
        setAddress(initial);
        if (wanted && !f.some(x => x.id === wanted))
          setError('FIELD_NOT_FOUND');
      })
      .catch(e => {
        if (!controller.signal.aborted) {
          setFields([]);
          setError(e instanceof Error ? e.message : 'REQUEST_FAILED');
        }
      });
    return () => {
      controller.abort();
      activeRun.current?.abort();
      activeRun.current = null;
    };
  }, [setAddress]);
  const selected = fields?.find(f => f.id === id);
  async function run() {
    if (!selected?.hasGeometry || busy || activeRun.current) return;
    const controller = new AbortController();
    activeRun.current = controller;
    setBusy(true);
    setError('');
    setData(null);
    try {
      const result = await jsonRequest<Result>(
        '/api/fields/' +
          id +
          (kind === 'radar' ? '/radar' : '/environment?kind=' + kind),
        { method: kind === 'radar' ? 'POST' : 'GET', signal: controller.signal }
      );
      if (controller.signal.aborted) return;
      if (result.field?.id !== id) throw new Error('REQUEST_FAILED');
      setData(result);
    } catch (e) {
      if (!controller.signal.aborted)
        setError(e instanceof Error ? e.message : 'REQUEST_FAILED');
    } finally {
      if (activeRun.current === controller) {
        activeRun.current = null;
        setBusy(false);
      }
    }
  }
  const title =
    kind === 'radar'
      ? ar
        ? 'المراقبة بالرادار'
        : 'Radar observation'
      : kind === 'soil'
        ? ar
          ? 'خصائص التربة المقدّرة'
          : 'Modeled soil properties'
        : ar
          ? 'طقس الحقل'
          : 'Field weather';
  const desc =
    kind === 'radar'
      ? ar
        ? 'تتأثر القراءة بخشونة السطح وبلله. افحص التربة لتعرف رطوبة الجذور.'
        : 'Surface roughness and wetness both affect the signal. Check soil at root depth to assess moisture.'
      : kind === 'soil'
        ? ar
          ? 'تقديرات للطبقة السطحية من شبكة بدقة 250 مترًا. تحقّق من خصائص حقلك بعينة معملية.'
          : 'Regional models estimate topsoil properties on a 250 m grid. Confirm field conditions with a laboratory sample.'
        : ar
          ? 'راجع توقعات الأيام القادمة وسجل الطقس عند حقلك.'
          : 'Check the forecast and recent weather at your field.';
  return (
    <div className='space-y-6'>
      <PageTitle
        title={title}
        description={desc}
      />
      <Card className='space-y-3 p-5'>
        <Label htmlFor='environment-field'>{ar ? 'الحقل' : 'Field'}</Label>
        <div className='flex flex-col gap-3 sm:flex-row'>
          <select
            id='environment-field'
            className={inputClass}
            value={id}
            onChange={e => {
              setId(e.target.value);
              setAddress(e.target.value);
              setData(null);
              setError('');
            }}
            disabled={busy || !fields?.length}
          >
            <option value=''>
              {fields === null
                ? ar
                  ? 'جار التحميل…'
                  : 'Loading…'
                : ar
                  ? 'اختر حقلًا'
                  : 'Select field'}
            </option>
            {fields?.map(f => (
              <option key={f.id} value={f.id} disabled={!f.hasGeometry}>
                {f.name}
                {!f.hasGeometry ? (ar ? ' · بلا حدود' : ' · no boundary') : ''}
              </option>
            ))}
          </select>
          <Button onClick={run} disabled={busy || !selected?.hasGeometry}>
            {busy
              ? ar
                ? 'جار استرجاع البيانات…'
                : 'Retrieving data…'
              : ar
                ? 'جلب البيانات'
                : 'Retrieve data'}
          </Button>
        </div>
        {!selected?.hasGeometry && fields !== null && (
          <p className='text-sm text-muted-foreground'>
            {ar ? 'احفظ حدود حقل أولًا.' : 'Save a field boundary first.'}
          </p>
        )}
        {error && (
          <StatusMessage error>
            {humanError(new Error(error), ar)}
          </StatusMessage>
        )}
      </Card>
      {kind === 'soil' && data?.soil && (
        <>
          <Card className='p-5'>
            <p className='font-medium'>{data.field.name}</p>
            <p className='mt-2 text-xs text-muted-foreground' dir='ltr'>
              {ar
                ? 'عمق التقدير 0–5 سم · حجم خلية الشبكة 250 م'
                : 'Modelled depth 0–5 cm · 250 m grid'}
            </p>
          </Card>
          <div className='grid grid-cols-2 gap-3 lg:grid-cols-4'>
            {Object.entries(
              data.soil.values as Record<
                string,
                {
                  value: number | null;
                  unit: string;
                  lower?: number | null;
                  upper?: number | null;
                }
              >
            ).map(([k, v]) => (
              <Card key={k} className='p-5'>
                <p className='text-xs text-muted-foreground'>
                  {(ar
                    ? {
                        phh2o: 'الحموضة (pH)',
                        clay: 'الطين',
                        sand: 'الرمل',
                        soc: 'الكربون العضوي',
                      }
                    : {
                        phh2o: 'Soil pH',
                        clay: 'Clay',
                        sand: 'Sand',
                        soc: 'Organic carbon',
                      })[k as 'phh2o'] ??
                    (ar ? 'خاصية التربة' : 'Soil property')}
                </p>
                <p
                  className='mt-2 text-2xl font-semibold tabular-nums'
                  dir='ltr'
                >
                  {fmt(v.value, 1)} {v.unit}
                </p>
                {v.lower != null && v.upper != null && (
                  <p className='mt-2 text-xs text-muted-foreground'>
                    {ar ? 'نطاق التنبؤ 90%' : '90% prediction interval'}:{' '}
                    {fmt(v.lower, 1)}–{fmt(v.upper, 1)}
                  </p>
                )}
              </Card>
            ))}
          </div>
          <StatusMessage>
            {ar
              ? 'هذه تقديرات نموذجية إقليمية للطبقة السطحية. لا نستنتج منها جرعة سماد أو تركيز فوسفور وبوتاسيوم غير مقاس.'
              : 'These are modeled regional surface-layer estimates. They do not establish fertilizer doses or unmeasured phosphorus and potassium concentrations.'}
          </StatusMessage>
        </>
      )}
      {kind === 'radar' && data?.storage && (
        <StatusMessage>
          {data.storage.persisted
            ? ar
              ? 'حُفظت الملاحظة الرادارية.'
              : 'Radar observation saved.'
            : ar
              ? 'القراءة متاحة، لكن الحفظ غير مؤكد.'
              : 'Reading available; storage not confirmed.'}
        </StatusMessage>
      )}
      {kind === 'radar' &&
        data?.observation &&
        (() => {
          const r = data.observation;
          return (
            <>
              <Card className='p-5'>
                <p className='font-medium'>{data.field.name}</p>
                <p
                  className='mt-2 text-xs text-muted-foreground break-all'
                  dir='ltr'
                >
                  {ar ? 'تاريخ الرصد الراداري' : 'Radar acquisition'} ·{' '}
                  <time dateTime={r.capturedAt}>
                    {r.capturedAt.slice(0, 19).replace('T', ' ')} UTC
                  </time>
                </p>
              </Card>
              <div className='grid grid-cols-2 gap-3 lg:grid-cols-4'>
                {[
                  ['VV', fmt(r.meanBackscatterDb.vv) + ' dB'],
                  ['VH', fmt(r.meanBackscatterDb.vh) + ' dB'],
                  ['VH/VV', fmt(r.vhVvRatioDb) + ' dB'],
                  [
                    ar ? 'التغطية الصالحة' : 'Valid coverage',
                    fmt(r.coverage * 100, 1) + '%',
                  ],
                ].map(([k, v]) => (
                  <Card key={k} className='p-4'>
                    <p className='text-xs text-muted-foreground'>{k}</p>
                    <p
                      className='mt-2 text-xl font-semibold tabular-nums'
                      dir='ltr'
                    >
                      {v}
                    </p>
                  </Card>
                ))}
              </div>
              <Card className='space-y-4 p-4'>
                <div className='flex gap-2'>
                  {(['vv', 'vh'] as const).map(k => (
                    <Button
                      key={k}
                      size='sm'
                      variant={band === k ? 'default' : 'outline'}
                      onClick={() => setBand(k)}
                    >
                      {k.toUpperCase()}
                    </Button>
                  ))}
                </div>
                <Raster
                  key={r.sceneId + band}
                  url={r.overlay[band]}
                  corners={r.overlay.corners}
                  polygon={data.field.polygon}
                />
                <div className='h-2 rounded bg-gradient-to-r from-[#1f2c49] to-[#ecefeb]' />
                <div
                  className='flex justify-between text-xs text-muted-foreground'
                  dir='ltr'
                >
                  <span>{band === 'vv' ? '-25 dB' : '-35 dB'}</span>
                  <span>{band === 'vv' ? '0 dB' : '-5 dB'}</span>
                </div>
                <p className='text-xs text-muted-foreground'>
                  {ar
                    ? 'تباعد البكسلات 10 م؛ الدقة المكانية الاسمية 20×22 م للمشهد المختبر. قارن فقط مشاهد متشابهة هندسيًا.'
                    : '10 m pixel spacing; nominal spatial resolution 20×22 m for the tested acquisition. Compare like acquisition geometry.'}
                </p>
              </Card>
            </>
          );
        })()}
      {kind === 'weather' && data && (
        <>
          <Card className='p-5'>
            <p className='font-medium'>{data.field.name}</p>
          </Card>
          {data.forecast?.status === 'available' ? (
            <Card className='space-y-3 p-5'>
              <h2 className='font-medium'>
                {ar ? 'الطقس الحالي والتوقع' : 'Current weather and forecast'}
              </h2>
              <p className='text-xs text-muted-foreground' dir='ltr'>
                {ar ? 'وقت رصد الطقس' : 'Weather observation time'} ·{' '}
                <time dateTime={data.forecast.observedAt}>
                  {data.forecast.observedAt}
                </time>
              </p>
              <div className='grid grid-cols-3 gap-3 text-sm'>
                <div>
                  {ar ? 'الحرارة' : 'Temperature'}
                  <p className='mt-1 text-xl'>
                    {fmt(data.forecast.current.temperatureC, 1)} °C
                  </p>
                </div>
                <div>
                  {ar ? 'الرطوبة' : 'Humidity'}
                  <p className='mt-1 text-xl'>
                    {fmt(data.forecast.current.humidityPct, 0)}%
                  </p>
                </div>
                <div>
                  {ar ? 'الرياح' : 'Wind'}
                  <p className='mt-1 text-xl'>
                    {fmt(data.forecast.current.windMps, 1)} m/s
                  </p>
                </div>
              </div>
              <div className='overflow-x-auto'>
                <table className='w-full text-sm'>
                  <thead>
                    <tr className='border-b text-muted-foreground'>
                      <th className='p-2 text-start'>
                        {ar ? 'التاريخ' : 'Date'}
                      </th>
                      <th className='p-2'>{ar ? 'الصغرى' : 'Min °C'}</th>
                      <th className='p-2'>{ar ? 'العظمى' : 'Max °C'}</th>
                      <th className='p-2'>{ar ? 'المطر' : 'Rain mm'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.forecast.days.map(d => (
                      <tr key={d.date} className='border-b'>
                        <td className='p-2' dir='ltr'>
                          {d.date}
                          {d.partialDay && (
                            <span
                              title={
                                ar
                                  ? 'يوم جزئي؛ القيم تخص الفترات المتاحة'
                                  : 'Partial day; values cover available periods'
                              }
                            >
                              {' '}
                              *
                            </span>
                          )}
                        </td>
                        <td className='p-2 text-center'>{fmt(d.minC, 1)}</td>
                        <td className='p-2 text-center'>{fmt(d.maxC, 1)}</td>
                        <td className='p-2 text-center'>
                          {fmt(d.precipMm, 1)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className='text-xs text-muted-foreground'>
                {ar
                  ? '* يوم جزئي: المطر مجموع فترات التوقع المتاحة وليس مجموع يوم كامل.'
                  : '* Partial day: precipitation sums available forecast periods, not a complete day.'}
              </p>
            </Card>
          ) : (
            <StatusMessage>
              {ar
                ? 'التوقعات الحالية غير متاحة. لا تُعرض بيانات بديلة.'
                : 'Current forecasts are unavailable. No substitute data is displayed.'}
            </StatusMessage>
          )}
          {data.history && (
            <Card className='space-y-4 p-5'>
              <h2 className='font-medium'>
                {ar ? 'السجل المناخي التاريخي' : 'Historical agroclimate'}
              </h2>
              <p className='text-xs text-muted-foreground'>
                {ar
                  ? 'نافذة تاريخية متأخرة 30 يومًا'
                  : 'Historical window with 30-day lag'}
              </p>
              <div className='overflow-x-auto'>
                <table className='w-full text-sm'>
                  <thead>
                    <tr className='border-b text-muted-foreground'>
                      {(ar
                        ? [
                            'التاريخ',
                            'متوسط °م',
                            'المطر مم',
                            'الرطوبة %',
                            'ET₀ مم/يوم',
                          ]
                        : ['Date', 'Mean °C', 'Rain mm', 'RH %', 'ET₀ mm/day']
                      ).map(k => (
                        <th key={k} className='p-2 text-start'>
                          {k}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {data.history.days.map(d => (
                      <tr key={d.date} className='border-b'>
                        <td className='p-2' dir='ltr'>
                          {d.date}
                        </td>
                        <td className='p-2'>{fmt(d.meanC, 1)}</td>
                        <td className='p-2'>{fmt(d.precipMm, 1)}</td>
                        <td className='p-2'>{fmt(d.humidityPct, 1)}</td>
                        <td className='p-2'>{fmt(d.et0EstimateMm, 2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className='text-xs leading-6 text-muted-foreground'>
                {ar
                  ? 'ET₀ تقدير مرجعي بطريقة Hargreaves–Samani من بيانات مناخية شبكية، وليس كمية مياه الري المطلوبة للمحصول.'
                  : 'ET₀ is a Hargreaves–Samani reference estimate from regional gridded climate data, not the crop irrigation requirement.'}
              </p>
            </Card>
          )}
        </>
      )}
      {kind === 'weather' && data?.history && (
        <ThermalTimePanel
          key={data.field.id}
          days={data.history.days}
          ar={ar}
        />
      )}
    </div>
  );
}
