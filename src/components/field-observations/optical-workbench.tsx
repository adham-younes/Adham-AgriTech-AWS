'use client';
import { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useTranslation } from '@/lib/i18n/use-language';
import type { FieldSpectralResult } from '@/lib/geospatial/earth-search';
import {
  MIN_VALID_FIELD_PIXELS,
  MIN_VALID_FIELD_COVERAGE,
  type IndexName,
} from '@/lib/geospatial/spectral-math';
import { IndexLegend } from './index-legend';
import { opticalError, tileCloudLabel } from './optical-feedback';
import { observationHref } from '@/lib/domain/field-tools';
import { initialField, useFieldAddress } from './shared';
import type { Polygon } from 'geojson';

type Field = {
  id: string;
  name: string;
  areaHa: number | null;
  crop: string | null;
  hasGeometry: boolean;
};
type Analysis = {
  field: { id: string; name: string; polygon: Polygon };
  analysis: FieldSpectralResult;
  storage?: { persisted: boolean; id?: string; reason?: string };
};
const SpectralMap = dynamic(
  () => import('./observation-raster-maps').then(module => module.SpectralMap),
  { ssr: false }
);

export default function SatellitePage() {
  const { language } = useTranslation();
  const ar = language === 'ar';
  const setAddress = useFieldAddress();
  const [fields, setFields] = useState<Field[]>([]);
  const [selected, setSelected] = useState('');
  const [result, setResult] = useState<Analysis | null>(null);
  const [index, setIndex] = useState<IndexName>('NDVI');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const activeRun = useRef<AbortController | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/spectral/fields', {
      cache: 'no-store',
      signal: controller.signal,
    })
      .then(async r => {
        if (!r.ok)
          throw Error(
            r.status === 401 ? 'AUTH_REQUIRED' : 'FIELDS_UNAVAILABLE'
          );
        return r.json();
      })
      .then(j => {
        const f = j.fields as Field[];
        setFields(f);
        const requested = new URLSearchParams(window.location.search).get(
          'field_id'
        );
        const initial = initialField(f, requested);
        setSelected(initial);
        setAddress(initial);
        if (requested && !f.some(x => x.id === requested))
          setError('FIELD_NOT_FOUND');
      })
      .catch(e => {
        if (e.name !== 'AbortError')
          setError(
            e instanceof Error && e.message === 'AUTH_REQUIRED'
              ? 'AUTH_REQUIRED'
              : 'FIELDS_UNAVAILABLE'
          );
      })
      .finally(() => setLoading(false));
    return () => {
      controller.abort();
      activeRun.current?.abort();
    };
  }, [setAddress]);
  const field = fields.find(f => f.id === selected);
  async function analyze() {
    if (!field?.hasGeometry || busy || activeRun.current) return;
    const controller = new AbortController();
    activeRun.current = controller;
    setBusy(true);
    setError('');
    setResult(null);
    try {
      const r = await fetch(
        '/api/fields/' + encodeURIComponent(field.id) + '/spectral',
        { method: 'POST', cache: 'no-store', signal: controller.signal }
      );
      const j = await r.json();
      if (!r.ok) throw Error(j.error ?? 'SATELLITE_DATA_UNAVAILABLE');
      if (!controller.signal.aborted && j.field?.id === field.id) setResult(j);
    } catch (e) {
      if (!controller.signal.aborted)
        setError(e instanceof Error ? e.message : 'SATELLITE_DATA_UNAVAILABLE');
    } finally {
      activeRun.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }
  const active = result?.analysis.indices[index];
  const names: Record<IndexName, string> = ar
    ? {
        NDVI: 'حيوية الغطاء النباتي',
        EVI: 'الغطاء النباتي المحسّن',
        NDRE: 'مؤشر الحافة الحمراء',
        NDMI: 'محتوى المياه النسبي',
      }
    : {
        NDVI: 'Vegetation index',
        EVI: 'Enhanced vegetation index',
        NDRE: 'Red-edge index',
        NDMI: 'Moisture index',
      };
  return (
    <div className='mx-auto max-w-[1600px] space-y-6'>
      <header>
        <h1 className='mt-1 text-3xl font-semibold tracking-tight'>
          {ar ? 'قياس الغطاء النباتي' : 'Measure vegetation'}
        </h1>
        <p className='mt-2 max-w-3xl text-sm text-muted-foreground'>
          {ar
            ? 'تُحسب القراءة من الجزء الواضح من حقلك يوم التصوير.'
            : 'Only the clear part of your field contributes to the reading.'}
        </p>
      </header>
      <Card className='space-y-4 p-5'>
        <label htmlFor='spectral-field' className='text-sm font-medium'>
          {ar ? 'الحقل' : 'Field'}
        </label>
        <div className='flex flex-col gap-3 sm:flex-row'>
          <select
            id='spectral-field'
            value={selected}
            disabled={busy || loading || fields.length === 0}
            onChange={e => {
              setSelected(e.target.value);
              setAddress(e.target.value);
              setResult(null);
              setError('');
            }}
            className='min-w-0 flex-1 rounded-md border border-input bg-background px-3 py-2 text-sm'
          >
            {(!fields.length || !selected) && (
              <option value=''>
                {loading
                  ? ar
                    ? 'جارٍ التحميل'
                    : 'Loading'
                  : fields.length
                    ? ar
                      ? 'اختر حقلًا'
                      : 'Select a field'
                    : ar
                      ? 'لا توجد حقول متاحة'
                      : 'No fields available'}
              </option>
            )}
            {fields.map(f => (
              <option key={f.id} value={f.id}>
                {f.name}
                {f.hasGeometry ? '' : ar ? ' · بلا حدود' : ' · no boundary'}
              </option>
            ))}
          </select>
          <Button onClick={analyze} disabled={busy || !field?.hasGeometry}>
            {busy
              ? ar
                ? 'جارٍ قراءة المشهد…'
                : 'Reading satellite scene…'
              : ar
                ? 'تحليل أحدث مشهد'
                : 'Analyze latest scene'}
          </Button>
        </div>
        {!loading && !error && !field?.hasGeometry && (
          <p className='text-sm text-muted-foreground'>
            {!fields.length
              ? ar
                ? 'أضف حقلًا وحدوده للبدء.'
                : 'Add a field and its boundary to begin.'
              : opticalError('FIELD_BOUNDARY_REQUIRED', ar)}{' '}
            <Link href='/dashboard/fields' className='text-primary underline'>
              {ar ? 'إدارة الحقول' : 'Manage fields'}
            </Link>
          </p>
        )}
        {busy && (
          <p role='status' className='text-sm text-muted-foreground'>
            {ar
              ? 'يتم جلب الحزم الأصلية وفحص جودة البكسلات وحساب المؤشرات. قد تستغرق العملية دقيقة.'
              : 'Reading the source bands, checking pixel quality, and calculating indices. This may take up to a minute.'}
          </p>
        )}
        {error && (
          <p role='alert' className='text-sm text-destructive'>
            {opticalError(error, ar)}{' '}
            {(error === 'NO_SCENE_COVERING_FIELD' ||
              error === 'FIELD_NOT_FULLY_COVERED') &&
              field && (
                <Link
                  className='text-primary underline'
                  href={observationHref('comparison', field.id)}
                >
                  {ar ? 'اختر فترة أخرى' : 'Choose another period'}
                </Link>
              )}
          </p>
        )}
      </Card>
      {result && (
        <section className='space-y-4'>
          {result.storage && (
            <p role='status' className='text-sm text-muted-foreground'>
              {result.storage.persisted ? (
                <>
                  {ar
                    ? 'حُفظت الملاحظة في سجل الحقل.'
                    : 'Observation saved to the field record.'}{' '}
                  <Link
                    className='text-primary underline'
                    href={observationHref('history', result.field.id)}
                  >
                    {ar ? 'افتح الرصد المحفوظ' : 'Open saved observations'}
                  </Link>
                  {' · '}
                  <Link className="text-primary underline" href={observationHref('review', result.field.id)}>
                    {ar ? 'اطلب تفسيرًا لهذا الحقل' : 'Request an interpretation for this field'}
                  </Link>
                </>
              ) : result.analysis.status === 'insufficient_coverage' ? (
                ar ? (
                  'لم يُحفظ هذا المشهد لأن تغطية NDVI داخل الحقل لم تستوفِ الحد العلمي.'
                ) : (
                  'This acquisition was not saved because field-level NDVI coverage did not pass the quality threshold.'
                )
              ) : result.storage.reason === 'WORKSPACE_READ_ONLY' ? (
                ar ? (
                  'اكتمل التحليل. يتطلب حفظ الرصد صلاحية الكتابة في مساحة العمل.'
                ) : (
                  'Analysis is complete. Saving it requires workspace write access.'
                )
              ) : ar ? (
                'اكتمل التحليل وتعذّر حفظه في سجل الحقل.'
              ) : (
                'Analysis is complete, but the observation could not be saved.'
              )}
            </p>
          )}
          <div className='flex flex-wrap items-end justify-between gap-3'>
            <div>
              <h2 className='text-xl font-semibold'>{result.field.name}</h2>
              <p className='text-sm text-muted-foreground'>
                {ar
                  ? 'رصد الانعكاس البصري للسطح'
                  : 'Optical surface-reflectance observation'}{' '}
                ·{' '}
                <time dateTime={result.analysis.capturedAt}>
                  <bdi>
                    {result.analysis.capturedAt.slice(0, 19).replace('T', ' ')}{' '}
                    UTC
                  </bdi>
                </time>
              </p>
            </div>
          </div>
          <div className='space-y-1 text-sm text-muted-foreground'>
            <p>
              {ar
                ? 'الغيوم على كامل بلاطة الصورة'
                : 'Cloud cover across the full image tile'}{' '}
              · <bdi>{tileCloudLabel(result.analysis.tileCloudCover, ar)}</bdi>
            </p>
            <p>
              {ar
                ? 'تُحسب التغطية داخل حدود الحقل لكل مؤشر بعد استبعاد السحب والظلال والماء والبكسلات غير الصالحة. الحد الأدنى'
                : 'Each index uses field pixels that pass the cloud, shadow, water and invalid-data masks. Minimum for a field mean'}{' '}
              · {MIN_VALID_FIELD_PIXELS} {ar ? 'بكسلات صالحة' : 'valid pixels'}{' '}
              · {MIN_VALID_FIELD_COVERAGE * 100}%{' '}
              {ar ? 'من البكسلات داخل الحدود' : 'of in-boundary pixels'}.
            </p>
          </div>
          {result.analysis.catalog?.status === 'matched' && (
            <p className='break-words text-xs text-muted-foreground'>
              {ar
                ? 'أكّد فهرس مستقل أن القياسات حُسبت من الصورة المؤرّخة أعلاه.'
                : 'An independent imagery catalogue confirmed the acquisition used for these readings.'}
            </p>
          )}
          {(result.analysis.catalog?.status === 'unavailable' ||
            result.analysis.catalog?.status === 'unmatched') && (
            <p className='text-xs text-muted-foreground'>
              {ar
                ? 'حُسبت القياسات من صورة مؤرّخة. تعذّرت مطابقتها مع فهرس مستقل.'
                : 'These measurements come from the dated image. An independent catalogue cross-check was unavailable.'}
            </p>
          )}
          <div className='grid grid-cols-2 gap-3 lg:grid-cols-4'>
            {(Object.keys(names) as IndexName[]).map(k => {
              const v = result.analysis.indices[k];
              return (
                <button
                  key={k}
                  type='button'
                  aria-pressed={index === k}
                  onClick={() => setIndex(k)}
                  className={
                    'rounded-lg border bg-card p-4 text-start transition-colors ' +
                    (index === k
                      ? 'border-primary'
                      : 'border-border hover:border-muted-foreground')
                  }
                >
                  <span
                    className='text-xs font-medium text-muted-foreground'
                    dir='ltr'
                  >
                    {k}
                  </span>
                  <p className='mt-2 text-sm'>{names[k]}</p>
                  <p
                    className='mt-2 text-2xl font-semibold tabular-nums'
                    dir='ltr'
                  >
                    {v.quality === 'valid' &&
                    Number.isFinite(v.mean) &&
                    v.mean !== null
                      ? v.mean.toFixed(3)
                      : '—'}
                  </p>
                  <p className='mt-2 text-xs text-muted-foreground'>
                    <bdi>{v.resolutionM} m</bdi> ·{' '}
                    {ar ? 'بكسلات الحقل الصالحة' : 'Valid field pixels'}{' '}
                    <bdi>
                      {v.validPixels}/{v.insidePixels}
                    </bdi>{' '}
                    ·{' '}
                    <bdi>
                      {v.insidePixels
                        ? tileCloudLabel(v.coverage * 100, ar)
                        : '—'}
                    </bdi>
                  </p>
                </button>
              );
            })}
          </div>
          {active && (
            <Card className='space-y-4 p-5'>
              <div className='flex flex-wrap justify-between gap-2'>
                <h3 className='font-medium'>{names[index]}</h3>
                <p className='text-sm text-muted-foreground' dir='ltr'>
                  {active.validPixels}/{active.insidePixels}{' '}
                  {ar ? 'بكسل' : 'pixels'}
                </p>
              </div>
              {active.quality === 'valid' ? (
                <SpectralMap
                  key={
                    result.field.id +
                    ':' +
                    result.analysis.sceneId +
                    ':' +
                    result.analysis.analyzedAt
                  }
                  polygon={result.field.polygon}
                  index={active}
                />
              ) : (
                <p className='py-14 text-center text-muted-foreground'>
                  {ar
                    ? 'لم يستوفِ هذا المؤشر شرط عدد البكسلات أو نسبتها. اختر تاريخًا آخر قبل مقارنة القياسات.'
                    : 'This index did not pass the valid-pixel count or coverage requirement. Choose another acquisition before comparing measurements.'}
                </p>
              )}
              <IndexLegend index={index} palette={active.colorScale ?? 'NDVI'} ar={ar} />
            </Card>
          )}
        </section>
      )}
    </div>
  );
}
