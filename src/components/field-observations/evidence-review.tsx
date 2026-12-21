'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import {
  PageTitle,
  StatusMessage,
  useArabic,
  jsonRequest,
  inputClass,
  humanError,
  useFieldAddress,
} from './shared';
import type { FieldReviewData } from '@/app/dashboard/fields/[id]/field-review-data';
import { observationHref } from '@/lib/domain/field-tools';
import type { SpecialistReport } from '@/lib/ai/specialist-report';
import dynamic from 'next/dynamic';
const SpecialistReportView = dynamic(() => import('./specialist-report-view').then(m => m.SpecialistReportView));
type AdvisorResult = {
  answer: string;
  provider: string;
  model: string;
  report: SpecialistReport;
};
type Field = { id: string; name: string; hasGeometry: boolean };
const readingMeaning: Record<string, readonly [string, string]> = {
  NDVI: ['تصف هذه القراءة مدى اخضرار الغطاء النباتي وقت التصوير.', 'This reading describes how green the vegetation appeared when the image was taken.'],
  EVI: ['تصف هذه القراءة اخضرار الغطاء النباتي مع تقليل أثر التربة الظاهرة بين النباتات.', 'This reading describes vegetation greenness while reducing the influence of exposed soil between plants.'],
  NDRE: ['تستجيب هذه القراءة للكلوروفيل في الغطاء النباتي، وتتأثر بنوع المحصول ومرحلة نموه.', 'This reading responds to chlorophyll in the canopy and varies with the crop and its growth stage.'],
  NDMI: ['تستجيب هذه القراءة للماء في الغطاء النباتي. قياس رطوبة الجذور يحتاج إلى فحص التربة.', 'This reading responds to water in the vegetation. Root-zone moisture requires a soil measurement.'],
  VV: ['تقيس هذه القراءة صدى الرادار من الحقل، ويتأثر بخشونة السطح وبلله والغطاء النباتي.', 'This measures the radar return from the field, which varies with surface roughness, wetness and vegetation.'],
};

function SaveReview({ answer, fieldName, question, language }: {
  answer: string; fieldName: string; question: string; language: 'en' | 'ar';
}) {
  const ar = language === 'ar';
  const [entry, setEntry] = useState('');
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  async function save() {
    setSaving(true);
    setFailed(false);
    try {
      const data = await jsonRequest<{ entry: { id: string } }>('/api/ai-assistant/history', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: fieldName + ' · ' + question, response: answer, language }),
      });
      setEntry(data.entry.id);
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }
  return <div className="space-y-2">
    {entry ? <Link className="text-primary underline" href={'/dashboard/ai-assistant/history/' + entry}>
      {ar ? 'افتح التفسير المحفوظ' : 'Open saved interpretation'}
    </Link> : <Button type="button" variant="outline" disabled={saving} onClick={save}>
      {saving ? (ar ? 'جارٍ الحفظ…' : 'Saving…') : (ar ? 'احفظ الإجابة' : 'Save answer')}
    </Button>}
    {failed && <StatusMessage error>{ar ? 'تعذّر الحفظ. يمكنك إعادة المحاولة.' : 'Saving failed. Please try again.'}</StatusMessage>}
  </div>;
}

type Condition = {
  reading: FieldReviewData;
  interpretation: { status: 'ready'; report: SpecialistReport; capturedAt: string; observationId: string } | { status: 'none' | 'pending' | 'unavailable' };
};

function AskAboutField({ field, ar }: { field: Field; ar: boolean }) {
  const [question, setQuestion] = useState('');
  const [result, setResult] = useState<AdvisorResult>();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const language = ar ? 'ar' : 'en';
  const prompt = question.trim() || (ar ? 'ما الذي يستحق الفحص في هذا الحقل بناءً على القياسات المحفوظة؟' : 'What should I check in this field based on its saved measurements?');
  async function ask(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true); setFailed(false); setResult(undefined);
    try {
      const answer = await jsonRequest<AdvisorResult>('/api/mvp-advisor', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ field_id: field.id, language, question: prompt }),
      });
      if (answer.report.fieldId !== field.id || answer.report.language !== language) throw Error();
      setResult(answer);
    } catch { setFailed(true); } finally { setBusy(false); }
  }
  return <section className="rounded-xl border bg-card px-4">
    <h2 className="py-3 font-medium">{ar ? 'اسأل عن هذا الحقل' : 'Ask about this field'}</h2>
    <form onSubmit={ask} className="space-y-3 border-t py-4">
      <Label htmlFor="advisor-question">{ar ? 'سؤالك (اختياري)' : 'Your question (optional)'}</Label>
      <textarea id="advisor-question" className="min-h-20 w-full rounded-md border border-input bg-background p-3 text-sm"
        value={question} maxLength={1200} disabled={busy} onChange={e => { setQuestion(e.target.value); setResult(undefined); setFailed(false); }}
        placeholder={ar ? 'ما الذي أراجعه عند زيارة الحقل؟' : 'What should I look for on my next visit?'} />
      <Button disabled={busy || (question.trim().length > 0 && question.trim().length < 3)}>
        {busy ? (ar ? 'جارٍ إعداد الإجابة…' : 'Preparing your answer…') : (ar ? 'اسأل' : 'Ask')}
      </Button>
    </form>
    {failed && <StatusMessage error>{ar ? 'تعذّر إعداد الإجابة الآن. حاول مرة أخرى.' : 'Your answer could not be prepared. Try again.'}</StatusMessage>}
    {result && <div className="space-y-3 pb-4"><p className="whitespace-pre-line leading-7">{result.answer}</p>
      <SaveReview answer={result.answer} fieldName={field.name} question={prompt} language={language}/>
      <SpecialistReportView report={result.report}/></div>}
  </section>;
}

function FieldCondition({ field, ar }: { field: Field; ar: boolean }) {
  const language = ar ? 'ar' : 'en';
  const [data, setData] = useState<Condition>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    jsonRequest<Condition>('/api/fields/' + encodeURIComponent(field.id) + '/condition?language=' + language, {signal:controller.signal})
      .then(value => { if (!controller.signal.aborted) setData(value); })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [field.id, language]);
  const t = (a: string, e: string) => ar ? a : e;
  if (failed || data?.reading.status === 'unavailable') return <StatusMessage error>{t('تعذّر تحميل قراءة الحقل. حدّث الصفحة للمحاولة مجددًا.', 'The saved reading could not be loaded. Refresh to try again.')}</StatusMessage>;
  if (!data) return <p role="status" className="text-muted-foreground">{t('جارٍ تحميل قراءة الحقل…', 'Loading the field reading…')}</p>;
  const latest = data.reading.latest;
  if (!latest || data.reading.status !== 'ready') {
    const boundary = data.reading.status === 'missing-boundary';
    return <Card className="space-y-3 p-5"><p>{boundary
      ? t('احفظ حدود الحقل أولًا حتى يمكن قياس المساحة الصحيحة.', 'Save a boundary so readings cover the right field.')
      : t('لا توجد قراءة مؤكدة محفوظة للحدود الحالية بعد.', 'No confirmed reading is saved for the current boundary yet.')}</p>
      <Button asChild variant="outline"><Link href={boundary ? '/dashboard/fields/' + field.id + '/boundary' : observationHref('optical',field.id)}>
        {boundary ? t('ارسم حدود الحقل', 'Draw field boundary') : t('ابحث عن قراءة للحقل', 'Find a field reading')}
      </Link></Button></Card>;
  }
  const fmt = new Intl.NumberFormat(language,{maximumFractionDigits:4});
  const date = (value: string) => new Intl.DateTimeFormat(language,{dateStyle:'long',timeZone:'UTC'}).format(new Date(value));
  const result = data.interpretation;
  const saved = result.status === 'ready' && result.report.fieldId === field.id && result.report.language === language ? result : undefined;
  const report = saved?.report;
  const imageOnly = report?.sources.length === 1 && report.sources[0].kind === 'optical' && report.sources[0].id === saved?.observationId;
  const sameImage = Boolean(latest.observationId && latest.observationId === saved?.observationId);
  const href = observationHref('history',field.id) + (latest.observationId ? '&observation_id=' + encodeURIComponent(latest.observationId) : '');
  return <div className="space-y-4">
    <Card className="gap-2 p-5">
      <h2 className="font-semibold">{t('آخر قراءة مؤكدة', 'Latest confirmed reading')}</h2>
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <bdi className="text-3xl font-semibold tabular-nums">{latest.metric} {fmt.format(latest.value)}{latest.kind === 'radar' ? ' dB' : ''}</bdi>
        <time id="condition-acquired" dateTime={latest.capturedAt}>{date(latest.capturedAt)}</time>
      </div>
      {readingMeaning[latest.metric] && <p className="text-sm leading-6">{readingMeaning[latest.metric][ar ? 0 : 1]}</p>}
      <p className="text-sm text-muted-foreground">{t('المساحة التي شملتها القراءة', 'Area covered by the reading')} · <bdi>{new Intl.NumberFormat(language,{style:'percent',maximumFractionDigits:1}).format(latest.coverage)}</bdi></p>
      <Link href={href} className="inline-flex min-h-10 items-center text-sm text-primary underline">{t('افتح الرصد المؤرّخ', 'Open dated observation')}</Link>
    </Card>
    <Card className="gap-3 p-5">
      <h2 className="font-semibold">{t('التفسير المحفوظ للحقل', 'Saved field interpretation')}</h2>
      {saved && report ? <>
        {!sameImage && <p className="text-sm text-muted-foreground">{t('تاريخ الصورة التي فُسّرت', 'Image used for this interpretation')} · <time dateTime={saved.capturedAt}>{date(saved.capturedAt)}</time></p>}
        {imageOnly && <p className="text-sm leading-6">{t('هذه قراءة من صورة واحدة. قارن النباتات في منطقتين مختلفتين في اللون عند زيارتك للحقل.', 'This reading comes from one image. On your next visit, compare the plants in two patches that differ in colour.')}</p>}
        <SpecialistReportView report={report}/>

      </> : <p className="text-sm text-muted-foreground">{result.status === 'pending'
        ? t('القراءة محفوظة. يجري إعداد تفسيرها من بيانات الحقل.', 'The reading is saved. Its interpretation is being prepared.')
        : result.status === 'unavailable' ? t('تعذّر تحميل التفسير الآن.', 'The interpretation is currently unavailable.')
        : t('لا يوجد تفسير محفوظ لهذه القراءة بعد.', 'There is no saved interpretation for this reading yet.')}</p>}
    </Card>
    <div className="flex flex-wrap gap-x-5 text-sm">
      <Link className="site-nav-link" href={'/dashboard/crop-monitoring/new?field_id=' + encodeURIComponent(field.id)}>{t('سجّل ملاحظة', 'Record a note')}</Link>
        {data.reading.previous && latest.kind === 'optical' && data.reading.previous.kind === 'optical' && <Link className="site-nav-link" href={observationHref('comparison', field.id)}>{t('قارن صورتين','Compare two images')}</Link>}
    </div>
    <AskAboutField field={field} ar={ar}/>
  </div>;
}

export default function EvidenceReview({ fieldId }: { fieldId: string | null }) {
  const ar = useArabic();
  const [fields, setFields] = useState<Field[]>();
  const [firstFieldPath, setFirstFieldPath] = useState('/dashboard/fields/new');
  const [failed, setFailed] = useState(false);
  const setAddress = useFieldAddress();
  useEffect(() => {
    const controller = new AbortController();
    jsonRequest<{fields:Field[]}>('/api/spectral/fields', {signal:controller.signal})
      .then(async data => {
        if (controller.signal.aborted) return;
        if (data.fields.length === 0) {
          const { farms } = await jsonRequest<{farms: {id:string}[]}>('/api/farms', {signal:controller.signal});
          if (controller.signal.aborted) return;
          setFirstFieldPath(farms.length ? '/dashboard/fields/new' : '/dashboard/farms/new?next=field');
        }
        setFields(data.fields);
        if (!fieldId && data.fields.length === 1) setAddress(data.fields[0].id);
      })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [fieldId,setAddress]);
  const field = fieldId ? fields?.find(f => f.id === fieldId) : fields?.length === 1 ? fields[0] : undefined;
  const t = (a: string, e: string) => ar ? a : e;
  return <div className="mx-auto max-w-4xl space-y-4">
    <PageTitle title={t('حالة الحقل', 'Field condition')}/>
    {failed ? <StatusMessage error>{t('تعذّر تحميل الحقول. حاول تحديث الصفحة.', 'Fields could not be loaded. Refresh to try again.')}</StatusMessage> :
      !fields ? <p role="status" className="text-muted-foreground">{t('جارٍ تحميل الحقول…','Loading fields…')}</p> :
      fields.length === 0 ? <Card className="space-y-4 p-5"><p>{t('ارسم حدود حقلك لعرض صوره وقراءاته.', 'Draw your field boundary to see its imagery and readings.')}</p>
        <Button asChild><Link href={firstFieldPath}>{t('أضف حقلك الأول','Add your first field')}</Link></Button></Card> :
      <>
        {fields.length > 1 || !field ? <div className="max-w-md space-y-1">
          <Label htmlFor="advisor-field">{t('اختر الحقل','Choose a field')}</Label>
          <select id="advisor-field" value={field?.id ?? ''} className={inputClass} onChange={e => setAddress(e.target.value)}>
            <option value="" disabled>{t('اختر حقلًا لعرض حالته','Select a field to see its condition')}</option>
            {fields.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
          </select></div> : <p className="text-lg text-muted-foreground">{field.name}</p>}
        {fieldId && !field && <StatusMessage error>{humanError(new Error('FIELD_NOT_FOUND'),ar)}</StatusMessage>}
        {field && <FieldCondition key={field.id + (ar ? 'ar' : 'en')} field={field} ar={ar}/>}
      </>}
  </div>;
}
