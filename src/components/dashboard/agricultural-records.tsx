'use client';

import { usePageField } from "@/components/dashboard/field-navigation"
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Activity,
  ArrowLeft,
  ClipboardList,
  Droplets,
  Leaf,
  Plus,
  Satellite,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useTranslation } from '@/lib/i18n/use-language';

import { ScoutingFollowUpFields, ScoutingVisitDetails } from './scouting-visit-details';
import type { ScoutingDetails } from '@/lib/scouting/visit';
import { isAnalysisIndex } from '@/lib/geospatial/index-catalog';

type Kind = 'soil' | 'crop' | 'irrigation';
type Mode = 'list' | 'new' | 'detail';
type Field = { id: string; name: string };
type RecordData = ScoutingDetails & { id?: string; field_id: string; [key: string]: unknown };
const definitions = {
  soil: {
    path: '/dashboard/soil-analysis',
    title: ['تحليل التربة', 'Soil analysis'],
    add: ['تسجيل عينة مخبرية', 'Record a lab sample'],
    icon: Leaf,
    kind: 'soil',
  },
  crop: {
    path: '/dashboard/crop-monitoring',
    title: ['مراقبة المحاصيل', 'Crop monitoring'],
    add: ['تسجيل معاينة ميدانية', 'Record a field scouting note'],
    icon: Activity,
    kind: 'optical',
  },
  irrigation: {
    path: '/dashboard/irrigation',
    title: ['الري', 'Irrigation'],
    add: ['تسجيل عملية ري', 'Record irrigation'],
    icon: Droplets,
    kind: 'weather',
  },
};
const columns = {
  soil: [
    ['ph', 'الأس الهيدروجيني', 'pH'],
    ['ec_ds_m', 'التوصيل الكهربائي (dS/m)', 'Electrical conductivity (dS/m)'],
    ['om_pct', 'المادة العضوية (%)', 'Organic matter (%)'],
  ],
  irrigation: [
    ['volume_liters', 'كمية المياه (لتر)', 'Volume (liters)'],
    ['source', 'المصدر', 'Source'],
    ['notes', 'ملاحظات', 'Notes'],
  ],
  crop: [
    ['ndvi_mean', 'متوسط NDVI', 'Mean NDVI'],
    ['evi_mean', 'متوسط EVI', 'Mean EVI'],
    ['data_source', 'مصدر البيانات', 'Source'],
  ],
};

async function read(url: string, init?: RequestInit) {
  const response = await fetch(url, { ...init, cache: 'no-store' });
  if (!response.ok) {
    const result = await response.json().catch(() => ({}));
    throw new Error(result.error === 'SCOUTING_DETAILS_UNAVAILABLE' ? result.error : String(response.status));
  }
  return response.json();
}

export function AgriculturalRecords({
  kind,
  mode = 'list',
  id,
}: {
  kind: Kind;
  mode?: Mode;
  id?: string;
}) {
  const { language } = useTranslation();
  const ar = language === 'ar';
  const locale = ar ? 'ar-EG' : 'en-US';
  const l = (arabic: string, english: string) => (ar ? arabic : english);
  const config = definitions[kind];
  const col =
    mode === 'detail' && kind === 'soil'
      ? [
          ...columns.soil,
          ['n', 'النيتروجين (الوحدة غير مسجلة)', 'Nitrogen (unit unrecorded)'],
          ['p', 'الفوسفور (الوحدة غير مسجلة)', 'Phosphorus (unit unrecorded)'],
          ['k', 'البوتاسيوم (الوحدة غير مسجلة)', 'Potassium (unit unrecorded)'],
        ]
      : columns[kind];
  const idx = ar ? 0 : 1;
  const router = useRouter();
  const [fields, setFields] = useState<Field[]>([]);
  const [records, setRecords] = useState<RecordData[]>([]);
  const [scouting, setScouting] = useState<RecordData[]>([]);
  const [scoutingError, setScoutingError] = useState(false);
  const [followUpsOnly, setFollowUpsOnly] = useState(false);
  const [requestedCropField, setRequestedCropField] = useState('');
  const [imageryPoint, setImageryPoint] = useState('');
  const [selected, setSelected] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  usePageField(loading ? undefined : mode === "new" ? selected : mode === "detail" ? records[0]?.field_id ?? requestedCropField : requestedCropField || null);
  const [saving, setSaving] = useState(false);
  const [date, setDate] = useState('');
  useEffect(() => {
    const now = new Date();
    setDate(
      new Date(now.getTime() - now.getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, kind === 'irrigation' ? 16 : 10)
    );
    const controller = new AbortController();
    setLoading(true);
    setError('');
    setRecords([]);
    setScouting([]);
    setScoutingError(false);
    setFollowUpsOnly(false);
    const requested = kind === 'crop' && mode === 'detail'
      ? id : new URLSearchParams(location.search).get('field_id');
    const cropField = kind === 'crop' ? requested || '' : '';
    setRequestedCropField(cropField);
    const point = new URLSearchParams(location.search);
    const index = point.get('index'), latitude = point.get('lat'), longitude = point.get('lng');
    const earlier = point.get('earlier'), later = point.get('later');
    const datePattern = /^\d{4}-\d{2}-\d{2}$/;
    const coordinate = /^-?\d{1,3}(?:\.\d{1,6})?$/;
    const valid = cropField && mode === 'new' && isAnalysisIndex(index) && latitude && longitude
      && coordinate.test(latitude) && coordinate.test(longitude) && Math.abs(Number(latitude)) <= 90 && Math.abs(Number(longitude)) <= 180
      && earlier && later && datePattern.test(earlier) && datePattern.test(later) && earlier < later;
    setImageryPoint(valid ? `${index} · ${earlier} → ${later} · ${latitude}, ${longitude}` : '');
    setFields([]);
    setSelected('');
    const query = new URLSearchParams({ kind });
    if (id) query.set(kind === 'crop' ? 'field_id' : 'id', id);
    if (cropField) query.set('field_id', cropField);
    const init = { signal: controller.signal };
    if (kind === 'crop' && mode !== 'new') {
      const params = new URLSearchParams({ kind: 'scouting' });
      if (cropField) params.set('field_id', cropField);
      read('/api/field-records?' + params, init)
        .then(data => {
          if (!controller.signal.aborted) setScouting(data.records);
        })
        .catch(() => {
          if (!controller.signal.aborted) setScoutingError(true);
        });
    }
    Promise.all([
      read('/api/fields', init),
      mode === 'new'
        ? Promise.resolve({ records: [] })
        : read('/api/field-records?' + query, init),
    ])
      .then(([f, r]) => {
        if (!Array.isArray(f.fields) || !Array.isArray(r.records))
          throw Error('schema');
        setFields(f.fields);
        setRecords(r.records);
        const matching = f.fields.find((row: Field) => row.id === requested);
        setSelected(matching?.id ?? (cropField ? '' : f.fields[0]?.id ?? ''));
      })
      .catch(reason => {
        if (!controller.signal.aborted) setError(reason.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [kind, mode, id]);

  function observations(fieldId?: string) {
    const query = new URLSearchParams({ kind: config.kind });
    if (fieldId) query.set('field_id', fieldId);
    return '/dashboard/fields/observations?' + query;
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || !selected) return;
    const data = new FormData(event.currentTarget);
    const payload: Record<string, unknown> = { kind, field_id: selected };
    if (kind === 'crop') {
      payload.kind = 'scouting';
      payload.observed_on = date;
      payload.note = String(data.get('note') ?? '').trim();
      if (imageryPoint && requestedCropField === selected) payload.note += '\n' + imageryPoint;
      for (const key of ['category', 'action_taken', 'follow_up_on']) {
        const value = String(data.get(key) ?? '').trim();
        if (value) payload[key] = value;
      }
    } else if (kind === 'soil') {
      payload.sample_date = date;
      for (const key of ['ph', 'ec_ds_m', 'om_pct']) {
        if (data.get(key) !== '') payload[key] = Number(data.get(key));
      }
    } else {
      payload.ts = new Date(date).toISOString();
      payload.volume_liters = Number(data.get('volume_liters'));
      payload.notes = String(data.get('notes') ?? '');
    }
    setSaving(true);
    setError('');
    try {
      const entry = await read('/api/field-records', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      router.push(config.path + '/' + (kind === 'crop' ? selected : entry.id));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'save');
      setSaving(false);
    }
  }
  const info =
    kind === 'soil'
      ? l(
          'العينات المخبرية منفصلة عن تقديرات التربة الإقليمية.',
          'Lab measurements are stored separately from regional soil estimates.'
        )
      : kind === 'irrigation'
        ? l(
            'سجّل تاريخ الرية وكمية الماء التي وصلت للحقل.',
            'Record when you irrigated and how much water reached the field.'
          )
        : l(
            'دوّن ما وجدته عند فحص النباتات في الحقل.',
            'Note what you found when you inspected the crop.'
          );
  const filtered =
    mode === 'list' && kind === 'crop'
      ? records.filter(
          (r, i) =>
            records.findIndex(other => other.field_id === r.field_id) === i
        )
      : records;
  const dateFormatter = new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    ...(kind === 'irrigation'
      ? { timeStyle: 'short' as const }
      : { timeZone: 'UTC' }),
  });
  function shownDate(row: RecordData) {
    const value = row.sample_date ?? row.ts ?? row.obs_date;
    const parsed = Date.parse(String(value ?? ''));
    return Number.isFinite(parsed) ? dateFormatter.format(parsed) : '—';
  }
  return (
    <div className='space-y-6'>
      <header className='flex flex-wrap items-start justify-between gap-4'>
        <div>
          {mode !== 'list' && (
            <Link
              className='mb-2 inline-flex items-center gap-2 text-primary'
              href={config.path}
            >
              <ArrowLeft className='h-4 w-4 rtl:rotate-180' />
              {config.title[idx]}
            </Link>
          )}
          <h1 className='text-3xl font-bold text-primary sm:text-4xl'>
            {mode === 'new' ? config.add[idx] : config.title[idx]}
          </h1>
          {mode === 'new' && <p className='mt-2 max-w-2xl text-sm text-muted-foreground'>{info}</p>}
        </div>
        <div className='flex flex-wrap gap-2'>
          {(mode === 'list' || (kind === 'crop' && mode === 'detail')) && (
            <Button asChild>
              <Link
                href={
                  config.path +
                  '/new' +
                  (requestedCropField
                    ? '?field_id=' + encodeURIComponent(requestedCropField)
                    : '')
                }
              >
                <Plus />
                {config.add[idx]}
              </Link>
            </Button>
          )}
          <Button asChild variant='outline'>
            <Link
              href={observations(
                mode === 'detail' && kind === 'crop'
                  ? id
                  : mode === 'detail'
                    ? records[0]?.field_id
                    : selected || undefined
              )}
            >
              <Satellite />
              {kind === 'soil'
                ? l('تقديرات التربة', 'Modeled soil')
                : kind === 'irrigation'
                  ? l('طقس الحقل', 'Field weather')
                  : l('الرصد الموثق', 'Verified observations')}
            </Link>
          </Button>
        </div>
      </header>
      {error && (
        <p
          role='alert'
          className='rounded-xl border border-destructive/40 p-4 text-sm'
        >
          {error === 'SCOUTING_DETAILS_UNAVAILABLE'
            ? l('تعذر حفظ تفاصيل المتابعة. تظل مدخلاتك هنا لتعيد المحاولة.', 'Follow-up details could not be saved. Your entries are still here to retry.')
            : error === '403'
            ? l('مساحة العمل للقراءة فقط.', 'This workspace is read-only.')
            : error === '400' && kind === 'crop'
              ? l('تحقق من نص المعاينة وتاريخها. يجب أن يكون موعد المتابعة في يوم المعاينة أو بعده.', 'Check the note and visit date. The follow-up must be on or after the visit.')
              : error === '400'
              ? l(
                  'تحقق من التاريخ وأدخل قياسًا صالحًا واحدًا على الأقل.',
                  'Check the date and enter at least one valid measurement.'
                )
              : error === '404'
                ? l(
                    'السجل غير موجود في مساحة العمل.',
                    'This record was not found in your workspace.'
                  )
                : l(
                    'تعذّر إكمال الطلب. حاول مجددًا.',
                    'The request could not be completed. Please retry.'
                  )}
        </p>
      )}
      {kind === 'crop' && mode !== 'new' && !loading && (
        <section className='space-y-3' aria-labelledby='scouting-heading'>
          <h2 id='scouting-heading' className='text-xl font-semibold'>
            {l('المعاينات الميدانية', 'Field scouting notes')}
          </h2>
          {scouting.some(note => note.follow_up_on) && <label className="inline-flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" checked={followUpsOnly} onChange={event => setFollowUpsOnly(event.target.checked)} />
            {l('المعاينات التي لها موعد متابعة', 'Visits with a follow-up date')}
          </label>}
          {scoutingError ? (
            <p role='alert'>
              {l(
                'تعذر تحميل المعاينات.',
                'Scouting notes could not be loaded.'
              )}
            </p>
          ) : !scouting.length ? (
            <p className='text-sm text-muted-foreground'>
              {l(
                'لا توجد معاينات ميدانية مسجلة.',
                'No manual scouting notes have been recorded.'
              )}
            </p>
          ) : (
            (followUpsOnly
              ? scouting.filter(note => note.follow_up_on).sort((a, b) => String(a.follow_up_on).localeCompare(String(b.follow_up_on)))
              : scouting).map(note => (
              <Card key={note.id} className='glass-card space-y-2 p-4'>
                <div className='flex flex-wrap justify-between gap-2'>
                  <Link
                    href={config.path + '/' + note.field_id}
                    className='text-primary underline'
                  >
                    {fields.find(f => f.id === note.field_id)?.name ??
                      l('الحقل', 'Field')}
                  </Link>
                  <time
                    dateTime={String(note.observed_on)}
                    className='text-sm text-muted-foreground'
                  >
                    {dateFormatter.format(
                      new Date(String(note.observed_on) + 'T00:00:00Z')
                    )}
                  </time>
                </div>
                <p className='whitespace-pre-wrap break-words' dir='auto'>
                  {String(note.note)}
                </p>
                <ScoutingVisitDetails visit={note} language={language} />
              </Card>
            ))
          )}
          <Link
            className='inline-flex text-sm text-primary underline'
            href={
              '/dashboard/reports/new?' +
              new URLSearchParams({
                type: 'scouting',
                ...(requestedCropField ? { field_id: requestedCropField } : {}),
              })
            }
          >
            {l('تصدير تقرير معاينة', 'Export scouting report')}
          </Link>
          <h2 className='pt-3 text-xl font-semibold'>
            {l(
              'مؤشرات الغطاء النباتي الفضائية',
              'Satellite vegetation indices'
            )}
          </h2>
        </section>
      )}
      {loading ? (
        <p role='status'>{l('جارٍ تحميل السجلات…', 'Loading records…')}</p>
      ) : mode === 'new' ? (
        <Card className='glass-card max-w-2xl border-primary/20'>
          <CardHeader>
            <CardTitle>{config.add[idx]}</CardTitle>
          </CardHeader>
          <CardContent>
            {fields.length ? (
              <form className='space-y-5' onSubmit={save}>
                <div>
                  <Label htmlFor='record-field'>{l('الحقل', 'Field')}</Label>
                  <select
                    id='record-field'
                    className='mt-1 block w-full rounded-md border bg-background p-2'
                    value={selected}
                    required
                    onChange={e => setSelected(e.target.value)}
                  >
                    {!selected && <option value="">{l('اختر حقلًا من مساحة العمل', 'Choose a field in this workspace')}</option>}
                    {fields.map(f => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <Label htmlFor='record-date'>
                    {kind === 'soil'
                      ? l('تاريخ أخذ العينة', 'Sample date')
                      : kind === 'crop'
                        ? l('تاريخ المعاينة', 'Scouting date')
                        : l('وقت الري الفعلي', 'Time water was applied')}
                  </Label>
                  <Input
                    id='record-date'
                    type={kind === 'irrigation' ? 'datetime-local' : 'date'}
                    required
                    value={date}
                    onChange={e => setDate(e.target.value)}
                  />
                </div>
                {kind === 'crop' && (
                  <div>
                    <Label htmlFor='note'>
                      {l(
                        'الأعراض والملاحظات الميدانية',
                        'Symptoms and field observations'
                      )}
                    </Label>
                    {imageryPoint && selected === requestedCropField && <p className="my-2 text-sm text-muted-foreground">
                      {l('نقطة المعاينة المختارة من مقارنة الصور', 'Scouting point selected from the image comparison')} · <bdi>{imageryPoint}</bdi>
                    </p>}
                    <textarea
                      required
                      maxLength={imageryPoint && selected === requestedCropField ? 1499 - imageryPoint.length : 1500}
                      id='note'
                      name='note'
                      rows={5}
                      className='mt-1 w-full rounded-lg border bg-background p-3'
                    />
                  </div>
                )}
                {kind === 'crop' && <ScoutingFollowUpFields language={language} observedOn={date} />}
                {(kind === 'soil'
                  ? col
                  : kind === 'irrigation'
                    ? col.slice(0, 1)
                    : []
                ).map(([key, a, e]) => (
                  <div key={key}>
                    <Label htmlFor={key}>{l(a, e)}</Label>
                    <Input
                      id={key}
                      name={key}
                      type='number'
                      step='any'
                      min='0'
                      max={
                        key === 'ph' ? 14 : key === 'om_pct' ? 100 : undefined
                      }
                      required={kind === 'irrigation'}
                    />
                  </div>
                ))}
                {kind === 'irrigation' && (
                  <div>
                    <Label htmlFor='notes'>{l('ملاحظات', 'Notes')}</Label>
                    <Input id='notes' name='notes' maxLength={1000} />
                  </div>
                )}
                <Button disabled={saving} type='submit'>
                  {kind === 'crop'
                    ? l('حفظ المعاينة', 'Save scouting note')
                    : l('حفظ السجل', 'Save record')}
                </Button>
              </form>
            ) : (
              !error && (
                <Link
                  className='text-primary underline'
                  href='/dashboard/fields/new'
                >
                  {l('أضف حقلًا أولًا', 'Add a field first')}
                </Link>
              )
            )}
          </CardContent>
        </Card>
      ) : !error && !filtered.length ? (
        <Card className='glass-card px-6 py-12 text-center'>
          <ClipboardList className='mx-auto h-8 w-8 text-primary' />
          <p className='mt-3'>
            {l(
              'لا توجد سجلات متاحة هنا بعد.',
              'No records are available here yet.'
            )}
          </p>
        </Card>
      ) : (
        <div className='grid gap-4 md:grid-cols-2'>
          {filtered.map((row, i) => (
            <Card
              key={String(row.id || row.field_id + ':' + i)}
              className='glass-card border-primary/20'
            >
              <CardHeader>
                <CardTitle className='flex gap-2'>
                  <config.icon className='h-5 w-5 text-primary' />
                  {fields.find(f => f.id === row.field_id)?.name ??
                    l('سجل ميداني', 'Field record')}
                </CardTitle>
                <p className='text-xs text-muted-foreground'>
                  {shownDate(row)}
                </p>
              </CardHeader>
              <CardContent className='space-y-4'>
                <dl className='grid grid-cols-2 gap-3'>
                  {col.map(([key, a, e]) => (
                    <div key={key}>
                      <dt className='text-xs text-muted-foreground'>
                        {l(a, e)}
                      </dt>
                      <dd className='break-words text-sm'>
                        {row[key] == null || row[key] === ''
                          ? '—'
                          : String(row[key])}
                      </dd>
                    </div>
                  ))}
                </dl>
                {mode === 'list' && (
                  <Link
                    className='text-sm text-primary underline'
                    href={config.path + '/' + (row.id || row.field_id)}
                  >
                    {l('عرض التفاصيل', 'View details')}
                  </Link>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
