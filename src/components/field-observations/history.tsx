'use client';
import { usePageField } from "@/components/dashboard/field-navigation"
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { observationHref } from '@/lib/domain/field-tools';
import { AutomaticReview } from './automatic-review';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  PageTitle,
  StatusMessage,
  useArabic,
  jsonRequest,
  humanError,
} from './shared';
import { SavedIndexMap, type SavedOptical } from './saved-index-map';
import type { analyzeRadar } from '@/lib/geospatial/radar';
type RadarResult = Awaited<ReturnType<typeof analyzeRadar>>;
type Entry = {
  id: string;
  field_id: string;
  kind: string;
  source_key: string;
  captured_at: string;
  processor_version: string;
};
type Detail = {
  field: { id: string; name: string };
  observation: Entry &
    (
      | { kind: 'optical'; payload: SavedOptical }
      | { kind: 'radar'; payload: { result: RadarResult } }
    );
};
export default function Page({ fieldId, observationId }: { fieldId: string | null; observationId: string | null }) {
  const ar = useArabic(),
    [entries, setEntries] = useState<Entry[] | null>(null),
    [detail, setDetail] = useState<Detail | null>(null),
    [error, setError] = useState(''),
    [busy, setBusy] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    const path = fieldId
      ? '/api/observations?' + new URLSearchParams({ field_id: fieldId })
      : '/api/observations';
    jsonRequest<{ observations: Entry[] }>(path, { signal: controller.signal })
      .then(d => setEntries(d.observations ?? []))
      .catch(e => {
        if (!controller.signal.aborted) setError(humanError(e, ar));
      });
    return () => controller.abort();
  }, [fieldId, ar]);
  useEffect(() => {
    if (!observationId || !fieldId) return;
    const controller = new AbortController();
    setBusy(observationId);
    jsonRequest<Detail>('/api/observations/' + encodeURIComponent(observationId), {signal: controller.signal}).then(d => {
      if (d.field.id !== fieldId || d.observation.id !== observationId) throw Error('OBSERVATION_NOT_FOUND');
      setDetail(d);
    }).catch(e => {
      if (!controller.signal.aborted) setError(humanError(e, ar));
    }).finally(() => { if (!controller.signal.aborted) setBusy(''); });
    return () => controller.abort();
  }, [observationId, fieldId, ar]);
  usePageField(detail?.field.id ?? fieldId);
  async function open(id: string) {
    setBusy(id);
    setError('');
    setDetail(null);
    try {
      setDetail(await jsonRequest<Detail>('/api/observations/' + id));
    } catch (e) {
      setError(humanError(e, ar));
    } finally {
      setBusy('');
    }
  }
  const radar =
    detail?.observation.kind === 'radar'
      ? detail.observation.payload.result
      : null;
  function download() {
    if (!detail) return;
    const blob = new Blob([JSON.stringify(detail, null, 2)], {
        type: 'application/json',
      }),
      url = URL.createObjectURL(blob),
      a = document.createElement('a');
    a.href = url;
    a.download = 'agritech-observation-' + detail.observation.id + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <div className='space-y-6'>
      <PageTitle title={ar ? 'سجل الصور والقراءات' : 'Field imagery and readings'} />
      {error && <StatusMessage error>{error}</StatusMessage>}
      {entries === null && !error ? (
        <StatusMessage>{ar ? 'جار التحميل…' : 'Loading…'}</StatusMessage>
      ) : entries === null ? null : entries.length === 0 ? (
        <StatusMessage>
          <p>{ar ? 'لا توجد قراءات محفوظة بعد.' : 'No readings saved yet.'}</p>
          <Link className="field-action" href={fieldId ? '/dashboard/fields/observations?kind=optical&field_id=' + encodeURIComponent(fieldId) : '/dashboard/fields'}>
            {fieldId ? (ar ? 'ابحث عن صورة للحقل' : 'Find a field image') : (ar ? 'افتح حقولك' : 'Open your fields')}
          </Link>
        </StatusMessage>
      ) : (
        <Card className='divide-y divide-border p-4'>
          {entries.map(e => (
            <div
              key={e.id}
              className='flex flex-wrap items-center justify-between gap-3 py-3'
            >
              <div>
                <p className='font-medium'>
                  {e.kind === 'optical'
                    ? ar
                      ? 'رصد طيفي'
                      : 'Optical observation'
                    : ar
                      ? 'رصد راداري'
                      : 'Radar observation'}
                </p>
                <p
                  className='mt-1 break-all text-xs text-muted-foreground'
                  dir='ltr'
                >
                  <time dateTime={e.captured_at}>
                    {e.captured_at.slice(0, 19).replace('T', ' ')} UTC
                  </time>
                </p>
              </div>
              <Button
                size='sm'
                variant='outline'
                disabled={!!busy}
                onClick={() => open(e.id)}
              >
                {busy === e.id
                  ? ar
                    ? 'جار الفتح…'
                    : 'Opening…'
                  : ar
                    ? 'افتح القراءة'
                    : 'Open reading'}
              </Button>
            </div>
          ))}
        </Card>
      )}
      {detail && (
        <Card className='space-y-4 p-5' id='observation-report'>
          <div className='flex justify-between gap-3'>
            <div>
              <h2 className='text-xl font-semibold'>{detail.field.name}</h2>
              <p className='mt-1 text-xs text-muted-foreground' dir='ltr'>
                <time dateTime={detail.observation.captured_at}>
                  {detail.observation.captured_at
                    .slice(0, 19)
                    .replace('T', ' ')}{' '}
                  UTC
                </time>
              </p>
            </div>
            <Button onClick={download} size='sm'>
              {ar ? 'تنزيل البيانات' : 'Download data'}
            </Button>
          </div>
          <p className='text-sm text-muted-foreground'>
            {detail.observation.kind === 'optical'
              ? ar
                ? 'انعكاس الضوء من سطح الحقل'
                : 'Optical surface reflectance'
              : ar
                ? 'الإشارة الرادارية المنعكسة من الحقل'
                : 'Radar backscatter from the field'}
          </p>
          {detail.observation.kind === 'optical' ? (
            <div className='grid grid-cols-2 gap-3 lg:grid-cols-4'>
              {Object.entries(
                detail.observation.payload.result.indices ?? {}
              ).map(([k, v]) => (
                <div key={k} className='rounded-lg border p-3'>
                  <p className='text-xs'>
                    {k} · {v.resolutionM} m
                  </p>
                  <p className='mt-2 text-xl'>
                    {v.quality === 'valid' && typeof v.mean === 'number'
                      ? v.mean.toFixed(3)
                      : '—'}
                  </p>
                  {Number.isFinite(v.insidePixels) &&
                    Number.isFinite(v.validPixels) && (
                      <p className='text-xs text-muted-foreground'>
                        {ar
                          ? 'البكسلات الصالحة داخل الحقل'
                          : 'Valid pixels within the field'}{' '}
                        ·{' '}
                        <bdi>
                          {v.validPixels}/{v.insidePixels}
                        </bdi>
                      </p>
                    )}
                </div>
              ))}
            </div>
          ) : (
            <div className='grid grid-cols-2 gap-3'>
              {(['vv', 'vh'] as const).map(k => (
                <div key={k} className='rounded-lg border p-3'>
                  <p className='font-medium'>
                    {k.toUpperCase()} ·{' '}
                    {radar?.meanBackscatterDb?.[k]?.toFixed(2)} dB
                  </p>
                  <img
                    src={radar?.overlay?.[k]}
                    alt={k}
                    className='mt-3 aspect-square w-full object-contain [image-rendering:pixelated]'
                  />
                </div>
              ))}
            </div>
          )}
          {detail.observation.kind === 'optical' && detail.observation.payload.polygon &&
            <SavedIndexMap key={detail.observation.id} image={detail.observation.payload} ar={ar} />}
          {detail.observation.kind === 'optical' &&
            <AutomaticReview key={detail.observation.id} fieldId={detail.field.id} observationId={detail.observation.id} ar={ar} />}
          <Link href={observationHref('review', detail.field.id)} className="inline-flex min-h-11 items-center text-primary underline">
            {ar ? 'حالة الحقل' : 'Field condition'}
          </Link>
        </Card>
      )}
    </div>
  );
}
