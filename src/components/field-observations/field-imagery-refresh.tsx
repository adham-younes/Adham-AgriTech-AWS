'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { observationHref } from '@/lib/domain/field-tools';
import { SavedIndexMap, type SavedOptical } from './saved-index-map';
import { jsonRequest } from './shared';
import { AutomaticReview } from './automatic-review';

const statuses = {
  queued: ['الحقل في انتظار الفحص.', 'This field is waiting for its next check.'],
  running: ['يجري فحص الصور المتاحة.', 'Checking the available images.'],
  updated: ['حُفظت صورة صالحة جديدة للحقل.', 'A new usable field image was saved.'],
  unchanged: ['لم يظهر رصد صالح أحدث.', 'No newer usable observation was found.'],
  cloudy: ['التغطية الصالحة في الصور الأحدث غير كافية.', 'The latest imagery has too little clear coverage.'],
  no_scene: ['لم تتوفر صورة تغطي الحدود في فترة البحث.', 'No image covering the boundary was found in the search period.'],
  error: ['تعذّر إكمال الفحص الأخير.', 'The last check could not be completed.'],
  unavailable: ['تعذّر تحميل حالة الفحص الآلي.', 'The automatic check status is unavailable.'],
} as const;
const capacityLabels = {
  FREE_DAILY_LIMIT: ['سيُستأنف البحث عن الصور عند تجدد الحصة اليومية.', 'Image checks resume when the daily allowance renews.'],
  FREE_MONTHLY_LIMIT: ['ينتظر الحقل تجدد حصة فحوص الصور الشهرية المجانية.', 'This field is waiting for the free monthly imagery allowance to renew.'],
  FREE_DB_SIZE_LIMIT: ['ينتظر الحقل توفّر مساحة تخزين مجانية لحفظ صور جديدة.', 'This field is waiting for free storage space for new images.'],
} as const;
type Refresh = { waiting_for_capacity?: keyof typeof capacityLabels | null; next_capacity_check_at?: string | null; status: keyof typeof statuses; checked_at: string | null; last_successful_observation_id: string | null; last_successful_captured_at: string | null };
type Snapshot = { field: { id: string }; observation: { id: string; kind: string; payload: SavedOptical } };

export function FieldImageryRefresh({ fieldId, fallbackId, fallbackDate, ar }: {
  fieldId: string; fallbackId?: string; fallbackDate?: string; ar: boolean;
}) {
  const [refresh, setRefresh] = useState<Refresh | null>();
  const [checkFailed, setCheckFailed] = useState(false);
  const [image, setImage] = useState<SavedOptical | null>(null);
  const [imageFailed, setImageFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    jsonRequest<{refresh: Refresh | null}>('/api/fields/' + fieldId + '/refresh-status', {signal: controller.signal})
      .then(r => setRefresh(r.refresh))
      .catch(() => { if (!controller.signal.aborted) setCheckFailed(true); });
    return () => controller.abort();
  }, [fieldId]);
  const useFallback = fallbackDate && (!refresh?.last_successful_captured_at || Date.parse(fallbackDate) > Date.parse(refresh.last_successful_captured_at));
  const imageId = (useFallback ? fallbackId : refresh?.last_successful_observation_id) ?? fallbackId;
  const imageDate = (useFallback ? fallbackDate : refresh?.last_successful_captured_at) ?? fallbackDate;
  useEffect(() => {
    setImage(null);
    setImageFailed(false);
    if (!imageId) return;
    const controller = new AbortController();
    jsonRequest<Snapshot>('/api/observations/' + imageId, {signal: controller.signal}).then(d => {
      if (d.field.id !== fieldId || d.observation.id !== imageId || d.observation.kind !== 'optical') throw Error();
      setImage(d.observation.payload);
    }).catch(() => { if (!controller.signal.aborted) setImageFailed(true); });
    return () => controller.abort();
  }, [fieldId, imageId]);
  function date(iso: string, withTime = false) {
    return <time dateTime={iso}>{new Intl.DateTimeFormat(ar ? 'ar' : 'en', {
      dateStyle: 'medium', ...(withTime && {timeStyle: 'short'}), timeZone: 'UTC',
    }).format(new Date(iso))}{withTime && ' UTC'}</time>;
  }
  return <section className="space-y-3 border-t pt-4" aria-labelledby="automatic-field-imagery">
    <h3 id="automatic-field-imagery" className="font-semibold">{ar ? 'المتابعة اليومية لصور الحقل' : 'Daily field imagery check'}</h3>
    <p className="text-sm text-muted-foreground" role="status">
      {ar ? 'آخر فحص' : 'Last check'} · {checkFailed || refresh?.status === 'unavailable'
        ? (ar ? 'تعذّر تحميل حالة الفحص.' : 'Check status is unavailable.')
        : refresh?.checked_at ? date(refresh.checked_at, true)
        : refresh === undefined ? (ar ? 'جار التحميل…' : 'Loading…') : (ar ? 'بانتظار أول فحص.' : 'Awaiting the first check.')}
      {refresh && !refresh.waiting_for_capacity && statuses[refresh.status] && <> · {statuses[refresh.status][ar ? 0 : 1]}</>}
    </p>
    {refresh?.waiting_for_capacity && capacityLabels[refresh.waiting_for_capacity] && <p className="text-sm text-muted-foreground" role="status">
      {capacityLabels[refresh.waiting_for_capacity][ar ? 0 : 1]}
      {refresh.next_capacity_check_at && <> {ar ? 'الفحص التالي المتوقع' : 'Next expected check'} · {date(refresh.next_capacity_check_at, true)}</>}
    </p>}
    {imageDate && <p className="text-sm">{ar ? 'تاريخ آخر صورة صالحة' : 'Latest usable image date'} · {date(imageDate)}</p>}
    {image && <SavedIndexMap key={imageId} image={image} ar={ar}/>}
    {imageId && <AutomaticReview key={fieldId + imageId} fieldId={fieldId} observationId={imageId} ar={ar} />}
    {imageFailed && <p role="alert">{ar ? 'تعذّر تحميل طبقة الصورة المحفوظة.' : 'The stored image layer could not be loaded.'}</p>}
    {imageId && <Link className="inline-flex min-h-11 items-center text-primary underline" href={observationHref('history', fieldId) + '&observation_id=' + imageId}>
      {ar ? 'افتح سجل هذه الصورة' : 'Open this image record'}
    </Link>}
  </section>;
}
