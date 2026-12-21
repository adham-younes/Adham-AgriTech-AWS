'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { reviewLimitations, type FieldReview, type ReviewObservation } from '@/lib/reports/field-review';
import { isScoutingCategory, scoutingCategories } from '@/lib/scouting/visit';
import styles from './field-review-document.module.css';

export function FieldReviewDocument({ report, language }: { report: FieldReview; language: 'ar' | 'en' }) {
  const limits = report.limitations ?? reviewLimitations;
  const ar = language === 'ar';
  const l = (arabic: string, english: string) => ar ? arabic : english;
  const date = (value: string | null, withTime = false) => {
    if (!value || !Number.isFinite(Date.parse(value))) return '—';
    return new Intl.DateTimeFormat(ar ? 'ar-EG' : 'en-GB', {
      dateStyle: 'medium', ...(withTime && { timeStyle: 'short' }), timeZone: 'UTC',
    }).format(new Date(value));
  };
  const number = (value: number, digits: number) => value.toLocaleString(ar ? 'ar-EG' : 'en-GB', { maximumFractionDigits: digits });
  const provenance: Record<ReviewObservation['status'], string> = {
    measured: l('داخل حدود الحقل', 'Within the field boundary'),
    excluded_boundary: l('قياسات مستبعدة من حدود التقرير', 'Measurements excluded from the report boundary'),
    unsupported_processor: l('تعذّر تأكيد هذه القراءة القديمة', 'This earlier reading could not be verified'),
    unverified_result: l('تعذّر التحقق من المصدر أو جودة القراءة', 'Source or measurement quality could not be verified'),
  };
  const boundary = {
    matched: l('حدود مطابقة', 'Matching boundary'),
    different: l('حدود مختلفة', 'Different boundary'),
    unverified: l('حدود غير قابلة للتحقق', 'Unverified boundary'),
  };
  const sectionTitle = 'text-lg font-semibold text-foreground';
  const secondary = 'text-sm leading-6 text-muted-foreground';
  const row = 'space-y-2 border-b border-border py-3 last:border-0';
  return (
    <div className="space-y-3">
      {report.field_id && <Link className="inline-flex min-h-11 items-center text-primary underline print:hidden" href={'/dashboard/fields/observations?'+new URLSearchParams({kind:'review',field_id:report.field_id})}>
        {l('افتح حالة الحقل', 'Open field condition')}</Link>}
      <Button type="button" variant="outline" onClick={() => window.print()}>{l('طباعة التقرير أو حفظ PDF', 'Print or save PDF')}</Button>
      <article className={styles.report + ' space-y-6 rounded-xl border border-border bg-card p-4 sm:p-6'} dir={ar ? 'rtl' : 'ltr'} lang={language}>
        <header className="space-y-2">
          <h2 className="text-2xl font-semibold">{report.title}</h2>
          <p>{report.field} · {date(report.start)} — {date(report.end)}</p>
          <p className={secondary}>{l('أُنشئ في', 'Generated')} {date(report.generated_at, true)} UTC</p>
        </header>
        <section className="space-y-2">
          <h3 className={sectionTitle}>{l('صور الحقل وقراءاته', 'Field imagery and readings')} ({report.records.length})</h3>
          {!report.current_boundary_hash && <p className={secondary}>{l('لم تتوفر حدود صالحة للحقل وقت إنشاء التقرير.', 'A valid field boundary was unavailable when this report was generated.')}</p>}
          {!report.records.length && <p>{l('لا يوجد رصد فضائي محفوظ خلال الفترة.', 'No saved satellite observations in this period.')}</p>}
          <ul>{report.records.map((r, i) => <li key={r.id ?? i} className={row}>
            <h4 className="font-semibold">{date(r.captured_at, true)} UTC · {r.kind === 'radar' ? l('راداري', 'Radar') : r.kind === 'optical' ? l('بصري', 'Optical') : l('رصد', 'Observation')}</h4>
            {r.status !== 'measured' && <p className={secondary}>{provenance[r.status]} · {boundary[r.boundary]}</p>}
            {r.id && report.field_id && (r.kind === 'optical' || r.kind === 'radar') && <Link className="inline-flex min-h-11 items-center text-sm text-primary underline" href={'/dashboard/fields/observations?' + new URLSearchParams({kind:'history',field_id:report.field_id,observation_id:r.id})}>
              {r.kind === 'optical' ? l('افتح الصورة', 'Open image') : l('افتح الرصد', 'Open radar reading')}
            </Link>}
            {r.orbit && <p className={secondary}>{l('المدار', 'Orbit')} · {r.orbit === 'ascending' ? l('صاعد', 'Ascending') : l('هابط', 'Descending')}{r.relative_orbit !== undefined && <> · {l('المدار النسبي', 'Relative orbit')} {r.relative_orbit}</>}</p>}
            {r.measurements.length > 0 && <ul className="space-y-1">{r.measurements.map(m => <li key={m.name} className="text-sm">
              <bdi dir="ltr" className="font-medium">{m.name} {number(m.value, 3)}{m.unit === 'dB' ? ' dB' : ''}</bdi>
              {' · '}{l('تغطية صالحة', 'Valid coverage')} {number(m.coverage * 100, 1)}% · {number(m.valid_pixels, 0)} {l('بكسلًا صالحًا', 'valid pixels')}
              {m.resolution_m !== undefined && <> · {number(m.resolution_m, 0)} {l('م', 'm')}</>}
            </li>)}</ul>}
          </li>)}</ul>
          {report.records.some(r => r.kind === 'optical') && <p className={secondary}>{limits.optical[language]}</p>}
          {report.records.some(r => r.kind === 'radar') && <p className={secondary}>{limits.radar[language]}</p>}
        </section>
        {report.vegetation_log.length > 0 && <section className="space-y-2">
          <h3 className={sectionTitle}>{l('سجل الغطاء النباتي المرتبط بالحقل', 'Field-linked vegetation log')} ({report.vegetation_log.length})</h3>
          <p className={secondary}>{limits.legacy[language]}</p>
          <ul>{report.vegetation_log.map((v, i) => <li key={i} className={row}>
            <p className="font-medium">{date(v.obs_date)} · <bdi>{v.scene_id ? l('ملاحظة مرتبطة بصورة', 'Image-linked note') : l('سجل الحقل', 'Field record')}</bdi></p>
            <p><bdi dir="ltr">NDVI {v.ndvi_mean === null ? '—' : number(v.ndvi_mean, 3)} · EVI {v.evi_mean === null ? '—' : number(v.evi_mean, 3)}</bdi></p>
          </li>)}</ul>
        </section>}
        <section className="space-y-2">
          <h3 className={sectionTitle}>{l('زيارات المعاينة الميدانية', 'Field scouting visits')} ({report.field_scouting_notes.length})</h3>
          {!report.field_scouting_notes.length && <p>{l('لا توجد زيارات مسجلة خلال الفترة.', 'No scouting visits recorded in this period.')}</p>}
          <ul>{report.field_scouting_notes.map((visit, i) => <li key={i} className={row}>
            <h4 className="font-semibold">{date(visit.observed_on)}{isScoutingCategory(visit.category) && <> · {scoutingCategories[visit.category][language]}</>}</h4>
            <p dir="auto" className="whitespace-pre-wrap">{visit.note}</p>
            {visit.action_taken && <p className={secondary}>{l('الإجراء المسجّل', 'Action recorded')} · <bdi>{visit.action_taken}</bdi></p>}
            {visit.follow_up_on && <p className={secondary}>{l('تاريخ المتابعة', 'Follow-up date')} · {date(visit.follow_up_on)}</p>}
          </li>)}</ul>
        </section>
      </article>
    </div>
  );
}
