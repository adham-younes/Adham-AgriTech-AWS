'use client';
import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import type { SpecialistReport } from '@/lib/ai/specialist-report';
import { jsonRequest } from './shared';

const Report = dynamic(() => import('./specialist-report-view').then(m => m.SpecialistReportView));
type Response = { status: 'ready'; report: SpecialistReport; completedAt: string } |
  { status: 'pending' | 'running' | 'retry' | 'unavailable' | 'earlier_boundary' | 'on_demand' };

export function AutomaticReview({fieldId, observationId, ar}: {fieldId: string; observationId: string; ar: boolean}) {
  const [result, setResult] = useState<Response>();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    let attempts = 0;
    setOpen(false);
    setError(false);
    setResult(undefined);
    const query = new URLSearchParams({observation_id: observationId, language: ar ? 'ar' : 'en'});
    async function read() {
      try {
        const data = await jsonRequest<Response>('/api/fields/' + fieldId + '/automatic-review?' + query, {signal: controller.signal});
        if (controller.signal.aborted) return;
        setResult(data);
        if ((data.status === 'pending' || data.status === 'running' || data.status === 'retry') && ++attempts < 4)
          timer = setTimeout(read, 30_000);
      } catch {
        if (!controller.signal.aborted) setError(true);
      }
    }
    void read();
    return () => { controller.abort(); clearTimeout(timer); };
  }, [fieldId, observationId, ar]);
  if ((!result && !error) || result?.status === 'on_demand' || result?.status === 'earlier_boundary') return null;
  const text = (a: string, e: string) => ar ? a : e;
  return <section className="space-y-2 border-t pt-4">
    <h3 className="font-semibold">{text('تفسير الصورة', 'Image interpretation')}</h3>
    {result?.status === 'ready' ? <>
      <p className="text-sm text-muted-foreground">{text('أُعدّ تلقائيًا من قياسات هذه الصورة.', 'Prepared automatically from this image’s measurements.')}</p>
      <button type="button" className="min-h-11 text-primary underline" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? text('إغلاق التفسير', 'Close interpretation') : text('عرض التفسير', 'View interpretation')}
      </button>
      {open && <Report report={result.report} />}
    </> : <p className="text-sm text-muted-foreground" role="status">{error
      ? text('تعذّر تحميل حالة التفسير. يمكنك إعادة فتح الصورة للمحاولة.', 'The review status could not be loaded. Reopen the image to check again.')
      : result?.status === 'unavailable'
      ? text('الصورة محفوظة. تعذّر إعداد تفسيرها.', 'Your image is saved. Its interpretation is unavailable.')
      : result?.status === 'retry'
      ? text('الصورة محفوظة. التفسير في انتظار إعادة المحاولة.', 'The image is saved. Its review is waiting for another attempt.')
      : text('الصورة محفوظة. يجري تجهيز تفسيرها التلقائي.', 'The image is saved. Its automatic review is being prepared.')}</p>}
  </section>;
}
