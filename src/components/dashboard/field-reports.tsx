'use client';

import { usePageField } from "@/components/dashboard/field-navigation"
import { useEffect, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { isFieldReview } from '@/lib/reports/field-review';
const FieldReviewDocument = dynamic(() => import('./field-review-document').then(module => module.FieldReviewDocument));
import { useRouter } from 'next/navigation';
import { FileText, Plus } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useTranslation } from '@/lib/i18n/use-language';

type Report = {
  field_id?: string;
  id: string;
  report_type: string;
  generated_at?: string;
  metadata?: { title?: string; count?: number };
  payload?: unknown;
};
const kinds: Record<string, [string, string]> = {
  field_review: ['صور الحقل وزياراته', 'Field imagery and visits'],
  scouting: ['ملاحظات المعاينة الميدانية', 'Field scouting notes'],
  observations: ['الرصد الموثق', 'Verified observations'],
  soil: ['عينات التربة', 'Soil samples'],
  irrigation: ['سجل الري', 'Irrigation log'],
  optical: ['سجل الغطاء النباتي', 'Vegetation index log'],
};
function download(value: unknown) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' })
  );
  const a = document.createElement('a');
  a.href = url;
  a.download = 'field-report.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function FieldReports({
  create = false,
  id,
}: {
  create?: boolean;
  id?: string;
}) {
  const { language } = useTranslation(),
    ar = language === 'ar';
  const l = (a: string, e: string) => (ar ? a : e);
  const router = useRouter();
  const [reports, setReports] = useState<Report[]>([]),
    [fields, setFields] = useState<{ id: string; name: string }[]>([]);
  const [pending, setPending] = useState(true),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [local, setLocal] = useState<unknown>(null);
  const [requestedField, setRequestedField] = useState('');
  const [requestedType, setRequestedType] = useState('field_review');
  const [period, setPeriod] = useState({ start: '', end: '' });
  const [requestId, setRequestId] = useState('');
  useEffect(() => {
    const c = new AbortController();
    setPending(true);
    setError('');
    setLocal(null);
    setRequestId(crypto.randomUUID());
    const params = new URLSearchParams(location.search);
    setRequestedField(params.get('field_id') ?? '');
    const today = new Date();
    const monthAgo = new Date(today.getTime() - 29 * 86400000);
    setPeriod({
      start: params.get('start') ?? monthAgo.toISOString().slice(0, 10),
      end: params.get('end') ?? today.toISOString().slice(0, 10),
    });
    const reportType = params.get('type');
    setRequestedType(
      reportType && Object.prototype.hasOwnProperty.call(kinds, reportType)
        ? reportType
        : 'field_review'
    );
    fetch(
      create
        ? '/api/fields'
        : '/api/field-reports' + (id ? '?id=' + encodeURIComponent(id) : ''),
      { signal: c.signal, cache: 'no-store' }
    )
      .then(async res => {
        if (!res.ok) throw Error(String(res.status));
        return res.json();
      })
      .then(data => {
        if (c.signal.aborted) return;
        if (create) setFields(data.fields);
        else setReports(id ? [data.report] : data.reports);
      })
      .catch(e => {
        if (!c.signal.aborted) setError(e.message);
      })
      .finally(() => {
        if (!c.signal.aborted) setPending(false);
      });
    return () => c.abort();
  }, [create, id]);
  usePageField(pending ? undefined : create ? (requestedField ? fields.find(f => f.id === requestedField)?.id ?? null : fields[0]?.id) : id ? reports[0]?.field_id : null);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError('');
    setLocal(null);
    try {
      const res = await fetch('/api/field-reports', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...data, id: requestId }),
        }),
        result = await res.json();
      if (!res.ok) throw Error(result.error || 'failed');
      if (result.id) {
        router.push('/dashboard/reports/' + result.id);
        return;
      }
      setLocal(result.report);
      setRequestId(crypto.randomUUID());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'failed');
    } finally {
      setBusy(false);
    }
  }
  const label = 'block space-y-2';
  return (
    <div className='space-y-6'>
      <header className='flex flex-wrap items-start justify-between gap-4'>
        <div>
          <h1 className='text-3xl font-bold text-primary sm:text-4xl'>
            {create
              ? l('إنشاء تقرير', 'Create report')
              : id ? l('تقرير الحقل', 'Field report') : l('تقارير الحقول', 'Field reports')}
          </h1>
          {create && <p className='mt-2 text-muted-foreground'>
            {l(
              'تقارير الحقول من السجلات المحفوظة خلال الفترة المختارة.',
              'Field reports include saved records and manual scouting notes from the selected dates.'
            )}
          </p>}
        </div>
        <div className='flex flex-wrap gap-2'>
          {!create && !id && (
            <Button asChild>
              <Link href='/dashboard/reports/new'>
                <Plus />
                {l('إنشاء تقرير', 'Create report')}
              </Link>
            </Button>
          )}
          {(create || id) && (
            <Button asChild variant='outline'>
              <Link href='/dashboard/reports'>
                {l('كل التقارير', 'All reports')}
              </Link>
            </Button>
          )}
          {!id && !create && <Button asChild variant='outline'>
            <Link href='/dashboard/reports/revenue'>
              {l('فواتير المزرعة', 'Workspace invoices')}
            </Link>
          </Button>}
        </div>
      </header>
      {error && (
        <p role='alert'>
          {error === 'NO_RECORDS_IN_PERIOD'
            ? l(
                'لا توجد سجلات لهذا الحقل خلال الفترة.',
                'No records for this field in the selected period.'
              )
            : error === 'SELECT_SHORTER_PERIOD'
              ? l('اختر فترة أقصر.', 'Select a shorter period.')
              : l(
                  'تعذر إكمال الطلب. راجع الصلاحية والفترة.',
                  'Request unavailable. Check access and the date range.'
                )}
        </p>
      )}
      {pending ? (
        <p role='status'>{l('جارٍ التحميل…', 'Loading…')}</p>
      ) : create ? (
        <div className='space-y-5'>
        <Card className='glass-card max-w-2xl p-6'>
          {fields.length ? (
            <form
              className='space-y-4'
              onSubmit={submit}
              onChange={() => {
                setRequestId(crypto.randomUUID());
                setLocal(null);
              }}
            >
              <fieldset disabled={busy} className="min-w-0 space-y-4">
              <label className={label}>
                <span>{l('عنوان التقرير', 'Report title')}</span>
                <Input name='title' required maxLength={140} />
              </label>
              <label className={label}>
                <span>{l('الحقل', 'Field')}</span>
                <select
                  name='field_id'
                  onChange={event => setRequestedField(event.target.value)}
                  defaultValue={
                    fields.some(field => field.id === requestedField)
                      ? requestedField
                      : requestedField ? '' : fields[0]?.id
                  }
                  required
                  className='w-full rounded-md border bg-background p-2'
                >
                  <option value="" disabled>{l('اختر حقلًا من مساحة العمل', 'Choose a field in this workspace')}</option>
                  {fields.map(f => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className={label}>
                <span>{l('نوع التقرير', 'Report type')}</span>
                <select
                  name='type'
                  defaultValue={requestedType}
                  className='w-full rounded-md border bg-background p-2'
                >
                  {Object.entries(kinds).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v[ar ? 0 : 1]}
                    </option>
                  ))}
                </select>
              </label>
              <div className='grid gap-4 sm:grid-cols-2'>
                {(['start', 'end'] as const).map(k => (
                  <label className={label} key={k}>
                    <span>
                      {k === 'start' ? l('من', 'From') : l('إلى', 'To')}
                    </span>
                    <Input required name={k} type='date' defaultValue={period[k]} />
                  </label>
                ))}
              </div>
              </fieldset>
              <Button type='submit' disabled={busy}>
                {busy
                  ? l('جارٍ التجهيز…', 'Preparing…')
                  : l('إنشاء التقرير', 'Generate report')}
              </Button>
            </form>
          ) : (
            !error && (
              <Link
                href='/dashboard/fields/new'
                className='text-primary underline'
              >
                {l('أضف حقلًا أولًا', 'Add a field first')}
              </Link>
            )
          )}
          {local != null && (
            <div className='mt-4 space-y-2'>
              <p role='status'>
                {l(
                  'التقرير جاهز للتنزيل. لم تتم أرشفته في مساحة العمل.',
                  'Your report is ready to download. Workspace archival was unavailable.'
                )}
              </p>
              <Button onClick={() => download(local)}>
                {l('تنزيل JSON', 'Download JSON')}
              </Button>
            </div>
          )}
        </Card>
        {isFieldReview(local) && <FieldReviewDocument report={local} language={language} />}
        </div>
      ) : !reports.length && !error ? (
        <Card className='glass-card p-10 text-center'>
          <FileText className='mx-auto mb-2 text-primary' />
          {l('لا توجد تقارير مؤرشفة.', 'No archived reports.')}
        </Card>
      ) : (
        <div className={id ? 'space-y-4' : 'grid gap-4 md:grid-cols-2'}>
          {reports.map(r => (
            <Card key={r.id} className='glass-card space-y-3 p-5'>
              {(!id || !isFieldReview(r.payload)) && <h2 className='font-semibold'>
                {r.metadata?.title ||
                  kinds[r.report_type]?.[ar ? 0 : 1] ||
                  r.report_type}
              </h2>}
              {(!id || !isFieldReview(r.payload)) && r.generated_at && (
                <p className='text-sm text-muted-foreground'>
                  {new Date(r.generated_at).toLocaleDateString(
                    ar ? 'ar-EG' : 'en-US'
                  )}
                </p>
              )}
              {!id && r.metadata?.count != null && (
                <p>
                  {l('عدد السجلات', 'Record count')} · {r.metadata.count}
                </p>
              )}
              {id ? (
                r.payload != null ? (
                  <Button onClick={() => download(r.payload)}>
                    {l('تنزيل JSON', 'Download JSON')}
                  </Button>
                ) : (
                  <p>
                    {l(
                      'محتوى التقرير غير متاح للتنزيل هنا.',
                      'Report content is unavailable for download here.'
                    )}
                  </p>
                )
              ) : (
                <Link
                  className='text-primary underline'
                  href={'/dashboard/reports/' + r.id}
                >
                  {l('عرض التقرير', 'View report')}
                </Link>
              )}
              {id && isFieldReview(r.payload) && <FieldReviewDocument report={r.payload} language={language} />}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
