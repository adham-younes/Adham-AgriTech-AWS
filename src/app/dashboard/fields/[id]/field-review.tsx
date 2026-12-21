'use client';

import { use } from 'react';
import Link from 'next/link';
import { Satellite, NotebookPen, FileText } from 'lucide-react';
import { useTranslation } from '@/lib/i18n/use-language';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import type { FieldReviewData } from './field-review-data';
import { FieldImageryRefresh } from '@/components/field-observations/field-imagery-refresh';

export function FieldReview({
  fieldId,
  review,
  canWrite,
}: {
  fieldId: string;
  review: Promise<FieldReviewData>;
  canWrite: boolean;
}) {
  const data = use(review);
  const { language } = useTranslation();
  const ar = language === 'ar';
  const text = (arabic: string, english: string) => (ar ? arabic : english);
  const date = (iso: string) =>
    new Intl.DateTimeFormat(ar ? 'ar' : 'en', {
      dateStyle: 'medium',
      timeZone: 'UTC',
    }).format(new Date(iso));
  const { latest, previous } = data;
  const report = new URLSearchParams({
    type: 'field_review',
    field_id: fieldId,
  });
  const analysis = new URLSearchParams({
    kind: latest?.kind ?? 'optical',
    field_id: fieldId,
  });
  const measure = (n: number) =>
    n.toFixed(latest?.kind === 'radar' ? 2 : 3) +
    (latest?.kind === 'radar' ? ' dB' : '');
  return (
    <Card
      aria-labelledby='field-review-heading'
      className='min-w-0 gap-4 p-5 sm:p-6'
    >
      <div>
        <h2 id='field-review-heading' className='text-xl font-semibold'>
          {text('آخر قراءة', 'Latest reading')}
        </h2>
      </div>
      {latest ? (
        <>
          <dl className='grid min-w-0 gap-x-4 gap-y-3 text-sm sm:grid-cols-3'>
            <div>
              <dt className='text-muted-foreground'>
                {text('تاريخ الرصد', 'Observed on')}
              </dt>
              <dd className='mt-1 font-medium'>
                <time dateTime={latest.capturedAt}>
                  {date(latest.capturedAt)}
                </time>
              </dd>
            </div>
            <div>
              <dt className='text-muted-foreground'>
                {text('متوسط الحقل', 'Field mean')} · <bdi>{latest.metric}</bdi>
              </dt>
              <dd className='mt-1 text-lg font-semibold'>
                <bdi dir='ltr'>{measure(latest.value)}</bdi>
              </dd>
            </div>
            <div>
              <dt className='text-muted-foreground'>
                {text('نسبة الحقل المقاسة', 'Field area measured')}
              </dt>
              <dd className='mt-1 font-medium'>
                <bdi dir='ltr'>{(latest.coverage * 100).toFixed(1)}%</bdi>
              </dd>
            </div>
          </dl>
          <p className='min-w-0 text-sm text-muted-foreground'>
            {latest.kind === 'radar' ? text('رصد راداري للسطح', 'Surface radar observation') : text('صورة بصرية للحقل', 'Optical field image')}
          </p>
          {previous ? (
            <p className='rounded-md bg-muted/60 p-3 text-sm'>
              {text(
                'القراءة السابقة القابلة للمقارنة',
                'Previous comparable reading'
              )}{' '}
              ·{' '}
              <time dateTime={previous.capturedAt}>
                {date(previous.capturedAt)}
              </time>{' '}
              ·{' '}
              <bdi dir='ltr'>
                {previous.metric} {measure(previous.value)}
              </bdi>{' '}
              · {text('التغير', 'Change')}{' '}
              <bdi dir='ltr'>
                {latest.value > previous.value ? '+' : ''}
                {measure(latest.value - previous.value)}
              </bdi>
            </p>
          ) : (
            <p className='text-sm text-muted-foreground'>
              {text(
                'لا توجد قراءة سابقة من يوم آخر تستوفي شروط المقارنة.',
                'No reading from an earlier day meets the comparison criteria.'
              )}
            </p>
          )}
        </>
      ) : (
        <p role='status' className='text-sm text-muted-foreground'>
          {data.status === 'missing-boundary'
            ? text(
                'يلزم حفظ حدود صالحة للحقل قبل التحليل الفضائي.',
                'A valid saved boundary is required for satellite analysis.'
              )
            : data.status === 'unavailable'
              ? text(
                  'تعذرت قراءة سجل الرصد. أعد تحميل الصفحة للمحاولة.',
                  'The observation record could not be read. Reload to retry.'
                )
              : text(
                  'لم يُحفظ رصد يستوفي معايير الجودة للحدود الحالية.',
                  'No observation meeting the quality criteria has been saved for this boundary.'
                )}
        </p>
      )}
      {data.status !== 'missing-boundary' && <FieldImageryRefresh key={fieldId} fieldId={fieldId} fallbackId={data.optical?.observationId} fallbackDate={data.optical?.capturedAt} ar={ar} />}
      <div className='flex flex-wrap gap-2'>
        <Button asChild variant='outline'>
          <Link href={'/dashboard/fields/observations?' + new URLSearchParams({kind:'review',field_id:fieldId})}>
            {text('حالة الحقل', 'Field condition')}
          </Link>
        </Button>
        {data.status !== 'missing-boundary' && (
          <Button asChild>
            <Link href={'/dashboard/fields/observations?' + analysis}>
              <Satellite aria-hidden />
              {text('تحليل هذا الحقل', 'Analyze this field')}
            </Link>
          </Button>
        )}
        <Button asChild variant='outline'>
          <Link
            href={
              canWrite
                ? '/dashboard/crop-monitoring/new?field_id=' + fieldId
                : '/dashboard/crop-monitoring/' + fieldId
            }
          >
            <NotebookPen aria-hidden />
            {canWrite
              ? text('تسجيل زيارة ميدانية', 'Record a field visit')
              : text('عرض الزيارات الميدانية', 'View field visits')}
          </Link>
        </Button>
        <Button asChild variant='outline'>
          <Link href={'/dashboard/reports/new?' + report}>
            <FileText aria-hidden />
            {text('إعداد تقرير الحقل', 'Prepare field report')}
          </Link>
        </Button>
        {canWrite && (
          <Button asChild variant='outline'>
            <Link href={'/dashboard/fields/' + fieldId + '/boundary'}>
              {text('تعديل الحدود', 'Edit boundary')}
            </Link>
          </Button>
        )}
      </div>
    </Card>
  );
}
