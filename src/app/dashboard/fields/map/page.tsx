'use client'

import { usePageField } from "@/components/dashboard/field-navigation"
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import type { FieldFootprints } from '@/components/satellite-map'
import { MeasurementLayerControl, useMappedObservation } from '@/components/maps/field-measurement-layer'
import type { IndexName } from '@/lib/geospatial/spectral-math'
import { observationHref, withFieldId } from '@/lib/domain/field-tools'
import { savedFieldBoundary, type MappedFieldRow } from '@/lib/maps/saved-field-boundary'
import { useTranslation } from '@/lib/i18n/use-language'

const MapView = dynamic(() => import('@/components/satellite-map').then(m => m.SatelliteMap), { ssr: false })
const emptyFootprints: FieldFootprints = { type: 'FeatureCollection', features: [] }
type Field = MappedFieldRow & { area: number | null; area_ha: number | null }
type CropRecord = { field_id: string; obs_date: string; scene_id?: string; ndvi_mean: number | null }

export default function FieldMapPage() {
  const { language } = useTranslation()
  const ar = language === 'ar'
  const router = useRouter()
  const params = useSearchParams()
  const requested = params?.get('field_id')
  const [fields, setFields] = useState<Field[] | null>(null)
  const [firstFarm, setFirstFarm] = useState<boolean | null>(null)
  const [error, setError] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [exportFailed, setExportFailed] = useState(false)
  const [mode, setMode] = useState<'photo' | 'measurements'>(params?.get('layer') === 'index' ? 'measurements' : 'photo')

  const [index, setIndex] = useState<IndexName>('NDVI')

  useEffect(() => {
    const controller = new AbortController()
    const options = { cache: 'no-store' as const, signal: controller.signal }
    async function load() {
      const response = await fetch('/api/fields', options)
      if (!response.ok) throw Error()
      const data = await response.json()
      if (!Array.isArray(data.fields)) throw Error()
      setFields(data.fields)
      if (!data.fields.length) {
        const farms = await fetch('/api/farms', options)
        if (!farms.ok) throw Error()
        const data = await farms.json()
        if (!Array.isArray(data.farms)) throw Error()
        setFirstFarm(!data.farms.length)
      }
    }
    load().catch(() => { if (!controller.signal.aborted) setError(true) })
    return () => controller.abort()
  }, [])

  const footprints = useMemo<FieldFootprints>(() => ({
    type: 'FeatureCollection',
    features: (fields ?? []).flatMap(field => {
      const geometry = savedFieldBoundary(field.geometry)
      return geometry ? [{ type: 'Feature' as const, geometry, properties: { id: field.id, name: field.name || '' } }] : []
    }),
  }), [fields])
  const selected = requested ? fields?.find(row => row.id === requested) : fields?.length === 1 ? fields[0] : undefined
  usePageField(fields ? selected?.id ?? null : undefined)
  const selectedBoundary = selected && footprints.features.some(f => f.properties.id === selected.id)
  const unknown = requested && fields && !selected
  const reading = useMappedObservation(selected?.id, mode === 'measurements' && Boolean(selectedBoundary))
  const measurement = typeof reading === 'object' ? reading.image.result.indices[index] : null
  const overlay = mode === 'measurements' && measurement?.quality === 'valid' ? measurement.overlay : undefined

  function choose(id: string) {
    const query = new URLSearchParams(params?.toString())
    if (id) query.set('field_id', id)
    else query.delete('field_id')
    setIndex('NDVI')
    router.replace('/dashboard/fields/map' + (query.size ? '?' + query : ''), { scroll: false })
  }

  async function exportSummary() {
    if (!fields?.length) return
    setExporting(true)
    setExportFailed(false)
    try {
      const response = await fetch('/api/field-records?kind=crop', { cache: 'no-store' })
      if (!response.ok) throw Error()
      const { records } = await response.json()
      const latest = new Map<string, CropRecord>()
      for (const item of records as CropRecord[]) {
        if (item.scene_id && item.obs_date && Number.isFinite(item.ndvi_mean) && !latest.has(item.field_id)) latest.set(item.field_id, item)
      }
      const rows = fields.map(field => ({ id: field.id, name: field.name, areaHectares: field.area_ha ?? null, areaFeddan: field.area ?? null,
        ndvi: latest.get(field.id)?.ndvi_mean ?? null, moisture: null, lastUpdated: latest.get(field.id)?.obs_date ?? null }))
      const url = URL.createObjectURL(new Blob([JSON.stringify(rows, null, 2)], { type: 'application/json' }))
      const link = document.createElement('a')
      link.href = url
      link.download = 'field-summary.json'
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch { setExportFailed(true) } finally { setExporting(false) }
  }

  return <div className="mx-auto w-full max-w-7xl space-y-5">
    <h1 className="text-3xl font-bold">{ar ? 'خريطة الحقول' : 'Field map'}</h1>
    {error && <p role="alert">{ar ? 'تعذّر تحميل سجلات المزرعة. أعد تحميل الصفحة للمحاولة مرة أخرى.' : 'Farm records could not load. Reload the page to try again.'}</p>}
    {unknown && <p role="status">{ar ? 'الحقل المطلوب غير متاح في مساحة العمل.' : 'The requested field is unavailable in this workspace.'}</p>}
    {!!fields?.length && <label className="grid max-w-md gap-1.5 text-sm font-medium">
      {ar ? 'الحقل على الخريطة' : 'Field on the map'}
      <select className="min-h-11 w-full rounded-md border border-input bg-background px-3" value={selected?.id ?? ''} onChange={e => choose(e.target.value)}>
        {(fields.length > 1 || !selected) && <option value="">{ar ? 'عرض جميع الحدود' : 'Show all boundaries'}</option>}
        {fields.map(f => <option key={f.id} value={f.id}>{f.name || (ar ? 'حقل بلا اسم' : 'Unnamed field')}</option>)}
      </select>
    </label>}
    {fields === null && !error && <p role="status">{ar ? 'جارٍ تحميل حدود الحقول…' : 'Loading field boundaries…'}</p>}
    {fields?.length === 0 && firstFarm !== null && <div className="flex flex-wrap items-center gap-3">
      <p className="text-sm text-muted-foreground">{firstFarm
        ? (ar ? 'أضف مزرعتك، ثم ارسم أول حقل على الصور أو استورد حدوده.' : 'Add your farm, then draw your first field on the imagery or import its boundary.')
        : (ar ? 'ارسم حدود أول حقل على الصور أو استورد ملف الحدود.' : 'Draw your first field on the imagery or import its boundary file.')}</p>
      <Button asChild><Link href={firstFarm ? '/dashboard/farms/new?next=field' : '/dashboard/fields/new'}>{firstFarm
        ? (ar ? 'أضف مزرعة وارسم الحقل' : 'Add farm and draw field') : (ar ? 'ارسم حدود الحقل' : 'Draw field boundary')}</Link></Button>
    </div>}
    {selected && !selectedBoundary && <p role="status" className="text-sm">
      {ar ? 'لم تُحفظ حدود لهذا الحقل بعد. ' : 'This field has no saved boundary yet. '}
      <Link className="text-primary underline" href={'/dashboard/fields/' + encodeURIComponent(selected.id) + '/boundary'}>{ar ? 'ارسم الحدود' : 'Draw boundary'}</Link>
    </p>}
    <section className="min-w-0 space-y-4 rounded-xl border bg-card p-3 sm:p-5">
      {selectedBoundary && <div aria-label={ar ? 'طبقة الخريطة' : 'Map layer'} role="group" className="flex flex-wrap gap-2">
        <Button variant={mode === 'photo' ? 'default' : 'outline'} size="sm" aria-pressed={mode === 'photo'} onClick={() => setMode('photo')}>{ar ? 'صورة الحقل' : 'Field imagery'}</Button>
        <Button variant={mode === 'measurements' ? 'default' : 'outline'} size="sm" aria-pressed={mode === 'measurements'} onClick={() => setMode('measurements')}>{ar ? 'خريطة المؤشرات الملوّنة' : 'Field index map'}</Button>
      </div>}
      {mode === 'measurements' && selected && selectedBoundary && <MeasurementLayerControl
        reading={reading} index={index} onIndex={setIndex} fieldId={selected.id} ar={ar} />}
      <MapView footprints={unknown || (selected && !selectedBoundary) ? emptyFootprints : footprints} selectedFieldId={selectedBoundary ? selected.id : ''} onFieldSelect={choose}
        lang={language} showGeolocate={!selected} measurementOverlay={overlay} height="clamp(340px, 61svh, 680px)" />
    </section>
    {selected && <nav aria-label={ar ? 'الحقل المحدد' : 'Selected field'} className="flex flex-wrap gap-x-5 text-sm">
      <Link className="site-nav-link" href={observationHref('review', selected.id)}>{ar ? 'حالة الحقل' : 'Field condition'}</Link>
      <Link className="site-nav-link" href={withFieldId('/dashboard/crop-monitoring/new', selected.id)}>{ar ? 'سجّل ملاحظة' : 'Record a note'}</Link>
      <Link className="site-nav-link" href={'/dashboard/fields/' + encodeURIComponent(selected.id)}>{ar ? 'سجل الحقل' : 'Field record'}</Link>
    </nav>}
    {!!fields?.length && <Button variant="outline" disabled={exporting} onClick={exportSummary}>{ar ? 'تصدير ملخص الحقول' : 'Export field summary'}</Button>}
    {exportFailed && <p role="alert">{ar ? 'تعذّر تصدير الملخص. حاول مرة أخرى.' : 'The summary could not be exported. Try again.'}</p>}
  </div>
}
