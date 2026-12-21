'use client';

import { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { tileCloudLabel } from './optical-feedback';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  analysisIndices,
  type AnalysisIndex,
} from '@/lib/geospatial/index-catalog';
import type {
  Comparison,
  SceneChoice,
} from '@/lib/geospatial/field-comparison';
import {
  initialField,
  inputClass,
  jsonRequest,
  PageTitle,
  StatusMessage,
  useArabic,
  useFieldAddress,
} from './shared';

const Results = dynamic(() => import('./comparison-result'), { ssr: false });
type Field = { id: string; name: string; hasGeometry: boolean };
type Options = {
  fieldId: string;
  scenes: SceneChoice[];
  catalogAvailable: boolean;
  savedAvailable: boolean;
};
const reasons: Record<string, [string, string]> = {
  INVALID_PAIR: [
    'اختر مشهدين من يومين مختلفين، الأقدم أولًا.',
    'Choose scenes on two distinct dates, earlier first.',
  ],
  INCOMPATIBLE_GRIDS: [
    'شبكتا المشهدين مختلفتان. اختر صورتين تغطيان الحقل بالشبكة نفسها.',
    'The native grids do not match. Choose two acquisitions that cover this field on the same grid.',
  ],
  INSUFFICIENT_COMMON_COVERAGE: [
    'التغطية المشتركة غير كافية. اختر تاريخين أوضح.',
    'Too few pixels are clear on both dates. Select a clearer pair.',
  ],
  FIELD_NOT_FULLY_COVERED: [
    'لا يغطي أحد المشهدين حدود الحقل بالكامل.',
    'One of the scenes does not fully cover the field.',
  ],
  FIELD_BOUNDARY_CHANGED: [
    'تغيّرت حدود الحقل. حدّث قائمة المشاهد.',
    'The field boundary changed. Refresh the scene list.',
  ],
  FIELD_BOUNDARY_REQUIRED: [
    'يتطلب التحليل حدودًا صالحة للحقل.',
    'The analysis requires a valid saved field boundary.',
  ],
};
export default function SeasonalComparison({
  fieldId,
}: {
  fieldId: string | null;
}) {
  const ar = useArabic(),
    l = (a: string, b: string) => (ar ? a : b),
    setAddress = useFieldAddress();
  const [fields, setFields] = useState<Field[] | null>(null),
    [id, setId] = useState(''),
    [end, setEnd] = useState(() => new Date().toISOString().slice(0, 10));
  const [firstEnd, setFirstEnd] = useState(() =>
    new Date(Date.now() - 90 * 86400000).toISOString().slice(0, 10)
  );
  const [options, setOptions] = useState<Options | null>(null),
    [earlier, setEarlier] = useState(''),
    [later, setLater] = useState(''),
    [index, setIndex] = useState<AnalysisIndex>('NDVI');
  const [version, setVersion] = useState(0),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [result, setResult] = useState<Comparison | null>(null);
  const active = useRef<AbortController | null>(null),
    canAnalyze = fields?.some(f => f.id === id && f.hasGeometry);
  useEffect(() => {
    const controller = new AbortController();
    jsonRequest<{ fields: Field[] }>('/api/spectral/fields', {
      signal: controller.signal,
    })
      .then(({ fields }) => {
        if (controller.signal.aborted) return;
        const value = initialField(fields, fieldId);
        setFields(fields);
        setId(value);
        if (value) setAddress(value);
        if (fieldId && !value) setError('FIELD_NOT_FOUND');
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setFields([]);
          setError('FIELDS_UNAVAILABLE');
        }
      });
    return () => {
      controller.abort();
      active.current?.abort();
    };
  }, [fieldId, setAddress]);
  useEffect(() => {
    if (!id || !canAnalyze || !end || !firstEnd || firstEnd > end) return;
    const controller = new AbortController();
    setOptions(null);
    setEarlier('');
    setLater('');
    setResult(null);
    setError('');
    jsonRequest<Options>(
      '/api/fields/' +
        id +
        '/comparison?' +
        new URLSearchParams({ earlier_end: firstEnd, end }),
      { signal: controller.signal }
    )
      .then(found => {
        if (controller.signal.aborted || found.fieldId !== id) return;
        setOptions(found);
        const newest = found.scenes.find(s => s.capturedAt.slice(0, 10) <= end);
        setLater(newest?.id ?? '');
        const dated = found.scenes.filter(
          s =>
            newest && s.capturedAt.slice(0, 10) < newest.capturedAt.slice(0, 10)
        );
        setEarlier(
          (dated.find(s => s.capturedAt.slice(0, 10) <= firstEnd) ?? dated[0])
            ?.id ?? ''
        );
      })
      .catch(e => {
        if (!controller.signal.aborted) setError(e.message);
      });
    return () => {
      controller.abort();
      active.current?.abort();
    };
  }, [id, canAnalyze, end, firstEnd, version]);
  const a = options?.scenes.find(s => s.id === earlier),
    b = options?.scenes.find(s => s.id === later);
  const valid =
    !!a && !!b && a.capturedAt.slice(0, 10) < b.capturedAt.slice(0, 10);
  async function compare(e: React.FormEvent) {
    e.preventDefault();
    if (!id || !canAnalyze || !valid || active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setError('');
    setResult(null);
    try {
      const value = await jsonRequest<Comparison>(
        '/api/fields/' + id + '/comparison',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ earlier, later, index }),
          signal: controller.signal,
        }
      );
      if (!controller.signal.aborted && value.field.id === id) setResult(value);
    } catch (e) {
      if (!controller.signal.aborted)
        setError(e instanceof Error ? e.message : 'REQUEST_FAILED');
    } finally {
      if (active.current === controller) {
        active.current = null;
        setBusy(false);
      }
    }
  }
  return (
    <section className='min-w-0 space-y-5'>
      <PageTitle
        title={l('قارن صورتين للحقل', 'Compare field images')}
        description={l(
          'اختر تاريخين. تظهر الفروق في المناطق التي كانت واضحة في الصورتين.',
          'Choose two dates. The map compares areas that were clear in both images.'
        )}
      />
      <Card className='p-4 sm:p-6'>
        <form onSubmit={compare} className='space-y-4'>
          <div className='grid gap-4 sm:grid-cols-2'>
            <label className='space-y-1 text-sm'>
              {l('الحقل', 'Field')}
              <select
                aria-label={l('الحقل', 'Field')}
                className={inputClass}
                value={id}
                disabled={busy || !fields?.length}
                onChange={e => {
                  setId(e.target.value);
                  setAddress(e.target.value);
                  setOptions(null);
                  setError('');
                  setResult(null);
                }}
              >
                <option value=''>{l('اختر حقلًا', 'Select a field')}</option>
                {fields?.map(f => (
                  <option key={f.id} value={f.id} disabled={!f.hasGeometry}>
                    {f.name}
                    {f.hasGeometry ? '' : l(' · بلا حدود', ' · no boundary')}
                  </option>
                ))}
              </select>
            </label>
            <label className='space-y-1 text-sm'>
              {l('البحث عن المشهد السابق حتى', 'Earlier catalog window ending')}
              <input
                className={inputClass}
                type='date'
                min='2015-06-23'
                max={end}
                required
                value={firstEnd}
                disabled={busy}
                onChange={e => {
                  setFirstEnd(e.target.value);
                  setOptions(null);
                  setResult(null);
                }}
              />
            </label>
            <label className='space-y-1 text-sm'>
              {l('البحث عن المشهد اللاحق حتى', 'Later catalog window ending')}
              <input
                className={inputClass}
                type='date'
                min='2015-06-23'
                max={new Date().toISOString().slice(0, 10)}
                required
                value={end}
                disabled={busy}
                onChange={e => {
                  setEnd(e.target.value);
                  setOptions(null);
                  setResult(null);
                }}
              />
            </label>
          </div>
          <p className='text-xs text-muted-foreground'>
            {l(
              'اختر نافذتين زمنيتين من نفس الموسم أو من موسمين مختلفين. يعرض الفهرس حتى 12 مشهدًا خلال 45 يومًا لكل نافذة، مع مشاهد الحقل المحفوظة.',
              'Choose two search windows from the same season or different seasons. Each includes up to 12 scenes from the preceding 45 days, alongside saved field scenes.'
            )}
          </p>
          <Button
            type='button'
            variant='outline'
            size='sm'
            disabled={!canAnalyze || busy || !end}
            onClick={() => setVersion(v => v + 1)}
          >
            {l('تحديث المشاهد', 'Refresh scenes')}
          </Button>
          {options &&
            (!options.catalogAvailable || !options.savedAvailable) && (
              <StatusMessage>
                {options.catalogAvailable
                  ? l(
                      'السجل المحفوظ غير متاح حاليًا.',
                      'The saved archive is currently unavailable.'
                    )
                  : l(
                      'الفهرس الفضائي غير متاح حاليًا.',
                      'The satellite catalog is currently unavailable.'
                    )}
              </StatusMessage>
            )}
          {firstEnd > end && (
            <StatusMessage error>
              {l(
                'يجب أن تسبق النافذة الأولى النافذة الثانية.',
                'The earlier window must precede the later window.'
              )}
            </StatusMessage>
          )}
          {id && !options && !error && firstEnd && end && firstEnd <= end && (
            <StatusMessage>
              {l('جارٍ تحميل المشاهد…', 'Loading scenes…')}
            </StatusMessage>
          )}
          {options && (
            <>
              <div className='grid gap-3 sm:grid-cols-2'>
                {(['earlier', 'later'] as const).map((which, i) => (
                  <label className='min-w-0 space-y-1 text-sm' key={which}>
                    {i
                      ? l('المشهد اللاحق', 'Later scene')
                      : l('المشهد السابق', 'Earlier scene')}
                    <select
                      aria-label={
                        i
                          ? l('المشهد اللاحق', 'Later scene')
                          : l('المشهد السابق', 'Earlier scene')
                      }
                      className={inputClass}
                      disabled={busy}
                      value={i ? later : earlier}
                      onChange={e => {
                        (i ? setLater : setEarlier)(e.target.value);
                        setResult(null);
                      }}
                    >
                      <option value=''>
                        {l('اختر مشهدًا', 'Choose a scene')}
                      </option>
                      {options.scenes.map(s => (
                        <option key={s.id} value={s.id}>
                          {s.capturedAt.slice(0, 19).replace('T', ' ')} UTC · {l('غيوم الصورة', 'Tile cloud')} {tileCloudLabel(s.cloud, ar)}
                          {s.saved ? l(' · محفوظ', ' · saved') : ''}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
              <label className='block max-w-xs space-y-1 text-sm'>
                {l('المؤشر الطيفي', 'Spectral index')}
                <select
                  aria-label={l('المؤشر الطيفي', 'Spectral index')}
                  className={inputClass}
                  value={index}
                  disabled={busy}
                  onChange={e => {
                    setIndex(e.target.value as AnalysisIndex);
                    setResult(null);
                  }}
                >
                  {analysisIndices.map(k => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
              </label>
              {!valid && (
                <p className='text-sm text-muted-foreground'>
                  {reasons.INVALID_PAIR[ar ? 0 : 1]}
                </p>
              )}
              <Button type='submit' disabled={busy || !valid}>
                {busy
                  ? l('جارٍ قراءة الحزم الأصلية…', 'Reading source bands…')
                  : l('حساب خريطة التغير', 'Calculate change map')}
              </Button>
            </>
          )}
          {error && (
            <StatusMessage error>
              {reasons[error]?.[ar ? 0 : 1] ??
                l(
                  'تعذّر تحميل البيانات. حاول مجددًا أو اختر مشاهد مختلفة.',
                  'Could not load the data. Retry or choose different scenes.'
                )}
            </StatusMessage>
          )}
        </form>
      </Card>
      {result && <Results result={result} />}
    </section>
  );
}
