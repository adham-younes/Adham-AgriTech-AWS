import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { describeFieldReading, type SpecialistReport } from '@/lib/ai/specialist-report';
import { observationHref } from '@/lib/domain/field-tools';

export function SpecialistReportView({ report }: { report: SpecialistReport }) {
  const ar = report.language === 'ar';
  const dates = new Intl.DateTimeFormat(report.language, { dateStyle: 'medium', timeZone: 'UTC' });
  const number = new Intl.NumberFormat(report.language, { maximumFractionDigits: 4 });
  const photos = report.sources.filter(source => source.kind === 'optical' || source.kind === 'radar');
  const dateOf = (id: string) => {
    const source = report.sources.find(item => item.id === id);
    return source ? dates.format(new Date(source.date)) : '';
  };
  function download() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'field-report.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return <article lang={report.language} dir={ar ? 'rtl' : 'ltr'} className="min-w-0 space-y-4 rounded-lg border bg-card p-4">
    <h3 className="font-semibold">{ar ? 'قراءات الحقل' : 'Field readings'}</h3>
    {report.findings.map(finding => {
      const source = report.sources.find(item => item.id === finding.sourceId);
      return <p key={finding.role} className="text-sm leading-6">{source ? describeFieldReading(source, report.language) : finding.description}</p>;
    })}
    {report.priorities.length > 0 && <section>
      <h4 className="font-medium">{ar ? 'في زيارتك القادمة' : 'On your next field walk'}</h4>
      <ul className="list-disc space-y-1 ps-5 text-sm leading-7">{report.priorities.map(item => <li key={item.role}>{item.action}</li>)}</ul>
    </section>}
    {report.comparisons.length > 0 && <section className="space-y-2 text-sm">
      <h4 className="font-medium">{ar ? 'التغير في متوسط الحقل' : 'Change in field averages'}</h4>
      {report.comparisons.map(item => <p key={item.metric}>
        <bdi>{item.metric} {number.format(item.difference)} {item.unit === 'index' ? '' : item.unit}</bdi>
        {' · '}{dateOf(item.previousId)} – {dateOf(item.latestId)}
      </p>)}
      <p className="text-muted-foreground">{ar ? 'قد تختلف المساحة الواضحة بين الصورتين.' : 'Clouds can leave different parts of the field visible on each date.'}</p>
    </section>}
    {report.fieldId && photos.length > 0 && <div className="flex flex-wrap gap-x-4">
      {photos.map(photo => <Link key={photo.id} className="inline-flex min-h-11 items-center text-sm text-primary underline"
        href={observationHref('history', report.fieldId ?? null) + '&observation_id=' + encodeURIComponent(photo.id)}>
        {photo.kind === 'radar' ? (ar ? 'رصد راداري' : 'Radar reading') : (ar ? 'صورة الحقل' : 'Field image')}
        {' · '}{dates.format(new Date(photo.date))}
      </Link>)}
    </div>}
    {report.unavailableRecords.length > 0 && <p className="text-sm text-muted-foreground">{ar ? 'تعذّر تحميل بعض سجلات الحقل عند إعداد هذا التقرير.' : 'Some field records were unavailable when this report was prepared.'}</p>}
    <Button variant="outline" onClick={download}>{ar ? 'تنزيل بيانات التقرير' : 'Download report data'}</Button>
  </article>;
}
