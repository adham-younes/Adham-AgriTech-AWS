'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { IndexLegend } from '@/components/field-observations/index-legend'
import type { SavedOptical } from '@/components/field-observations/saved-index-map'
import { jsonRequest } from '@/components/field-observations/shared'
import { observationHref } from '@/lib/domain/field-tools'
import type { IndexName } from '@/lib/geospatial/spectral-math'

type ImageRecord = { id: string; capturedAt: string; image: SavedOptical }
type Reading = { fieldId: string; value: ImageRecord | 'empty' | 'failed' }
type Status = { refresh: { last_successful_observation_id: string | null; last_successful_captured_at: string | null } | null }
type Snapshot = { field: { id: string }; observation: { id: string; kind: string; payload: SavedOptical } }

export function useMappedObservation(fieldId: string | undefined, enabled: boolean) {
  const [reading, setReading] = useState<Reading>()
  useEffect(() => {
    if (!fieldId || !enabled || reading?.fieldId === fieldId) return
    const controller = new AbortController()
    async function load() {
      const { refresh } = await jsonRequest<Status>('/api/fields/' + fieldId + '/refresh-status', { signal: controller.signal })
      const id = refresh?.last_successful_observation_id
      const capturedAt = refresh?.last_successful_captured_at
      if (!id || !capturedAt) {
        if (refresh?.last_successful_observation_id || refresh?.last_successful_captured_at) throw Error()
        return 'empty' as const
      }
      const detail = await jsonRequest<Snapshot>('/api/observations/' + id, { signal: controller.signal })
      if (detail.field.id !== fieldId || detail.observation.id !== id || detail.observation.kind !== 'optical') throw Error()
      return { id, capturedAt, image: detail.observation.payload }
    }
    load().then(value => { if (!controller.signal.aborted) setReading({ fieldId, value }) })
      .catch(() => { if (!controller.signal.aborted) setReading({ fieldId, value: 'failed' }) })
    return () => controller.abort()
  }, [enabled, fieldId, reading?.fieldId])
  return fieldId && reading?.fieldId === fieldId ? reading.value : undefined
}

export function MeasurementLayerControl({ reading, index, onIndex, fieldId, ar }: {
  reading: ReturnType<typeof useMappedObservation>; index: IndexName; onIndex: (name: IndexName) => void; fieldId: string; ar: boolean
}) {
  if (reading === 'empty') return <div role="status" className="flex flex-wrap items-center gap-3 text-sm">
    <span>{ar ? 'لا توجد صورة محللة لهذا الحقل بعد.' : 'This field has no analysed image yet.'}</span>
    <Link className="inline-flex min-h-11 items-center text-primary underline" href={observationHref('optical', fieldId)}>
      {ar ? 'تحليل صورة الحقل' : 'Analyse a field image'}
    </Link>
  </div>
  if (!reading || typeof reading === 'string') return <p role="status" className="text-sm text-muted-foreground">{reading === 'failed'
    ? (ar ? 'تعذّر تحميل قياسات الحقل المحفوظة.' : 'The saved field measurements could not be loaded.')
    : (ar ? 'جارٍ تحميل الرصد المحفوظ…' : 'Loading the saved observation…')}</p>
  const measurement = reading.image.result.indices[index]
  const valid = measurement?.quality === 'valid' && !!measurement.overlay
  return <div className="space-y-2">
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
      <label className="flex items-center gap-2 font-medium">{ar ? 'طبقة المؤشر' : 'Index layer'}
        <select value={index} onChange={e => onIndex(e.target.value as IndexName)} className="min-h-10 rounded-md border border-input bg-background px-2">
          {Object.keys(reading.image.result.indices).map(name => <option key={name}>{name}</option>)}
        </select>
      </label>
      <span>{ar ? 'تاريخ الرصد' : 'Observed on'} · <time dateTime={reading.capturedAt}>{new Intl.DateTimeFormat(ar ? 'ar' : 'en', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(reading.capturedAt))}</time></span>
      {measurement && <span>{ar ? 'بكسلات صالحة داخل الحقل' : 'Valid pixels inside the field'} · <bdi>{measurement.validPixels}/{measurement.insidePixels}</bdi></span>}
      <Link className="inline-flex min-h-10 items-center text-primary underline" href={observationHref('history', fieldId) + '&observation_id=' + reading.id}>{ar ? 'سجل هذا الرصد' : 'Open observation record'}</Link>
    </div>
    {valid ? <IndexLegend index={index} palette={measurement.colorScale ?? 'NDVI'} ar={ar} /> :
      <p role="status" className="text-sm">{ar ? 'لا توجد بكسلات صالحة كافية لرسم هذا المؤشر.' : 'There are too few valid field pixels to map this index.'}</p>}
  </div>
}
